/** Trois points animés : la page attend, elle n'est pas figée (QUIZZARD-179). Décoratif, le texte porte le sens. */
export function IndicateurActivite() {
  return <span className="indicateur-activite" aria-hidden="true"><span /><span /><span /></span>
}
