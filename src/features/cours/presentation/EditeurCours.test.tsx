// Écran E3 (éléments 1 à 4) : UC3, tableau des éléments de E3 ; plan UC3, D11, D12, D16 ; charte, §1 (couleur jamais
// seule porteuse du sens). L'état vient du reducer du domaine ; faux rendu de pages, aucun PDF.js.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  pages: [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40 }],
  quiz: [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
}
const EMPLACEMENT = { numeroPage: 3, ordre: 0 }

const suite = (...actions: ActionEditeur[]): EtatEditeur => actions.reduce(reduireEditeur, ETAT_INITIAL)
const pret = () => suite(CHARGE)
const envoi = () => suite(CHARGE, { type: 'INSERER_QUESTION', emplacement: EMPLACEMENT, idQuiz: 40 })

function afficher(etat: EtatEditeur, retour?: ReactNode, autres: Partial<ComponentProps<typeof EditeurCours>> = {}) {
  const props = {
    etat,
    retour,
    rendrePage: fauxRendrePage(),
    onSelectionner: vi.fn(),
    onInsererQuestion: vi.fn(),
    onOuvrirChoix: vi.fn(),
    onAnnulerChoix: vi.fn(),
    onRecharger: vi.fn(),
    onDemanderRetrait: vi.fn(),
    onConfirmerRetrait: vi.fn(),
    onDemanderDeplacement: vi.fn(),
    onDeplacerVers: vi.fn(),
  }
  const vue = render(<EditeurCours {...props} {...autres} />)
  return { ...props, vue }
}

const boutonsInsertion = () => screen.queryAllByRole('button', { name: /^Insérer une page/ })
const liste = () => screen.getByRole('region', { name: 'Pages du cours' })
const menu = () => screen.queryByRole('menu')
const entree = (nom: string) => screen.getByRole('menuitem', { name: nom })
const entrees = () => screen.getAllByRole('menuitem').map((e) => e.textContent)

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

  it('numérotation du PDF : la page de quiz n\'a pas de numéro, la page 3 du PDF reste la 3 (QUIZZARD-155)', () => {
    afficher(pret())
    const textes = within(liste()).getAllByRole('button', { name: /^(?!Insérer)/ }).map((m) => m.textContent)
    expect(textes).toEqual(['Page 1', 'Page 2', 'Page de quiz Quiz 1', 'Page 3'])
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

describe('élément 3 : « Insérer une page »', () => {
  it('un bouton par espace : au début, entre chaque paire, à la fin ; infobulle « Insérer une page »', () => {
    afficher(pret())
    const boutons = boutonsInsertion()
    expect(boutons).toHaveLength(5)
    for (const b of boutons) {
      expect(b).toHaveAttribute('title', 'Insérer une page')
      expect(b).toBeEnabled()
    }
    expect(boutons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Insérer une page avant la page 1', 'Insérer une page après la page 1', 'Insérer une page après la page 2',
      'Insérer une page après « Quiz 1 »', 'Insérer une page après la page 3',
    ])
  })

  it('clic : le menu s\'ouvre, rien n\'est inséré ; « Question » part avec l\'emplacement de cet espace', async () => {
    const { onInsererQuestion } = afficher(pret())
    for (const i of [0, 3, 4]) {
      await userEvent.click(boutonsInsertion()[i])
      await userEvent.click(entree('Question'))
    }
    expect(onInsererQuestion.mock.calls.map(([e]) => e)).toEqual([
      { numeroPage: 0, ordre: 0 },
      { numeroPage: 2, ordre: 1 },
      { numeroPage: 3, ordre: 0 },
    ])
  })

  it('pendant l\'insertion (ENVOI) : tous désactivés, aucun clic ne remonte', async () => {
    afficher(envoi())
    const boutons = boutonsInsertion()
    expect(boutons).toHaveLength(5)
    for (const b of boutons) expect(b).toBeDisabled()
    await userEvent.click(boutons[0])
    expect(menu()).toBeNull()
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

describe('menu d\'ajout du « + » (QUIZZARD-228)', () => {
  const avecClassements = () => ({ chargerClassements: vi.fn(async () => []), onConfirmerClassement: vi.fn() })
  const ouvrir = (i = 4) => userEvent.click(boutonsInsertion()[i])

  it('« Question », « Classement », puis « Question dans un nouveau quiz » ; le « + » garde son nom et annonce le menu', async () => {
    afficher(pret(), undefined, avecClassements())
    const plus = screen.getByRole('button', { name: 'Insérer une page après la page 3' })
    expect(plus).toHaveAttribute('aria-haspopup', 'menu')
    expect(plus).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(plus)
    expect(menu()).toHaveAccessibleName('Insérer une page')
    expect(entrees()).toEqual(['Question', 'Classement', 'Question dans un nouveau quiz'])
    expect(boutonsInsertion().map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'false', 'true'])
    // Hors de la bande, dont le défilement le couperait.
    expect(liste()).not.toContainElement(menu())
  })

  it('« Question » : insérée tout de suite dans le quiz du cours, sans dialogue ; menu fermé', async () => {
    const { onInsererQuestion, onOuvrirChoix } = afficher(pret(), undefined, avecClassements())
    await ouvrir()
    await userEvent.click(entree('Question'))
    expect(onInsererQuestion).toHaveBeenCalledExactlyOnceWith(EMPLACEMENT, 40)
    expect(onOuvrirChoix).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull()
    expect(menu()).toBeNull()
  })

  it('plusieurs quiz : celui de la page de quiz qui précède l\'emplacement', async () => {
    const pages = [
      { idPage: 1, numeroPage: 1, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40 },
      { idPage: 2, numeroPage: 3, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 2', idQuiz: 41 },
    ]
    const { onInsererQuestion } = afficher(suite({ ...CHARGE, pages } as ActionEditeur))
    for (const nom of ['avant la page 1', 'après la page 2', 'après « Quiz 2 »']) {
      await userEvent.click(screen.getByRole('button', { name: `Insérer une page ${nom}` }))
      await userEvent.click(entree('Question'))
    }
    expect(onInsererQuestion.mock.calls.map(([, idQuiz]) => idQuiz)).toEqual([40, 40, 41])
  })

  it('« Question dans un nouveau quiz » : idQuiz null', async () => {
    const { onInsererQuestion } = afficher(pret())
    await ouvrir()
    await userEvent.click(entree('Question dans un nouveau quiz'))
    expect(onInsererQuestion).toHaveBeenCalledExactlyOnceWith(EMPLACEMENT, null)
  })

  it('aucun quiz dans le cours : « Question » en crée un, « Question dans un nouveau quiz » n\'est pas proposé', async () => {
    const { onInsererQuestion } = afficher(suite({ ...CHARGE, pages: [], quiz: [] } as ActionEditeur), undefined, avecClassements())
    await userEvent.click(boutonsInsertion()[3])
    expect(entrees()).toEqual(['Question', 'Classement'])
    await userEvent.click(entree('Question'))
    expect(onInsererQuestion).toHaveBeenCalledExactlyOnceWith(EMPLACEMENT, null)
  })

  it('« Classement » : ouvre le choix du classement ; absent sans chargeur de classements', async () => {
    const { onOuvrirChoix, onInsererQuestion } = afficher(pret(), undefined, avecClassements())
    await ouvrir()
    await userEvent.click(entree('Classement'))
    expect(onOuvrirChoix).toHaveBeenCalledExactlyOnceWith(EMPLACEMENT)
    expect(onInsererQuestion).not.toHaveBeenCalled()
    cleanup()
    afficher(pret())
    await ouvrir()
    expect(entrees()).toEqual(['Question', 'Question dans un nouveau quiz'])
  })

  it('au clavier : Entrée ouvre sur la première entrée, flèches, Début et Fin, Entrée choisit', async () => {
    const { onInsererQuestion } = afficher(pret(), undefined, avecClassements())
    boutonsInsertion()[4].focus()
    await userEvent.keyboard('{Enter}')
    expect(entree('Question')).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(entree('Classement')).toHaveFocus()
    await userEvent.keyboard('{End}{ArrowDown}')
    expect(entree('Question')).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(entree('Question dans un nouveau quiz')).toHaveFocus()
    await userEvent.keyboard('{Home}{Enter}')
    expect(onInsererQuestion).toHaveBeenCalledExactlyOnceWith(EMPLACEMENT, 40)
  })

  it('Échap : fermé, focus rendu au « + » ; Tab : fermé, focus sur l\'élément suivant', async () => {
    const { onInsererQuestion } = afficher(pret())
    await ouvrir(1)
    await userEvent.keyboard('{Escape}')
    expect(menu()).toBeNull()
    expect(boutonsInsertion()[1]).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await userEvent.tab()
    expect(menu()).toBeNull()
    expect(within(liste()).getByRole('button', { name: 'Page 2' })).toHaveFocus()
    expect(onInsererQuestion).not.toHaveBeenCalled()
  })

  it('clic à l\'extérieur : fermé, focus rendu au « + » ; second clic sur le « + » : fermé ; autre « + » : déplacé', async () => {
    afficher(pret())
    await ouvrir(1)
    await userEvent.click(document.body)
    expect(menu()).toBeNull()
    await waitFor(() => expect(boutonsInsertion()[1]).toHaveFocus())
    await ouvrir(1)
    await ouvrir(1)
    expect(menu()).toBeNull()
    await ouvrir(1)
    await ouvrir(2)
    expect(screen.getAllByRole('menu')).toHaveLength(1)
    expect(boutonsInsertion()[2]).toHaveAttribute('aria-expanded', 'true')
  })

  it('défilement de la bande : fermé (il ne suivrait pas le « + ») ; autre zone : gardé', async () => {
    afficher(pret())
    await ouvrir(1)
    fireEvent.scroll(screen.getByRole('region', { name: 'Aperçu de la page' }))
    expect(menu()).toBeInTheDocument()
    fireEvent.scroll(liste())
    expect(menu()).toBeNull()
  })

  it('cours rechargé pendant que le menu est ouvert : il ne réapparaît pas', async () => {
    const { vue, ...props } = afficher(pret())
    await ouvrir(1)
    vue.rerender(<EditeurCours {...props} etat={ETAT_INITIAL} />)
    vue.rerender(<EditeurCours {...props} etat={suite({ ...CHARGE, pages: [] } as ActionEditeur)} />)
    expect(menu()).toBeNull()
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
    const miniature = within(liste()).getByRole('button', { name: /Quiz 3$/ })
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

  it('déplacement : boutons « Insérer une page » actifs → onDeplacerVers ; « Annuler » pour sortir', async () => {
    const etat = reduireEditeur(suite(CHARGE, SELECTION_QUIZ), { type: 'DEMANDER_DEPLACEMENT' })
    const { onDeplacerVers, onAnnulerChoix } = afficher(etat)
    for (const b of boutonsInsertion()) {
      expect(b).toBeEnabled()
      expect(b).not.toHaveAttribute('aria-haspopup')
    }
    expect(within(apercu()).getByRole('button', { name: 'Retirer' })).toBeDisabled()
    await userEvent.click(boutonsInsertion()[4])
    expect(onDeplacerVers).toHaveBeenCalledWith(EMPLACEMENT)
    expect(menu()).toBeNull()
    await userEvent.click(within(apercu()).getByRole('button', { name: 'Annuler' }))
    expect(onAnnulerChoix).toHaveBeenCalledOnce()
  })
})

describe('glisser-déposer d\'une page insérée (QUIZZARD-185)', () => {
  // Bande de 1000 × 100 px ; espaces 0 à 4 centrés en x = 100, 300, 500, 700, 900 (page de quiz entre les espaces 2 et 3).
  const rect = (x: number, largeur: number) => ({ left: x, right: x + largeur, top: 0, bottom: 100, width: largeur, height: 100, x, y: 0, toJSON: () => ({}) })
  const poser = () => {
    liste().getBoundingClientRect = () => rect(0, 1000)
    boutonsInsertion().forEach((b, i) => {
      b.getBoundingClientRect = () => rect(90 + i * 200, 20)
    })
  }
  const vignette = () => within(liste()).getByRole('button', { name: /Page de quiz/ })
  const poignee = () => liste().querySelector('.miniature-poignee')!
  const pointeur = (type: string, x: number, y = 50, autres: object = {}) =>
    ({ pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse', clientX: x, clientY: y, ...autres, type })
  const saisir = (cible: Element, x: number, autres: object = {}) => fireEvent.pointerDown(cible, pointeur('pointerdown', x, 50, autres))
  const bouger = (x: number, y?: number) => fireEvent.pointerMove(window, pointeur('pointermove', x, y))
  const lacher = (x: number, y?: number) => fireEvent.pointerUp(window, pointeur('pointerup', x, y))
  const repere = () => boutonsInsertion().findIndex((b) => b.hasAttribute('data-cible'))

  function monter(etat = pret()) {
    const onGlisserVers = vi.fn()
    const props = afficher(etat, undefined, { onGlisserVers })
    poser()
    return { ...props, onGlisserVers }
  }

  it('à la souris, toute la vignette se saisit ; repère sur l\'espace visé, puis dépôt', () => {
    const { onGlisserVers } = monter()
    saisir(vignette(), 600)
    bouger(320)
    expect(repere()).toBe(1)
    bouger(890)
    expect(repere()).toBe(4)
    lacher(890)
    expect(onGlisserVers).toHaveBeenCalledExactlyOnceWith(1, { numeroPage: 3, ordre: 0 })
    expect(repere()).toBe(-1)
  })

  it.each([
    ['au même endroit (un des deux espaces qui entourent la page)', 510, 50],
    ['hors de la bande', 100, 400],
  ])('lâchée %s : rien ne change', (_, x, y) => {
    const { onGlisserVers } = monter()
    saisir(vignette(), 600)
    bouger(x, y)
    expect(repere()).toBe(-1)
    lacher(x, y)
    expect(onGlisserVers).not.toHaveBeenCalled()
  })

  it('Échap ou geste interrompu : annulé', () => {
    const { onGlisserVers } = monter()
    saisir(vignette(), 600)
    bouger(100)
    fireEvent.keyDown(window, { key: 'Escape' })
    lacher(100)
    saisir(vignette(), 600)
    bouger(100)
    fireEvent.pointerCancel(window, pointeur('pointercancel', 100))
    lacher(100)
    expect(onGlisserVers).not.toHaveBeenCalled()
  })

  it('simple clic : sélection, pas de déplacement ; le clic qui suit un glissement ne sélectionne pas', () => {
    const { onGlisserVers, onSelectionner } = monter()
    saisir(vignette(), 600)
    bouger(602)
    lacher(602)
    fireEvent.click(vignette())
    expect(onGlisserVers).not.toHaveBeenCalled()
    expect(onSelectionner).toHaveBeenCalledOnce()
    saisir(vignette(), 600)
    bouger(100)
    lacher(100)
    fireEvent.click(vignette())
    expect(onSelectionner).toHaveBeenCalledOnce()
  })

  it('au doigt : seulement par la poignée, la bande défile sinon', () => {
    const { onGlisserVers } = monter()
    saisir(vignette(), 600, { pointerType: 'touch' })
    bouger(100)
    lacher(100)
    expect(onGlisserVers).not.toHaveBeenCalled()
    saisir(poignee(), 600, { pointerType: 'touch' })
    bouger(100)
    lacher(100)
    expect(onGlisserVers).toHaveBeenCalledExactlyOnceWith(1, { numeroPage: 0, ordre: 0 })
  })

  it('pages du PDF, opération en cours et lecture seule : rien ne se saisit', () => {
    const { onGlisserVers } = monter()
    saisir(within(liste()).getByRole('button', { name: 'Page 1' }), 200)
    bouger(890)
    lacher(890)
    expect(onGlisserVers).not.toHaveBeenCalled()
    cleanup()
    expect(monter(envoi()) && document.querySelector('.miniature-poignee')).toBeNull()
    cleanup()
    expect(monter(suite({ ...CHARGE, cours: cours(true) } as ActionEditeur)) && document.querySelector('.miniature-poignee')).toBeNull()
  })
})

describe('« Supprimer la question » (QUIZZARD-143)', () => {
  const PAGE_QUESTION = { idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1', idQuiz: 40, idQuestion: 70 } as const
  const SELECTION = { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } } as const
  const avecQuestion = (...actions: ActionEditeur[]) => suite({ ...CHARGE, pages: [PAGE_QUESTION] } as ActionEditeur, SELECTION, ...actions)
  const gestionnaires = () => ({ onDemanderSuppression: vi.fn(), onConfirmerSuppression: vi.fn() })
  const bouton = () => screen.queryByRole('button', { name: 'Supprimer la question' })

  it('remplace « Retirer » sur une page de quiz (QUIZZARD-183) ; clic : onDemanderSuppression', async () => {
    const suppression = gestionnaires()
    const props = afficher(avecQuestion(), undefined, suppression)
    expect(screen.queryByRole('button', { name: 'Retirer' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Déplacer' })).toBeInTheDocument()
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

  it('quiz en séance (barème non modifiable) : grisé avec le message du 409 en infobulle', () => {
    afficher(avecQuestion(), undefined, { ...gestionnaires(), suppressionBloquee: true })
    expect(bouton()).toBeDisabled()
    expect(bouton()).toHaveAttribute('title', 'Ce quiz est en cours de séance : réessayez après sa clôture.')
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
    expect(screen.getByRole('button', { name: 'Déplacer' })).toBeDisabled()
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
    expect(bouton()).toBeInTheDocument()
  })
})

