import { useNavigate } from 'react-router'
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
