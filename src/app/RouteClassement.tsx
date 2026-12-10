import { useLocation, useNavigate, useParams } from 'react-router'
import { EcranClassementEnDirect } from '../features/classement/presentation/EcranClassementEnDirect.tsx'
import { MESSAGE_SEANCE_INTROUVABLE } from '../features/classement/domain/erreursClassement.ts'
import '../features/classement/presentation/classement.css'

/**
 * `/seances/:idSession/classement` : écran projeté E6 « Classement » (UC11), chargé en `lazy` comme E5. Recharger la page
 * relit le classement (`GET /api/sessions/{idSession}/classement`). Un 401 mène à l'écran de connexion avec le retour ;
 * « Page suivante du cours » revient à E5 tant que la présentation du cours n'existe pas (plan UC11, D11 et K5) ;
 * « Retour à l'éditeur » (séance inaccessible) revient à l'adresse d'où la séance a été lancée (sinon à l'accueil).
 */
export function RouteClassement() {
  const { idSession = '' } = useParams()
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const retour = (state as { retour?: string } | null)?.retour ?? '/'

  if (!/^[1-9]\d*$/.test(idSession) || !Number.isSafeInteger(Number(idSession))) {
    return (
      <main className="ecran-classement ecran-classement-message">
        {/* Même message que le 404 SEANCE_INTROUVABLE du back (docs/API.md du back, §3.4). */}
        <p role="alert">{MESSAGE_SEANCE_INTROUVABLE}</p>
      </main>
    )
  }

  return (
    <EcranClassementEnDirect
      key={idSession}
      idSession={Number(idSession)}
      onNonConnecte={() => navigate(`/connexion?retour=${encodeURIComponent(pathname)}`)}
      onPageSuivante={() => navigate(`/seances/${idSession}`, { state })}
      onQuitter={() => navigate(retour)}
    />
  )
}
