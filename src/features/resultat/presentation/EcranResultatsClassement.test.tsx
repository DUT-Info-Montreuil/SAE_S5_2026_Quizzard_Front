// E10Bis « Résultats d'un classement » (QUIZZARD-223), sur le modèle de E10. Fausses routes, aucun réseau.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ApiResultatsClassement } from '../application/useResultatsClassement.ts'
import type { ResultatsSeance, SeanceResumee } from '../domain/resultat.ts'
import type { ClassementResultats } from '../domain/resultatsClassement.ts'
import { EcranResultatsClassement } from './EcranResultatsClassement.tsx'

const CLASSEMENT: ClassementResultats = {
  idClassement: 6, nom: 'Semestre 5', type: 'CUMULE', nbQuiz: 3, nbCours: 2, nombreParticipants: 2,
  quiz: [
    { idQuiz: 10, titre: 'Quiz 1', archive: false, idCours: 1, titreCours: 'CM 1' },
    { idQuiz: 11, titre: 'Quiz 2', archive: true, idCours: 1, titreCours: 'CM 1' },
    { idQuiz: 20, titre: 'Quiz A', archive: false, idCours: 2, titreCours: 'TD 3' },
  ],
  lignes: [
    { rang: 1, pseudonyme: 'Lili', scoreTotal: 2400, nombreSeances: 3 },
    { rang: 2, pseudonyme: 'Zébulon', scoreTotal: 1800, nombreSeances: 2 },
  ],
}
const seance = (idSession: number, idQuiz: number, titreQuiz: string, jour: string, estNote = false, nbParticipants = 2): SeanceResumee =>
  ({ idSession, idQuiz, titreQuiz, dateCloture: `2026-${jour}T10:15:00+02:00`, estNote, nbParticipants })
const SEANCES: Record<number, SeanceResumee[]> = {
  // Séance 33 : quiz du même cours, hors du classement, jamais affichée.
  // Séances 34 et 35 : terminées sans participant, le classement ne les compte pas (quiz 11 : aucune séance jouée).
  1: [seance(35, 11, 'Quiz 2', '10-22', false, 0), seance(34, 10, 'Quiz 1', '10-21', false, 0), seance(33, 99, 'Autre', '10-20'), seance(31, 10, 'Quiz 1', '10-13', true), seance(30, 10, 'Quiz 1', '10-06')],
  2: [seance(40, 20, 'Quiz A', '10-09')],
}
const joueur = (pseudonyme: string, points: number[], identite: string | null = null) => ({
  rang: 1, idParticipant: 1, pseudonyme, identite, identiteVerifiee: identite !== null,
  points: points.map((p, i) => ({ idQuestion: i + 1, points: p })), total: points.reduce((a, b) => a + b, 0),
})
const QUESTIONS = [1, 2].map((n) => ({ idQuestion: n, position: n, enonce: `Énoncé ${n}` }))
const synthese = (reussiteMoyenne: number | null) =>
  ({ questions: QUESTIONS, participants: [], synthese: { reussiteMoyenne, scoreMoyen: 1, tempsMoyenMs: reussiteMoyenne === null ? null : 14_000 } }) as unknown as ResultatsSeance

function afficher(surcharge: Partial<ApiResultatsClassement> = {}) {
  const api: ApiResultatsClassement = {
    lireClassement: vi.fn(async () => CLASSEMENT),
    listerClassements: vi.fn(async () => [{ idClassement: 6, nom: 'Semestre 5' }, { idClassement: 7, nom: 'Partiel' }]),
    listerSeances: vi.fn(async (idCours: number) => SEANCES[idCours]),
    lireResultats: vi.fn(async (idSession: number) => synthese(idSession === 40 ? null : 0.66)),
    ...surcharge,
  }
  const onNonConnecte = vi.fn()
  const onChoisir = vi.fn()
  render(
    <MemoryRouter>
      <EcranResultatsClassement idClassement={6} api={api} onNonConnecte={onNonConnecte} onChoisir={onChoisir} />
    </MemoryRouter>,
  )
  return { api, onNonConnecte, onChoisir }
}

const lignes = (tableau: HTMLElement) =>
  within(tableau).getAllByRole('row').slice(1).map((l) => [...l.children].map((c) => c.textContent))

describe('E10Bis « Résultats d\'un classement »', () => {
  it('titre, résumé et cartes', async () => {
    afficher()
    expect(await screen.findByRole('heading', { level: 2, name: 'Semestre 5' })).toBeVisible()
    expect(screen.getByText('3 quiz · 2 cours · 2 participants · classement cumulé')).toBeVisible()
    expect(await screen.findByText('Séances jouées')).toBeVisible()
    const cartes = [...document.querySelectorAll('.carte-synthese')].map((c) => [...c.children].map((e) => e.textContent))
    expect(cartes).toEqual([['Participants', '2'], ['Quiz reliés', '3'], ['Séances jouées', '3'], ['Meilleur score', '2\u00a0400']])
    expect(screen.getByRole('link', { name: 'Mes classements' })).toHaveAttribute('href', '/classements')
  })

  it('une ligne par séance, dans l\'ordre du semestre, avec les moyennes du serveur ; le quiz ouvre E10', async () => {
    const { api } = afficher()
    const tableau = await screen.findByRole('table', { name: 'Résultats par séance' })
    expect(within(tableau).getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Quiz 1', '/cours/1/resultats?seance=30'], ['Quiz A', '/cours/2/resultats?seance=40'], ['Quiz 1', '/cours/1/resultats?seance=31'],
    ])
    await waitFor(() => expect(within(tableau).getAllByRole('img', { name: /66\s%\sde réussite, 34\s%\snon réussi/ })).toHaveLength(2))
    const [premiere, sansReponse, notee] = within(tableau).getAllByRole('row').slice(1)
    expect(premiere).toHaveTextContent('CM 1 · 6 oct. 2026 · Non noté · 2 participants')
    expect(premiere).toHaveTextContent(/66 %14 s$/)
    expect(sansReponse).toHaveTextContent(/Aucune réponse——$/)
    expect(notee).toHaveTextContent('· Noté ·')
    expect(screen.getByText('Sans séance jouée : Quiz 2.')).toBeVisible()
    expect(api.listerSeances).toHaveBeenCalledTimes(2)
  })

  it('moyennes d\'une séance illisibles : tiret, le reste est affiché', async () => {
    afficher({ lireResultats: async (id) => { if (id === 30) throw new ErreurHttp(500, null); return synthese(0.5) } })
    const tableau = await screen.findByRole('table', { name: 'Résultats par séance' })
    await waitFor(() => expect(within(tableau).getAllByRole('img')).toHaveLength(2))
    expect(within(tableau).getAllByRole('row')[1]).toHaveTextContent(/——$/)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('participants, et filtre « Étudiant… » sans accents', async () => {
    afficher()
    const tableau = await screen.findByRole('table', { name: 'Résultats par participant' })
    expect(lignes(tableau)).toEqual([['1', 'Lili', '3', '2\u00a0400'], ['2', 'Zébulon', '2', '1\u00a0800']])
    await userEvent.type(screen.getByRole('searchbox', { name: 'Étudiant' }), 'zeb')
    expect(lignes(tableau)).toHaveLength(1)
    expect(screen.getByText('1 sur 2 participants')).toBeVisible()
  })

  it('points d\'un étudiant par séance et par question, retrouvé par son pseudonyme sans la casse (QUIZZARD-225)', async () => {
    const participants: Record<number, unknown[]> = {
      30: [joueur('Lili', [500, 300]), joueur('Zébulon', [900, 0])],
      40: [joueur(' lili', [1000, 0]), joueur('Zébulon', [900, 0])],
      31: [joueur('Lili', [0, 600])],
    }
    afficher({ lireResultats: async (id) => ({ ...synthese(0.5), participants: participants[id] }) as ResultatsSeance })
    const bouton = await screen.findByRole('button', { name: 'Lili' })
    await userEvent.click(bouton)
    const detail = await screen.findByRole('list', { name: 'Points de Lili par séance' })
    expect(within(detail).getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      '1. Quiz 1 · 6 oct. 2026Q1 : 500Q2 : 300Total : 800',
      '2. Quiz A · 9 oct. 2026Q1 : 1\u00a0000Q2 : 0Total : 1\u00a0000',
      '3. Quiz 1 · 13 oct. 2026Q1 : 0Q2 : 600Total : 600',
    ])
    expect(within(detail).getAllByRole('link')[1]).toHaveAttribute('href', '/cours/2/resultats?seance=40')
    await userEvent.click(bouton)
    expect(screen.queryByRole('list', { name: 'Points de Lili par séance' })).toBeNull()
  })

  it('détail impossible à rattacher (séance illisible) : message, jamais les points d\'un autre', async () => {
    afficher({ lireResultats: async (id) => { if (id === 30) throw new ErreurHttp(500, null); return synthese(0.5) } })
    await userEvent.click(await screen.findByRole('button', { name: 'Lili' }))
    expect(await screen.findByText(/^Le détail de cet étudiant n'est pas disponible\./)).toBeVisible()
  })

  it('choix d\'un autre classement ; sans la liste, pas de sélecteur', async () => {
    const { onChoisir } = afficher()
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Classement' }), 'Partiel')
    expect(onChoisir).toHaveBeenCalledExactlyOnceWith(7)
  })

  it('aucune séance terminée : message, tableau vide', async () => {
    afficher({ lireClassement: async () => ({ ...CLASSEMENT, nombreParticipants: 0, lignes: [] }), listerSeances: async () => [] })
    expect(await screen.findByText('Aucune séance jouée pour ces quiz.')).toBeVisible()
    expect(screen.getByText('Aucun participant dans ce classement.')).toBeVisible()
    expect(screen.queryByText('Meilleur score')).toBeNull()
  })

  it('classement illisible : message, référence et « Réessayer »', async () => {
    let essai = 0
    afficher({
      lireClassement: async () => {
        if (++essai === 1) throw new ErreurHttp(404, { error: 'Classement introuvable.', request_id: 'r-4', code: 'CLASSEMENT_INTROUVABLE' })
        return CLASSEMENT
      },
    })
    const alerte = await screen.findByRole('alert')
    expect(alerte).toHaveTextContent('Classement introuvable.')
    expect(alerte).toHaveTextContent('r-4')
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Semestre 5' })).toBeVisible()
  })

  it('séances illisibles : les participants restent, « Réessayer » relit les séances', async () => {
    let panne = true
    const { api } = afficher({
      listerSeances: async (idCours) => {
        if (panne) throw new ErreurHttp(500, null)
        return SEANCES[idCours]
      },
    })
    const alerte = await screen.findByRole('alert')
    expect(screen.getByRole('table', { name: 'Résultats par participant' })).toBeVisible()
    panne = false
    await userEvent.click(within(alerte).getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('table', { name: 'Résultats par séance' })).toBeVisible()
    expect(api.lireClassement).toHaveBeenCalledOnce()
  })

  it('401 : retour à la connexion', async () => {
    const { onNonConnecte } = afficher({ lireClassement: async () => { throw new ErreurHttp(401, null) } })
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalledOnce())
  })
})
