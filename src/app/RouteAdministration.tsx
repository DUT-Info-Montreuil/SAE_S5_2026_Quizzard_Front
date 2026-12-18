import { useNavigate } from 'react-router'
import type { ApiAdministration } from '../features/administration/application/useSuppressionContenus.ts'
import { EcranAdministration } from '../features/administration/presentation/EcranAdministration.tsx'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'
import { ROUTE_CONNEXION } from './retourConnexion.ts'

/**
 * `/administration` (E12), réservé à l'administrateur (UC1, garde `GardeCompte role="ADMINISTRATEUR"`).
 * Partie UC20 : contenus, fichiers orphelins et suppression.
 */
export function RouteAdministration({ api }: { api?: ApiAdministration }) {
  const navigate = useNavigate()
  return (
    <EcranAdministration
      api={api}
      compte={<CompteConnecte onDeconnecte={() => navigate(ROUTE_CONNEXION, { replace: true })} />}
      onNonConnecte={() => navigate(ROUTE_CONNEXION, { state: { retour: '/administration' } })}
    />
  )
}
