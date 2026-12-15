// Parcours E1 → écran d'arrivée (plan UC1, D1 à D3) : retour par l'adresse ou par l'état de navigation, rôle.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { InitialEntry } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { RouteConnexion } from './RouteConnexion.tsx'

const json = (corps: unknown, statut = 200) => Response.json(corps, { status: statut })

function back(role: 'ENSEIGNANT' | 'ADMINISTRATEUR') {
  vi.stubGlobal('fetch', async (url: string) => {
    const chemin = new URL(url).pathname
    if (chemin === '/api/auth/moi') return json({ error: 'Vous devez être connecté.', request_id: 'r' }, 401)
    if (chemin === '/api/auth/csrf') return json({ token: 'jeton' })
    return json({ idEnseignant: 1, nom: 'Bossard', prenom: 'Aurélien', role })
  })
}

function afficher(entree: InitialEntry) {
  const routeur = createMemoryRouter(
    [
      { path: '/connexion', Component: RouteConnexion },
      { path: '/cours', element: <h1>Mes cours</h1> },
      { path: '/cours/:idCours/editeur', element: <h1>Éditeur</h1> },
      { path: '/administration', element: <h1>Administration</h1> },
    ],
    { initialEntries: ['/autre', entree], initialIndex: 1 },
  )
  render(<RouterProvider router={routeur} />)
  return routeur
}

async function seConnecter() {
  const utilisateur = userEvent.setup()
  await utilisateur.type(screen.getByLabelText('Identifiant'), 'abossard')
  await utilisateur.type(screen.getByLabelText('Mot de passe'), 'secret')
  await utilisateur.click(screen.getByRole('button', { name: 'Se connecter' }))
}

describe('après la connexion', () => {
  it('enseignant sans retour : E2', async () => {
    back('ENSEIGNANT')
    afficher('/connexion')
    await seConnecter()
    expect(await screen.findByRole('heading', { name: 'Mes cours' })).toBeVisible()
  })

  it('enseignant, ?retour= : écran demandé, E1 remplacé dans l\'historique', async () => {
    back('ENSEIGNANT')
    const routeur = afficher('/connexion?retour=%2Fcours%2F4%2Fediteur')
    await seConnecter()
    expect(await screen.findByRole('heading', { name: 'Éditeur' })).toBeVisible()
    expect(routeur.state.location.pathname).toBe('/cours/4/editeur')
    expect(routeur.state.historyAction).toBe('REPLACE')
  })

  it('enseignant, état de navigation {retour} (E2, E4)', async () => {
    back('ENSEIGNANT')
    afficher({ pathname: '/connexion', state: { retour: '/cours/4/editeur' } })
    await seConnecter()
    expect(await screen.findByRole('heading', { name: 'Éditeur' })).toBeVisible()
  })

  it('retour vers un autre site : ignoré, E2', async () => {
    back('ENSEIGNANT')
    afficher('/connexion?retour=https%3A%2F%2Fexemple.test')
    await seConnecter()
    expect(await screen.findByRole('heading', { name: 'Mes cours' })).toBeVisible()
  })

  it('administrateur : E12, jamais l\'écran enseignant demandé', async () => {
    back('ADMINISTRATEUR')
    afficher('/connexion?retour=%2Fcours%2F4%2Fediteur')
    await seConnecter()
    expect(await screen.findByRole('heading', { name: 'Administration' })).toBeVisible()
  })
})
