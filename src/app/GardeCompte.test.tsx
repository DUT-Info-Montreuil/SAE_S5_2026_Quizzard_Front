// Garde des écrans enseignant et de E12 (plan UC1, D5).
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'
import { GardeCompte } from './GardeCompte.tsx'

const json = (corps: unknown, statut = 200) => Response.json(corps, { status: statut })
const profil = (role: string) => json({ idEnseignant: 1, nom: 'Bossard', prenom: 'Aurélien', role })

/** `moi` : réponse de `GET /api/auth/moi`. Renvoie le faux `fetch`, pour compter les appels. */
function back(moi: () => Response) {
  const faux = vi.fn(async (url: string) => {
    expect(new URL(url).pathname).toBe('/api/auth/moi')
    return moi()
  })
  vi.stubGlobal('fetch', faux)
  return faux
}

function afficher(chemin: string) {
  const routeur = createMemoryRouter(
    [
      { path: '/connexion', element: <h1>Connexion</h1> },
      {
        element: <GardeCompte role="ENSEIGNANT" />,
        children: [
          {
            path: '/cours',
            element: <><h1>Mes cours</h1><CompteConnecte onDeconnecte={() => {}} /></>,
          },
          { path: '/cours/:idCours/resultats', element: <h1>Résultats</h1> },
        ],
      },
      {
        element: <GardeCompte role="ADMINISTRATEUR" />,
        children: [{ path: '/administration', element: <h1>Administration</h1> }],
      },
    ],
    { initialEntries: [chemin] },
  )
  render(<RouterProvider router={routeur} />)
  return routeur
}

describe('écran enseignant', () => {
  it('enseignant connecté : écran affiché, profil donné à l\'en-tête sans relire /moi', async () => {
    const faux = back(() => profil('ENSEIGNANT'))
    afficher('/cours')
    expect(await screen.findByRole('heading', { name: 'Mes cours' })).toBeVisible()
    expect(screen.getByText('A. Bossard')).toBeVisible()
    expect(faux).toHaveBeenCalledOnce()
  })

  it('401 : E1 avec retour sur l\'écran demandé', async () => {
    back(() => json({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    const routeur = afficher('/cours/4/resultats?seance=9')
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible()
    expect(routeur.state.location.search).toBe('?retour=%2Fcours%2F4%2Fresultats%3Fseance%3D9')
  })

  it('administrateur : E12, jamais l\'espace enseignant', async () => {
    back(() => profil('ADMINISTRATEUR'))
    afficher('/cours')
    expect(await screen.findByRole('heading', { name: 'Administration' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Mes cours' })).toBeNull()
  })

  it('route /moi absente (SECURITE_OUVERTE) : écran affiché quand même', async () => {
    back(() => json({ error: 'Ressource introuvable.', request_id: 'r' }, 404))
    afficher('/cours')
    expect(await screen.findByRole('heading', { name: 'Mes cours' })).toBeVisible()
  })
})

describe('E12', () => {
  it('enseignant : E2', async () => {
    back(() => profil('ENSEIGNANT'))
    afficher('/administration')
    expect(await screen.findByRole('heading', { name: 'Mes cours' })).toBeVisible()
  })

  it('401 : E1 sans retour', async () => {
    back(() => json({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    const routeur = afficher('/administration')
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible()
    expect(routeur.state.location.search).toBe('')
  })
})
