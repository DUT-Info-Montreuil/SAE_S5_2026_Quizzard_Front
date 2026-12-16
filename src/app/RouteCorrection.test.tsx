// Route de E11 (plan UC16, D1) : `/cours/:idCours/resultats/:idSession/corrections/:idQuestion`. Faux `fetch`, aucun serveur.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RouteCorrection } from './RouteCorrection.tsx'

const reponse = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const REPONSES = {
  idSession: 4,
  idQuestion: 12,
  enonce: 'Expliquez le polymorphisme',
  motifs: [{ motif: 'polymorphisme', mode: 'SIMPLE' }],
  groupes: [
    { texteNormalise: 'sous typage', exemple: 'Sous-typage', nbReponses: 2, statut: 'A_EXAMINER' },
    { texteNormalise: 'polymorphisme', exemple: 'Polymorphisme', nbReponses: 5, statut: 'ACCEPTEE_PAR_MOTIF' },
  ],
  resteAExaminer: 2,
}
const EFFET = {
  idSession: 4, idQuestion: 12, nbGroupesCorriges: 1, nbReponsesModifiees: 2, resteAExaminer: 0,
  participantsModifies: [{ idParticipant: 1, pseudonyme: 'Capybara', ancienScore: 0, nouveauScore: 800 }],
}

function Connexion() {
  const { pathname, search } = useLocation()
  return <p>connexion : {pathname + search}</p>
}

function Resultats() {
  const { pathname, search } = useLocation()
  return <p>résultats : {pathname + search}</p>
}

function monter(entree: string, repondre: (chemin: string, methode: string) => Response) {
  const faux = vi.fn<typeof fetch>(async (url, init) => {
    const chemin = new URL(String(url)).pathname
    if (chemin === '/api/auth/csrf') return reponse({ headerName: 'X-XSRF-TOKEN', token: 'jeton' })
    return repondre(chemin, init?.method ?? 'GET')
  })
  vi.stubGlobal('fetch', faux)
  render(
    <MemoryRouter initialEntries={[entree]}>
      {/* Navigation interne vers une autre question de la même route (le composant n'est pas démonté par le routeur). */}
      <Link to="/cours/7/resultats/4/corrections/13">Question suivante</Link>
      <Routes>
        <Route path="/cours/:idCours/resultats/:idSession/corrections/:idQuestion" element={<RouteCorrection />} />
        <Route path="/cours/:idCours/resultats" element={<Resultats />} />
        <Route path="/connexion" element={<Connexion />} />
      </Routes>
    </MemoryRouter>,
  )
  return faux
}

const normale = (chemin: string, methode: string) => {
  if (chemin === '/api/sessions/4/questions/12/reponses-libres') return reponse(REPONSES)
  if (chemin === '/api/sessions/4/questions/12/corrections' && methode === 'PUT') return reponse(EFFET)
  return reponse({ error: 'Ressource introuvable.', request_id: 'r' }, 404)
}

describe('RouteCorrection', () => {
  it.each([['abc', '4', '12'], ['0', '4', '12'], ['7', '-4', '12'], ['7', '4.5', '12']])(
    'cours %j ou séance %j mal formés : message de la séance introuvable, aucun appel au back',
    (cours, session, question) => {
      const faux = monter(`/cours/${cours}/resultats/${session}/corrections/${question}`, normale)
      expect(screen.getByRole('alert')).toHaveTextContent('Cette séance n\'existe pas ou a été supprimée.')
      expect(faux).not.toHaveBeenCalled()
    },
  )

  it.each(['abc', '0', '-2', '1.5'])('question %j mal formée : « Question introuvable. », aucun appel au back', (question) => {
    const faux = monter(`/cours/7/resultats/4/corrections/${question}`, normale)
    expect(screen.getByRole('alert')).toHaveTextContent('Question introuvable.')
    expect(faux).not.toHaveBeenCalled()
  })

  it('lit les groupes de la question de la séance et montre l\'énoncé ; « ← Résultats » revient sur la même séance', async () => {
    const faux = monter('/cours/7/resultats/4/corrections/12', normale)
    expect(await screen.findByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })).toBeInTheDocument()
    const chemins = faux.mock.calls.map(([url]) => new URL(String(url)).pathname)
    expect(chemins).toEqual(['/api/sessions/4/questions/12/reponses-libres'])
    await userEvent.click(screen.getByRole('link', { name: '← Résultats' }))
    expect(screen.getByText('résultats : /cours/7/resultats?seance=4')).toBeInTheDocument()
  })

  it('enregistre les décisions de la question de l\'adresse, sans identité ni texte dans l\'adresse', async () => {
    const faux = monter('/cours/7/resultats/4/corrections/12', normale)
    await screen.findByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })
    await userEvent.click(screen.getByRole('button', { name: 'Valider « Sous-typage »' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer et recalculer' }))
    expect(await screen.findByText('Capybara')).toBeInTheDocument()
    const put = faux.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(new URL(String(put[0])).pathname).toBe('/api/sessions/4/questions/12/corrections')
    expect(JSON.parse(String(put[1]?.body))).toEqual({ decisions: [{ texteNormalise: 'sous typage', decision: 'VALIDEE' }] })
    expect(new Headers(put[1]?.headers).get('X-XSRF-TOKEN')).toBe('jeton')
  })

  it('401 : /connexion avec le retour vers cette correction', async () => {
    monter('/cours/7/resultats/4/corrections/12', () => reponse({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    expect(await screen.findByText(`connexion : /connexion?retour=${encodeURIComponent('/cours/7/resultats/4/corrections/12')}`)).toBeInTheDocument()
  })

  it('passer à une autre question dans l\'application repart d\'un état neuf : décisions locales perdues, nouvelle lecture', async () => {
    const faux = monter('/cours/7/resultats/4/corrections/12', (chemin, methode) =>
      chemin === '/api/sessions/4/questions/13/reponses-libres' ? reponse({ ...REPONSES, idQuestion: 13, enonce: 'Autre question' }) : normale(chemin, methode))
    await screen.findByRole('heading', { level: 2, name: 'Expliquez le polymorphisme' })
    await userEvent.click(screen.getByRole('button', { name: 'Valider « Sous-typage »' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif à tester' }), 'abc')
    expect(screen.getByText('À enregistrer')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Question suivante' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Autre question' })).toBeInTheDocument()
    expect(screen.queryByText('À enregistrer')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Motif à tester' })).toHaveValue('')
    expect(faux.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual([
      '/api/sessions/4/questions/12/reponses-libres', '/api/sessions/4/questions/13/reponses-libres',
    ])
  })

  it('une autre question de l\'adresse repart d\'un état neuf', async () => {
    const faux = monter('/cours/7/resultats/4/corrections/13', (chemin) =>
      chemin === '/api/sessions/4/questions/13/reponses-libres' ? reponse({ ...REPONSES, idQuestion: 13, enonce: 'Autre question' }) : normale(chemin, 'GET'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Autre question' })).toBeInTheDocument()
    expect(new URL(String(faux.mock.calls[0][0])).pathname).toBe('/api/sessions/4/questions/13/reponses-libres')
  })
})
