import { Icone } from '../../../shared/ui/Icone.tsx'
import { etatPageQuiz } from '../domain/presentationCours.ts'
import type { EtapePresentation } from '../domain/presentationCours.ts'
import { LIBELLES_PRESENTATION as L } from './libellesPresentation.ts'

interface Props {
  etape: Extract<EtapePresentation, { genre: 'QUIZ' }>
  /** Rang de la dernière question posée de la séance (0 avant la première). */
  position: number
  /** Commande en cours : bouton désactivé. */
  desactive: boolean
  onLancer: (rang: number) => void
  /** Mène à la page de la question `rang`, la prochaine à poser. */
  onAllerQuestion: (rang: number) => void
}

/** E13, page de quiz : rien ne démarre seul, et l'énoncé n'est pas montré avant le lancement. */
export function PageQuizPresentee({ etape: { rang, titreQuiz }, position, desactive, onLancer, onAllerQuestion }: Props) {
  const etat = etatPageQuiz(rang, position)
  return (
    <div className="presentation-carte presentation-carte-quiz">
      <h2 className="presentation-carte-titre">
        <Icone nom="eclair" taille={40} /> {rang === null ? L.autreQuiz : L.question(rang)}
      </h2>
      {etat === 'A_LANCER' && rang !== null && (
        <button type="button" className="bouton-projete bouton-projete-action" disabled={desactive} onClick={() => onLancer(rang)}>
          {L.lancerQuestion} <Icone nom="lecture" />
        </button>
      )}
      {etat === 'DEJA_POSEE' && <p>{L.dejaPosee}</p>}
      {etat === 'AUTRE_QUIZ' && <p>{L.autreQuizExplication(titreQuiz)}</p>}
      {etat === 'PRECEDENTE_NON_POSEE' && (
        <>
          <p>{L.precedenteNonPosee(position + 1)}</p>
          <button type="button" className="bouton-projete" onClick={() => onAllerQuestion(position + 1)}>
            {L.allerQuestion(position + 1)}
          </button>
        </>
      )}
    </div>
  )
}
