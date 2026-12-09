import { formaterNombre } from './formaterNombre.ts'

interface CarteScoreTotalProps {
  /** Score total à la dernière question close. */
  scoreTotal: number
}

/**
 * E9-2 en dehors du résultat d'une question (QUIZZARD-84) : score total à la dernière question close, affiché dès la
 * validation d'une réponse et en attendant la question suivante. Les points de la question encore ouverte n'y sont pas :
 * ils diraient si la réponse est juste avant la clôture (docs/API.md du back §3.5).
 */
export function CarteScoreTotal({ scoreTotal }: CarteScoreTotalProps) {
  return (
    <section className="carte-score-total-seul" aria-labelledby="carte-score-total-titre">
      <h2 id="carte-score-total-titre" className="visuellement-cache">Score total</h2>
      {/* Même libellé que la carte du résultat (CarteScore), provisoire (plan UC9, question U3). */}
      <p>Score total : {formaterNombre(scoreTotal)} pts</p>
    </section>
  )
}
