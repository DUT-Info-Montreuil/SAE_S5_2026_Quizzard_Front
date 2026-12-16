// Animation de montée et de descente des lignes du classement (E6-2 et E6-4, plan UC11, D16), en moins d'une seconde.
//
// Technique FLIP (First, Last, Invert, Play) avec l'API Web Animations, sans bibliothèque (docs/DESIGN.md §4) : après
// chaque rendu, la position de chaque élément repéré par `data-cle` est comparée à celle du rendu précédent ; un élément
// qui a bougé est ramené de son ancienne place vers la nouvelle par un `transform` (compositeur, fluide avec 300 lignes).
// Une simple transition CSS ne suffit pas : React réordonne les éléments dans le DOM, ce qui annule les transitions.
// La durée est lue dans `--duree-classement` (classement.css), qui vaut 0 avec `prefers-reduced-motion` : l'élément
// change alors de place sans glisser. Un élément qui apparaît (nouvelle clé) s'affiche en fondu, de durée
// `--duree-fondu` (plus courte avec `prefers-reduced-motion`) ; pas au premier rendu. Le fondu n'est pas fait en CSS :
// React déplace les éléments existants dans le DOM, et un déplacement relancerait une animation CSS sur chacun.
//
// Performance (300 lignes) : toutes les positions sont LUES d'abord, puis les animations sont lancées ; alterner lectures
// et écritures forcerait un calcul de mise en page par ligne. Une ligne qui reste hors de l'écran avant et après le
// changement n'est pas animée : personne ne la voit bouger.

import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

/** Durées si la variable CSS est illisible. Moins d'une seconde (docs/DESIGN.md §4). */
const DUREE_PAR_DEFAUT_MS = 700
const FONDU_PAR_DEFAUT_MS = 300
/** En dessous, l'élément n'a pas bougé (arrondis de mise en page). */
const SEUIL_PX = 1
/** Marge autour de la fenêtre : une ligne qui entre ou sort de l'écran pendant le glissement est animée. */
const MARGE_VISIBLE_PX = 200

interface Position {
  x: number
  y: number
}

/** Durée de la variable CSS `nom` en millisecondes (« 700ms », « 0.7s »), `parDefaut` si elle est illisible. */
function lireDureeMs(element: Element, nom: string, parDefaut: number): number {
  const valeur = getComputedStyle(element).getPropertyValue(nom).trim()
  const nombre = parseFloat(valeur)
  if (Number.isNaN(nombre)) return parDefaut
  return valeur.endsWith('ms') ? nombre : valeur.endsWith('s') ? nombre * 1000 : nombre
}

/**
 * Anime vers leur nouvelle place les éléments `[data-cle]` de `conteneur` qui ont changé de position depuis le rendu
 * précédent, et fait apparaître en fondu ceux qui sont nouveaux. Les positions sont mesurées par rapport au conteneur :
 * le défilement de la page ou de la liste est sans effet.
 */
export function useAnimationRangs(conteneur: RefObject<HTMLElement | null>) {
  const positions = useRef(new Map<string, Position>())

  // Après chaque rendu : la liste ou le podium a pu changer.
  useLayoutEffect(() => {
    const racine = conteneur.current
    if (racine === null) return
    const base = racine.getBoundingClientRect()
    const duree = lireDureeMs(racine, '--duree-classement', DUREE_PAR_DEFAUT_MS)
    const fondu = lireDureeMs(racine, '--duree-fondu', FONDU_PAR_DEFAUT_MS)
    const animationsPossibles = typeof racine.animate === 'function'
    // Pas de fondu au premier rendu : tout apparaît d'un coup.
    const dejaAffiche = positions.current.size > 0
    const hauteurFenetre = window.innerHeight
    const visible = (y: number) => y + base.top > -MARGE_VISIBLE_PX && y + base.top < hauteurFenetre + MARGE_VISIBLE_PX

    // Phase 1 : lectures seulement.
    const suivantes = new Map<string, Position>()
    const aGlisser: { element: HTMLElement, dx: number, dy: number }[] = []
    const aFaireApparaitre: HTMLElement[] = []
    for (const element of racine.querySelectorAll<HTMLElement>('[data-cle]')) {
      const rect = element.getBoundingClientRect()
      const position = { x: rect.left - base.left, y: rect.top - base.top }
      const cle = element.dataset.cle ?? ''
      suivantes.set(cle, position)
      const avant = positions.current.get(cle)
      if (!animationsPossibles) continue
      if (avant === undefined) {
        if (dejaAffiche && fondu > 0 && visible(position.y)) aFaireApparaitre.push(element)
      } else if (
        duree > 0 &&
        (Math.abs(avant.x - position.x) > SEUIL_PX || Math.abs(avant.y - position.y) > SEUIL_PX) &&
        (visible(avant.y) || visible(position.y))
      ) {
        aGlisser.push({ element, dx: avant.x - position.x, dy: avant.y - position.y })
      }
    }
    positions.current = suivantes

    // Phase 2 : écritures seulement.
    for (const element of aFaireApparaitre) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fondu, easing: 'linear' })
    }
    for (const { element, dx, dy } of aGlisser) {
      element.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: duree, easing: 'ease' },
      )
    }
  })
}
