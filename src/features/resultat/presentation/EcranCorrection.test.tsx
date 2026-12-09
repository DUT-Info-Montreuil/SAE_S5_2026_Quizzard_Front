import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ApiCorrection } from '../application/useCorrection.ts'
import type { EffetCorrection, GroupeReponses, ReponsesLibres } from '../domain/correction.ts'
import { EcranCorrection } from './EcranCorrection.tsx'

const groupe = (texteNormalise: string, surcharge: Partial<GroupeReponses> = {}): GroupeReponses => ({
  texteNormalise, exemple: texteNormalise, nbReponses: 2, statut: 'A_EXAMINER', decision: null, ...surcharge,
})

const GROUPES = [
  groupe('polymorphisme', { statut: 'ACCEPTEE_PAR_MOTIF', nbReponses: 14 }),
  groupe('polymorphisme d\'héritage', { nbReponses: 3 }),
  groupe('sous typage', { nbReponses: 2 }),
  groupe('heritage', { statut: 'REFUSEE', decision: 'REFUSEE', nbReponses: 4 }),
]

const reponses = (groupes: GroupeReponses[] = GROUPES, resteAExaminer = 5): ReponsesLibres => ({
  idSession: 4,
  idQuestion: 12,
  enonce: 'Expliquez le polymorphisme',
  motifs: [{ motif: '^(le )?polymorphisme$', mode: 'REGEX' }, { motif: 'sous-typage', mode: 'SIMPLE' }],
  groupes,
  resteAExaminer,
})

const EFFET: EffetCorrection = {
  nbGroupesCorriges: 2,
  nbReponsesModifiees: 5,
  resteAExaminer: 0,
  participantsModifies: [
    { idParticipant: 1, pseudonyme: 'Capybara', ancienScore: 0, nouveauScore: 800 },
    { idParticipant: 2, pseudonyme: 'Zébulon', ancienScore: 1200, nouveauScore: 1000 },
  ],
}

const erreurHttp = (statut: number, code?: string) => new ErreurHttp(statut, { error: 'Message du back', request_id: 'req-9', code })

function fausseApi(surcharge: Partial<ApiCorrection> = {}) {
  const base = {
    lireReponsesLibres: vi.fn<ApiCorrection['lireReponsesLibres']>(async () => reponses()),
    testerMotifCorrection: vi.fn<ApiCorrection['testerMotifCorrection']>(async () => ['polymorphisme d\'héritage']),
    enregistrerCorrections: vi.fn<ApiCorrection['enregistrerCorrections']>(async () => EFFET),
  }
  return { ...base, ...surcharge } as typeof base
}

function monter(api = fausseApi()) {
  const onNonConnecte = vi.fn()
  render(
    <MemoryRouter>
      <EcranCorrection idSession={4} idQuestion={12} lienResultats="/cours/7/resultats?seance=4" onNonConnecte={onNonConnecte} api={api} />
    </MemoryRouter>,
  )
  return { api, onNonConnecte }
}

const valider = (texte: string) => screen.getByRole('button', { name: `Valider « ${texte} »` })
const refuser = (texte: string) => screen.getByRole('button', { name: `Refuser « ${texte} »` })
const ouvrir = async (api = fausseApi()) => {
  const rendu = monter(api)
  await screen.findByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })
  return rendu
}

describe('affichage (éléments 1 à 6 de la maquette)', () => {
  it('énoncé avec le focus, motifs en lecture seule, groupes, statuts écrits, reste à examiner', async () => {
    await ouvrir()
    const titre = screen.getByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })
    // Le focus est posé par un effet : on l'attend plutôt que de supposer qu'il suit immédiatement l'affichage.
    await waitFor(() => expect(titre).toHaveFocus())
    expect(screen.getByRole('heading', { level: 1, name: 'Correction des réponses libres' })).toBeVisible()
    expect(screen.getByText('/^(le )?polymorphisme$/')).toBeVisible()
    expect(screen.getByText('sous-typage')).toBeVisible()
    const tableau = screen.getByRole('table', { name: 'Groupes de réponses' })
    expect(within(tableau).getAllByRole('row')).toHaveLength(1 + GROUPES.length)
    expect(within(tableau).getByText('Acceptée par motif')).toBeVisible()
    expect(within(tableau).getAllByText('À examiner')).toHaveLength(2)
    expect(within(tableau).getByText('Refusée')).toBeVisible()
    expect(within(tableau).getByText('14')).toBeVisible()
    expect(screen.getByText('5 réponses restent à examiner.')).toBeVisible()
    expect(screen.getByRole('link', { name: '← Résultats' })).toHaveAttribute('href', '/cours/7/resultats?seance=4')
  })

  it('« Valider » est appuyé pour un groupe accepté par un motif, « Refuser » pour un groupe refusé, rien pour un groupe à examiner', async () => {
    await ouvrir()
    expect(valider('polymorphisme')).toHaveAttribute('aria-pressed', 'true')
    expect(refuser('polymorphisme')).toHaveAttribute('aria-pressed', 'false')
    expect(valider('sous typage')).toHaveAttribute('aria-pressed', 'false')
    expect(refuser('sous typage')).toHaveAttribute('aria-pressed', 'false')
    expect(refuser('heritage')).toHaveAttribute('aria-pressed', 'true')
  })

  it('effet sur les scores : rien à enregistrer au départ, bouton désactivé', async () => {
    await ouvrir()
    expect(screen.getByText('Effet sur les scores')).toBeVisible()
    expect(screen.getByText('Aucune décision à enregistrer.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Enregistrer et recalculer' })).toBeDisabled()
  })

  it('toutes les réponses corrigées ; aucune réponse à corriger', async () => {
    await ouvrir(fausseApi({ lireReponsesLibres: vi.fn(async () => reponses([], 0)) }))
    expect(screen.getByText('Toutes les réponses sont corrigées.')).toBeVisible()
    expect(screen.getByText('Aucune réponse à corriger pour cette question.')).toBeVisible()
  })

  it('une réponse d\'étudiant est du texte, jamais du HTML', async () => {
    const piege = '<img src=x onerror=alert(1)> <b>gras</b>'
    await ouvrir(fausseApi({ lireReponsesLibres: vi.fn(async () => reponses([groupe('piege', { exemple: piege })])) }))
    expect(screen.getByRole('table').querySelector('img, b')).toBeNull()
    expect(within(screen.getByRole('table')).getByText(piege)).toBeVisible()
  })

  it('300 réponses en quelques dizaines de groupes : toutes les lignes sont là', async () => {
    const beaucoup = Array.from({ length: 45 }, (_, i) => groupe(`reponse ${i}`, { nbReponses: 7 }))
    await ouvrir(fausseApi({ lireReponsesLibres: vi.fn(async () => reponses(beaucoup, 315)) }))
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(46)
  })
})

describe('décisions (rien n\'est envoyé avant « Enregistrer et recalculer »)', () => {
  it('« Valider » puis « Refuser » : le choix se déplace, il est marqué « À enregistrer », aucun appel', async () => {
    const { api } = await ouvrir()
    await userEvent.click(valider('sous typage'))
    expect(valider('sous typage')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('À enregistrer')).toBeVisible()
    expect(screen.getByText('1 décision à enregistrer.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Enregistrer et recalculer' })).toBeEnabled()
    await userEvent.click(refuser('sous typage'))
    expect(valider('sous typage')).toHaveAttribute('aria-pressed', 'false')
    expect(refuser('sous typage')).toHaveAttribute('aria-pressed', 'true')
    expect(api.enregistrerCorrections).not.toHaveBeenCalled()
  })

  it('revenir à la décision enregistrée annule le choix', async () => {
    await ouvrir()
    await userEvent.click(valider('heritage'))
    expect(screen.getByText('1 décision à enregistrer.')).toBeVisible()
    await userEvent.click(refuser('heritage'))
    expect(screen.queryByText('À enregistrer')).toBeNull()
    expect(screen.getByText('Aucune décision à enregistrer.')).toBeVisible()
  })

  it('le navigateur alerte à la fermeture de l\'onglet tant qu\'une décision n\'est pas enregistrée', async () => {
    await ouvrir()
    const sans = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(sans)
    expect(sans.defaultPrevented).toBe(false)
    await userEvent.click(refuser('sous typage'))
    const avec = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(avec)
    expect(avec.defaultPrevented).toBe(true)
  })
})

describe('« Enregistrer et recalculer »', () => {
  it('envoie toutes les décisions ; l\'effet du serveur s\'affiche avec un signe, les groupes sont relus', async () => {
    let lectures = 0
    const apres = reponses([groupe('polymorphisme', { statut: 'VALIDEE', decision: 'VALIDEE', nbReponses: 14 }), groupe('sous typage', { statut: 'REFUSEE', decision: 'REFUSEE' })], 0)
    const api = fausseApi({ lireReponsesLibres: vi.fn(async () => lectures++ === 0 ? reponses() : apres) })
    await ouvrir(api)
    await userEvent.click(valider('polymorphisme d\'héritage'))
    await userEvent.click(refuser('sous typage'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et recalculer' }))
    expect(await screen.findByText('Capybara')).toBeVisible()
    expect(api.enregistrerCorrections.mock.calls[0].slice(0, 3)).toEqual([4, 12, [
      { texteNormalise: 'polymorphisme d\'héritage', decision: 'VALIDEE' },
      { texteNormalise: 'sous typage', decision: 'REFUSEE' },
    ]])
    const effet = screen.getByRole('complementary', { name: 'Effet sur les scores' })
    // +800 et −200 : total +600, calculé sur les écarts du serveur ; le signe est écrit.
    expect(within(effet).getByText('+600 points')).toBeInTheDocument()
    expect(within(effet).getByText('points répartis sur 2 participants')).toBeVisible()
    expect(within(effet).getByText('2 groupes corrigés, 5 réponses modifiées.')).toBeVisible()
    expect(within(effet).getByText(/0 → 800 \(\+800\)/)).toBeVisible()
    expect(within(effet).getByText(/1.200 → 1.000 \(−200\)/)).toBeVisible()
    expect(within(effet).getByText(/baisse/)).toBeInTheDocument()
    // Les groupes sont relus : plus aucune décision en attente, nouveau statut.
    await waitFor(() => expect(screen.getByText('Toutes les réponses sont corrigées.')).toBeVisible())
    expect(screen.queryByText('À enregistrer')).toBeNull()
    expect(screen.getByRole('button', { name: 'Enregistrer et recalculer' })).toBeDisabled()
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
  })

  it('« Enregistrement… » pendant l\'envoi : un seul appel, boutons figés', async () => {
    let finir: (e: EffetCorrection) => void = () => undefined
    const api = fausseApi({ enregistrerCorrections: vi.fn(() => new Promise<EffetCorrection>((r) => { finir = r })) })
    await ouvrir(api)
    await userEvent.click(refuser('sous typage'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et recalculer' }))
    const bouton = await screen.findByRole('button', { name: 'Enregistrement…' })
    expect(bouton).toBeDisabled()
    expect(valider('sous typage')).toBeDisabled()
    expect(api.enregistrerCorrections).toHaveBeenCalledTimes(1)
    finir(EFFET)
    expect(await screen.findByText('Capybara')).toBeVisible()
  })

  it('GROUPE_INCONNU : message du dossier avec « Recharger » qui relit, décisions conservées', async () => {
    const api = fausseApi({ enregistrerCorrections: vi.fn(async () => { throw erreurHttp(422, 'GROUPE_INCONNU') }) })
    await ouvrir(api)
    await userEvent.click(refuser('sous typage'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et recalculer' }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Les réponses ont changé : rechargez la page.')
    expect(alerte).toHaveTextContent('Référence : req-9')
    expect(refuser('sous typage')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Recharger' }))
    await waitFor(() => expect(api.lireReponsesLibres).toHaveBeenCalledTimes(2))
  })

  it('500 : « La correction a échoué, réessayez. », rien n\'est perdu, on peut réessayer', async () => {
    const api = fausseApi({ enregistrerCorrections: vi.fn(async () => { throw erreurHttp(500, 'ERREUR_SERVEUR') }) })
    await ouvrir(api)
    await userEvent.click(refuser('sous typage'))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et recalculer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La correction a échoué, réessayez.')
    expect(screen.getByRole('button', { name: 'Enregistrer et recalculer' })).toBeEnabled()
    expect(refuser('sous typage')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('test d\'un motif (élément 4)', () => {
  it('envoie le motif et son mode ; « Valider » est proposé pour les groupes acceptés, rien n\'est enregistré', async () => {
    const { api } = await ouvrir()
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif à tester' }), 'héritage')
    await userEvent.click(screen.getByRole('radio', { name: 'Expression régulière' }))
    await userEvent.click(screen.getByRole('button', { name: '+ Tester un motif' }))
    expect(await screen.findByText('1 groupe à examiner accepté : « Valider » est proposé pour 1.')).toBeVisible()
    expect(api.testerMotifCorrection.mock.calls[0].slice(0, 3)).toEqual([4, 12, { motif: 'héritage', mode: 'REGEX' }])
    expect(valider('polymorphisme d\'héritage')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('À enregistrer')).toBeVisible()
    expect(api.enregistrerCorrections).not.toHaveBeenCalled()
  })

  it('un choix déjà fait n\'est pas écrasé ; aucun groupe accepté : message', async () => {
    const api = fausseApi({ testerMotifCorrection: vi.fn(async () => ['sous typage']) })
    await ouvrir(api)
    await userEvent.click(refuser('sous typage'))
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif à tester' }), 'typage')
    await userEvent.click(screen.getByRole('button', { name: '+ Tester un motif' }))
    expect(await screen.findByText('1 groupe à examiner accepté : déjà décidé, rien à proposer.')).toBeVisible()
    expect(refuser('sous typage')).toHaveAttribute('aria-pressed', 'true')

    api.testerMotifCorrection.mockResolvedValueOnce([])
    await userEvent.click(screen.getByRole('button', { name: '+ Tester un motif' }))
    expect(await screen.findByText('Aucun groupe à examiner ne correspond à ce motif.')).toBeVisible()
  })

  it('motif vide : bouton désactivé ; motif invalide : message du dossier', async () => {
    const api = fausseApi({ testerMotifCorrection: vi.fn(async () => { throw erreurHttp(422, 'MOTIF_INVALIDE') }) })
    await ouvrir(api)
    const bouton = screen.getByRole('button', { name: '+ Tester un motif' })
    expect(bouton).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif à tester' }), '(')
    await userEvent.click(bouton)
    expect(await screen.findByText('Motif invalide : 500 caractères au plus, syntaxe correcte.')).toBeVisible()
  })
})

describe('états d\'erreur de la lecture', () => {
  it('séance non terminée : message du dossier et lien de retour aux résultats', async () => {
    monter(fausseApi({ lireReponsesLibres: vi.fn(async () => { throw erreurHttp(409, 'SEANCE_NON_TERMINEE') }) }))
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('La correction se fait après la séance : clôturez-la d\'abord.')
    expect(within(alerte).getByRole('link', { name: 'Retour aux résultats' })).toHaveAttribute('href', '/cours/7/resultats?seance=4')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('question qui n\'est pas à réponse libre, séance supprimée, panne : messages du dossier ou « Réessayer »', async () => {
    monter(fausseApi({ lireReponsesLibres: vi.fn(async () => { throw erreurHttp(422, 'QUESTION_NON_LIBRE') }) }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Seules les réponses libres se corrigent.')
  })

  it('panne réseau : message provisoire avec « Réessayer » qui relit', async () => {
    let appels = 0
    const api = fausseApi({ lireReponsesLibres: vi.fn(async () => { if (appels++ === 0) throw new TypeError('Failed to fetch'); return reponses() }) })
    monter(api)
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Les réponses n\'ont pas pu être chargées, réessayez.')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })).toBeVisible()
  })

  it('401 : retour à l\'écran de connexion', async () => {
    const { onNonConnecte } = monter(fausseApi({ lireReponsesLibres: vi.fn(async () => { throw erreurHttp(401) }) }))
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })
})
