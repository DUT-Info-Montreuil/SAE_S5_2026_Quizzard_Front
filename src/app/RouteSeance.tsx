import { useContext } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { EcranQuizEnCours } from '../features/seance/presentation/EcranQuizEnCours.tsx'
import { lireOrigineCours, routeClassement, routeEditeur, routePresentation } from './adressesSeance.ts'
import { ContexteCoursPresente } from './coursPresente.ts'
import { routeConnexion } from './retourConnexion.ts'

/**
 * `/seances/:idSession` : écran projeté E5 « Quiz en cours » (UC7), chargé en `lazy`. Recharger la page reprend la
 * séance (`GET /api/sessions/{idSession}`). Un 401 mène à l'écran de connexion avec le retour ; « Retour à
 * l'éditeur » revient à l'adresse d'où la séance a été lancée (sinon à l'accueil). « Afficher le classement » ouvre E6
 * (`/seances/:idSession/classement`, UC11). Avec `?cours=…&etape=…` (question lancée depuis E13, QUIZZARD-181),
 * « Retour au cours » mène à la page qui suit la question.
 */
export function RouteSeance() {
  const { idSession = '' } = useParams()
  const { pathname, search, state } = useLocation()
  const origine = lireOrigineCours(useSearchParams()[0])
  const navigate = useNavigate()
  const { liberer } = useContext(ContexteCoursPresente)
  const retour = (state as { retour?: string } | null)?.retour ?? (origine === null ? '/' : routeEditeur(origine.idCours))

  if (!/^[1-9]\d*$/.test(idSession) || !Number.isSafeInteger(Number(idSession))) {
    return (
      <main className="ecran-projete ecran-projete-message">
        {/* Même message que le 404 SEANCE_INTROUVABLE du back (docs/API.md du back, §3.4). */}
        <p role="alert">Cette séance n'existe pas ou a été supprimée.</p>
      </main>
    )
  }

  const id = Number(idSession)
  return (
    <EcranQuizEnCours
      key={idSession}
      idSession={id}
      onNonConnecte={() => navigate(routeConnexion(pathname + search))}
      onTerminee={liberer}
      onQuitter={() => navigate(retour)}
      // UC11 : E6 « Classement », avec le même retour vers l'éditeur ; « Retour au quiz » revient ici.
      onAfficherClassement={() => navigate(routeClassement(id, origine, true), { state, replace: origine !== null })}
      onRetourCours={origine === null
        ? undefined
        : () => navigate(routePresentation(origine.idCours, id, origine.etape + 1), { replace: true })}
    />
  )
}
