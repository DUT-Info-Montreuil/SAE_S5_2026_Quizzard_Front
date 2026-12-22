import { decrireEvolution } from '../../../shared/lib/evolutionRang.ts'
import { Icone } from '../../../shared/ui/Icone.tsx'

/**
 * Évolution d'une ligne (E6-3) : symbole (chevron ou signe égal, maquette) et nombre de places, vert et rouge en plus, jamais seuls
 * (docs/DESIGN.md §3). Le texte complet est lu par les lecteurs d'écran.
 */
export function IndicateurEvolution({ evolution }: { evolution: number }) {
  const { sens, nombre, texte } = decrireEvolution(evolution)
  return (
    <span className="classement-evolution" data-sens={sens}>
      <Icone nom={sens} taille={20} />
      {nombre !== null && <span aria-hidden="true">{nombre}</span>}
      <span className="visuellement-cache">{texte}</span>
    </span>
  )
}
