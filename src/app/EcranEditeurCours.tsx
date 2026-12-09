import { Navigate, useNavigate } from 'react-router'
import { listerClassements } from '../features/classement/api/classementApi.ts'
import { useEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { OptionsEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { ChargeurClassements } from '../features/cours/application/useListeClassements.ts'
import type { EtatEditeur } from '../features/cours/domain/machineEditeur.ts'
import { EditeurCours } from '../features/cours/presentation/EditeurCours.tsx'
import { BoutonLancerPresentation } from '../features/seance/presentation/BoutonLancerPresentation.tsx'
import { LienRetourMesCours } from './LienRetourMesCours.tsx'
import { useQuestionsEditeur } from './useQuestionsEditeur.tsx'
import type { OptionsContenusEditeur } from './useQuestionsEditeur.tsx'

const routeEditeur = (idCours: number) => `/cours/${idCours}/editeur`
const routeConnexion = (retour: string) => `/connexion?retour=${encodeURIComponent(retour)}`

/** Quiz de la page de quiz sélectionnée, proposé en premier au lancement ; `null` sinon. */
function quizDeLaSelection(etat: EtatEditeur): number | null {
  if ((etat.nom !== 'PRET' && etat.nom !== 'LECTURE_SEULE') || etat.selection.genre !== 'PAGE_INSEREE') return null
  const { idPage } = etat.selection
  return etat.pages.find((p) => p.idPage === idPage)?.idQuiz ?? null
}

/**
 * Éditeur E3 branché sur le back ; un 401 (état CONNEXION) mène à l'écran de connexion avec le retour (D5).
 * Élément 11 (UC7) : branché ici, la feature `cours` ne connaît pas la feature `seance`. Lancement ou reprise → E5.
 * Éléments 4, 5, 6, 7, 10, 13 et 18 (UC4) : le contenu des questions, de la feature `quiz`, est branché de la même façon
 * (`useQuestionsEditeur`), avec le barème et la durée des questions (éléments 8 et 12, UC13). Déroulé : UC14, pas encore.
 * Classements (UC11) : la liste du dialogue d'insertion vient de la feature `classement`, fournie ici pour la même raison.
 */
export function EcranEditeurCours({ idCours, options, contenus, chargerClassements = listerClassements }: {
  idCours: number
  options?: OptionsEditeurCours
  /** API du contenu des questions : injectables pour les tests et la démo. */
  contenus?: OptionsContenusEditeur
  /** `GET /api/classements` par défaut ; une fausse lecture dans les tests. */
  chargerClassements?: ChargeurClassements
}) {
  const editeur = useEditeurCours(idCours, options)
  const navigate = useNavigate()
  const retour = routeEditeur(idCours)
  const questions = useQuestionsEditeur(editeur, () => navigate(routeConnexion(retour)), contenus)

  if (editeur.etat.nom === 'CONNEXION') return <Navigate to={routeConnexion(retour)} replace />

  const { etat } = editeur
  // Cours archivé (lecture seule) : le back refuse le lancement (404), le bouton n'est pas proposé.
  const lancement = etat.nom === 'PRET' && (
    <BoutonLancerPresentation
      quiz={etat.quiz}
      idQuizPropose={quizDeLaSelection(etat)}
      // Une question connue incomplète désactive le bouton ; sinon le 422 QUIZ_INCOMPLET du back fait foi (plan UC7, Q2).
      quizPret={questions.quizPret}
      onSeance={(idSession) => navigate(`/seances/${idSession}`, { state: { retour } })}
      onNonConnecte={() => navigate(routeConnexion(retour))}
    />
  )

  return (
    <EditeurCours
      {...editeur}
      chargerClassements={chargerClassements}
      retour={<LienRetourMesCours />}
      actionsEntete={lancement ? <>{questions.enregistrer}{lancement}</> : undefined}
      apercuQuiz={questions.apercuQuiz}
      panneau={questions.panneau}
      detailsPages={questions.detailsPages}
      suppressionBloquee={questions.suppressionBloquee}
    />
  )
}
