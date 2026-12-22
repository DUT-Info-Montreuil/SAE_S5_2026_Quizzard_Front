import type { Inscription } from '../application/memoireParticipant.ts'
import { IndicateurActivite } from './IndicateurActivite.tsx'

// QUIZZARD-179 : textes repris du ticket (« par exemple »). TODO(UC9): à valider par l'équipe.
const LIBELLES = {
  lancement: 'En attente du lancement du quiz…',
  question: 'En attente de la prochaine question…',
  chargement: 'Chargement…',
  inscrit: 'Tu participes sous le pseudo',
} as const

interface CarteAttenteProps {
  /** Quiz pas encore lancé, entre deux questions, ou état de la séance pas encore lu. */
  attente: keyof Pick<typeof LIBELLES, 'lancement' | 'question' | 'chargement'>
  /** Pseudonyme et quiz gardés à l'entrée ; `null` s'ils ne sont pas connus de l'appareil. */
  inscription: Inscription | null
}

/**
 * Écran d'attente de l'étudiant (QUIZZARD-179) : nom du quiz, confirmation de l'inscription, ce qu'on attend et un
 * indicateur d'activité. La question arrive toute seule par le temps réel, sans recharger.
 */
export function CarteAttente({ attente, inscription }: CarteAttenteProps) {
  return (
    <section className="carte-attente">
      {inscription !== null && <h1 className="carte-attente-quiz">{inscription.titreQuiz}</h1>}
      {inscription !== null && (
        <p className="carte-attente-inscription">{LIBELLES.inscrit} <strong>{inscription.pseudonyme}</strong></p>
      )}
      <IndicateurActivite />
      <p className="carte-attente-message" role="status">{LIBELLES[attente]}</p>
    </section>
  )
}
