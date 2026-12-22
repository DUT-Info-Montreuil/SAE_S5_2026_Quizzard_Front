import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ClientTempsReel, EcouteursConnexion } from '../../../shared/tempsReel/ClientTempsReel.ts'
import {
  backSimule, correctionJson, derouleJson, ecranJson, erreurJson, etatJson, etatQuestionOuverteJson, questionJson, reponseJson,
} from '../../../test/fabriquesAnimation.ts'
import { EcranQuizEnCours } from './EcranQuizEnCours.tsx'

/** Client temps réel piloté par le test. */
function clientPilote() {
  const rappels = new Map<string, (corps: string) => void>()
  let ecouteurs: EcouteursConnexion | undefined
  const deconnecter = vi.fn()
  const client: ClientTempsReel = {
    connecter: (_, e) => {
      ecouteurs = e
    },
    sAbonner: (destination, rappel) => {
      rappels.set(destination, rappel)
      return () => rappels.delete(destination)
    },
    deconnecter,
  }
  return {
    creerClient: () => client,
    deconnecter,
    destinations: () => [...rappels.keys()],
    connecter: async (reconnexion = false) => {
      // L'effet STOMP part après le rendu qui donne le code d'accès : attendre qu'il ait appelé connecter().
      await waitFor(() => expect(ecouteurs).toBeDefined())
      await act(async () => ecouteurs!.connecte(reconnexion))
    },
    couper: () => act(async () => ecouteurs!.coupe()),
    recevoir: (canal: string, corps: object) =>
      act(async () => rappels.get(`/topic/sessions/code-acces/${canal}`)!(JSON.stringify(corps))),
  }
}

async function afficher(repondre: Parameters<typeof backSimule>[0], connecte = true, deroule: object = derouleJson()) {
  const requetes = backSimule((r, corps) => (r === 'GET /api/quiz/3/deroule' ? reponseJson(deroule) : repondre(r, corps)))
  const stomp = clientPilote()
  const onQuitter = vi.fn()
  const onNonConnecte = vi.fn()
  render(
    <EcranQuizEnCours
      idSession={7} creerClient={stomp.creerClient} onQuitter={onQuitter} onNonConnecte={onNonConnecte}
    />,
  )
  if (connecte) {
    await screen.findByRole('heading', { level: 1 })
    await stomp.connecter()
  }
  return { requetes, stomp, onQuitter, onNonConnecte }
}

describe('E5 « Quiz en cours »', () => {
  it('affiche le QR code, le lien et les connectés avant la première question', async () => {
    const { stomp } = await afficher(() => reponseJson(etatJson()))
    expect(screen.getByRole('img', { name: /QR code/ })).toHaveAttribute('src', 'data:image/png;base64,iVBORw0KGgo=')
    expect(screen.getByText('http://localhost:5173/rejoindre/code-acces')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Démarrer' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Clore maintenant' })).toBeDisabled()
    expect(stomp.destinations()).toEqual(
      ['etat', 'question', 'correction', 'repartition', 'connectes', 'ecran', 'classement'].map((c) => `/topic/sessions/code-acces/${c}`))
    await stomp.recevoir('connectes', { nombre: 12 })
    expect(screen.getByText('12')).toBeVisible()
  })

  it('déroule le quiz : démarrer, réponses en direct, clôture automatique, suivant, fin', async () => {
    let position = 0
    const { requetes, stomp, onQuitter } = await afficher((r) => {
      if (r.endsWith('/questions/suivante')) position++
      return reponseJson(position === 0
        ? etatJson()
        : etatQuestionOuverteJson({ position, question: questionJson({ idQuestion: 11 + position, position }) }))
    })

    await userEvent.click(screen.getByRole('button', { name: 'Démarrer' }))
    expect(requetes).toContain('POST /api/sessions/7/questions/suivante')
    expect(await screen.findByRole('timer')).toHaveTextContent(/^15$/)
    expect(screen.getByRole('button', { name: 'Question suivante' })).toBeDisabled()
    expect(screen.queryByText(/Bonne réponse/)).toBeNull()

    await stomp.recevoir('repartition', { idQuestion: 12, total: 2, propositions: [{ idProposition: 41, nombre: 2 }] })
    expect(screen.getByRole('img', { name: 'Réponses A : 2' })).toBeVisible()
    expect(screen.getByRole('img', { name: 'Réponses B : 0' })).toBeVisible()

    await stomp.recevoir('correction', correctionJson())
    await stomp.recevoir('ecran', ecranJson('BONNE_REPONSE', 1))
    await stomp.recevoir('ecran', ecranJson('REPARTITION', 2, { afficherPourcentages: true }))
    expect(screen.queryByRole('timer')).toBeNull()
    // Maquette E5 (figure 34) : nombre d'étudiants qui ont trouvé, bonne réponse marquée d'une coche, lien sans QR code.
    expect(screen.getByText('7 étudiants sur 10 ont trouvé')).toBeVisible()
    expect(screen.getByText('LDAP').closest('li')).toHaveTextContent('Bonne réponse')
    expect(screen.getByText('SMTP').closest('li')).not.toHaveTextContent('Bonne réponse')
    expect(screen.getByRole('img', { name: /^Réponses A : 7, 70\s%$/ })).toBeVisible()
    expect(screen.getByText('http://localhost:5173/rejoindre/code-acces')).toBeVisible()
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull()


    await userEvent.click(screen.getByRole('button', { name: 'Question suivante' }))
    expect(await screen.findByText('Question 2 sur 2')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Terminer' })).toBeDisabled()

    await stomp.recevoir('etat', { etat: 'CLOTUREE', position: 2, idQuestion: null, echeance: null })
    expect(screen.getByText(/La séance est terminée/)).toBeVisible()
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull()
    expect(stomp.deconnecter).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: "Retour à l'éditeur" }))
    expect(onQuitter).toHaveBeenCalledOnce()
  })

  it('passage automatique : la question suivante arrive sans action', async () => {
    const { stomp } = await afficher(() => reponseJson(etatQuestionOuverteJson()))
    await stomp.recevoir('question', questionJson({ idQuestion: 13, position: 2, type: 'REPONSE_LIBRE', enonce: 'Libre ?' }))
    expect(screen.getByRole('heading', { name: 'Libre ?' })).toBeVisible()
  })

  // Messages réels du back (docs/API.md du back §4) : l'écran ne porte que ses réglages, les lignes arrivent par
  // `…/classement`.
  const ecranClassement = {
    idQuestion: 12, position: 1, type: 'CLASSEMENT', rang: 2, delaiApresClotureSec: 5, parametres: { nbLignes: 2 },
  }
  const classementJson = {
    titre: 'Quiz réseaux', position: 1, cumule: false, nombreParticipants: 9,
    lignes: [
      { rang: 1, pseudonyme: 'Renard', scoreTotal: 1800, evolution: 1 },
      { rang: 2, pseudonyme: 'Hibou', scoreTotal: 1500, evolution: -2 },
      { rang: 3, pseudonyme: 'Loutre', scoreTotal: 900, evolution: 0 },
    ],
  }

  it('écrans intermédiaires (UC14) : classement après la clôture, avec l\'évolution, décompte du passage automatique', async () => {
    const { stomp } = await afficher(() => reponseJson(etatQuestionOuverteJson()))
    await stomp.recevoir('classement', classementJson)
    // Question encore ouverte : rien n'est affiché.
    await stomp.recevoir('ecran', ecranClassement)
    expect(screen.queryByRole('heading', { name: 'Classement' })).toBeNull()

    await stomp.recevoir('correction', correctionJson())
    await stomp.recevoir('etat', { etat: 'EN_COURS', position: 1, idQuestion: 12, echeance: null, prochainPassage: new Date(Date.now() + 9_500).toISOString() })
    expect(screen.getByRole('heading', { name: 'Classement' })).toBeVisible()
    const lignes = screen.getAllByRole('listitem')
    expect(lignes).toHaveLength(2) // nbLignes réglé par l'enseignant
    expect(lignes[0]).toHaveTextContent(/^1Renard1\s800 1$/)
    expect(within(lignes[0]).getByLabelText('1 place gagnée')).toBeVisible()
    expect(within(lignes[1]).getByLabelText('2 places perdues')).toHaveTextContent('2')
    expect(screen.getByText('9 participants')).toBeVisible()
    expect(screen.getByRole('timer')).toHaveTextContent(/Question suivante dans (9|10) s/)

    // Écran de rang inférieur arrivé en retard : ignoré ; question suivante : écrans et décompte effacés.
    await stomp.recevoir('ecran', { ...ecranClassement, type: 'BONNE_REPONSE', rang: 1, parametres: {} })
    expect(screen.getByRole('heading', { name: 'Classement' })).toBeVisible()
    await stomp.recevoir('question', questionJson({ idQuestion: 13, position: 2 }))
    expect(screen.queryByRole('heading', { name: 'Classement' })).toBeNull()
    expect(screen.queryByText(/Question suivante dans/)).toBeNull()
  })

  it('écran « Classement » sans …/classement : classement relu par GET /api/sessions/{id}/classement', async () => {
    const { stomp, requetes } = await afficher((r) => reponseJson(r === 'GET /api/sessions/7/classement'
      ? classementJson
      : etatQuestionOuverteJson()))
    await stomp.recevoir('correction', correctionJson())
    await stomp.recevoir('ecran', ecranClassement)
    expect(await screen.findByText('Hibou')).toBeVisible()
    expect(requetes).toContain('GET /api/sessions/7/classement')
  })

  it('clore la question affiche la correction renvoyée', async () => {
    const { requetes, stomp } = await afficher((r) => reponseJson(r.startsWith('POST')
      ? etatQuestionOuverteJson({ questionOuverte: false, tempsRestantMs: undefined, correction: correctionJson() })
      : etatQuestionOuverteJson()))
    // L'écran peut arriver par STOMP avant la réponse de la commande : il est gardé.
    await stomp.recevoir('ecran', ecranJson('BONNE_REPONSE', 1))
    expect(screen.queryByText(/ont trouvé/)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Clore maintenant' }))
    expect(await screen.findByText('7 étudiants sur 10 ont trouvé')).toBeVisible()
    expect(requetes).toContain('POST /api/sessions/7/questions/courante/cloture')
  })

  it('plusieurs bonnes propositions : pas de nombre d\'étudiants qui ont trouvé (il serait faux)', async () => {
    await afficher(() => reponseJson(etatQuestionOuverteJson({
      questionOuverte: false, tempsRestantMs: undefined, correction: correctionJson({ bonnesPropositions: [41, 42] }),
    })))
    expect((await screen.findAllByText('Bonne réponse')).length).toBeGreaterThan(1)
    expect(screen.queryByText(/ont trouvé/)).toBeNull()
    expect(screen.getAllByText('Bonne réponse').length).toBeGreaterThan(0)
  })

  it('clore le quiz demande confirmation', async () => {
    const { requetes } = await afficher((r) => reponseJson(r.startsWith('POST')
      ? etatJson({ statut: 'CLOTUREE', lienAcces: undefined, qrCode: undefined })
      : etatJson()))
    await userEvent.click(screen.getByRole('button', { name: 'Clore le quiz' }))
    expect(requetes).not.toContain('POST /api/sessions/7/cloture')
    await userEvent.click(screen.getByRole('button', { name: 'Terminer la séance' }))
    expect(await screen.findByText(/La séance est terminée/)).toBeVisible()
  })

  it('une clôture déjà faite par le serveur ne montre pas d\'erreur, une vraie erreur oui', async () => {
    let erreur = erreurJson(409, "Aucune question n'est ouverte.", 'AUCUNE_QUESTION_OUVERTE')
    await afficher((r) => (r.startsWith('POST') ? erreur : reponseJson(etatQuestionOuverteJson())))
    await userEvent.click(screen.getByRole('button', { name: 'Clore maintenant' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clore maintenant' })).toBeEnabled())
    expect(screen.queryByRole('alert')).toBeNull()
    erreur = erreurJson(500, 'Une erreur est survenue. Réessayez dans un instant.')
    await userEvent.click(screen.getByRole('button', { name: 'Clore maintenant' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Référence : req-1')
  })

  it('relit l\'état à la reconnexion, et par REST pendant la coupure', async () => {
    let connectes = 1
    const { requetes, stomp } = await afficher(() => reponseJson(etatJson({ connectes })))
    const avant = requetes.length
    connectes = 2
    await stomp.couper()
    expect(await screen.findByText('2')).toBeVisible()
    connectes = 3
    await waitFor(() => expect(screen.getByText('3')).toBeVisible(), { timeout: 3000 })
    await stomp.connecter(true)
    expect(requetes.length).toBeGreaterThan(avant + 2)
  })

  it('serveur injoignable puis revenu : bandeau, puis reprise', async () => {
    let panne = true
    await afficher(() => {
      if (panne) throw new TypeError('Failed to fetch')
      return reponseJson(etatJson())
    }, false)
    expect(await screen.findByText('Connexion perdue, reconnexion en cours…')).toBeVisible()
    panne = false
    expect(await screen.findByText('Quiz du chapitre 3', {}, { timeout: 3000 })).toBeVisible()
    expect(screen.queryByText(/Connexion perdue/)).toBeNull()
  })

  it('séance inexistante : message, sans insister', async () => {
    const { requetes } = await afficher(
      () => erreurJson(404, "Cette séance n'existe pas ou a été supprimée.", 'SEANCE_INTROUVABLE'), false)
    expect(await screen.findByRole('alert')).toHaveTextContent("Cette séance n'existe pas ou a été supprimée.")
    expect(requetes).toHaveLength(1)
  })

  it('401 : retour à la connexion', async () => {
    const { onNonConnecte } = await afficher(() => erreurJson(401, 'Vous devez être connecté.'), false)
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })

  it('rattrape une clôture dont le message STOMP est perdu', async () => {
    let close = false
    await afficher(() => reponseJson(close
      ? etatQuestionOuverteJson({ questionOuverte: false, tempsRestantMs: undefined, correction: correctionJson() })
      : etatQuestionOuverteJson({ tempsRestantMs: 100 })))
    close = true
    expect(await screen.findByText('7 étudiants sur 10 ont trouvé', {}, { timeout: 3000 })).toBeVisible()
  })
})

describe('E5 : seulement les écrans choisis « Après la question » (UC14, QUIZZARD-178 et 173)', () => {
  const clore = async (deroule: object) => {
    const rendu = await afficher(() => reponseJson(etatQuestionOuverteJson()), true, deroule)
    await rendu.stomp.recevoir('correction', correctionJson())
    return rendu
  }
  const nombreA = () => screen.queryByRole('img', { name: /^Réponses A/ })
  const bonneReponse = () => screen.queryByText('7 étudiants sur 10 ont trouvé')

  it('aucun écran choisi : ni bonne réponse ni nombres, « Question suivante » tout de suite', async () => {
    await clore(derouleJson([]))
    expect(screen.getByRole('heading', { name: /annuaire/ })).toBeVisible()
    expect(screen.getByText('LDAP')).toBeVisible()
    expect(bonneReponse()).toBeNull()
    expect(screen.queryByText('Bonne réponse')).toBeNull()
    expect(nombreA()).toBeNull()
    expect(screen.getByRole('button', { name: 'Question suivante' })).toBeEnabled()
  })

  it('« Bonne réponse » seule : pas de nombre par proposition', async () => {
    const { stomp } = await clore(derouleJson([{ typeEcran: 'BONNE_REPONSE', rang: 1, delaiApresClotureSec: 0 }]))
    await stomp.recevoir('ecran', ecranJson('BONNE_REPONSE', 1))
    expect(bonneReponse()).toBeVisible()
    expect(nombreA()).toBeNull()
  })

  it('« Répartition » seule : nombres et pourcentages, sans la bonne réponse', async () => {
    const { stomp } = await clore(derouleJson([{ typeEcran: 'REPARTITION', rang: 1, delaiApresClotureSec: 0 }]))
    await stomp.recevoir('ecran', ecranJson('REPARTITION', 1, { afficherPourcentages: true }))
    expect(nombreA()).toHaveTextContent(/^770\s%$/)
    expect(screen.getByRole('img', { name: /^Réponses B/ })).toHaveTextContent(/^330\s%$/)
    expect(bonneReponse()).toBeNull()
    expect(screen.queryByText('Bonne réponse')).toBeNull()
  })

  it('pourcentages désactivés : seulement les nombres', async () => {
    const { stomp } = await clore(derouleJson())
    await stomp.recevoir('ecran', ecranJson('REPARTITION', 1, { afficherPourcentages: false }))
    expect(nombreA()).toHaveTextContent(/^7$/)
    expect(nombreA()).toHaveAccessibleName('Réponses A : 7')
  })

  it('ordre choisi : la répartition d\'abord, puis la bonne réponse s\'ajoute', async () => {
    const { stomp } = await clore(derouleJson([
      { typeEcran: 'REPARTITION', rang: 1, delaiApresClotureSec: 0 }, { typeEcran: 'BONNE_REPONSE', rang: 2, delaiApresClotureSec: 3 },
    ]))
    await stomp.recevoir('ecran', ecranJson('REPARTITION', 1))
    expect(nombreA()).toBeVisible()
    expect(bonneReponse()).toBeNull()
    await stomp.recevoir('ecran', ecranJson('BONNE_REPONSE', 2))
    expect(nombreA()).toBeVisible()
    expect(bonneReponse()).toBeVisible()
  })

  it('page rechargée une fois la question close : le dernier écran prévu, et ceux d\'avant', async () => {
    const close = etatQuestionOuverteJson({ questionOuverte: false, tempsRestantMs: undefined, correction: correctionJson() })
    await afficher(() => reponseJson(close))
    expect(await screen.findByText('7 étudiants sur 10 ont trouvé')).toBeVisible()
    expect(nombreA()).toBeVisible()
  })

  it('page rechargée, seul « Répartition » choisi : la bonne réponse reste cachée', async () => {
    const close = etatQuestionOuverteJson({ questionOuverte: false, tempsRestantMs: undefined, correction: correctionJson() })
    await afficher(() => reponseJson(close), true, derouleJson([{ typeEcran: 'REPARTITION', rang: 1, delaiApresClotureSec: 0 }]))
    expect(await screen.findByRole('img', { name: /^Réponses A : 7/ })).toBeVisible()
    expect(bonneReponse()).toBeNull()
  })
})

describe('E5 : images projetées (QUIZZARD-148)', () => {
  it('image de la question et d\'une proposition, lues sur la route publique de la séance, place réservée', async () => {
    await afficher(() => reponseJson(etatQuestionOuverteJson({
      question: questionJson({
        image: { largeur: 1200, hauteur: 800 },
        propositions: [{ idProposition: 41, libelle: '', image: { largeur: 600, hauteur: 400 } }, { idProposition: 42, libelle: 'SMTP' }],
      }),
    })))
    const question = await screen.findByRole('img', { name: 'Image de la question' })
    expect(question.getAttribute('src')).toMatch(/\/api\/public\/sessions\/code-acces\/questions\/12\/image$/)
    expect(question.parentElement).toHaveStyle({ aspectRatio: '1200 / 800' })
    expect(screen.getByRole('img', { name: 'Image de la réponse A' }).getAttribute('src'))
      .toMatch(/\/questions\/12\/propositions\/41\/image$/)
  })

  it('correction des points à relier : les `id` de la correction retrouvent les éléments et leurs images', async () => {
    const relier = questionJson({
      type: 'POINTS_A_RELIER', propositions: undefined,
      elementsGauche: [{ id: 1, libelle: '', image: { largeur: 300, hauteur: 300 } }, { id: 2, libelle: 'SMTP' }],
      elementsDroite: [{ id: 1, libelle: '25' }, { id: 2, libelle: '389' }],
    })
    await afficher(() => reponseJson(etatQuestionOuverteJson({
      question: relier,
      questionOuverte: false,
      tempsRestantMs: undefined,
      correction: correctionJson({
        type: 'POINTS_A_RELIER', bonnesPropositions: [], repartition: [],
        paires: [{ gauche: 1, droite: 2, libelleGauche: '', libelleDroite: '389' }, { gauche: 2, droite: 1, libelleGauche: 'SMTP', libelleDroite: '25' }],
      }),
    })))
    const ligne = (await screen.findByText('✓ Bonne réponse')).closest('div')!
    expect(ligne).toHaveTextContent('→ 389')
    expect(ligne).toHaveTextContent('SMTP → 25')
    const image = screen.getByRole('img', { name: 'Image de l\'élément 1 à gauche' })
    expect(image.getAttribute('src')).toMatch(/\/elements-gauche\/1\/image$/)
  })
})
