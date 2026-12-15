import { Navigate, Outlet, useLocation } from 'react-router'
import { ContexteProfil } from '../features/compte/application/contexteProfil.ts'
import { useGarde } from '../features/compte/application/useGarde.ts'
import type { Role } from '../features/compte/domain/profil.ts'
import { ecranArrivee, ROUTE_CONNEXION, routeConnexion } from './retourConnexion.ts'

/**
 * Route parente des écrans réservés à un rôle (plan UC1, D5) : écrans enseignant (E2 à E6, E10, E11) ou E12.
 * Non connecté : E1, avec retour sur l'écran demandé (écran enseignant seulement). Autre rôle : écran de ce rôle.
 */
export function GardeCompte({ role }: { role: Role }) {
  const garde = useGarde(role)
  const { pathname, search } = useLocation()

  switch (garde.etat) {
    // Vérification courte (une requête) : rien n'est affiché, pour ne pas montrer un écran puis le quitter.
    case 'VERIFICATION':
      return null
    case 'NON_CONNECTE':
      return <Navigate to={role === 'ENSEIGNANT' ? routeConnexion(pathname + search) : ROUTE_CONNEXION} replace />
    case 'AUTRE_ROLE':
      return <Navigate to={ecranArrivee(garde.role, null)} replace />
    case 'AUTORISE':
      return (
        <ContexteProfil value={garde.profil}>
          <Outlet />
        </ContexteProfil>
      )
  }
}
