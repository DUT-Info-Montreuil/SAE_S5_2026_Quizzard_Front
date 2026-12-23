import { Outlet, useLocation, useNavigate } from 'react-router'
import { usePresentationCours } from '../features/cours/application/usePresentationCours.ts'
import { ContexteCoursPresente } from './coursPresente.ts'
import { routeConnexion } from './retourConnexion.ts'

/**
 * Route parente, sans adresse, des écrans projetés E13, E5 et E6 (QUIZZARD-181) : passer de l'un à l'autre garde le PDF
 * ouvert, en sortir (éditeur, connexion) le libère. E5 ou E6 seuls ne lisent ni le cours ni PDF.js : seul E13 le demande.
 */
export function PresentationEnSeance() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const cours = usePresentationCours(() => navigate(routeConnexion(pathname + search)))
  return (
    <ContexteCoursPresente value={cours}>
      <Outlet />
    </ContexteCoursPresente>
  )
}
