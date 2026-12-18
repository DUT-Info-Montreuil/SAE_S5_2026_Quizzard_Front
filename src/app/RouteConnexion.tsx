import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { EcranConnexion } from '../features/compte/presentation/EcranConnexion.tsx'
import { ecranArrivee } from './retourConnexion.ts'

/**
 * `/connexion` (E1, UC1). L'écran à rouvrir arrive par `?retour=` (E3, E5, E6, E10, E11) ou par l'état de navigation
 * `{retour}` (E2, E4) ; il n'est suivi que s'il est interne à l'application (plan UC1, D1 à D3).
 */
export function RouteConnexion() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [parametres] = useSearchParams()
  const retour = parametres.get('retour') ?? (state as { retour?: unknown } | null)?.retour

  return (
    <EcranConnexion onConnecte={({ role }) => navigate(ecranArrivee(role, retour), { replace: true })} />
  )
}
