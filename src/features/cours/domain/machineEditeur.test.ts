// Reducer de l'éditeur : plan UC3, §6, D11, D12 et D15.
import { describe, expect, it } from 'vitest'
import type { Cours, PageClassementInseree, PageQuizInseree } from './cours.ts'
import {
  ETAT_INITIAL, emplacementsActifs, insertionPossible, pageInsereeSelectionnee, reduireEditeur,
} from './machineEditeur.ts'
import type { ActionEditeur, EtatEditeur } from './machineEditeur.ts'

const cours = (archive = false): Cours => ({
  idCours: 7,
  titre: 'Réseaux',
  archive,
  version: { idVersion: 3, numero: 2, nbPages: 12 },
})

const CHARGE: ActionEditeur = {
  type: 'CHARGE',
  cours: cours(),
  nbPages: 12,
  pages: [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }],
  quiz: [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
}

const EMPLACEMENT = { numeroPage: 4, ordre: 0 }

const REPONSE: PageQuizInseree = {
  idPage: 2,
  idQuiz: 42,
  titreQuiz: 'Quiz 3',
  quizCree: true,
  idQuestion: 90,
  numeroPage: 4,
  ordre: 0,
  pages: [
    { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' },
    { idPage: 2, numeroPage: 4, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' },
  ],
}

const REPONSE_CLASSEMENT: PageClassementInseree = {
  idPage: 3,
  idClassement: 5,
  nomClassement: 'Classement du semestre',
  numeroPage: 4,
  ordre: 0,
  pages: [
    { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' },
    { idPage: 3, numeroPage: 4, ordre: 0, type: 'CLASSEMENT', titreQuiz: null, idClassement: 5, nomClassement: 'Classement du semestre' },
  ],
}

const suite = (...actions: ActionEditeur[]): EtatEditeur => actions.reduce(reduireEditeur, ETAT_INITIAL)

const pret = () => suite(CHARGE)
const choix = () => suite(CHARGE, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })
const envoi = (idQuiz: number | null = 40) => suite(CHARGE, { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz })
const envoiClassement = (idClassement = 5) => reduireEditeur(choix(), { type: 'CONFIRMER_CLASSEMENT', idClassement })
const PAGE_QUIZ = { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' } as const
const quizChoisi = () => suite(CHARGE, { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } })
const confirmationRetrait = () => reduireEditeur(quizChoisi(), { type: 'DEMANDER_RETRAIT' })
const retrait = () => reduireEditeur(confirmationRetrait(), { type: 'CONFIRMER_RETRAIT' })
const choixDeplacement = () => reduireEditeur(quizChoisi(), { type: 'DEMANDER_DEPLACEMENT' })
const deplacement = () => reduireEditeur(choixDeplacement(), { type: 'DEPLACER', emplacement: EMPLACEMENT })

// Page de quiz dont le back donne la question (QUIZZARD-143).
const PAGE_QUESTION = { ...PAGE_QUIZ, idQuiz: 40, idQuestion: 70 } as const
const CHARGE_QUESTION: ActionEditeur = { ...CHARGE, pages: [PAGE_QUESTION] } as ActionEditeur
const questionChoisie = () =>
  suite(CHARGE_QUESTION, { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } })
const confirmationSuppression = () => reduireEditeur(questionChoisie(), { type: 'DEMANDER_SUPPRESSION' })
const suppression = () => reduireEditeur(confirmationSuppression(), { type: 'CONFIRMER_SUPPRESSION' })

function enPret(etat: EtatEditeur) {
  if (etat.nom !== 'PRET') throw new Error(`état PRET attendu, obtenu ${etat.nom}`)
  return etat
}

describe('chargement', () => {
  it('CHARGEMENT ──CHARGE──▶ PRET, page 1 du PDF sélectionnée, aucune insertion', () => {
    const etat = enPret(pret())
    expect(etat.selection).toEqual({ genre: 'PAGE_PDF', numeroPage: 1 })
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    expect(etat.erreur).toBeNull()
    expect(etat.bloquee).toBe(false)
    expect(etat.pages).toEqual([{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }])
  })

  it('cours archivé : LECTURE_SEULE, aucune insertion possible', () => {
    const etat = suite({ ...CHARGE, cours: cours(true) } as ActionEditeur)
    expect(etat.nom).toBe('LECTURE_SEULE')
    expect(insertionPossible(etat)).toBe(false)
    expect(reduireEditeur(etat, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })).toBe(etat)
  })

  it('LECTURE_SEULE : sélection possible, « Recharger » → CHARGEMENT', () => {
    const etat = suite({ ...CHARGE, cours: cours(true) } as ActionEditeur)
    const selection = { genre: 'PAGE_PDF', numeroPage: 3 } as const
    expect(reduireEditeur(etat, { type: 'SELECTIONNER', selection })).toMatchObject({ nom: 'LECTURE_SEULE', selection })
    expect(reduireEditeur(etat, { type: 'RECHARGER' })).toEqual(ETAT_INITIAL)
  })

  it('401 → CONNEXION', () => {
    expect(suite({ type: 'ECHEC_CHARGEMENT', erreur: { statut: 401, error: null } })).toEqual({ nom: 'CONNEXION' })
  })

  it('autre échec ou réseau → ERREUR_CHARGEMENT avec « Recharger »', () => {
    const etat = suite({ type: 'ECHEC_CHARGEMENT', erreur: { statut: 404, error: null } })
    expect(etat).toMatchObject({ nom: 'ERREUR_CHARGEMENT', erreur: { message: 'Cours introuvable.', action: 'RECHARGER' } })
    expect(suite({ type: 'ECHEC_CHARGEMENT', erreur: null }).nom).toBe('ERREUR_CHARGEMENT')
  })

  it('ERREUR_CHARGEMENT | PRET ──RECHARGER──▶ CHARGEMENT', () => {
    expect(suite({ type: 'ECHEC_CHARGEMENT', erreur: null }, { type: 'RECHARGER' })).toEqual(ETAT_INITIAL)
    expect(reduireEditeur(pret(), { type: 'RECHARGER' })).toEqual(ETAT_INITIAL)
  })

  it('CHARGE et ECHEC_CHARGEMENT ignorés hors CHARGEMENT', () => {
    const etat = pret()
    expect(reduireEditeur(etat, CHARGE)).toBe(etat)
    expect(reduireEditeur(etat, { type: 'ECHEC_CHARGEMENT', erreur: null })).toBe(etat)
  })

  it('CONNEXION : état final', () => {
    const etat = suite({ type: 'ECHEC_CHARGEMENT', erreur: { statut: 401, error: null } })
    expect(reduireEditeur(etat, { type: 'RECHARGER' })).toBe(etat)
  })
})

describe('insertion', () => {
  it('AUCUNE ──SELECTIONNER──▶ AUCUNE, sélection changée', () => {
    const selection = { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: null } as const
    expect(reduireEditeur(pret(), { type: 'SELECTIONNER', selection })).toMatchObject({
      selection,
      insertion: { nom: 'AUCUNE' },
    })
  })

  it('AUCUNE ──OUVRIR_CHOIX──▶ CHOIX_CLASSEMENT', () => {
    expect(enPret(choix()).insertion).toEqual({ nom: 'CHOIX_CLASSEMENT', emplacement: EMPLACEMENT, idClassementPropose: null })
    expect(insertionPossible(choix())).toBe(false)
  })

  it('CHOIX_CLASSEMENT ──ANNULER_CHOIX──▶ AUCUNE', () => {
    expect(enPret(reduireEditeur(choix(), { type: 'ANNULER_CHOIX' })).insertion).toEqual({ nom: 'AUCUNE' })
  })

  it('AUCUNE ──INSERER_QUESTION──▶ ENVOI sans dialogue, message effacé ; null = nouveau quiz (QUIZZARD-228)', () => {
    const avecErreur = reduireEditeur(envoi(), { type: 'INSERTION_REFUSEE', erreur: { statut: 409, code: 'QUIZ_EN_SEANCE', error: null } })
    const relance = reduireEditeur(avecErreur, { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: null })
    expect(enPret(relance).insertion).toEqual({ nom: 'ENVOI', emplacement: EMPLACEMENT, contenu: { genre: 'QUIZ', idQuiz: null } })
    expect(enPret(relance).erreur).toBeNull()
  })

  it('ENVOI : une seule insertion à la fois (OUVRIR_CHOIX, INSERER_QUESTION, RECHARGER, SELECTIONNER ignorés)', () => {
    const etat = envoi()
    expect(insertionPossible(etat)).toBe(false)
    const ignorees: ActionEditeur[] = [
      { type: 'OUVRIR_CHOIX', emplacement: { numeroPage: 0, ordre: 0 } },
      { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: 41 },
      { type: 'ANNULER_CHOIX' },
      { type: 'RECHARGER' },
      { type: 'SELECTIONNER', selection: { genre: 'PAGE_PDF', numeroPage: 2 } },
    ]
    for (const action of ignorees) expect(reduireEditeur(etat, action)).toBe(etat)
  })

  it('ENVOI ──201──▶ AUCUNE : pages de la réponse, quiz créé ajouté, nouvelle page sélectionnée', () => {
    const etat = enPret(reduireEditeur(envoi(null), { type: 'INSERTION_REUSSIE', reponse: REPONSE }))
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    expect(etat.pages).toBe(REPONSE.pages)
    expect(etat.quiz).toEqual([
      { idQuiz: 40, titre: 'Quiz 1' },
      { idQuiz: 41, titre: 'Quiz 2' },
      { idQuiz: 42, titre: 'Quiz 3' },
    ])
    expect(etat.selection).toEqual({ genre: 'PAGE_INSEREE', idPage: 2, titreQuiz: 'Quiz 3' })
  })

  it('201 avec un quiz existant : liste des quiz inchangée', () => {
    const reponse = { ...REPONSE, idQuiz: 41, titreQuiz: 'Quiz 2', quizCree: false }
    const etat = reduireEditeur(envoi(41), { type: 'INSERTION_REUSSIE', reponse })
    expect(enPret(etat).quiz).toHaveLength(2)
  })

  it('ENVOI ──401──▶ CONNEXION', () => {
    expect(reduireEditeur(envoi(), { type: 'INSERTION_REFUSEE', erreur: { statut: 401, error: null } })).toEqual({
      nom: 'CONNEXION',
    })
  })

  it.each(['VERSION_PERIMEE', 'EMPLACEMENT_INVALIDE'])('ENVOI ──%s──▶ AUCUNE + « Recharger », insertion bloquée', (code) => {
    const statut = code === 'VERSION_PERIMEE' ? 409 : 422
    const etat = enPret(reduireEditeur(envoi(), { type: 'INSERTION_REFUSEE', erreur: { statut, code, error: null } }))
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    expect(etat.erreur?.action).toBe('RECHARGER')
    expect(etat.bloquee).toBe(true)
    expect(reduireEditeur(etat, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: 40 })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'RECHARGER' })).toEqual(ETAT_INITIAL)
  })

  it('ENVOI ──autre erreur──▶ AUCUNE + message, boutons réactivés', () => {
    const etat = enPret(reduireEditeur(envoi(), {
      type: 'INSERTION_REFUSEE',
      erreur: { statut: 409, code: 'QUIZ_EN_SEANCE', error: null },
    }))
    expect(etat.erreur?.message).toBe('Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(etat.bloquee).toBe(false)
    expect(insertionPossible(etat)).toBe(true)
  })

  it('ENVOI ──panne réseau──▶ AUCUNE + message provisoire et « Recharger », boutons réactivés', () => {
    const avant = envoi()
    const etat = enPret(reduireEditeur(avant, { type: 'ECHEC_RESEAU_INSERTION', pages: null }))
    expect(etat.erreur).toMatchObject({ message: 'L\'insertion a échoué, réessayez.', action: 'RECHARGER' })
    expect(insertionPossible(etat)).toBe(true)
    expect(etat.pages).toBe(enPret(avant).pages)
  })

  it('ENVOI ──panne réseau, pages relues──▶ liste remplacée par les pages relues', () => {
    const pages = [{ idPage: 77, numeroPage: 4, ordre: 0, type: 'QUIZ' as const, titreQuiz: 'Quiz 1' }]
    const etat = enPret(reduireEditeur(envoi(), { type: 'ECHEC_RESEAU_INSERTION', pages }))
    expect(etat.pages).toBe(pages)
    expect(etat.erreur).toMatchObject({ action: 'RECHARGER' })
  })

  it('réponses d\'insertion ignorées hors ENVOI', () => {
    const etat = pret()
    expect(reduireEditeur(etat, { type: 'INSERTION_REUSSIE', reponse: REPONSE })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'INSERTION_REFUSEE', erreur: { statut: 500, error: null } })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'ECHEC_RESEAU_INSERTION', pages: [] })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'ANNULER_CHOIX' })).toBe(etat)
    expect(reduireEditeur(etat, { type: 'CONFIRMER_CLASSEMENT', idClassement: 5 })).toBe(etat)
  })

  it('CHOIX_CLASSEMENT : SELECTIONNER ignoré (dialogue ouvert)', () => {
    const etat = choix()
    expect(reduireEditeur(etat, { type: 'SELECTIONNER', selection: { genre: 'PAGE_PDF', numeroPage: 2 } })).toBe(etat)
  })
})

describe('GLISSER : page déposée ailleurs (QUIZZARD-185)', () => {
  const page = { idPage: 77, numeroPage: 1, ordre: 0, type: 'QUIZ' as const, titreQuiz: 'Quiz 1' }
  const glisser: ActionEditeur = { type: 'GLISSER', page, emplacement: EMPLACEMENT }

  it('AUCUNE ──GLISSER──▶ DEPLACEMENT, page sélectionnée, puis pages de la réponse', () => {
    const etat = enPret(reduireEditeur(pret(), glisser))
    expect(etat.insertion).toEqual({ nom: 'DEPLACEMENT', page, emplacement: EMPLACEMENT })
    expect(etat.selection).toEqual({ genre: 'PAGE_INSEREE', idPage: 77, titreQuiz: 'Quiz 1' })
    const pages = [{ ...page, numeroPage: 4 }]
    expect(enPret(reduireEditeur(etat, { type: 'DEPLACEMENT_REUSSI', pages }))).toMatchObject({ pages, insertion: { nom: 'AUCUNE' } })
  })

  it('ignoré pendant une autre opération', () => {
    expect(reduireEditeur(choix(), glisser)).toEqual(choix())
    const etat = envoi()
    expect(reduireEditeur(etat, glisser)).toBe(etat)
  })
})

describe('aucune autre transition que celles du §6 (B6)', () => {
  const SELECTION = { genre: 'PAGE_PDF', numeroPage: 2 } as const
  const ACTIONS: ActionEditeur[] = [
    CHARGE,
    { type: 'ECHEC_CHARGEMENT', erreur: null },
    { type: 'RECHARGER' },
    { type: 'SELECTIONNER', selection: SELECTION },
    { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
    { type: 'ANNULER_CHOIX' },
    { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: 40 },
    { type: 'CONFIRMER_CLASSEMENT', idClassement: 5 },
    { type: 'INSERTION_REUSSIE', reponse: REPONSE },
    { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse: REPONSE_CLASSEMENT },
    { type: 'SESSION_EXPIREE' },
    { type: 'INSERTION_REFUSEE', erreur: { statut: 500, error: null } },
    { type: 'ECHEC_RESEAU_INSERTION', pages: null },
    { type: 'DEMANDER_RETRAIT' },
    { type: 'CONFIRMER_RETRAIT' },
    { type: 'RETRAIT_REUSSI', pages: [] },
    { type: 'DEMANDER_DEPLACEMENT' },
    { type: 'DEPLACER', emplacement: EMPLACEMENT },
    { type: 'DEPLACEMENT_REUSSI', pages: [] },
    { type: 'MODIFICATION_REFUSEE', erreur: { statut: 500, error: null } },
    { type: 'ECHEC_RESEAU_MODIFICATION', pages: null },
    { type: 'DEMANDER_SUPPRESSION' },
    { type: 'CONFIRMER_SUPPRESSION' },
    { type: 'SUPPRESSION_REUSSIE', pages: [] },
  ]
  const bloque = () => reduireEditeur(envoi(), {
    type: 'INSERTION_REFUSEE',
    erreur: { statut: 409, code: 'VERSION_PERIMEE', error: null },
  })

  // Pour chaque état, les seules actions qui le changent (plan §6) ; toutes les autres doivent rendre le même objet.
  const ETATS: [string, () => EtatEditeur, string[]][] = [
    ['CHARGEMENT', () => ETAT_INITIAL, ['CHARGE', 'ECHEC_CHARGEMENT']],
    ['ERREUR_CHARGEMENT', () => suite({ type: 'ECHEC_CHARGEMENT', erreur: null }), ['RECHARGER']],
    ['CONNEXION', () => suite({ type: 'ECHEC_CHARGEMENT', erreur: { statut: 401, error: null } }), []],
    ['LECTURE_SEULE', () => suite({ ...CHARGE, cours: cours(true) } as ActionEditeur), ['RECHARGER', 'SELECTIONNER']],
    ['PRET / AUCUNE', pret, ['RECHARGER', 'SELECTIONNER', 'INSERER_QUESTION', 'OUVRIR_CHOIX']],
    ['PRET / AUCUNE, insertion bloquée', bloque, ['RECHARGER', 'SELECTIONNER']],
    ['PRET / CHOIX_CLASSEMENT', choix, ['RECHARGER', 'ANNULER_CHOIX', 'CONFIRMER_CLASSEMENT', 'SESSION_EXPIREE']],
    [
      'PRET / ENVOI',
      () => envoi(),
      ['INSERTION_REUSSIE', 'INSERTION_CLASSEMENT_REUSSIE', 'INSERTION_REFUSEE', 'ECHEC_RESEAU_INSERTION'],
    ],
    [
      'PRET / AUCUNE, page de quiz sélectionnée',
      quizChoisi,
      ['RECHARGER', 'SELECTIONNER', 'INSERER_QUESTION', 'OUVRIR_CHOIX', 'DEMANDER_RETRAIT', 'DEMANDER_DEPLACEMENT'],
    ],
    ['PRET / CONFIRMATION_RETRAIT', confirmationRetrait, ['RECHARGER', 'ANNULER_CHOIX', 'CONFIRMER_RETRAIT']],
    ['PRET / RETRAIT', retrait, ['RETRAIT_REUSSI', 'MODIFICATION_REFUSEE', 'ECHEC_RESEAU_MODIFICATION']],
    ['PRET / CHOIX_DEPLACEMENT', choixDeplacement, ['RECHARGER', 'ANNULER_CHOIX', 'DEPLACER']],
    ['PRET / DEPLACEMENT', deplacement, ['DEPLACEMENT_REUSSI', 'MODIFICATION_REFUSEE', 'ECHEC_RESEAU_MODIFICATION']],
    [
      'PRET / AUCUNE, page de quiz avec sa question sélectionnée',
      questionChoisie,
      [
        'RECHARGER', 'SELECTIONNER', 'INSERER_QUESTION', 'OUVRIR_CHOIX', 'DEMANDER_RETRAIT', 'DEMANDER_DEPLACEMENT',
        'DEMANDER_SUPPRESSION',
      ],
    ],
    ['PRET / CONFIRMATION_SUPPRESSION', confirmationSuppression, ['RECHARGER', 'ANNULER_CHOIX', 'CONFIRMER_SUPPRESSION']],
    ['PRET / SUPPRESSION', suppression, ['SUPPRESSION_REUSSIE', 'MODIFICATION_REFUSEE', 'ECHEC_RESEAU_MODIFICATION']],
  ]

  it.each(ETATS)('%s : seules les actions prévues changent l\'état', (_nom, etat, prevues) => {
    for (const action of ACTIONS) {
      const avant = etat()
      const apres = reduireEditeur(avant, action)
      if (prevues.includes(action.type)) expect(apres, action.type).not.toBe(avant)
      else expect(apres, action.type).toBe(avant)
    }
  })
})

describe('retrait d\'une page de quiz', () => {
  it('« Retirer » seulement sur une page de quiz sélectionnée : page du PDF → état inchangé', () => {
    const etat = pret()
    expect(reduireEditeur(etat, { type: 'DEMANDER_RETRAIT' })).toBe(etat)
    expect(enPret(confirmationRetrait()).insertion).toEqual({ nom: 'CONFIRMATION_RETRAIT', page: PAGE_QUIZ })
  })

  it('confirmé → RETRAIT, boutons désactivés ; 204 → pages relues, page du PDF qui précédait sélectionnée', () => {
    expect(insertionPossible(retrait())).toBe(false)
    const etat = enPret(reduireEditeur(retrait(), { type: 'RETRAIT_REUSSI', pages: [] }))
    expect(etat).toMatchObject({ insertion: { nom: 'AUCUNE' }, pages: [], erreur: null })
    expect(etat.selection).toEqual({ genre: 'PAGE_PDF', numeroPage: 2 })
  })

  it('204 mais relecture échouée : page ôtée, message de chargement et « Recharger »', () => {
    const etat = enPret(reduireEditeur(retrait(), { type: 'RETRAIT_REUSSI', pages: null }))
    expect(etat.pages).toEqual([])
    expect(etat.erreur).toMatchObject({ message: 'Impossible de charger l\'éditeur.', action: 'RECHARGER' })
  })

  it('refus VERSION_PERIMEE : message de l\'UC3, bloqué ; 401 : CONNEXION', () => {
    const refus = (statut: number, code?: string) =>
      reduireEditeur(retrait(), { type: 'MODIFICATION_REFUSEE', erreur: { statut, code, error: null } })
    expect(enPret(refus(409, 'VERSION_PERIMEE'))).toMatchObject({
      insertion: { nom: 'AUCUNE' },
      bloquee: true,
      erreur: { message: 'Une nouvelle version du cours a été importée : rechargez l\'éditeur.' },
    })
    expect(refus(401).nom).toBe('CONNEXION')
  })

  it('« Annuler » → AUCUNE, page toujours sélectionnée', () => {
    const etat = enPret(reduireEditeur(confirmationRetrait(), { type: 'ANNULER_CHOIX' }))
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    expect(etat.selection).toMatchObject({ genre: 'PAGE_INSEREE', idPage: 1 })
  })
})

describe('déplacement d\'une page de quiz', () => {
  it('CHOIX_DEPLACEMENT : boutons « Insérer une page » actifs, mais pas d\'insertion', () => {
    expect(emplacementsActifs(choixDeplacement())).toBe(true)
    expect(insertionPossible(choixDeplacement())).toBe(false)
    expect(emplacementsActifs(deplacement())).toBe(false)
  })

  it('200 → pages de la réponse, page déplacée toujours sélectionnée', () => {
    const pages = [{ ...PAGE_QUIZ, numeroPage: 4 }]
    const etat = enPret(reduireEditeur(deplacement(), { type: 'DEPLACEMENT_REUSSI', pages }))
    expect(etat).toMatchObject({ insertion: { nom: 'AUCUNE' }, pages, erreur: null })
    expect(etat.selection).toMatchObject({ genre: 'PAGE_INSEREE', idPage: 1 })
  })

  it('panne réseau : pages relues si possible, texte provisoire et « Recharger »', () => {
    const etat = enPret(reduireEditeur(deplacement(), { type: 'ECHEC_RESEAU_MODIFICATION', pages: null }))
    expect(etat.pages).toEqual([PAGE_QUIZ])
    expect(etat.erreur).toMatchObject({ message: 'La modification de la page a échoué, réessayez.', action: 'RECHARGER' })
  })
})

describe('insertion d\'un classement (UC11)', () => {
  it('OUVRIR_CHOIX : aucun classement proposé avant une première insertion', () => {
    expect(enPret(choix()).insertion).toMatchObject({ nom: 'CHOIX_CLASSEMENT', idClassementPropose: null })
  })

  it('CHOIX_CLASSEMENT ──CONFIRMER_CLASSEMENT──▶ ENVOI (contenu = classement), message effacé', () => {
    const etat = enPret(envoiClassement(5))
    expect(etat.insertion).toEqual({ nom: 'ENVOI', emplacement: EMPLACEMENT, contenu: { genre: 'CLASSEMENT', idClassement: 5 } })
    expect(etat.erreur).toBeNull()
    expect(insertionPossible(etat)).toBe(false)
  })

  it('ENVOI : une seule insertion à la fois, aussi pour un classement', () => {
    const etat = envoiClassement()
    for (const action of [
      { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
      { type: 'CONFIRMER_CLASSEMENT', idClassement: 6 },
      { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: 40 },
      { type: 'RECHARGER' },
    ] as ActionEditeur[]) expect(reduireEditeur(etat, action)).toBe(etat)
  })

  it('ENVOI ──201──▶ AUCUNE : pages de la réponse, nouvelle page sélectionnée, classement mémorisé, quiz inchangés', () => {
    const etat = enPret(reduireEditeur(envoiClassement(), { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse: REPONSE_CLASSEMENT }))
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    // Le front ne recalcule jamais les décalages : la liste est celle de la réponse.
    expect(etat.pages).toBe(REPONSE_CLASSEMENT.pages)
    expect(etat.selection).toEqual({ genre: 'PAGE_INSEREE', idPage: 3, titreQuiz: null })
    expect(etat.idDernierClassement).toBe(5)
    expect(etat.quiz).toEqual(enPret(pret()).quiz)
  })

  it('classement présélectionné à l\'ouverture suivante : celui de la dernière insertion', () => {
    const apres = reduireEditeur(envoiClassement(), { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse: REPONSE_CLASSEMENT })
    expect(enPret(reduireEditeur(apres, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })).insertion)
      .toMatchObject({ idClassementPropose: 5 })
  })

  it('refus d\'un classement : CLASSEMENT_INTROUVABLE, message du dossier, boutons réactivés', () => {
    const etat = enPret(reduireEditeur(envoiClassement(), {
      type: 'INSERTION_REFUSEE',
      erreur: { statut: 404, code: 'CLASSEMENT_INTROUVABLE', error: 'texte du back' },
    }))
    expect(etat.insertion).toEqual({ nom: 'AUCUNE' })
    expect(etat.erreur).toMatchObject({ message: 'Classement introuvable.', action: 'AUCUNE' })
    expect(etat.bloquee).toBe(false)
  })

  it('refus 400 d\'un classement : « Certaines valeurs sont invalides. », sans « Recharger » (dossier UC11)', () => {
    const etat = enPret(reduireEditeur(envoiClassement(), {
      type: 'INSERTION_REFUSEE',
      erreur: { statut: 400, code: 'REQUETE_INVALIDE', error: null },
    }))
    expect(etat.erreur).toMatchObject({ message: 'Certaines valeurs sont invalides.', action: 'AUCUNE', bloquer: false })
  })

  it('refus VERSION_PERIMEE d\'un classement : bloquée avec « Recharger », comme pour un quiz', () => {
    const etat = enPret(reduireEditeur(envoiClassement(), {
      type: 'INSERTION_REFUSEE',
      erreur: { statut: 409, code: 'VERSION_PERIMEE', error: null },
    }))
    expect(etat).toMatchObject({ bloquee: true, erreur: { action: 'RECHARGER' } })
  })

  it('401 pendant l\'envoi d\'un classement → CONNEXION', () => {
    expect(reduireEditeur(envoiClassement(), { type: 'INSERTION_REFUSEE', erreur: { statut: 401, error: null } }).nom)
      .toBe('CONNEXION')
  })

  it('panne réseau pendant l\'envoi d\'un classement : pages relues, message avec « Recharger »', () => {
    const etat = enPret(reduireEditeur(envoiClassement(), { type: 'ECHEC_RESEAU_INSERTION', pages: REPONSE_CLASSEMENT.pages }))
    expect(etat.pages).toBe(REPONSE_CLASSEMENT.pages)
    expect(etat.erreur).toMatchObject({ action: 'RECHARGER' })
  })

  it('SESSION_EXPIREE (401 sur la liste des classements) : dialogue ouvert → CONNEXION ; sinon ignoré', () => {
    expect(reduireEditeur(choix(), { type: 'SESSION_EXPIREE' })).toEqual({ nom: 'CONNEXION' })
    const etat = pret()
    expect(reduireEditeur(etat, { type: 'SESSION_EXPIREE' })).toBe(etat)
  })
})

describe('retrait et déplacement d\'une page de classement (UC11, plan D10)', () => {
  const PAGE_CLASSEMENT = REPONSE_CLASSEMENT.pages[1]
  /** Éditeur chargé avec une page de classement, sélectionnée. */
  const classementChoisi = () => suite(
    { ...CHARGE, pages: REPONSE_CLASSEMENT.pages } as ActionEditeur,
    { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 3, titreQuiz: null } },
  )

  it('pageInsereeSelectionnee : page de quiz ou de classement, jamais une page du PDF', () => {
    expect(pageInsereeSelectionnee(enPret(classementChoisi()))).toEqual(PAGE_CLASSEMENT)
    expect(pageInsereeSelectionnee(enPret(quizChoisi()))).toEqual(PAGE_QUIZ)
    expect(pageInsereeSelectionnee(enPret(pret()))).toBeNull()
  })

  it('« Retirer » : confirmation demandée pour une page de classement', () => {
    const etat = enPret(reduireEditeur(classementChoisi(), { type: 'DEMANDER_RETRAIT' }))
    expect(etat.insertion).toEqual({ nom: 'CONFIRMATION_RETRAIT', page: PAGE_CLASSEMENT })
  })

  it('« Déplacer » : choix du nouvel emplacement pour une page de classement', () => {
    const etat = enPret(reduireEditeur(classementChoisi(), { type: 'DEMANDER_DEPLACEMENT' }))
    expect(etat.insertion).toEqual({ nom: 'CHOIX_DEPLACEMENT', page: PAGE_CLASSEMENT })
  })
})

describe('suppression de la question d\'une page de quiz (QUIZZARD-143)', () => {
  it('seulement sur une page de quiz dont la question est connue', () => {
    const sansQuestion = quizChoisi()
    expect(reduireEditeur(sansQuestion, { type: 'DEMANDER_SUPPRESSION' })).toBe(sansQuestion)
    expect(enPret(confirmationSuppression()).insertion).toEqual({ nom: 'CONFIRMATION_SUPPRESSION', page: PAGE_QUESTION })
  })

  it('confirmée → SUPPRESSION, boutons désactivés (un double clic n\'envoie rien de plus)', () => {
    expect(enPret(suppression()).insertion).toEqual({ nom: 'SUPPRESSION', page: PAGE_QUESTION })
    expect(insertionPossible(suppression())).toBe(false)
    const enCours = suppression()
    expect(reduireEditeur(enCours, { type: 'CONFIRMER_SUPPRESSION' })).toBe(enCours)
  })

  it('204 : pages relues (rangs du back), page du PDF qui précédait sélectionnée, quiz toujours listé', () => {
    const etat = enPret(reduireEditeur(suppression(), { type: 'SUPPRESSION_REUSSIE', pages: [] }))
    expect(etat).toMatchObject({ insertion: { nom: 'AUCUNE' }, pages: [], erreur: null })
    expect(etat.selection).toEqual({ genre: 'PAGE_PDF', numeroPage: 2 })
    expect(etat.quiz).toEqual([{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }])
  })

  it('409 QUIZ_EN_SEANCE : message du back (même texte que l\'UC3), page gardée', () => {
    const etat = enPret(reduireEditeur(suppression(), {
      type: 'MODIFICATION_REFUSEE',
      erreur: { statut: 409, code: 'QUIZ_EN_SEANCE', error: 'Ce quiz est en cours de séance : réessayez après sa clôture.' },
    }))
    expect(etat.erreur?.message).toBe('Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(etat.pages).toEqual([PAGE_QUESTION])
    expect(etat.selection).toMatchObject({ genre: 'PAGE_INSEREE', idPage: 1 })
  })

  it('404 QUESTION_INTROUVABLE : message reçu, pages relues, page disparue désélectionnée', () => {
    const error = 'Question introuvable : rechargez l\'éditeur.'
    const etat = enPret(reduireEditeur(suppression(), {
      type: 'MODIFICATION_REFUSEE', erreur: { statut: 404, code: 'QUESTION_INTROUVABLE', error }, pages: [],
    }))
    expect(etat.erreur?.message).toBe(error)
    expect(etat.pages).toEqual([])
    expect(etat.selection).toEqual({ genre: 'PAGE_PDF', numeroPage: 2 })
  })

  it('401 : CONNEXION ; « Annuler » : AUCUNE, page toujours sélectionnée', () => {
    expect(reduireEditeur(suppression(), { type: 'MODIFICATION_REFUSEE', erreur: { statut: 401, error: null } }).nom)
      .toBe('CONNEXION')
    const annule = enPret(reduireEditeur(confirmationSuppression(), { type: 'ANNULER_CHOIX' }))
    expect(annule).toMatchObject({ insertion: { nom: 'AUCUNE' }, selection: { genre: 'PAGE_INSEREE', idPage: 1 } })
  })
})

