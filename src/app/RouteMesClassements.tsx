import { useNavigate } from 'react-router'
import type { ApiMesClassements, ChargeurQuizParCours } from '../features/classement/application/useMesClassements.ts'
import { EcranMesClassements } from '../features/classement/presentation/EcranMesClassements.tsx'
import { CompteConnecte } from '../features/compte/presentation/CompteConnecte.tsx'
import { chargerQuizParCours } from './chargerQuizParCours.ts'

/** `/classements` (E4, UC10). */
export function RouteMesClassements({ api, chargerQuiz = chargerQuizParCours }: {
  api?: ApiMesClassements
  chargerQuiz?: ChargeurQuizParCours
}) {
  const navigate = useNavigate()
  return (
    <EcranMesClassements
      api={api}
      chargerQuiz={chargerQuiz}
      compte={<CompteConnecte onDeconnecte={() => navigate('/connexion')} />}
      onNonConnecte={() => navigate('/connexion', { state: { retour: '/classements' } })}
    />
  )
}
