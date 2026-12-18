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
import type { ApiAdministration } from '../features/administration/application/useSuppressionContenus.ts'
import { EcranAdministration } from '../features/administration/presentation/EcranAdministration.tsx'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'

/**
 * `/administration` (E12), réservé à l'administrateur. Partie UC20 : contenus, fichiers orphelins et suppression.
 * La garde du rôle administrateur arrive avec l'UC1 (`FEAT/uc1-authentification`, `GardeCompte`) : à la fusion, cette
 * route passe sous `<GardeCompte role="ADMINISTRATEUR" />` (plan UC20, D1).
 */
export function RouteAdministration({ api }: { api?: ApiAdministration }) {
  const navigate = useNavigate()
  return (
    <EcranAdministration
      api={api}
      compte={<CompteConnecte onDeconnecte={() => navigate('/connexion')} />}
      onNonConnecte={() => navigate('/connexion', { state: { retour: '/administration' } })}
    />
  )
}
