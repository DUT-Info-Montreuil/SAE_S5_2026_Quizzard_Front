import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { contenuDepuisServeur } from '../domain/contenuQuestion.ts'
import type { ContenuEnregistre } from '../domain/contenuQuestion.ts'
import { useContenusQuestions } from './useContenusQuestions.ts'
import type { ApiContenus, ContenusQuestions, OptionsContenusQuestions, UrlsObjet } from './useContenusQuestions.ts'

const enregistre = (idQuestion: number, surcharge: Partial<ContenuEnregistre> = {}): ContenuEnregistre => ({
  idQuestion,
  idQuestionRemplacee: null,
  verrouillee: false,
  contenu: contenuDepuisServeur({
    type: 'QCM',
    enonce: `Question ${idQuestion}`,
    propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'SMTP', estCorrecte: false }],
    paires: [],
    motifs: [],
    image: null,
  }),
  complete: true,
  manques: [],
  pointsPartielsDesactives: false,
  ...surcharge,
})

const erreurHttp = (statut: number, code?: string, error = 'Message du back', champs?: Record<string, string>) =>
  new ErreurHttp(statut, { error, request_id: 'req-1', code, champs })

function fausseApi(surcharge: Partial<ApiContenus> = {}) {
  const api = {
    lireContenu: vi.fn(async (id: number) => enregistre(id)),
    enregistrerContenu: vi.fn<ApiContenus['enregistrerContenu']>(async (id) => enregistre(id)),
    televerserImage: vi.fn(async () => ({ idImage: 31, largeur: 10, hauteur: 5, typeMime: 'image/png', tailleOctets: 4 })),
    lireImage: vi.fn<ApiContenus['lireImage']>(async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]).buffer),
    testerMotif: vi.fn<ApiContenus['testerMotif']>(async () => true),
  }
  // Les surcharges des tests sont aussi des `vi.fn` : le type de la base garde `.mock`.
  return { ...api, ...surcharge } as typeof api
}

function fausseUrls() {
  let n = 0
  return { creer: vi.fn<UrlsObjet['creer']>(() => `blob:${++n}`), liberer: vi.fn() } satisfies UrlsObjet
}

function monter(api = fausseApi(), surcharge: Partial<OptionsContenusQuestions> = {}) {
  const urls = fausseUrls()
  const onNonConnecte = vi.fn()
  const onQuestionRemplacee = vi.fn()
  const options: OptionsContenusQuestions = {
    idsQuestions: [1, 2],
    actif: true,
    idQuestionAffichee: 1,
    api,
    urls,
    onNonConnecte,
    onQuestionRemplacee,
    ...surcharge,
  }
  const rendu = renderHook((props: OptionsContenusQuestions) => useContenusQuestions(props), { initialProps: options })
  return { ...rendu, api, urls, onNonConnecte, onQuestionRemplacee, options }
}

const pret = (contenus: ContenusQuestions, id: number) => {
  const vue = contenus.vue(id)
  if (vue.statut !== 'PRET') throw new Error(`Question ${id} : ${vue.statut}`)
  return vue
}
const attendrePret = (rendu: { result: { current: ContenusQuestions } }, ...ids: number[]) =>
  waitFor(() => { for (const id of ids) expect(rendu.result.current.vue(id).statut).toBe('PRET') })

describe('lecture', () => {
  it('lit le contenu de toutes les questions, une fois chacune', async () => {
    const rendu = monter()
    expect(rendu.result.current.vue(1).statut).toBe('CHARGEMENT')
    await attendrePret(rendu, 1, 2)
    expect(rendu.api.lireContenu.mock.calls.map(([id]) => id).sort()).toEqual([1, 2])
    expect(pret(rendu.result.current, 1).courant.enonce).toBe('Question 1')
    rendu.rerender({ ...rendu.options, idQuestionAffichee: 2 })
    expect(rendu.api.lireContenu).toHaveBeenCalledTimes(2)
  })

  it('une nouvelle question (page insérée) est lue seule', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    rendu.rerender({ ...rendu.options, idsQuestions: [1, 3, 2] })
    await attendrePret(rendu, 3)
    expect(rendu.api.lireContenu.mock.calls.map(([id]) => id)).toEqual([1, 2, 3])
  })

  it('inactif : rien n\'est lu ; le passage à inactif oublie tout et l\'activation relit', async () => {
    const rendu = monter(fausseApi(), { actif: false })
    expect(rendu.api.lireContenu).not.toHaveBeenCalled()
    rendu.rerender({ ...rendu.options, actif: true })
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Brouillon' }))
    expect(rendu.result.current.brouillonModifie).toBe(true)

    rendu.rerender({ ...rendu.options, actif: false })
    expect(rendu.result.current.vue(1).statut).toBe('CHARGEMENT')
    expect(rendu.result.current.brouillonModifie).toBe(false)
    rendu.rerender({ ...rendu.options, actif: true })
    await attendrePret(rendu, 1, 2)
    expect(rendu.api.lireContenu).toHaveBeenCalledTimes(4)
    expect(pret(rendu.result.current, 1).courant.enonce).toBe('Question 1')
  })

  it('une réponse tardive après l\'oubli est ignorée', async () => {
    let resoudre: (c: ContenuEnregistre) => void = () => undefined
    const api = fausseApi({
      lireContenu: vi.fn((id: number) => id === 1 ? new Promise<ContenuEnregistre>((r) => { resoudre = r }) : Promise.resolve(enregistre(id))),
    })
    const rendu = monter(api)
    await attendrePret(rendu, 2)
    rendu.rerender({ ...rendu.options, actif: false })
    await act(async () => resoudre(enregistre(1)))
    expect(rendu.result.current.vue(1).statut).toBe('CHARGEMENT')
    expect(rendu.result.current.vue(2).statut).toBe('CHARGEMENT')
  })

  it('une lecture qui échoue garde son erreur ; « relire » la relance ; les autres questions sont lues', async () => {
    let appels = 0
    const api = fausseApi({
      lireContenu: vi.fn(async (id: number) => {
        if (id === 1 && appels++ === 0) throw erreurHttp(500, 'ERREUR_SERVEUR')
        return enregistre(id)
      }),
    })
    const rendu = monter(api)
    await attendrePret(rendu, 2)
    await waitFor(() => expect(rendu.result.current.vue(1)).toMatchObject({ statut: 'ERREUR' }))
    const vue = rendu.result.current.vue(1)
    expect(vue.statut === 'ERREUR' && vue.erreur.message).toBe('Le contenu de la question n\'a pas pu être chargé, réessayez.')
    act(() => rendu.result.current.relire(1))
    await attendrePret(rendu, 1)
  })

  it('401 à la lecture : l\'écran mène à la connexion', async () => {
    const api = fausseApi({ lireContenu: vi.fn(async () => { throw erreurHttp(401) }) })
    const rendu = monter(api)
    await waitFor(() => expect(rendu.onNonConnecte).toHaveBeenCalled())
  })

  it('démontage : lectures annulées et URL d\'objet libérées', async () => {
    let signal: AbortSignal | undefined
    const api = fausseApi({ lireContenu: vi.fn((_id: number, s?: AbortSignal) => { signal = s; return new Promise<ContenuEnregistre>(() => undefined) }) })
    const rendu = monter(api, { idsQuestions: [1] })
    await waitFor(() => expect(signal).toBeDefined())
    rendu.unmount()
    expect(signal?.aborted).toBe(true)
  })
})

describe('quiz prêt à lancer (D12)', () => {
  it('faux si une question est connue incomplète côté serveur ; une question non lue ne bloque pas', async () => {
    const api = fausseApi({
      lireContenu: vi.fn(async (id: number) => id === 2 ? enregistre(2, { complete: false, manques: ['Cochez au moins une bonne réponse.'] }) : enregistre(id)),
    })
    const rendu = monter(api)
    expect(rendu.result.current.quizPret([1, 2])).toBe(true)
    await attendrePret(rendu, 1, 2)
    expect(rendu.result.current.quizPret([1])).toBe(true)
    expect(rendu.result.current.quizPret([1, 2])).toBe(false)
    expect(rendu.result.current.quizPret([1, 9])).toBe(true)
  })
})

describe('brouillons et enregistrement', () => {
  it('une modification est gardée quand on change de page, et n\'est pas envoyée sans « Enregistrer »', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Brouillon ?' }))
    rendu.rerender({ ...rendu.options, idQuestionAffichee: 2 })
    rendu.rerender({ ...rendu.options, idQuestionAffichee: 1 })
    expect(pret(rendu.result.current, 1)).toMatchObject({ modifie: true })
    expect(pret(rendu.result.current, 1).courant.enonce).toBe('Brouillon ?')
    expect(pret(rendu.result.current, 2).modifie).toBe(false)
    expect(rendu.api.enregistrerContenu).not.toHaveBeenCalled()
  })

  it('« Enregistrer » envoie le contenu sans les lignes vides ; la réponse du serveur remplace le brouillon', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    const q = pret(rendu.result.current, 1).courant
    act(() => {
      rendu.result.current.modifier(1, { type: 'PROPOSITION', id: q.propositions[1].id, libelle: ' POP ' })
      rendu.result.current.modifier(1, { type: 'AJOUTER_PROPOSITION' })
    })
    act(() => rendu.result.current.enregistrer(1))
    expect(rendu.api.enregistrerContenu).toHaveBeenCalledTimes(1)
    const [id, corps] = rendu.api.enregistrerContenu.mock.calls[0]
    expect(id).toBe(1)
    expect(corps).toEqual({
      type: 'QCM',
      enonce: 'Question 1',
      propositions: [{ libelle: 'LDAP', estCorrecte: true }, { libelle: 'POP', estCorrecte: false }],
      idImage: null,
    })
    await waitFor(() => expect(pret(rendu.result.current, 1).enregistree).toBe(true))
    expect(pret(rendu.result.current, 1)).toMatchObject({ modifie: false, envoi: false, erreur: null })
    expect(rendu.onQuestionRemplacee).not.toHaveBeenCalled()
  })

  it('rien à enregistrer : aucun appel', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.enregistrer(1))
    expect(rendu.api.enregistrerContenu).not.toHaveBeenCalled()
  })

  it('un double clic n\'envoie qu\'une requête', async () => {
    let finir: (c: ContenuEnregistre) => void = () => undefined
    const api = fausseApi({ enregistrerContenu: vi.fn(() => new Promise<ContenuEnregistre>((r) => { finir = r })) })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    act(() => {
      rendu.result.current.enregistrer(1)
      rendu.result.current.enregistrer(1)
    })
    expect(api.enregistrerContenu).toHaveBeenCalledTimes(1)
    expect(pret(rendu.result.current, 1).envoi).toBe(true)
    // Pendant l'envoi, la saisie est figée.
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Pendant ?' }))
    expect(pret(rendu.result.current, 1).courant.enonce).toBe('Autre ?')
    await act(async () => finir(enregistre(1)))
    expect(pret(rendu.result.current, 1).envoi).toBe(false)
  })

  it('question verrouillée : la copie remplace l\'ancienne, l\'éditeur est invité à relire le cours', async () => {
    const api = fausseApi({ enregistrerContenu: vi.fn(async () => enregistre(41, { idQuestionRemplacee: 1 })) })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    act(() => rendu.result.current.enregistrer(1))
    await waitFor(() => expect(rendu.onQuestionRemplacee).toHaveBeenCalledTimes(1))
  })

  it('422 : message du back, lignes fautives repérées dans la liste envoyée, brouillon conservé', async () => {
    const api = fausseApi({
      enregistrerContenu: vi.fn(async () => {
        throw erreurHttp(422, 'CONTENU_INVALIDE', 'Libellé de 500 caractères au plus.', { 'propositions[1].libelle': 'Libellé de 500 caractères au plus.' })
      }),
    })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    const q = pret(rendu.result.current, 1).courant
    // Une ligne vide au milieu n'est pas envoyée : l'index 1 du back est la 3e ligne affichée.
    act(() => {
      rendu.result.current.modifier(1, { type: 'AJOUTER_PROPOSITION' })
    })
    const avecVide = pret(rendu.result.current, 1).courant
    act(() => rendu.result.current.modifier(1, { type: 'PROPOSITION', id: avecVide.propositions[2].id, libelle: 'Trop long' }))
    act(() => rendu.result.current.modifier(1, { type: 'PROPOSITION', id: q.propositions[1].id, libelle: '' }))
    act(() => rendu.result.current.enregistrer(1))
    await waitFor(() => expect(pret(rendu.result.current, 1).erreur).not.toBeNull())
    const vue = pret(rendu.result.current, 1)
    expect(vue.erreur?.message).toBe('Libellé de 500 caractères au plus.')
    expect(vue.erreur?.parLigne).toEqual({ [avecVide.propositions[2].id]: 'Libellé de 500 caractères au plus.' })
    expect(vue.envoi).toBe(false)
    expect(vue.courant.propositions[2].libelle).toBe('Trop long')
  })

  it.each([
    [409, 'QUIZ_EN_SEANCE', 'Ce quiz est en cours de séance : réessayez après sa clôture.'],
    [404, 'QUESTION_INTROUVABLE', 'Question introuvable : rechargez l\'éditeur.'],
    [500, 'ERREUR_SERVEUR', 'L\'enregistrement a échoué, réessayez.'],
  ] as const)('%i %s : message du dossier, brouillon conservé', async (statut, code, message) => {
    const api = fausseApi({ enregistrerContenu: vi.fn(async () => { throw erreurHttp(statut, code) }) })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    act(() => rendu.result.current.enregistrer(1))
    await waitFor(() => expect(pret(rendu.result.current, 1).erreur?.message).toBe(message))
    expect(pret(rendu.result.current, 1)).toMatchObject({ modifie: true, envoi: false })
    expect(pret(rendu.result.current, 1).erreur?.action).toBe(code === 'QUESTION_INTROUVABLE' ? 'RECHARGER' : 'AUCUNE')
  })

  it('panne réseau : message d\'échec, jamais de renvoi automatique ; 401 : connexion', async () => {
    const api = fausseApi({ enregistrerContenu: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    act(() => rendu.result.current.enregistrer(1))
    await waitFor(() => expect(pret(rendu.result.current, 1).erreur?.message).toBe('L\'enregistrement a échoué, réessayez.'))
    expect(api.enregistrerContenu).toHaveBeenCalledTimes(1)

    const non = monter(fausseApi({ enregistrerContenu: vi.fn(async () => { throw erreurHttp(401) }) }))
    await attendrePret(non, 1, 2)
    act(() => non.result.current.modifier(1, { type: 'ENONCE', valeur: 'Autre ?' }))
    act(() => non.result.current.enregistrer(1))
    await waitFor(() => expect(non.onNonConnecte).toHaveBeenCalled())
  })
})

describe('image', () => {
  const png = () => new File(['abcd'], 'schema.png', { type: 'image/png' })

  it('fichier choisi : téléversé aussitôt, aperçu immédiat, identifiant dans le brouillon', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.choisirImage(1, png()))
    expect(pret(rendu.result.current, 1).televersement).toBe(true)
    await waitFor(() => expect(pret(rendu.result.current, 1).courant.image).toEqual({ idImage: 31, largeur: 10, hauteur: 5 }))
    const vue = pret(rendu.result.current, 1)
    expect(vue).toMatchObject({ televersement: false, modifie: true, erreurImage: null, apercu: { url: 'blob:1' } })
    expect(rendu.api.lireImage).not.toHaveBeenCalled()
    // L'identifiant part avec « Enregistrer ».
    act(() => rendu.result.current.enregistrer(1))
    expect(rendu.api.enregistrerContenu.mock.calls[0][1]).toMatchObject({ idImage: 31 })
  })

  it('type ou taille refusés avant l\'envoi : message du dossier, aucune requête', async () => {
    const rendu = monter()
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.choisirImage(1, new File(['x'], 'a.gif', { type: 'image/gif' })))
    expect(pret(rendu.result.current, 1).erreurImage).toBe('Formats acceptés : PNG, JPEG ou WebP.')
    const gros = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'gros.png', { type: 'image/png' })
    act(() => rendu.result.current.choisirImage(1, gros))
    expect(pret(rendu.result.current, 1).erreurImage).toBe('L\'image dépasse 2 Mo.')
    expect(rendu.api.televerserImage).not.toHaveBeenCalled()
  })

  it('refus du serveur : message du dossier, brouillon inchangé ; 401 : connexion', async () => {
    const api = fausseApi({ televerserImage: vi.fn(async () => { throw erreurHttp(422, 'IMAGE_ILLISIBLE') }) })
    const rendu = monter(api)
    await attendrePret(rendu, 1, 2)
    act(() => rendu.result.current.choisirImage(1, png()))
    await waitFor(() => expect(pret(rendu.result.current, 1).erreurImage).toBe('L\'image est illisible.'))
    expect(pret(rendu.result.current, 1)).toMatchObject({ televersement: false, modifie: false })

    const non = monter(fausseApi({ televerserImage: vi.fn(async () => { throw erreurHttp(401) }) }))
    await attendrePret(non, 1, 2)
    act(() => non.result.current.choisirImage(1, png()))
    await waitFor(() => expect(non.onNonConnecte).toHaveBeenCalled())
  })

  it('« Retirer » met l\'image à null dans le brouillon', async () => {
    const avecImage = enregistre(1, { contenu: contenuDepuisServeur({
      type: 'QCM', enonce: 'Q', propositions: [{ libelle: 'A', estCorrecte: true }, { libelle: 'B', estCorrecte: false }],
      paires: [], motifs: [], image: { idImage: 31, largeur: 10, hauteur: 5 },
    }) })
    const rendu = monter(fausseApi({ lireContenu: vi.fn(async () => avecImage) }), { idsQuestions: [1] })
    await attendrePret(rendu, 1)
    act(() => rendu.result.current.modifier(1, { type: 'IMAGE', valeur: null }))
    expect(pret(rendu.result.current, 1)).toMatchObject({ modifie: true, apercu: null })
    act(() => rendu.result.current.enregistrer(1))
    expect(rendu.api.enregistrerContenu.mock.calls[0][1]).toMatchObject({ idImage: null })
  })

  describe('image déjà enregistrée', () => {
    const avecImage = enregistre(1, { contenu: contenuDepuisServeur({
      type: 'QCM', enonce: 'Q', propositions: [{ libelle: 'A', estCorrecte: true }, { libelle: 'B', estCorrecte: false }],
      paires: [], motifs: [], image: { idImage: 31, largeur: 10, hauteur: 5 },
    }) })
    const monterAvecImage = (api = fausseApi()) =>
      monter(Object.assign(api, { lireContenu: vi.fn(async () => avecImage) }), { idsQuestions: [1] })

    it('l\'aperçu est lu par GET /api/images, avec le type tiré des octets, une seule fois', async () => {
      const rendu = monterAvecImage()
      await attendrePret(rendu, 1)
      await waitFor(() => expect(pret(rendu.result.current, 1).apercu).toEqual({ url: 'blob:1' }))
      expect(rendu.api.lireImage).toHaveBeenCalledTimes(1)
      expect(rendu.api.lireImage.mock.calls[0][0]).toBe(31)
      const blob = rendu.urls.creer.mock.calls[0][0] as Blob
      expect(blob.type).toBe('image/png')
      rendu.rerender({ ...rendu.options })
      expect(rendu.api.lireImage).toHaveBeenCalledTimes(1)
    })

    it('image introuvable : message du dossier sous l\'aperçu ; octets qui ne sont pas une image : message provisoire', async () => {
      const introuvable = monterAvecImage(fausseApi({ lireImage: vi.fn(async () => { throw erreurHttp(404, 'IMAGE_INTROUVABLE') }) }))
      await attendrePret(introuvable, 1)
      await waitFor(() => expect(pret(introuvable.result.current, 1).apercu).toEqual({ erreur: 'Image introuvable : ajoutez-la à nouveau.' }))

      const illisible = monterAvecImage(fausseApi({ lireImage: vi.fn(async () => new TextEncoder().encode('<svg/>').buffer) }))
      await attendrePret(illisible, 1)
      await waitFor(() => expect(pret(illisible.result.current, 1).apercu).toEqual({ erreur: 'L\'image n\'a pas pu être chargée, réessayez.' }))
      expect(illisible.urls.creer).not.toHaveBeenCalled()
    })

    it('les URL d\'objet sont libérées au démontage', async () => {
      const rendu = monterAvecImage()
      await attendrePret(rendu, 1)
      await waitFor(() => expect(pret(rendu.result.current, 1).apercu).toEqual({ url: 'blob:1' }))
      rendu.unmount()
      expect(rendu.urls.liberer).toHaveBeenCalledWith('blob:1')
    })
  })
})

describe('test d\'un motif', () => {
  it('envoie le motif rogné avec son mode et l\'exemple ; renvoie correspond', async () => {
    const rendu = monter()
    const resultat = await rendu.result.current.testerMotif(' t[cr]p ', 'REGEX', 'TCP')
    expect(resultat).toEqual({ ok: true, correspond: true })
    expect(rendu.api.testerMotif.mock.calls[0][0]).toEqual({ motif: 't[cr]p', modeMotif: 'REGEX', exemple: 'TCP' })
  })

  it('motif invalide : message du dossier ; 401 : connexion', async () => {
    const api = fausseApi({ testerMotif: vi.fn(async () => { throw erreurHttp(422, 'MOTIF_INVALIDE') }) })
    const rendu = monter(api)
    await expect(rendu.result.current.testerMotif('(', 'REGEX', 'x')).resolves
      .toEqual({ ok: false, message: 'Ce motif n\'est pas une expression régulière valide.' })

    const non = monter(fausseApi({ testerMotif: vi.fn(async () => { throw erreurHttp(401) }) }))
    await expect(non.result.current.testerMotif('a', 'SIMPLE', 'a')).resolves.toMatchObject({ ok: false })
    expect(non.onNonConnecte).toHaveBeenCalled()
  })
})
