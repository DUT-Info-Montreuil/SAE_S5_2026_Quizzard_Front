import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { EcranClassementEnDirect } from '../features/classement/presentation/EcranClassementEnDirect.tsx'
import { MESSAGE_SEANCE_INTROUVABLE } from '../features/classement/domain/erreursClassement.ts'
import '../features/classement/presentation/classement.css'
import { lireOrigineCours, routeEditeur, routePresentation, routeSeance } from './adressesSeance.ts'
import { routeConnexion } from './retourConnexion.ts'

/**
 * `/seances/:idSession/classement` : écran projeté E6 « Classement » (UC11), chargé en `lazy` comme E5. Recharger la page
 * relit le classement (`GET /api/sessions/{idSession}/classement`). Un 401 mène à l'écran de connexion avec le retour ;
 * « Retour au quiz » revient à E5 ; ouvert depuis une page de classement de E13 (`?cours=…&etape=…`, QUIZZARD-181),
 * « Page suivante du cours » reprend la présentation ;
 * « Retour à l'éditeur » (séance inaccessible) revient à l'adresse d'où la séance a été lancée (sinon à l'accueil).
 */
export function RouteClassement() {
  const { idSession = '' } = useParams()
  const { pathname, search, state } = useLocation()
  const [recherche] = useSearchParams()
  const origine = lireOrigineCours(recherche)
  const navigate = useNavigate()
  const retour = (state as { retour?: string } | null)?.retour ?? (origine === null ? '/' : routeEditeur(origine.idCours))

  if (!/^[1-9]\d*$/.test(idSession) || !Number.isSafeInteger(Number(idSession))) {
    return (
      <main className="ecran-classement ecran-classement-message">
        {/* Même message que le 404 SEANCE_INTROUVABLE du back (docs/API.md du back, §3.4). */}
        <p role="alert">{MESSAGE_SEANCE_INTROUVABLE}</p>
      </main>
    )
  }

  const id = Number(idSession)
  const versCours = origine !== null && recherche.get('depuis') !== 'question'
  return (
    <EcranClassementEnDirect
      key={idSession}
      idSession={id}
      versCours={versCours}
      onNonConnecte={() => navigate(routeConnexion(pathname + search))}
      onPageSuivante={() => (versCours
        ? navigate(routePresentation(origine.idCours, id, origine.etape + 1), { replace: true })
        : navigate(routeSeance(id, origine), { state, replace: origine !== null }))}
      onQuitter={() => navigate(retour)}
    />
  )
}
