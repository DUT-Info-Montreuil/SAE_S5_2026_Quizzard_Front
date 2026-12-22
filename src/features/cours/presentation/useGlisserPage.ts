// Déplacement d'une page insérée par glisser-déposer dans la bande des pages (QUIZZARD-185), avec les événements
// « pointer » : la souris saisit toute la vignette ; le doigt et le stylet saisissent la poignée seulement, pour que la
// bande continue de défiler au toucher. Le bouton « Déplacer » reste l'alternative au clavier.
//
// Le repère suit l'espace « + » le plus proche du pointeur. Rien ne part si la page est lâchée hors de la bande, si elle
// ne bouge pas (un des deux espaces qui l'entourent), ou si le geste est annulé (Échap, geste repris par le navigateur).

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent as MouseEventReact, PointerEvent as PointerEventReact, RefObject } from 'react'

/** Distance avant de commencer un glissement : en dessous, c'est un clic. */
const SEUIL_PX = 6
/** Marge autour de la bande où la page peut encore être lâchée. */
const MARGE_ZONE_PX = 24
/** Bord de la bande qui la fait défiler pendant le glissement, et vitesse par image. */
const BORD_DEFILEMENT_PX = 56
const PAS_DEFILEMENT_PX = 10

export const CLASSE_POIGNEE = 'miniature-poignee'

export interface Glissement {
  idPage: number
  x: number
  y: number
  /** Rang de l'espace visé ; `null` : lâcher ne changerait rien. */
  cible: number | null
}

interface Options {
  /** Bande des pages : zone de dépôt, et élément qui défile. */
  zone: RefObject<HTMLElement | null>
  /** Espaces d'insertion dans la bande, dans l'ordre des emplacements. */
  selecteurEspaces: string
  actif: boolean
  /** Vrai si lâcher `idPage` dans l'espace `cible` la déplace vraiment. */
  estUtile(idPage: number, cible: number): boolean
  onDeposer(idPage: number, cible: number): void
}

const distance = (a: { x: number, y: number }, b: { x: number, y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

export function useGlisserPage(options: Options) {
  const [glissement, setGlissement] = useState<Glissement | null>(null)
  // Dernières options, lues par les écouteurs qui durent le temps du geste.
  const courantes = useRef(options)
  useEffect(() => {
    courantes.current = options
  })
  const arreter = useRef<(() => void) | null>(null)
  const ignorerClic = useRef(false)
  useEffect(() => () => arreter.current?.(), [])

  const saisir = useCallback((evenement: PointerEventReact, idPage: number) => {
    const { zone, selecteurEspaces, actif } = courantes.current
    const bande = zone.current
    if (!actif || bande === null || evenement.button !== 0 || !evenement.isPrimary) return
    const surPoignee = (evenement.target as Element).closest(`.${CLASSE_POIGNEE}`) !== null
    if (evenement.pointerType !== 'mouse' && !surPoignee) return
    arreter.current?.()

    const { pointerId } = evenement
    const depart = { x: evenement.clientX, y: evenement.clientY }
    let position = depart
    let commence = false
    let cible: number | null = null
    let trame = 0

    const viser = () => {
      const cadre = bande.getBoundingClientRect()
      const dedans = position.x >= cadre.left - MARGE_ZONE_PX && position.x <= cadre.right + MARGE_ZONE_PX
        && position.y >= cadre.top - MARGE_ZONE_PX && position.y <= cadre.bottom + MARGE_ZONE_PX
      cible = null
      if (dedans) {
        let plusProche = Number.POSITIVE_INFINITY
        bande.querySelectorAll(selecteurEspaces).forEach((espace, i) => {
          const r = espace.getBoundingClientRect()
          const d = distance(position, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
          if (d < plusProche) {
            plusProche = d
            cible = i
          }
        })
        if (cible !== null && !courantes.current.estUtile(idPage, cible)) cible = null
      }
      setGlissement({ idPage, ...position, cible })
    }

    const defiler = () => {
      const cadre = bande.getBoundingClientRect()
      const sens = position.x < cadre.left + BORD_DEFILEMENT_PX ? -1 : position.x > cadre.right - BORD_DEFILEMENT_PX ? 1 : 0
      const avant = bande.scrollLeft
      if (sens !== 0) bande.scrollLeft += sens * PAS_DEFILEMENT_PX
      if (bande.scrollLeft !== avant) viser()
      trame = requestAnimationFrame(defiler)
    }

    const bouger = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      position = { x: e.clientX, y: e.clientY }
      if (!commence) {
        if (distance(position, depart) < SEUIL_PX) return
        commence = true
        trame = requestAnimationFrame(defiler)
      }
      viser()
    }

    const nettoyer = () => {
      cancelAnimationFrame(trame)
      window.removeEventListener('pointermove', bouger)
      window.removeEventListener('pointerup', lacher)
      window.removeEventListener('pointercancel', annuler)
      window.removeEventListener('keydown', touche)
      arreter.current = null
      setGlissement(null)
    }

    function finir() {
      // Le clic qui suit un glissement ne sélectionne pas la vignette.
      if (commence) {
        ignorerClic.current = true
        setTimeout(() => {
          ignorerClic.current = false
        })
      }
      nettoyer()
    }

    function lacher(e: PointerEvent) {
      if (e.pointerId !== pointerId) return
      const deposee = commence ? cible : null
      finir()
      if (deposee !== null) courantes.current.onDeposer(idPage, deposee)
    }

    function annuler(e: PointerEvent) {
      if (e.pointerId === pointerId) finir()
    }

    function touche(e: KeyboardEvent) {
      if (e.key === 'Escape') finir()
    }

    window.addEventListener('pointermove', bouger)
    window.addEventListener('pointerup', lacher)
    window.addEventListener('pointercancel', annuler)
    window.addEventListener('keydown', touche)
    arreter.current = nettoyer
  }, [])

  const filtrerClic = useCallback((evenement: MouseEventReact) => {
    if (!ignorerClic.current) return
    ignorerClic.current = false
    evenement.preventDefault()
    evenement.stopPropagation()
  }, [])

  return { glissement, saisir, filtrerClic }
}
