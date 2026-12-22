// Écran E3 et UC11 « Intégrer le classement au cours » : dialogue d'insertion à deux types de page, liste des classements
// lue à l'ouverture (plan UC11, D3 et D7), page de classement dans la bande et l'aperçu, retrait (D9 et D10).
// L'état vient du reducer du domaine ; faux rendu de pages, aucun PDF.js.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { fauxRendrePage, installerFauxNavigateur } from '../../../test/fauxNavigateur.ts'
import type { ChargeurClassements } from '../application/useListeClassements.ts'
import type { ClassementResume, Cours, PageClassementInseree, PageInseree } from '../domain/cours.ts'
import { ETAT_INITIAL, reduireEditeur } from '../domain/machineEditeur.ts'
import type { ActionEditeur, EtatEditeur } from '../domain/machineEditeur.ts'
import { EditeurCours } from './EditeurCours.tsx'

const COURS: Cours = { idCours: 7, titre: 'Réseaux', archive: false, version: { idVersion: 3, numero: 2, nbPages: 3 } }
const PAGE_CLASSEMENT: PageInseree = {
  idPage: 5, numeroPage: 3, ordre: 0, type: 'CLASSEMENT', titreQuiz: null, idClassement: 2, nomClassement: 'Cumul des quiz 1 et 2',
}
const PAGES: PageInseree[] = [{ idPage: 1, numeroPage: 2, ordre: 0, type: 'QUIZ', titreQuiz: 'Quiz 1' }, PAGE_CLASSEMENT]
const CHARGE: ActionEditeur = {
  type: 'CHARGE',
  cours: COURS,
  nbPages: 3,
  pages: PAGES,
  quiz: [{ idQuiz: 40, titre: 'Quiz 1' }, { idQuiz: 41, titre: 'Quiz 2' }],
}
const EMPLACEMENT = { numeroPage: 1, ordre: 0 }
const CLASSEMENTS: ClassementResume[] = [
  { idClassement: 1, nom: 'Classement du semestre' },
  { idClassement: 2, nom: 'Cumul des quiz 1 et 2' },
]

const suite = (...actions: ActionEditeur[]): EtatEditeur => actions.reduce(reduireEditeur, ETAT_INITIAL)
const choix = (...avant: ActionEditeur[]) => suite(CHARGE, ...avant, { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT })
const envoiClassement = () => reduireEditeur(choix(), { type: 'CONFIRMER_CLASSEMENT', idClassement: 1 })

function afficher(etat: EtatEditeur, chargerClassements?: ChargeurClassements) {
  const props = {
    etat,
    rendrePage: fauxRendrePage(),
    onSelectionner: vi.fn(),
    onOuvrirChoix: vi.fn(),
    onAnnulerChoix: vi.fn(),
    onConfirmer: vi.fn(),
    onConfirmerClassement: vi.fn(),
    onSessionExpiree: vi.fn(),
    onRecharger: vi.fn(),
    onDemanderRetrait: vi.fn(),
    onConfirmerRetrait: vi.fn(),
    onDemanderDeplacement: vi.fn(),
    onDeplacerVers: vi.fn(),
    chargerClassements,
  }
  // Le lien « Mes classements » du dialogue vide a besoin d'un routeur.
  const vue = render(<MemoryRouter><EditeurCours {...props} /></MemoryRouter>)
  return { ...props, vue }
}

const dialogue = () => screen.getByRole('dialog', { hidden: true })
const dans = () => within(dialogue())
const radio = (nom: string) => dans().getByRole('radio', { name: nom, hidden: true })
const bouton = (nom: string) => dans().getByRole('button', { name: nom, hidden: true })
const choisirTypeClassement = () => userEvent.click(radio('Page de classement'))

/** Chargeur qui répond tout de suite avec `classements`. */
const chargeur = (classements: ClassementResume[] = CLASSEMENTS) =>
  vi.fn<ChargeurClassements>(async () => classements)

beforeEach(() => {
  installerFauxNavigateur()
})

describe('dialogue sans chargeur de classements : UC3 inchangée', () => {
  it('aucun choix du type de page, titre et quiz comme avant', () => {
    afficher(choix())
    expect(dans().queryByRole('radio', { name: 'Page de classement', hidden: true })).toBeNull()
    expect(dialogue()).toHaveTextContent('Choisir le quiz')
    expect(radio('Nouveau quiz')).toBeChecked()
  })

  it('« Insérer » → onConfirmer(idQuiz), jamais onConfirmerClassement', async () => {
    const { onConfirmer, onConfirmerClassement } = afficher(choix())
    await userEvent.click(radio('Quiz 1'))
    await userEvent.click(bouton('Insérer'))
    expect(onConfirmer).toHaveBeenCalledExactlyOnceWith(40)
    expect(onConfirmerClassement).not.toHaveBeenCalled()
  })
})

describe('dialogue avec classements : choix du type de page (plan UC11, D3)', () => {
  it('le quiz reste le choix par défaut : « Page de quiz » cochée, « Nouveau quiz » présélectionné avec le focus', () => {
    afficher(choix(), chargeur())
    expect(dialogue()).toHaveTextContent('Insérer une page')
    expect(radio('Page de quiz')).toBeChecked()
    expect(radio('Page de classement')).not.toBeChecked()
    expect(radio('Nouveau quiz')).toBeChecked()
    expect(radio('Nouveau quiz')).toHaveFocus()
  })

  it('« Insérer » avec un quiz : onConfirmer(idQuiz), comme pour l\'UC3', async () => {
    const { onConfirmer, onConfirmerClassement } = afficher(choix(), chargeur())
    await userEvent.click(radio('Quiz 1'))
    await userEvent.click(bouton('Insérer'))
    expect(onConfirmer).toHaveBeenCalledExactlyOnceWith(40)
    expect(onConfirmerClassement).not.toHaveBeenCalled()
  })

  it('« Nouveau quiz » reste proposé', async () => {
    const { onConfirmer } = afficher(choix(), chargeur())
    await userEvent.click(radio('Nouveau quiz'))
    await userEvent.click(bouton('Insérer'))
    expect(onConfirmer).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('la liste est lue à l\'ouverture du dialogue, pas au chargement de l\'éditeur (D7)', async () => {
    const charger = chargeur()
    const { vue, ...props } = afficher(suite(CHARGE), charger)
    expect(charger).not.toHaveBeenCalled()
    vue.rerender(
      <MemoryRouter>
        <EditeurCours {...props} etat={choix()} chargerClassements={charger} />
      </MemoryRouter>,
    )
    await waitFor(() => expect(charger).toHaveBeenCalledOnce())
    expect(charger).toHaveBeenCalledWith(expect.any(AbortSignal))
  })
})

describe('liste des classements du dialogue (plan UC11, D7)', () => {
  it('chargement : message de chargement annoncé, « Insérer » inactif', async () => {
    let fin: (classements: ClassementResume[]) => void = () => undefined
    afficher(choix(), vi.fn<ChargeurClassements>(() => new Promise((resoudre) => {
      fin = resoudre
    })))
    await choisirTypeClassement()
    expect(dans().getByRole('status')).toHaveTextContent('Chargement des classements…')
    expect(bouton('Insérer')).toBeDisabled()
    await act(async () => fin(CLASSEMENTS))
    expect(dans().getByRole('radio', { name: 'Classement du semestre', hidden: true })).toBeInTheDocument()
  })

  it('classements de l\'enseignant listés ; aucun choisi au départ : « Insérer » inactif', async () => {
    const { onConfirmerClassement } = afficher(choix(), chargeur())
    await choisirTypeClassement()
    expect(await dans().findByRole('radio', { name: 'Classement du semestre', hidden: true })).not.toBeChecked()
    expect(radio('Cumul des quiz 1 et 2')).not.toBeChecked()
    expect(bouton('Insérer')).toBeDisabled()
    fireEvent.submit(bouton('Insérer').closest('form')!)
    expect(onConfirmerClassement).not.toHaveBeenCalled()
  })

  it('choisir un classement active « Insérer » → onConfirmerClassement(idClassement)', async () => {
    const { onConfirmer, onConfirmerClassement } = afficher(choix(), chargeur())
    await choisirTypeClassement()
    await userEvent.click(await dans().findByRole('radio', { name: 'Cumul des quiz 1 et 2', hidden: true }))
    expect(bouton('Insérer')).toBeEnabled()
    await userEvent.click(bouton('Insérer'))
    expect(onConfirmerClassement).toHaveBeenCalledExactlyOnceWith(2)
    expect(onConfirmer).not.toHaveBeenCalled()
  })

  it('au clavier : flèche vers le classement suivant, puis Entrée', async () => {
    const { onConfirmerClassement } = afficher(choix(), chargeur())
    await choisirTypeClassement()
    const premier = await dans().findByRole('radio', { name: 'Classement du semestre', hidden: true })
    premier.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(radio('Cumul des quiz 1 et 2')).toBeChecked()
    const inserer = bouton('Insérer')
    for (let i = 0; i < 4 && document.activeElement !== inserer; i++) await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    expect(onConfirmerClassement).toHaveBeenCalledExactlyOnceWith(2)
  })

  it('classement de la dernière insertion présélectionné s\'il est dans la liste', async () => {
    const reponse: PageClassementInseree = {
      idPage: 9, idClassement: 2, nomClassement: 'Cumul des quiz 1 et 2', numeroPage: 1, ordre: 0, pages: PAGES,
    }
    const apres = suite(
      CHARGE,
      { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
      { type: 'CONFIRMER_CLASSEMENT', idClassement: 2 },
      { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse },
      { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
    )
    afficher(apres, chargeur())
    await choisirTypeClassement()
    expect(await dans().findByRole('radio', { name: 'Cumul des quiz 1 et 2', hidden: true })).toBeChecked()
    expect(bouton('Insérer')).toBeEnabled()
  })

  it('dernier classement supprimé depuis (absent de la liste) : aucun présélectionné', async () => {
    const reponse: PageClassementInseree = {
      idPage: 9, idClassement: 99, nomClassement: 'Supprimé', numeroPage: 1, ordre: 0, pages: PAGES,
    }
    const apres = suite(
      CHARGE,
      { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
      { type: 'CONFIRMER_CLASSEMENT', idClassement: 99 },
      { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse },
      { type: 'OUVRIR_CHOIX', emplacement: EMPLACEMENT },
    )
    afficher(apres, chargeur())
    await choisirTypeClassement()
    expect(await dans().findByRole('radio', { name: 'Classement du semestre', hidden: true })).not.toBeChecked()
    expect(bouton('Insérer')).toBeDisabled()
  })

  it('liste vide : « Aucun classement » et renvoi vers « Mes classements » (E4) ; « Insérer » inactif', async () => {
    afficher(choix(), chargeur([]))
    await choisirTypeClassement()
    expect(await dans().findByText('Aucun classement')).toBeInTheDocument()
    expect(dans().getByRole('link', { name: 'Mes classements', hidden: true })).toHaveAttribute('href', '/classements')
    expect(bouton('Insérer')).toBeDisabled()
  })

  it('erreur : message du back, référence de la requête et « Réessayer » qui relit la liste', async () => {
    const charger = vi.fn<ChargeurClassements>()
      .mockRejectedValueOnce(new ErreurHttp(500, { error: 'Erreur du serveur.', request_id: 'req-42' }))
      .mockResolvedValueOnce(CLASSEMENTS)
    afficher(choix(), charger)
    await choisirTypeClassement()
    const alerte = await dans().findByRole('alert', { hidden: true })
    expect(alerte).toHaveTextContent('Erreur du serveur.')
    expect(alerte).toHaveTextContent('req-42')
    expect(bouton('Insérer')).toBeDisabled()

    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer', hidden: true }))
    expect(await dans().findByRole('radio', { name: 'Classement du semestre', hidden: true })).toBeInTheDocument()
    expect(charger).toHaveBeenCalledTimes(2)
  })

  it('erreur sans réponse du serveur : texte provisoire', async () => {
    afficher(choix(), vi.fn<ChargeurClassements>(async () => {
      throw new TypeError('Failed to fetch')
    }))
    await choisirTypeClassement()
    expect(await dans().findByRole('alert', { hidden: true })).toHaveTextContent('Impossible de charger les classements.')
  })

  it('401 : onSessionExpiree (retour à l\'écran de connexion), aucun message', async () => {
    const { onSessionExpiree } = afficher(choix(), vi.fn<ChargeurClassements>(async () => {
      throw new ErreurHttp(401, null)
    }))
    await waitFor(() => expect(onSessionExpiree).toHaveBeenCalledOnce())
    expect(dans().queryByRole('alert', { hidden: true })).toBeNull()
  })

  it('« Annuler » et Échap → onAnnulerChoix ; revenir à « Page de quiz » rend le choix du quiz', async () => {
    const { onAnnulerChoix } = afficher(choix(), chargeur())
    await userEvent.click(radio('Quiz 1'))
    await choisirTypeClassement()
    await userEvent.click(radio('Page de quiz'))
    expect(radio('Quiz 1')).toBeChecked()
    fireEvent(dialogue(), new Event('cancel', { cancelable: true }))
    await userEvent.click(bouton('Annuler'))
    expect(onAnnulerChoix).toHaveBeenCalledTimes(2)
  })
})

describe('page de classement dans la bande et l\'aperçu (plan UC11, D9)', () => {
  const liste = () => screen.getByRole('region', { name: 'Pages du cours' })

  it('miniature : nom du classement, type lu par les lecteurs d\'écran, icône et texte en plus de la couleur', () => {
    afficher(suite(CHARGE))
    const miniature = within(liste()).getByRole('button', { name: /^Page de classement/ })
    expect(miniature).toHaveTextContent('Cumul des quiz 1 et 2')
    expect(miniature).toHaveClass('miniature-classement')
    expect(miniature).toHaveTextContent('Page de classement')
    expect(miniature.querySelector('.icone-page')).not.toBeNull()
  })

  it('page de classement sans nom (ancien back) : « Page de classement », comme avant', () => {
    const sansNom: PageInseree = { idPage: 5, numeroPage: 3, ordre: 0, type: 'CLASSEMENT', titreQuiz: null }
    afficher(suite({ ...CHARGE, pages: [sansNom] } as ActionEditeur))
    expect(within(liste()).getByRole('button', { name: /^Page de classement/ })).toHaveTextContent('Page de classement')
  })

  it('aperçu : type et nom du classement, sans faux podium ; « Déplacer » et « Retirer » proposés', () => {
    afficher(suite(CHARGE, { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 5, titreQuiz: null } }))
    const apercu = screen.getByRole('region', { name: 'Aperçu de la page' })
    expect(apercu).toHaveTextContent('Page de classement')
    expect(apercu).toHaveTextContent('Cumul des quiz 1 et 2')
    expect(apercu).not.toHaveTextContent('Question à paramétrer')
    const actions = within(apercu).getByRole('group', { name: 'Actions sur la page de classement' })
    expect(within(actions).getByRole('button', { name: 'Déplacer' })).toBeEnabled()
    expect(within(actions).getByRole('button', { name: 'Retirer' })).toBeEnabled()
  })

  it('page de quiz : le groupe d\'actions garde son nom de l\'UC3', () => {
    afficher(suite(CHARGE, { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } }))
    expect(screen.getByRole('group', { name: 'Actions sur la page de quiz' })).toBeInTheDocument()
  })

  it('« Retirer » → onDemanderRetrait ; « Déplacer » → onDemanderDeplacement', async () => {
    const { onDemanderRetrait, onDemanderDeplacement } = afficher(
      suite(CHARGE, { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 5, titreQuiz: null } }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }))
    await userEvent.click(screen.getByRole('button', { name: 'Déplacer' }))
    expect(onDemanderRetrait).toHaveBeenCalledOnce()
    expect(onDemanderDeplacement).toHaveBeenCalledOnce()
  })

  it('lecture seule (cours archivé) : ni « Retirer » ni « Déplacer »', () => {
    afficher(suite(
      { ...CHARGE, cours: { ...COURS, archive: true } } as ActionEditeur,
      { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 5, titreQuiz: null } },
    ))
    expect(screen.queryByRole('button', { name: 'Retirer' })).toBeNull()
  })
})

describe('confirmation du retrait d\'une page de classement', () => {
  const retrait = () => suite(
    CHARGE,
    { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 5, titreQuiz: null } },
    { type: 'DEMANDER_RETRAIT' },
  )

  it('titre et texte propres au classement ; « Retirer » → onConfirmerRetrait, « Annuler » → onAnnulerChoix', async () => {
    const { onConfirmerRetrait, onAnnulerChoix } = afficher(retrait())
    expect(dialogue()).toHaveTextContent('Retirer cette page de classement ?')
    expect(dialogue()).toHaveTextContent('Le classement « Cumul des quiz 1 et 2 » reste enregistré.')
    await userEvent.click(bouton('Annuler'))
    await userEvent.click(bouton('Retirer'))
    expect(onAnnulerChoix).toHaveBeenCalledOnce()
    expect(onConfirmerRetrait).toHaveBeenCalledOnce()
  })

  it('une page de quiz garde le texte de l\'UC3', () => {
    afficher(suite(
      CHARGE,
      { type: 'SELECTIONNER', selection: { genre: 'PAGE_INSEREE', idPage: 1, titreQuiz: 'Quiz 1' } },
      { type: 'DEMANDER_RETRAIT' },
    ))
    expect(dialogue()).toHaveTextContent('Retirer cette page de quiz ?')
    expect(dialogue()).toHaveTextContent('La question reste enregistrée dans le quiz « Quiz 1 ».')
  })
})

describe('bandeau d\'erreur de l\'insertion d\'un classement (dossier UC11)', () => {
  const refus = (statut: number, code?: string) =>
    reduireEditeur(envoiClassement(), { type: 'INSERTION_REFUSEE', erreur: { statut, code, error: 'texte du back' } })

  it('CLASSEMENT_INTROUVABLE : « Classement introuvable. »', () => {
    afficher(refus(404, 'CLASSEMENT_INTROUVABLE'))
    expect(screen.getByRole('alert')).toHaveTextContent('Classement introuvable.')
    expect(screen.getByRole('alert')).not.toHaveTextContent('texte du back')
  })

  it('REQUETE_INVALIDE : « Certaines valeurs sont invalides. », sans « Recharger »', () => {
    afficher(refus(400, 'REQUETE_INVALIDE'))
    expect(screen.getByRole('alert')).toHaveTextContent('Certaines valeurs sont invalides.')
    expect(within(screen.getByRole('alert')).queryByRole('button', { name: 'Recharger' })).toBeNull()
  })

  it('EMPLACEMENT_INVALIDE : « Recharger » proposé', async () => {
    const { onRecharger } = afficher(refus(422, 'EMPLACEMENT_INVALIDE'))
    expect(screen.getByRole('alert')).toHaveTextContent('Emplacement invalide : rechargez l\'éditeur.')
    await userEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Recharger' }))
    expect(onRecharger).toHaveBeenCalledOnce()
  })

  it('pendant l\'envoi : « Insertion en cours… » annoncé, boutons « + » désactivés', () => {
    afficher(envoiClassement())
    expect(screen.getByRole('status')).toHaveTextContent('Insertion en cours…')
    for (const b of screen.getAllByRole('button', { name: /^Insérer une page/ })) expect(b).toBeDisabled()
  })
})
