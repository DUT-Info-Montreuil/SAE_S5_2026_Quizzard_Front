import { useParams } from 'react-router'
import { MESSAGE_COURS_INTROUVABLE } from '../features/cours/domain/erreursEditeur.ts'
import '../features/cours/presentation/presentationCours.css'
import '../features/seance/presentation/ecranEnseignant.css'
import { EcranPresentationCours } from './EcranPresentationCours.tsx'
import { identifiantValide } from './identifiantRoute.ts'

/**
 * `/cours/:idCours/presentation/:idSession?etape=N` : écran projeté E13 « Présentation du cours » (QUIZZARD-181), chargé
 * en `lazy` avec PDF.js, hors du bundle étudiant. L'adresse porte le cours, que l'état de séance du back ne donne pas.
 */
export function RoutePresentation() {
  const parametres = useParams()
  const idCours = identifiantValide(parametres.idCours ?? null)
  const idSession = identifiantValide(parametres.idSession ?? null)
  if (idCours === null || idSession === null) {
    return (
      <main className="ecran-projete ecran-projete-message">
        {/* Même message que le 404 SEANCE_INTROUVABLE du back (docs/API.md du back, §3.4). */}
        <p role="alert">{idCours === null ? MESSAGE_COURS_INTROUVABLE : 'Cette séance n\'existe pas ou a été supprimée.'}</p>
      </main>
    )
  }
  return <EcranPresentationCours key={`${idCours}-${idSession}`} idCours={idCours} idSession={idSession} />
}
