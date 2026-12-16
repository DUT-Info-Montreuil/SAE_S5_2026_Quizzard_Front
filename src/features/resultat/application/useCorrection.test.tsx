import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { EffetCorrection, GroupeReponses, ReponsesLibres } from '../domain/correction.ts'
import { useCorrection } from './useCorrection.ts'
import type { ApiCorrection, OptionsCorrection } from './useCorrection.ts'

const groupe = (texteNormalise: string, surcharge: Partial<GroupeReponses> = {}): GroupeReponses => ({
  texteNormalise, exemple: texteNormalise, nbReponses: 2, statut: 'A_EXAMINER', decision: null, ...surcharge,
})

const reponses = (idQuestion = 12, groupes: GroupeReponses[] = GROUPES): ReponsesLibres => ({
  idSession: 4,
  idQuestion,
  enonce: 'Expliquez le polymorphisme',
  motifs: [{ motif: 'polymorphisme', mode: 'SIMPLE' }],
  groupes,
  resteAExaminer: 5,
})

const GROUPES = [
  groupe('polymorphisme', { statut: 'ACCEPTEE_PAR_MOTIF', nbReponses: 14 }),
  groupe('polymorphisme d\'héritage', { nbReponses: 3 }),
  groupe('sous typage', { nbReponses: 2 }),
  groupe('heritage', { statut: 'REFUSEE', decision: 'REFUSEE', nbReponses: 4 }),
]

const EFFET: EffetCorrection = {
  nbGroupesCorriges: 2,
  nbReponsesModifiees: 5,
  resteAExaminer: 0,
  participantsModifies: [{ idParticipant: 1, pseudonyme: 'Capybara', ancienScore: 0, nouveauScore: 800 }],
}

const erreurHttp = (statut: number, code?: string) => new ErreurHttp(statut, { error: 'Message du back', request_id: 'req-1', code })

function fausseApi(surcharge: Partial<ApiCorrection> = {}) {
  const base = {
    lireReponsesLibres: vi.fn<ApiCorrection['lireReponsesLibres']>(async (_s, q) => reponses(q)),
    testerMotifCorrection: vi.fn<ApiCorrection['testerMotifCorrection']>(async () => ['polymorphisme d\'héritage']),
    enregistrerCorrections: vi.fn<ApiCorrection['enregistrerCorrections']>(async () => EFFET),
  }
  return { ...base, ...surcharge } as typeof base
}

function monter(api = fausseApi(), surcharge: Partial<OptionsCorrection> = {}) {
  const onNonConnecte = vi.fn()
  const options: OptionsCorrection = { idSession: 4, idQuestion: 12, onNonConnecte, api, ...surcharge }
  const rendu = renderHook((props: OptionsCorrection) => useCorrection(props), { initialProps: options })
  return { ...rendu, api, onNonConnecte, options }
}

const groupes = (rendu: ReturnType<typeof monter>) => {
  const { lecture } = rendu.result.current
  if (lecture.phase !== 'PRETE') throw new Error(`Lecture : ${lecture.phase}`)
  return lecture.donnees.groupes
}
const attendrePret = (rendu: ReturnType<typeof monter>) => waitFor(() => expect(rendu.result.current.lecture.phase).toBe('PRETE'))
const choisir = (rendu: ReturnType<typeof monter>, texte: string, decision: 'VALIDEE' | 'REFUSEE') => {
  const g = groupes(rendu).find((x) => x.texteNormalise === texte)!
  act(() => rendu.result.current.decider(g, decision))
}

describe('lecture', () => {
  it('lit les groupes de la question, une fois, avec les cookies de la session', async () => {
    const rendu = monter()
    expect(rendu.result.current.lecture.phase).toBe('CHARGEMENT')
    await attendrePret(rendu)
    expect(rendu.api.lireReponsesLibres).toHaveBeenCalledTimes(1)
    expect(rendu.api.lireReponsesLibres.mock.calls[0].slice(0, 2)).toEqual([4, 12])
    expect(groupes(rendu).map((g) => g.texteNormalise)).toEqual(GROUPES.map((g) => g.texteNormalise))
    expect(rendu.result.current).toMatchObject({ nbAEnregistrer: 0, peutEnregistrer: false, decisionsNonEnregistrees: false, effet: null, erreur: null })
  })

  it('une lecture qui échoue : message du dossier ; « recharger » relit', async () => {
    let appels = 0
    const api = fausseApi({ lireReponsesLibres: vi.fn(async (_s: number, q: number) => { if (appels++ === 0) throw erreurHttp(500, 'ERREUR_SERVEUR'); return reponses(q) }) })
    const rendu = monter(api)
    await waitFor(() => expect(rendu.result.current.lecture.phase).toBe('ERREUR'))
    const { lecture } = rendu.result.current
    expect(lecture.phase === 'ERREUR' && lecture.erreur).toMatchObject({ message: 'Les réponses n\'ont pas pu être chargées, réessayez.', action: 'REESSAYER' })
    act(() => rendu.result.current.recharger())
    await attendrePret(rendu)
    expect(api.lireReponsesLibres).toHaveBeenCalledTimes(2)
  })

  it('séance non terminée (409) : message du dossier, retour aux résultats ; 401 : connexion', async () => {
    const rendu = monter(fausseApi({ lireReponsesLibres: vi.fn(async () => { throw erreurHttp(409, 'SEANCE_NON_TERMINEE') }) }))
    await waitFor(() => expect(rendu.result.current.lecture.phase).toBe('ERREUR'))
    const { lecture } = rendu.result.current
    expect(lecture.phase === 'ERREUR' && lecture.erreur).toMatchObject({
      message: 'La correction se fait après la séance : clôturez-la d\'abord.', action: 'RETOUR_RESULTATS',
    })
    const non = monter(fausseApi({ lireReponsesLibres: vi.fn(async () => { throw erreurHttp(401) }) }))
    await waitFor(() => expect(non.onNonConnecte).toHaveBeenCalled())
  })

  it('une réponse d\'une autre question est ignorée, les décisions sont gardées par question', async () => {
    let finir: (r: ReponsesLibres) => void = () => undefined
    const api = fausseApi({
      lireReponsesLibres: vi.fn((_s: number, q: number) => q === 12 ? new Promise<ReponsesLibres>((r) => { finir = r }) : Promise.resolve(reponses(q))),
    })
    const rendu = monter(api)
    rendu.rerender({ ...rendu.options, idQuestion: 13 })
    await attendrePret(rendu)
    expect(rendu.result.current.lecture).toMatchObject({ donnees: { idQuestion: 13 } })
    await act(async () => finir(reponses(12)))
    expect(rendu.result.current.lecture).toMatchObject({ donnees: { idQuestion: 13 } })
  })

  it('démontage : lecture annulée', async () => {
    let signal: AbortSignal | undefined
    const api = fausseApi({ lireReponsesLibres: vi.fn((_s: number, _q: number, s?: AbortSignal) => { signal = s; return new Promise<ReponsesLibres>(() => undefined) }) })
    const rendu = monter(api)
    await waitFor(() => expect(signal).toBeDefined())
    rendu.unmount()
    expect(signal?.aborted).toBe(true)
  })
})

describe('décisions locales : rien n\'est envoyé avant l\'enregistrement', () => {
  it('choisir « Valider » ou « Refuser » ne fait aucun appel ; les décisions comptent', async () => {
    const rendu = monter()
    await attendrePret(rendu)
    choisir(rendu, 'polymorphisme d\'héritage', 'VALIDEE')
    choisir(rendu, 'sous typage', 'REFUSEE')
    const r = rendu.result.current
    expect(r).toMatchObject({ nbAEnregistrer: 2, peutEnregistrer: true, decisionsNonEnregistrees: true })
    expect(r.decisionAffichee(groupes(rendu)[1])).toBe('VALIDEE')
    expect(r.decisionAffichee(groupes(rendu)[0])).toBe('VALIDEE')
    expect(rendu.api.enregistrerCorrections).not.toHaveBeenCalled()
    expect(rendu.api.testerMotifCorrection).not.toHaveBeenCalled()
  })

  it('revenir à la décision enregistrée annule le choix', async () => {
    const rendu = monter()
    await attendrePret(rendu)
    choisir(rendu, 'heritage', 'VALIDEE')
    expect(rendu.result.current.nbAEnregistrer).toBe(1)
    choisir(rendu, 'heritage', 'REFUSEE')
    expect(rendu.result.current.nbAEnregistrer).toBe(0)
  })

  it('les décisions ne passent pas d\'une question à l\'autre', async () => {
    const rendu = monter()
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    rendu.rerender({ ...rendu.options, idQuestion: 13 })
    await attendrePret(rendu)
    expect(rendu.result.current.nbAEnregistrer).toBe(0)
  })
})

describe('« Enregistrer et recalculer »', () => {
  it('un seul PUT avec toutes les décisions, dans l\'ordre des groupes ; l\'effet est gardé et les groupes sont relus', async () => {
    const apres = reponses(12, [groupe('polymorphisme', { statut: 'VALIDEE', decision: 'VALIDEE', nbReponses: 14 }), groupe('sous typage', { statut: 'REFUSEE', decision: 'REFUSEE' })])
    let lectures = 0
    const api = fausseApi({ lireReponsesLibres: vi.fn(async (_s: number, q: number) => lectures++ === 0 ? reponses(q) : apres) })
    const rendu = monter(api)
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    choisir(rendu, 'polymorphisme d\'héritage', 'VALIDEE')
    act(() => rendu.result.current.enregistrer())
    await waitFor(() => expect(rendu.result.current.effet).toEqual(EFFET))
    expect(api.enregistrerCorrections.mock.calls[0].slice(0, 3)).toEqual([4, 12, [
      { texteNormalise: 'polymorphisme d\'héritage', decision: 'VALIDEE' },
      { texteNormalise: 'sous typage', decision: 'REFUSEE' },
    ]])
    await waitFor(() => expect(api.lireReponsesLibres).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(groupes(rendu)).toHaveLength(2))
    expect(rendu.result.current).toMatchObject({ nbAEnregistrer: 0, envoi: false, erreur: null, decisionsNonEnregistrees: false })
  })

  it('sans décision : aucun appel ; un double clic n\'envoie qu\'une requête, saisie figée pendant l\'envoi', async () => {
    let finir: (e: EffetCorrection) => void = () => undefined
    const api = fausseApi({ enregistrerCorrections: vi.fn(() => new Promise<EffetCorrection>((r) => { finir = r })) })
    const rendu = monter(api)
    await attendrePret(rendu)
    act(() => rendu.result.current.enregistrer())
    expect(api.enregistrerCorrections).not.toHaveBeenCalled()
    choisir(rendu, 'sous typage', 'REFUSEE')
    act(() => {
      rendu.result.current.enregistrer()
      rendu.result.current.enregistrer()
    })
    expect(api.enregistrerCorrections).toHaveBeenCalledTimes(1)
    expect(rendu.result.current).toMatchObject({ envoi: true, peutEnregistrer: false })
    await act(async () => finir(EFFET))
    expect(rendu.result.current.envoi).toBe(false)
  })

  it.each([
    [422, 'GROUPE_INCONNU', 'Les réponses ont changé : rechargez la page.', 'RECHARGER'],
    [409, 'SEANCE_NON_TERMINEE', 'La correction se fait après la séance : clôturez-la d\'abord.', 'RETOUR_RESULTATS'],
    [400, 'REQUETE_INVALIDE', 'Certaines valeurs sont invalides.', 'AUCUNE'],
    [500, 'ERREUR_SERVEUR', 'La correction a échoué, réessayez.', 'REESSAYER'],
  ] as const)('%i %s : message du dossier, décisions conservées, aucun effet', async (statut, code, message, action) => {
    const api = fausseApi({ enregistrerCorrections: vi.fn(async () => { throw erreurHttp(statut, code) }) })
    const rendu = monter(api)
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    act(() => rendu.result.current.enregistrer())
    await waitFor(() => expect(rendu.result.current.erreur).not.toBeNull())
    expect(rendu.result.current.erreur).toMatchObject({ message, action, requestId: 'req-1' })
    expect(rendu.result.current).toMatchObject({ nbAEnregistrer: 1, effet: null, envoi: false })
    expect(api.enregistrerCorrections).toHaveBeenCalledTimes(1)
  })

  it('panne réseau : message d\'échec, jamais de renvoi automatique ; 401 : connexion', async () => {
    const api = fausseApi({ enregistrerCorrections: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    const rendu = monter(api)
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    act(() => rendu.result.current.enregistrer())
    await waitFor(() => expect(rendu.result.current.erreur?.message).toBe('La correction a échoué, réessayez.'))
    expect(api.enregistrerCorrections).toHaveBeenCalledTimes(1)

    const non = monter(fausseApi({ enregistrerCorrections: vi.fn(async () => { throw erreurHttp(401) }) }))
    await attendrePret(non)
    choisir(non, 'sous typage', 'REFUSEE')
    act(() => non.result.current.enregistrer())
    await waitFor(() => expect(non.onNonConnecte).toHaveBeenCalled())
  })

  it('relecture qui échoue après un enregistrement réussi : l\'effet reste, « Recharger » est proposé', async () => {
    let lectures = 0
    const api = fausseApi({ lireReponsesLibres: vi.fn(async (_s: number, q: number) => { if (lectures++ > 0) throw erreurHttp(500); return reponses(q) }) })
    const rendu = monter(api)
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    act(() => rendu.result.current.enregistrer())
    await waitFor(() => expect(rendu.result.current.erreur).not.toBeNull())
    expect(rendu.result.current.effet).toEqual(EFFET)
    expect(rendu.result.current.erreur?.action).toBe('RECHARGER')
    expect(rendu.result.current.nbAEnregistrer).toBe(0)
  })
})

describe('test d\'un motif', () => {
  it('envoie le motif rogné avec son mode ; « Valider » est proposé aux groupes à examiner acceptés', async () => {
    const rendu = monter()
    await attendrePret(rendu)
    await act(async () => rendu.result.current.tester('  polymorphisme  ', 'SIMPLE'))
    expect(rendu.api.testerMotifCorrection.mock.calls[0].slice(0, 3)).toEqual([4, 12, { motif: 'polymorphisme', mode: 'SIMPLE' }])
    expect(rendu.result.current.test).toEqual({ phase: 'FAIT', nbAcceptes: 1, nbProposes: 1 })
    expect(rendu.result.current.decisionAffichee(groupes(rendu)[1])).toBe('VALIDEE')
    expect(rendu.result.current.nbAEnregistrer).toBe(1)
    // Rien n'est enregistré : c'est une proposition.
    expect(rendu.api.enregistrerCorrections).not.toHaveBeenCalled()
  })

  it('une décision déjà prise par l\'enseignant n\'est jamais écrasée', async () => {
    const api = fausseApi({ testerMotifCorrection: vi.fn(async () => ['polymorphisme d\'héritage', 'sous typage']) })
    const rendu = monter(api)
    await attendrePret(rendu)
    choisir(rendu, 'sous typage', 'REFUSEE')
    await act(async () => rendu.result.current.tester('x', 'REGEX'))
    expect(rendu.result.current.test).toEqual({ phase: 'FAIT', nbAcceptes: 2, nbProposes: 1 })
    expect(rendu.result.current.decisionAffichee(groupes(rendu)[2])).toBe('REFUSEE')
    expect(rendu.result.current.decisionAffichee(groupes(rendu)[1])).toBe('VALIDEE')
  })

  it('aucun groupe accepté : message, rien n\'est proposé', async () => {
    const rendu = monter(fausseApi({ testerMotifCorrection: vi.fn(async () => []) }))
    await attendrePret(rendu)
    await act(async () => rendu.result.current.tester('x', 'SIMPLE'))
    expect(rendu.result.current.test).toEqual({ phase: 'FAIT', nbAcceptes: 0, nbProposes: 0 })
    expect(rendu.result.current.nbAEnregistrer).toBe(0)
  })

  it('motif vide : aucun appel ; motif invalide : message du dossier ; 401 : connexion', async () => {
    const api = fausseApi({ testerMotifCorrection: vi.fn(async () => { throw erreurHttp(422, 'MOTIF_INVALIDE') }) })
    const rendu = monter(api)
    await attendrePret(rendu)
    await act(async () => rendu.result.current.tester('   ', 'SIMPLE'))
    expect(api.testerMotifCorrection).not.toHaveBeenCalled()
    await act(async () => rendu.result.current.tester('(', 'REGEX'))
    expect(rendu.result.current.test).toEqual({
      phase: 'ERREUR', erreur: { message: 'Motif invalide : 500 caractères au plus, syntaxe correcte.', action: 'AUCUNE', requestId: 'req-1' },
    })

    const non = monter(fausseApi({ testerMotifCorrection: vi.fn(async () => { throw erreurHttp(401) }) }))
    await attendrePret(non)
    await act(async () => non.result.current.tester('a', 'SIMPLE'))
    expect(non.onNonConnecte).toHaveBeenCalled()
  })
})
