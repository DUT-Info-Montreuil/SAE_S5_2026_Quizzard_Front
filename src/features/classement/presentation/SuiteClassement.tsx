import { useRef } from 'react'
import type { LigneClassement } from '../domain/classement.ts'
import { IndicateurEvolution } from './IndicateurEvolution.tsx'
import { formaterScore } from './formaterScore.ts'
import { LIBELLES_CLASSEMENT as L } from './libellesClassement.ts'
import { useAnimationRangs } from './useAnimationRangs.ts'

/**
 * Suite du classement, du 4ᵉ rang au dernier (E6-4) : rang, pseudonyme, score et évolution. Zone défilante à la main (au
 * clavier et à la molette) dès que les lignes dépassent l'écran, donc au-delà de 8 participants ; aucun défilement
 * automatique (plan UC11, Q3). Une ligne garde sa clé d'un classement à l'autre : elle glisse vers sa nouvelle place
 * (`transform`, en moins d'une seconde, `useAnimationRangs`), sans bibliothèque, y compris avec 300 lignes.
 * L'ordre du DOM est l'ordre des rangs : c'est celui que lisent les lecteurs d'écran.
 */
export function SuiteClassement({ lignes }: { lignes: readonly LigneClassement[] }) {
  const liste = useRef<HTMLOListElement>(null)
  useAnimationRangs(liste)
  return (
    <section className="suite" aria-label={L.suite} tabIndex={0}>
      <ol ref={liste} className="suite-liste">
        {lignes.map((ligne) => (
          <li key={ligne.cle} className="suite-ligne" data-cle={ligne.cle}>
            <span className="suite-rang">{ligne.rang}</span>
            <span className="suite-pseudo">{ligne.pseudonyme}</span>
            <span className="suite-score">{formaterScore(ligne.score)}</span>
            <IndicateurEvolution evolution={ligne.evolution} />
          </li>
        ))}
      </ol>
    </section>
  )
}
