// Route de E10 (plan UC17, D1 et D2) : `/cours/:idCours/resultats`. Faux `fetch`, aucun serveur.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RouteResultats } from './RouteResultats.tsx'

const reponse = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const COURS = { idCours: 4, titre: 'CM 1 Programmation avancée', idVersion: 9, numeroVersion: 2, nbPages: 12, nbQuiz: 2, dateModification: '2026-10-01T10:00:00', archive: false }
const SEANCES = [
  { idSession: 31, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: false, nbParticipants: 1 },
  { idSession: 32, dateCloture: '2026-10-13T14:00:00+02:00', idQuiz: 8, titreQuiz: 'Quiz 2', estNote: false, nbParticipants: 1 },
]
const resultats = (idSession: number) => ({
  idSession, titreQuiz: `Quiz ${idSession}`, dateCloture: SEANCES.find((s) => s.idSession === idSession)!.dateCloture, estNote: false,
  nbQuestions: 0, nbParticipants: 1, nbReponsesAExaminer: 0, synthese: null, questions: [],
  participants: [{ rang: 1, idParticipant: 1, pseudonyme: 'Capybara', identiteVerifiee: false, points: [], total: 0 }],
})

function Connexion() {
  const { pathname, search } = useLocation()
  return <p>connexion : {pathname + search}</p>
}

function Correction() {
  const { pathname } = useLocation()
  return <p>correction : {pathname}</p>
}

function monter(entree: string, repondre: (chemin: string) => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => repondre(new URL(String(url)).pathname))
  vi.stubGlobal('fetch', faux)
  render(
    <MemoryRouter initialEntries={[entree]}>
      <Routes>
        <Route path="/cours/:idCours/resultats" element={<RouteResultats />} />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/cours/:idCours/resultats/:idSession/corrections/:idQuestion" element={<Correction />} />
      </Routes>
    </MemoryRouter>,
  )
  return faux
}

const routeNormale = (chemin: string) => {
  if (chemin === '/api/cours/4') return reponse(COURS)
  if (chemin === '/api/cours/4/sessions') return reponse(SEANCES)
  const m = /^\/api\/sessions\/(\d+)\/resultats$/.exec(chemin)
  return m ? reponse(resultats(Number(m[1]))) : reponse({ error: 'Ressource introuvable.', request_id: 'r' }, 404)
}

describe('RouteResultats', () => {
  it.each(['abc', '0', '-3', '1.5'])('identifiant %j : « Cours introuvable. », aucun appel au back', (id) => {
    const faux = monter(`/cours/${id}/resultats`, routeNormale)
    expect(screen.getByRole('alert')).toHaveTextContent('Cours introuvable.')
    expect(faux).not.toHaveBeenCalled()
  })

  it('sans séance dans l\'adresse : liste des séances, de la plus récente à la plus ancienne (QUIZZARD-191)', async () => {
    const faux = monter('/cours/4/resultats', routeNormale)
    const seances = await screen.findAllByRole('listitem')
    expect(seances.map((s) => s.textContent)).toEqual([
      expect.stringMatching(/^13 octobre 14 h 00 Quiz 2 Non noté 1 participant$/),
      expect.stringMatching(/^6 octobre 10 h 15 Quiz 1 Non noté 1 participant$/),
    ])
    expect(screen.getByRole('link', { name: 'Mes cours' })).toHaveAttribute('href', '/cours')
    expect(faux.mock.calls.some(([url]) => String(url).endsWith('/resultats'))).toBe(false)

    await userEvent.click(screen.getByRole('link', { name: /6 octobre/ }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Séance du 6 octobre' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Séances' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Séances terminées' })).toBeInTheDocument()
  })

  it('une seule séance : la liste s\'affiche quand même', async () => {
    monter('/cours/4/resultats', (chemin) => (chemin === '/api/cours/4/sessions' ? reponse(SEANCES.slice(0, 1)) : routeNormale(chemin)))
    expect(await screen.findAllByRole('listitem')).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: 'Séance du 6 octobre' })).toBeNull()
  })

  it('liste en panne : message et « Réessayer »', async () => {
    let panne = true
    monter('/cours/4/resultats', (chemin) => (chemin === '/api/cours/4/sessions' && panne
      ? reponse({ error: 'x', request_id: 'r-5', code: 'ERREUR_SERVEUR' }, 500)
      : routeNormale(chemin)))
    expect(await screen.findByRole('alert')).toHaveTextContent('r-5')
    panne = false
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findAllByRole('listitem')).toHaveLength(2)
  })

  it('E10 lit l\'historique, la séance demandée et le titre du cours (donné par app à resultat)', async () => {
    const faux = monter('/cours/4/resultats?seance=32', routeNormale)
    expect(await screen.findByRole('heading', { level: 2, name: 'Séance du 13 octobre' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Résultats · CM 1 Programmation avancée')
    const chemins = faux.mock.calls.map(([url]) => new URL(String(url)).pathname)
    expect(chemins).toEqual(expect.arrayContaining(['/api/cours/4', '/api/cours/4/sessions', '/api/sessions/32/resultats']))
  })

  it('?seance={idSession} : cette séance est ouverte ; une valeur illisible est ignorée', async () => {
    monter('/cours/4/resultats?seance=31', routeNormale)
    expect(await screen.findByRole('heading', { level: 2, name: 'Séance du 6 octobre' })).toBeInTheDocument()
  })

  it('?seance=abc : la liste des séances', async () => {
    monter('/cours/4/resultats?seance=abc', routeNormale)
    expect(await screen.findByRole('heading', { level: 2, name: 'Séances terminées' })).toBeInTheDocument()
  })

  it('cours archivé : étiquette « Cours archivé » ; l\'historique reste consultable (D15)', async () => {
    monter('/cours/4/resultats?seance=32', (chemin) => (chemin === '/api/cours/4' ? reponse({ ...COURS, archive: true }) : routeNormale(chemin)))
    expect(await screen.findByText('Cours archivé')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Séance du 13 octobre' })).toBeInTheDocument()
  })

  it('lecture du cours en échec : l\'écran s\'ouvre avec le seul titre « Résultats »', async () => {
    monter('/cours/4/resultats?seance=32', (chemin) => (chemin === '/api/cours/4' ? reponse({ error: 'x', request_id: 'r' }, 500) : routeNormale(chemin)))
    expect(await screen.findByRole('heading', { level: 2, name: 'Séance du 13 octobre' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Résultats')
  })

  it('401 : /connexion avec le retour vers E10, séance précise conservée', async () => {
    monter('/cours/4/resultats?seance=31', () => reponse({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    expect(await screen.findByText(`connexion : /connexion?retour=${encodeURIComponent('/cours/4/resultats?seance=31')}`)).toBeInTheDocument()
  })

  it('cours sans séance : message, et le titre du cours reste affiché', async () => {
    monter('/cours/4/resultats', (chemin) => (chemin === '/api/cours/4/sessions' ? reponse([]) : routeNormale(chemin)))
    expect(await screen.findByText('Aucune séance terminée pour ce cours.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('CM 1 Programmation avancée'))
  })

  it('« Réponses libres à corriger » ouvre E11 sur la première question à examiner de la séance (UC16)', async () => {
    const libre = (idQuestion: number, position: number, aExaminer: number) => ({
      idQuestion, position, enonce: `Question ${position}`, type: 'REPONSE_LIBRE', tauxReussite: 0.5, tempsMoyenMs: 1000,
      repartition: [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 3 }, { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: aExaminer }],
    })
    monter('/cours/4/resultats?seance=31', (chemin) => {
      const m = /^\/api\/sessions\/(\d+)\/resultats$/.exec(chemin)
      if (m) return reponse({ ...resultats(31), nbReponsesAExaminer: 5, nbQuestions: 2, questions: [libre(10, 1, 0), libre(11, 2, 5)] })
      return routeNormale(chemin)
    })
    await userEvent.click(await screen.findByRole('button', { name: '5 réponses libres à corriger' }))
    expect(screen.getByText('correction : /cours/4/resultats/31/corrections/11')).toBeInTheDocument()
  })

  it('le lien « Corriger » d\'une question ouvre E11 sur cette question', async () => {
    const question = {
      idQuestion: 10, position: 1, enonce: 'Question 1', type: 'REPONSE_LIBRE', tauxReussite: 0.5, tempsMoyenMs: 1000,
      repartition: [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 3 }],
    }
    monter('/cours/4/resultats?seance=32', (chemin) => {
      const m = /^\/api\/sessions\/(\d+)\/resultats$/.exec(chemin)
      return m ? reponse({ ...resultats(Number(m[1])), nbQuestions: 1, questions: [question] }) : routeNormale(chemin)
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Corriger les réponses de la question 1' }))
    expect(screen.getByText('correction : /cours/4/resultats/32/corrections/10')).toBeInTheDocument()
  })
})
