import { decrireEvolution } from '../../../shared/lib/evolutionRang.ts'

/**
 * Évolution d'une ligne (E6-3) : symbole (▲, ▼, =) et nombre de places, vert et rouge en plus, jamais seuls
 * (docs/DESIGN.md §3). Le texte complet est lu par les lecteurs d'écran.
 */
export function IndicateurEvolution({ evolution }: { evolution: number }) {
  const { sens, symbole, nombre, texte } = decrireEvolution(evolution)
  return (
    <span className="classement-evolution" data-sens={sens}>
      <span aria-hidden="true">{symbole}{nombre !== null && ` ${nombre}`}</span>
      <span className="visuellement-cache">{texte}</span>
    </span>
  )
}
