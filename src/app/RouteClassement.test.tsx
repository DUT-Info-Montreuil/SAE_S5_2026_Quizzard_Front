// Route de E6 (plan UC11, D11) : `/seances/:idSession/classement`. Faux `fetch`, aucun serveur, aucun STOMP réel.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RouteClassement } from './RouteClassement.tsx'

const CORPS = {
  titre: 'Quiz 1', position: 1, cumule: false, nombreParticipants: 1,
  lignes: [{ rang: 1, pseudonyme: 'Alice', scoreTotal: 900, evolution: 0 }],
}

function Ailleurs() {
  const { pathname, search, state } = useLocation()
  return <p>ailleurs : {pathname + search} {JSON.stringify(state)}</p>
}

const reponse = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function monter(entree: string | { pathname: string, state: unknown }, repondre: (chemin: string) => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => repondre(new URL(String(url)).pathname))
  vi.stubGlobal('fetch', faux)
  render(
    <MemoryRouter initialEntries={[entree]}>
      <Routes>
        <Route path="/seances/:idSession/classement" element={<RouteClassement />} />
        <Route path="/seances/:idSession" element={<Ailleurs />} />
        <Route path="/cours/:idCours/presentation/:idSession" element={<Ailleurs />} />
        <Route path="/connexion" element={<Ailleurs />} />
        <Route path="/cours/:idCours/editeur" element={<Ailleurs />} />
      </Routes>
    </MemoryRouter>,
  )
  return faux
}

describe('RouteClassement', () => {
  it.each(['abc', '0', '-3', '1.5'])('identifiant %j : séance introuvable, aucun appel au back', (id) => {
    const faux = monter(`/seances/${id}/classement`, () => reponse(CORPS))
    expect(screen.getByRole('alert')).toHaveTextContent('Cette séance n\'existe pas ou a été supprimée.')
    expect(faux).not.toHaveBeenCalled()
  })

  it('lit le classement de la séance de l\'adresse (REST) et l\'affiche', async () => {
    const faux = monter('/seances/7/classement', (chemin) => reponse(chemin === '/api/sessions/7/classement' ? CORPS : { codeAcces: 'AB12' }))
    expect(await screen.findByText('Alice')).toBeInTheDocument()
    expect(faux.mock.calls.map(([url]) => new URL(String(url)).pathname)).toContain('/api/sessions/7/classement')
  })

  it('« Retour au quiz » : retour à E5, avec le même état (retour vers l\'éditeur conservé)', async () => {
    monter(
      { pathname: '/seances/7/classement', state: { retour: '/cours/3/editeur' } },
      (chemin) => reponse(chemin === '/api/sessions/7/classement' ? CORPS : { codeAcces: 'AB12' }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Retour au quiz' }))
    expect(await screen.findByText('ailleurs : /seances/7 {"retour":"/cours/3/editeur"}')).toBeInTheDocument()
  })

  const lireClassement = (chemin: string) => reponse(chemin === '/api/sessions/7/classement' ? CORPS : { codeAcces: 'AB12' })

  it('ouvert depuis une page du cours : « Page suivante du cours » mène à l\'étape suivante de E13 (QUIZZARD-181)', async () => {
    monter('/seances/7/classement?cours=3&etape=5', lireClassement)
    await userEvent.click(await screen.findByRole('button', { name: 'Page suivante du cours' }))
    expect(await screen.findByText(/^ailleurs : \/cours\/3\/presentation\/7\?etape=6 /)).toBeInTheDocument()
  })

  it('ouvert depuis E5 pendant la présentation du cours : « Retour au quiz » revient à E5 avec le cours', async () => {
    monter('/seances/7/classement?cours=3&etape=5&depuis=question', lireClassement)
    await userEvent.click(await screen.findByRole('button', { name: 'Retour au quiz' }))
    expect(await screen.findByText(/^ailleurs : \/seances\/7\?cours=3&etape=5 /)).toBeInTheDocument()
  })

  it('401 : /connexion avec le retour vers E6', async () => {
    monter('/seances/7/classement', () => reponse({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    expect(await screen.findByText(/ailleurs : \/connexion\?retour=%2Fseances%2F7%2Fclassement/)).toBeInTheDocument()
  })

  it('séance d\'un autre enseignant (403) : message, puis « Retour à l\'éditeur » vers l\'adresse d\'origine', async () => {
    monter(
      { pathname: '/seances/7/classement', state: { retour: '/cours/3/editeur' } },
      (chemin) => chemin.endsWith('/classement')
        ? reponse({ error: 'Action non autorisée.', request_id: 'r' }, 403)
        : reponse({ codeAcces: 'AB12' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Action non autorisée.')
    await userEvent.click(screen.getByRole('button', { name: 'Retour à l\'éditeur' }))
    expect(await screen.findByText(/ailleurs : \/cours\/3\/editeur/)).toBeInTheDocument()
  })
})
