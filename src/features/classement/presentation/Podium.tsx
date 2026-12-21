import { useRef } from 'react'
import type { PlacePodium } from '../domain/classement.ts'
import { formaterScore } from './formaterScore.ts'
import { IndicateurEvolution } from './IndicateurEvolution.tsx'
import { LIBELLES_CLASSEMENT as L } from './libellesClassement.ts'
import { useAnimationRangs } from './useAnimationRangs.ts'

/** Première lettre du pseudonyme, pour la pastille (un caractère Unicode entier, pas une moitié d'émoji). */
function initiale(pseudonyme: string): string {
  return (Array.from(pseudonyme)[0] ?? '?').toUpperCase()
}

/**
 * Podium des trois premiers (E6-2) : pseudonyme, score et évolution. Les marches sont fixes (2ᵉ, 1ʳᵉ, 3ᵉ de gauche à
 * droite, d'après la maquette) ; chaque participant est un élément à clé stable dont la position vient de sa place
 * (`data-place`) : quand son rang change, `useAnimationRangs` le fait glisser vers sa nouvelle marche en moins d'une
 * seconde (plan UC11, D16). Moins de trois participants : les places vides ne s'affichent pas.
 */
export function Podium({ podium }: { podium: readonly PlacePodium[] }) {
  const conteneur = useRef<HTMLElement>(null)
  useAnimationRangs(conteneur)
  return (
    <section ref={conteneur} className="podium" aria-label={L.podium}>
      <div className="podium-marches" aria-hidden="true">
        <div className="podium-marche" data-place="2">2</div>
        <div className="podium-marche" data-place="1">1</div>
        <div className="podium-marche" data-place="3">3</div>
      </div>
      <ol className="podium-participants">
        {podium.map(({ place, ligne }) => (
          <li key={ligne.cle} className="podium-participant" data-place={place} data-cle={ligne.cle}>
            <span className="visuellement-cache">{L.place(place)} : </span>
            <span className="podium-avatar" aria-hidden="true">{initiale(ligne.pseudonyme)}</span>
            <span className="podium-pseudo">{ligne.pseudonyme}</span>
            <span className="podium-score">{formaterScore(ligne.score)} {L.points}</span>
            <IndicateurEvolution evolution={ligne.evolution} />
          </li>
        ))}
      </ol>
    </section>
  )
}
