// Écran E3 (éléments 1 à 4) : UC3, tableau des éléments de E3 ; plan UC3, D11, D12, D16 ; charte, §1 (couleur jamais
// seule porteuse du sens). L'état vient du reducer du domaine ; faux rendu de pages, aucun PDF.js.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DUREE_POP_IN_MS } from '../../../shared/ui/PopIn.tsx'
import { fauxRendrePage, installerFauxNavigateur } from '../../../test/fauxNavigateur.ts'
import type { Cours, PageQuizInseree } from '../domain/cours.ts'
import { ETAT_INITIAL, reduireEditeur } from '../domain/machineEditeur.ts'
import type { ActionEditeur, EtatEditeur } from '../domain/machineEditeur.ts'
import { EditeurCours } from './EditeurCours.tsx'

const cours = (archive = false): Cours => ({
  idCours: 7,
  titre: 'Réseaux',
  archive,
  version: { idVersion: 3, numero: 2, nbPages: 3 },
})

// PDF de 3 pages, une page de quiz en (2, 0) : 4 éléments affichés, 5 espaces d'insertion.
const CHARGE: ActionEditeur = {
  type: 'CHARGE',
  cours: cours(),
  nbPages: 3,
  pages: [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }],
  quiz: [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
}
const EMPLACEMENT = { numeroPage: 3, ordre: 0 }

const suite = (...actions: ActionEditeur[]): EtatEditeur => actions.reduce(reduireEditeur, ETAT_INITIAL)
const pret = () => suite(CHARGE)
const choix = (charge: ActionEditeur = CHARGE) => suite(charge, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })
const envoi = () => reduireEditeur(choix(), { type: 'CONFIRMER', idQuiz: 40 })

function afficher(etat: EtatEditeur, retour?: ReactNode, autres: Partial<ComponentProps<typeof EditeurCours>> = {}) {
  const props = {
    etat,
    retour,
    rendrePage: fauxRendrePage(),
    onSelectionner: vi.fn(),
    onOuvrirChoix: vi.fn(),
    onAnnulerChoix: vi.fn(),
    onConfirmer: vi.fn(),
    onRecharger: vi.fn(),
    onDemanderRetrait: vi.fn(),
    onConfirmerRetrait: vi.fn(),
    onDemanderDeplacement: vi.fn(),
    onDeplacerVers: vi.fn(),
  }
  const vue = render(<EditeurCours {...props} {...autres} />)
  return { ...props, vue }
}

const boutonsInsertion = () => screen.queryAllByRole('button', { name: /^Insérer un quiz/ })
const liste = () => screen.getByRole('region', { name: 'Pages du cours' })

let observateurs: ReturnType<typeof installerFauxNavigateur>
beforeEach(() => {
  observateurs = installerFauxNavigateur()
})

describe('élément 1 : titre et version', () => {
  it('titre du cours et numéro de version affichés', () => {
    afficher(pret())
    expect(screen.getByText(/Réseaux/)).toBeInTheDocument()
    expect(screen.getByText(/version 2/)).toBeInTheDocument()
  })
})

describe('retour vers l\'écran d\'origine (QUIZZARD-142)', () => {
  const retour = <a href="/cours">← Mes cours</a>

  it('dans l\'en-tête, avant le titre du cours', () => {
    afficher(pret(), retour)
    const entete = screen.getByRole('banner')
    expect(within(entete).getByRole('link', { name: '← Mes cours' })).toBeInTheDocument()
  })

  it('aussi quand le cours ne se charge pas : l\'enseignant n\'est jamais bloqué sur E3', () => {
    afficher(suite({ type: 'ECHEC_CHARGEMENT', erreur: null }), retour)
    expect(screen.getByRole('link', { name: '← Mes cours' })).toBeInTheDocument()
  })

  it('sans lien fourni par l\'assemblage : rien n\'est ajouté', () => {
    afficher(pret())
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('élément 2 : pages du cours', () => {
  it('page de quiz distinguée par une icône et un texte, en plus de la couleur ; page du PDF sans icône', () => {
    afficher(pret())
    const miniatures = within(liste()).getAllByRole('button', { name: /^(?!Insérer)/ })
    expect(miniatures).toHaveLength(4)
    const quiz = miniatures.find((m) => m.textContent?.includes('Page de quiz'))
    expect(quiz).toBeDefined()
    expect(quiz?.querySelector('svg')).not.toBeNull()
    expect(quiz).toHaveClass('miniature-quiz')
    for (const m of miniatures.filter((x) => x !== quiz)) {
      expect(m.querySelector('svg')).toBeNull()
      expect(m).not.toHaveClass('miniature-quiz')
    }
  })

  it('numérotation du dossier : la page de quiz en (2, 0) est la page 3, la page 3 du PDF devient la 4', () => {
    afficher(pret())
    const textes = within(liste()).getAllByRole('button', { name: /^(?!Insérer)/ }).map((m) => m.textContent)
    expect(textes).toEqual(['Page 1', 'Page 2', 'Page de quiz Quiz 1Page 3', 'Page 4'])
  })

  it('clic sur une miniature : onSelectionner avec la page choisie et le titre de son quiz (liste des pages)', async () => {
    const { onSelectionner } = afficher(pret())
    await userEvent.click(within(liste()).getByRole('button', { name: /Page de quiz/ }))
    expect(onSelectionner).toHaveBeenCalledWith({ genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' })
  })

  it('miniature d\'une page du PDF rendue seulement une fois visible (D8)', () => {
    const { rendrePage } = afficher(pret())
    // L'aperçu rend la page 1 ; aucune miniature tant que rien n'est visible.
    const avant = rendrePage.mock.calls.length
    expect(liste().querySelectorAll('canvas')).toHaveLength(0)
    observateurs.changerVisibilite(true)
    expect(rendrePage.mock.calls.length - avant).toBe(3)
    expect(liste().querySelectorAll('canvas')).toHaveLength(3)
  })

  it('miniature sortie de la zone visible : rendu annulé, canvas retiré et vidé (gros PDF)', () => {
    const { rendrePage } = afficher(pret())
    observateurs.changerVisibilite(true)
    const canvas = [...liste().querySelectorAll('canvas')]
    const rendus = rendrePage.mock.results.slice(-3).map((r) => r.value)
    observateurs.changerVisibilite(false)
    expect(liste().querySelectorAll('canvas')).toHaveLength(0)
    for (const rendu of rendus) expect(rendu.annuler).toHaveBeenCalled()
    for (const c of canvas) expect([c.width, c.height]).toEqual([0, 0])
    // De retour à l'écran : rendue de nouveau.
    observateurs.changerVisibilite(true)
    expect(liste().querySelectorAll('canvas')).toHaveLength(3)
  })
})

describe('élément 3 : « Insérer un quiz ici »', () => {
  it('un bouton par espace : au début, entre chaque paire, à la fin ; infobulle « Insérer un quiz ici »', () => {
    afficher(pret())
    const boutons = boutonsInsertion()
    expect(boutons).toHaveLength(5)
    for (const b of boutons) {
      expect(b).toHaveAttribute('title', 'Insérer un quiz ici')
      expect(b).toBeEnabled()
    }
  })

  it('clic : onOuvrirChoix avec l\'emplacement de cet espace (après la page 4 = fin du PDF)', async () => {
    const { onOuvrirChoix } = afficher(pret())
    const boutons = boutonsInsertion()
    await userEvent.click(boutons[0])
    await userEvent.click(boutons[3])
    await userEvent.click(boutons[4])
    expect(onOuvrirChoix.mock.calls.map(([e]) => e)).toEqual([
      { numeroPage: 0, ordre: 0 },
      { numeroPage: 2, ordre: 1 },
      { numeroPage: 3, ordre: 0 },
    ])
  })

  it('pendant l\'insertion (ENVOI) : tous désactivés, aucun clic ne remonte', async () => {
    const { onOuvrirChoix } = afficher(envoi())
    const boutons = boutonsInsertion()
    expect(boutons).toHaveLength(5)
    for (const b of boutons) expect(b).toBeDisabled()
    await userEvent.click(boutons[0])
    expect(onOuvrirChoix).not.toHaveBeenCalled()
  })

  it('insertion bloquée (VERSION_PERIMEE) : tous désactivés', () => {
    const etat = reduireEditeur(envoi(), {
      type: 'INSERTION_REFUSEE',
      erreur: { statut: 409, code: 'VERSION_PERIMEE', error: null },
    })
    afficher(etat)
    for (const b of boutonsInsertion()) expect(b).toBeDisabled()
  })

  it('lecture seule (cours archivé) : aucun bouton d\'insertion actif', () => {
    afficher(suite({ ...CHARGE, cours: cours(true) } as ActionEditeur))
    expect(boutonsInsertion().filter((b) => !(b as HTMLButtonElement).disabled)).toHaveLength(0)
  })
})

describe('dialogue de choix du quiz (D11)', () => {
  const dialogue = () => screen.getByRole('dialog', { hidden: true })

  it('quiz par défaut présélectionné (premier quiz du cours)', () => {
    afficher(choix())
    expect(within(dialogue()).getByRole('radio', { name: 'Quiz 1', hidden: true })).toBeChecked()
  })

  it('aucun quiz dans le cours : « Nouveau quiz » présélectionné', () => {
    afficher(choix({ ...CHARGE, quiz: [] } as ActionEditeur))
    expect(within(dialogue()).getByRole('radio', { name: 'Nouveau quiz', hidden: true })).toBeChecked()
  })

  it('quiz de la dernière insertion présélectionné ensuite', () => {
    const reponse: PageQuizInseree = {
      idPage: 2,
      idQuiz: 41,
      titreQuiz: 'Quiz 2',
      quizCree: false,
      idQuestion: 90,
      numeroPage: 3,
      ordre: 0,
      pages: [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }, { idPage: 2, numeroPage: 3, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }],
    }
    const apres = reduireEditeur(reduireEditeur(choix(), { type: 'CONFIRMER', idQuiz: 41 }), {
      type: 'INSERTION_REUSSIE',
      reponse,
    })
    afficher(reduireEditeur(apres, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT }))
    expect(within(dialogue()).getByRole('radio', { name: 'Quiz 2', hidden: true })).toBeChecked()
  })

  it('au clavier : flèche vers « Quiz 2 », Tab jusqu\'à « Insérer », Entrée → onConfirmer(41)', async () => {
    const { onConfirmer } = afficher(choix())
    const quiz1 = within(dialogue()).getByRole('radio', { name: 'Quiz 1', hidden: true })
    expect(quiz1).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(within(dialogue()).getByRole('radio', { name: 'Quiz 2', hidden: true })).toBeChecked()
    const inserer = within(dialogue()).getByRole('button', { name: 'Insérer', hidden: true })
    for (let i = 0; i < 5 && document.activeElement !== inserer; i++) await userEvent.tab()
    expect(inserer).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onConfirmer).toHaveBeenCalledExactlyOnceWith(41)
  })

  it('au clavier : « Nouveau quiz » choisi → onConfirmer(null)', async () => {
    const { onConfirmer } = afficher(choix())
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(within(dialogue()).getByRole('radio', { name: 'Nouveau quiz', hidden: true })).toBeChecked()
    await userEvent.click(within(dialogue()).getByRole('button', { name: 'Insérer', hidden: true }))
    expect(onConfirmer).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('Échap (événement cancel du dialogue) ou « Annuler » → onAnnulerChoix', async () => {
    const { onAnnulerChoix } = afficher(choix())
    // jsdom ne traduit pas Échap en `cancel` : l'événement natif est envoyé directement.
    fireEvent(dialogue(), new Event('cancel', { cancelable: true }))
    await userEvent.click(within(dialogue()).getByRole('button', { name: 'Annuler', hidden: true }))
    expect(onAnnulerChoix).toHaveBeenCalledTimes(2)
  })
})

describe('bandeau d\'erreur', () => {
  const refus = (statut: number, code: string) =>
    reduireEditeur(envoi(), { type: 'INSERTION_REFUSEE', erreur: { statut, code, error: 'texte du back' } })

  it('message exact de l\'UC3 dans role="alert", avec « Recharger » quand il dit « rechargez l\'éditeur »', async () => {
    const { onRecharger } = afficher(refus(422, 'EMPLACEMENT_INVALIDE'))
    const alerte = screen.getByRole('alert')
    expect(alerte).toHaveTextContent('Emplacement invalide : rechargez l\'éditeur.')
    expect(alerte).not.toHaveTextContent('texte du back')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Recharger' }))
    expect(onRecharger).toHaveBeenCalledOnce()
  })

  it('sans « rechargez l\'éditeur » : pas de bouton « Recharger »', () => {
    afficher(refus(409, 'QUIZ_EN_SEANCE'))
    const alerte = screen.getByRole('alert')
    expect(alerte).toHaveTextContent('Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(within(alerte).queryByRole('button', { name: 'Recharger' })).toBeNull()
  })

  it('pop-in hors du flux (QUIZZARD-64) : sans action, disparaît seule ; « Fermer » la retire', () => {
    vi.useFakeTimers()
    try {
      afficher(refus(409, 'QUIZ_EN_SEANCE'))
      expect(screen.getByRole('alert').closest('.zone-pop-ins')).not.toBeNull()
      act(() => vi.advanceTimersByTime(DUREE_POP_IN_MS))
      expect(screen.queryByRole('alert')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
    afficher(refus(409, 'QUIZ_EN_SEANCE'))
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('avec « Recharger » : la pop-in reste affichée', () => {
    vi.useFakeTimers()
    try {
      afficher(refus(422, 'EMPLACEMENT_INVALIDE'))
      act(() => vi.advanceTimersByTime(DUREE_POP_IN_MS * 2))
      expect(screen.getByRole('alert')).toHaveTextContent('rechargez l\'éditeur')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('élément 4 : aperçu', () => {
  it('après un 201 : nouvelle page sélectionnée, « Question à paramétrer » et titre du quiz', () => {
    const reponse: PageQuizInseree = {
      idPage: 2,
      idQuiz: 42,
      titreQuiz: 'Quiz 3',
      quizCree: true,
      idQuestion: 90,
      numeroPage: 3,
      ordre: 0,
      pages: [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }, { idPage: 2, numeroPage: 3, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 3' }],
    }
    afficher(reduireEditeur(envoi(), { type: 'INSERTION_REUSSIE', reponse }))
    const apercu = screen.getByRole('region', { name: 'Aperçu de la page' })
    expect(apercu).toHaveTextContent('Question à paramétrer')
    expect(apercu).toHaveTextContent('Quiz 3')
    expect(apercu).toHaveTextContent('Page 5')
    const miniature = within(liste()).getAllByRole('button', { name: /Page 5/ })[0]
    expect(miniature).toHaveAttribute('aria-current', 'true')
  })
})

describe('retrait et déplacement d\'une page de quiz', () => {
  const SELECTION_QUIZ: ActionEditeur = {
    type: 'SELECTIONNER',
    selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' },
  }
  const apercu = () => screen.getByRole('region', { name: 'Aperçu de la page' })

  it('« Retirer » et « Déplacer » sur l\'aperçu d\'une page de quiz seulement', async () => {
    afficher(pret())
    expect(within(apercu()).queryByRole('button', { name: 'Retirer' })).toBeNull()
    const { onDemanderRetrait, onDemanderDeplacement } = afficher(suite(CHARGE, SELECTION_QUIZ))
    const zone = screen.getAllByRole('region', { name: 'Aperçu de la page' })[1]
    await userEvent.click(within(zone).getByRole('button', { name: 'Retirer' }))
    await userEvent.click(within(zone).getByRole('button', { name: 'Déplacer' }))
    expect(onDemanderRetrait).toHaveBeenCalledOnce()
    expect(onDemanderDeplacement).toHaveBeenCalledOnce()
  })

  it('lecture seule : ni « Retirer » ni « Déplacer »', () => {
    afficher(suite({ ...CHARGE, cours: cours(true) } as ActionEditeur, SELECTION_QUIZ))
    expect(within(apercu()).queryByRole('button', { name: 'Retirer' })).toBeNull()
  })

  it('confirmation : textes exacts, « Retirer » → onConfirmerRetrait, « Annuler » → onAnnulerChoix', async () => {
    const etat = reduireEditeur(suite(CHARGE, SELECTION_QUIZ), { type: 'DEMANDER_RETRAIT' })
    const { onConfirmerRetrait, onAnnulerChoix } = afficher(etat)
    const dialogue = screen.getByRole('dialog', { hidden: true })
    expect(dialogue).toHaveTextContent('Retirer cette page de quiz ?')
    expect(dialogue).toHaveTextContent('La question reste enregistrée dans le quiz « Quiz 1 ».')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Annuler', hidden: true }))
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Retirer', hidden: true }))
    expect(onAnnulerChoix).toHaveBeenCalledOnce()
    expect(onConfirmerRetrait).toHaveBeenCalledOnce()
  })

  it('déplacement : boutons « Insérer un quiz ici » actifs → onDeplacerVers ; « Annuler » pour sortir', async () => {
    const etat = reduireEditeur(suite(CHARGE, SELECTION_QUIZ), { type: 'DEMANDER_DEPLACEMENT' })
    const { onDeplacerVers, onOuvrirChoix, onAnnulerChoix } = afficher(etat)
    for (const b of boutonsInsertion()) expect(b).toBeEnabled()
    expect(within(apercu()).getByRole('button', { name: 'Retirer' })).toBeDisabled()
    await userEvent.click(boutonsInsertion()[4])
    expect(onDeplacerVers).toHaveBeenCalledWith(EMPLACEMENT)
    expect(onOuvrirChoix).not.toHaveBeenCalled()
    await userEvent.click(within(apercu()).getByRole('button', { name: 'Annuler' }))
    expect(onAnnulerChoix).toHaveBeenCalledOnce()
  })
})

describe('« Supprimer la question » (QUIZZARD-143)', () => {
  const PAGE_QUESTION = { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 70 } as const
  const SELECTION = { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } } as const
  const avecQuestion = (...actions: ActionEditeur[]) => suite({ ...CHARGE, pages: [PAGE_QUESTION] } as ActionEditeur, SELECTION, ...actions)
  const gestionnaires = () => ({ onDemanderSuppression: vi.fn(), onConfirmerSuppression: vi.fn() })
  const bouton = () => screen.queryByRole('button', { name: 'Supprimer la question' })

  it('à côté de « Retirer », distinct de lui ; clic : onDemanderSuppression', async () => {
    const suppression = gestionnaires()
    const props = afficher(avecQuestion(), undefined, suppression)
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeInTheDocument()
    await userEvent.click(bouton()!)
    expect(suppression.onDemanderSuppression).toHaveBeenCalledOnce()
    expect(props.onDemanderRetrait).not.toHaveBeenCalled()
  })

  it('absent sans question connue sur la page, ou sans gestionnaire (démo de l\'UC3)', () => {
    afficher(suite(CHARGE, SELECTION), undefined, gestionnaires())
    expect(bouton()).toBeNull()
    cleanup()
    afficher(avecQuestion())
    expect(bouton()).toBeNull()
  })

  it('quiz en séance (barème non modifiable) : grisé avec le message du 409 en infobulle ; « Retirer » reste actif', () => {
    afficher(avecQuestion(), undefined, { ...gestionnaires(), suppressionBloquee: true })
    expect(bouton()).toBeDisabled()
    expect(bouton()).toHaveAttribute('title', 'Ce quiz est en cours de séance : réessayez après sa clôture.')
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeEnabled()
  })

  it('confirmation : texte définitif, « Annuler » et « Supprimer » ; pendant la requête, boutons désactivés', async () => {
    const suppression = gestionnaires()
    afficher(avecQuestion({ type: 'DEMANDER_SUPPRESSION' }), undefined, suppression)
    const dialogue = screen.getByRole('dialog', { hidden: true })
    expect(dialogue).toHaveTextContent('Supprimer cette question ?')
    expect(dialogue).toHaveTextContent('C\'est définitif')
    expect(dialogue).toHaveTextContent('Le quiz « Quiz 1 »')
    await userEvent.click(within(dialogue).getByRole('button', { name: 'Supprimer', hidden: true }))
    expect(suppression.onConfirmerSuppression).toHaveBeenCalledOnce()
    cleanup()
    afficher(avecQuestion({ type: 'DEMANDER_SUPPRESSION' }, { type: 'CONFIRMER_SUPPRESSION' }), undefined, gestionnaires())
    expect(bouton()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeDisabled()
  })

  it('page de classement (UC11) : « Déplacer » et « Retirer », jamais « Supprimer la question »', () => {
    const PAGE_CLASSEMENT = { idPage: 2, numeroPage: 3, ordre: 0, type: 'CLASSEMENT', titreQuiz: null, idClassement: 5, nomClassement: 'Cumul' } as const
    const etat = suite(
      { ...CHARGE, pages: [PAGE_QUESTION, PAGE_CLASSEMENT] } as ActionEditeur,
      { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 2, titreQuiz: null } },
    )
    afficher(etat, undefined, gestionnaires())
    const actions = screen.getByRole('group', { name: 'Actions sur la page de classement' })
    expect(within(actions).getByRole('button', { name: 'Déplacer' })).toBeEnabled()
    expect(within(actions).getByRole('button', { name: 'Retirer' })).toBeEnabled()
    expect(bouton()).toBeNull()
  })

  it('boutons de la page toujours affichés sous l\'aperçu de la question fourni par l\'assemblage (UC4)', () => {
    afficher(avecQuestion(), undefined, { ...gestionnaires(), apercuQuiz: <p>Aperçu de la question</p> })
    expect(screen.getByText('Aperçu de la question')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Déplacer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retirer' })).toBeInTheDocument()
    expect(bouton()).toBeInTheDocument()
  })
})

