import { useLocation, useNavigate, useParams } from 'react-router'
import { MESSAGES_CORRECTION } from '../features/resultat/domain/erreursCorrection.ts'
import { EcranCorrection } from '../features/resultat/presentation/EcranCorrection.tsx'
import { identifiantValide } from './identifiantRoute.ts'

/**
 * `/cours/:idCours/resultats/:idSession/corrections/:idQuestion` : E11 « Correction des réponses libres » (UC16), chargé en
 * `lazy` comme E10. Ouvert depuis les résultats d'une séance (E10) ; « ← Résultats » y revient sur la même séance
 * (`?seance={idSession}`). L'adresse ne porte jamais un texte de réponse ni un pseudonyme. Un identifiant qui n'est pas un
 * entier strictement positif : le message du dossier, sans appel au back. Un 401 mène à l'écran de connexion avec le
 * retour vers cette correction.
 */
export function RouteCorrection() {
  const { idCours = '', idSession = '', idQuestion = '' } = useParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const cours = identifiantValide(idCours)
  const session = identifiantValide(idSession)
  const question = identifiantValide(idQuestion)

  if (cours === null || session === null) {
    return (
      <main className="ecran-correction">
        <p className="correction-erreur" role="alert">{MESSAGES_CORRECTION.seanceIntrouvable}</p>
      </main>
    )
  }
  if (question === null) {
    return (
      <main className="ecran-correction">
        <p className="correction-erreur" role="alert">{MESSAGES_CORRECTION.questionIntrouvable}</p>
      </main>
    )
  }

  return (
    <EcranCorrection
      idSession={session}
      idQuestion={question}
      lienResultats={`/cours/${cours}/resultats?seance=${session}`}
      onNonConnecte={() => navigate(`/connexion?retour=${encodeURIComponent(pathname)}`)}
    />
  )
}
