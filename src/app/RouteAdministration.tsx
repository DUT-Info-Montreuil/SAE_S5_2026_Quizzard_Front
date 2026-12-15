import { useNavigate } from 'react-router'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'
import { PageAVenir } from './PageAVenir.tsx'
import { ROUTE_CONNEXION } from './retourConnexion.ts'

/**
 * `/administration` (E12), réservé à l'administrateur (UC1). Contenu à venir avec l'UC19 et l'UC20 ; seul l'élément 1
 * « Se déconnecter » est en place.
 */
export function RouteAdministration() {
  const navigate = useNavigate()
  return (
    <PageAVenir
      titre="Administration"
      actions={<CompteConnecte onDeconnecte={() => navigate(ROUTE_CONNEXION, { replace: true })} />}
    />
  )
}
