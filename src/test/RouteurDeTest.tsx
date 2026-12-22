import { useState } from 'react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

/**
 * Remplace `MemoryRouter` pour les écrans qui demandent un routeur de données, comme celui de l'application
 * (`useBlocker` de l'éditeur, QUIZZARD-149). Les `<Routes>` des tests restent les mêmes.
 */
export function RouteurDeTest({ initialEntries, children }: { initialEntries: string[], children: ReactNode }) {
  const [routeur] = useState(() => createMemoryRouter([{ path: '*', element: children }], { initialEntries }))
  return <RouterProvider router={routeur} />
}
