import { Link } from 'react-router'

/**
 * Retour de l'éditeur E3 vers E2 « Mes cours » (QUIZZARD-142), seul écran qui ouvre l'éditeur aujourd'hui. Même libellé
 * que l'ancien en-tête `EnteteCours`. Fourni par `app` : la feature `cours` ne dépend pas du routeur dans E3.
 */
export function LienRetourMesCours() {
  return <Link className="lien-retour" to="/cours">← Mes cours</Link>
}
