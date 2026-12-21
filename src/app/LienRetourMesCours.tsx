import { Link } from 'react-router'
import { Icone } from '../shared/ui/Icone.tsx'

/**
 * Retour de l'éditeur E3 vers E2 « Mes cours » (QUIZZARD-142), seul écran qui ouvre l'éditeur aujourd'hui. Bouton blanc,
 * comme dans E4. Fourni par `app` : la feature `cours` ne dépend pas du routeur dans E3.
 */
export function LienRetourMesCours() {
  return <Link className="bouton-secondaire lien-retour" to="/cours"><Icone nom="retour" /> Mes cours</Link>
}
