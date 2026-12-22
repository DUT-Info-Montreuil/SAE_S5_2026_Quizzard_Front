import { useNavigate } from 'react-router'
import type { ApiMesClassements } from '../features/classement/application/useMesClassements.ts'
import { EcranMesClassements } from '../features/classement/presentation/EcranMesClassements.tsx'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'

/** `/classements` (E4, UC10). */
export function RouteMesClassements({ api }: { api?: ApiMesClassements }) {
  const navigate = useNavigate()
  return (
    <EcranMesClassements
      api={api}
      compte={<CompteConnecte onDeconnecte={() => navigate('/connexion')} />}
      onNonConnecte={() => navigate('/connexion', { state: { retour: '/classements' } })}
    />
  )
}
