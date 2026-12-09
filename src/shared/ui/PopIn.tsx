import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import './PopIn.css'

/** Délai avant la disparition d'une pop-in sans action (QUIZZARD-64). */
export const DUREE_POP_IN_MS = 6000

interface ZoneProps {
  children: ReactNode
}

const ID_ZONE = 'zone-pop-ins'

/** Conteneur unique de la page, créé à la demande : toutes les `ZonePopIns` y empilent leurs pop-ins. */
function conteneurZone(): HTMLElement {
  const existant = document.getElementById(ID_ZONE)
  if (existant) return existant
  const zone = document.createElement('div')
  zone.id = ID_ZONE
  zone.className = 'zone-pop-ins'
  document.body.append(zone)
  return zone
}

/**
 * Zone fixe des pop-ins, hors du flux : une notification ne décale plus l'en-tête ni le contenu (QUIZZARD-64).
 * Plusieurs composants peuvent en poser une (éditeur, bouton « Lancer ») : un portail les rassemble dans un seul
 * conteneur, sinon leurs pop-ins se superposeraient au même endroit.
 */
export function ZonePopIns({ children }: ZoneProps) {
  return createPortal(children, conteneurZone())
}

interface PopInProps {
  ton: 'succes' | 'erreur' | 'info'
  children: ReactNode
  /** Fermeture (bouton × ou fin du délai). */
  onFermer?: () => void
  /**
   * Disparition automatique après ce délai ; `null` : reste affichée. Une pop-in qui porte une action
   * (« Recharger ») ne doit pas disparaître seule : l'utilisateur perdrait l'action.
   */
  dureeMs?: number | null
}

/** Notification flottante ; `role="alert"` pour une erreur, `role="status"` sinon. */
export function PopIn({ ton, children, onFermer, dureeMs = DUREE_POP_IN_MS }: PopInProps) {
  const fermer = useRef(onFermer)
  useEffect(() => { fermer.current = onFermer })
  const fermable = onFermer !== undefined
  useEffect(() => {
    if (dureeMs === null || !fermable) return
    const minuteur = setTimeout(() => fermer.current?.(), dureeMs)
    return () => clearTimeout(minuteur)
  }, [dureeMs, fermable])

  return (
    <div className={`pop-in pop-in-${ton}`} role={ton === 'erreur' ? 'alert' : 'status'}>
      <div className="pop-in-contenu">{children}</div>
      {onFermer && (
        <button type="button" className="pop-in-fermer" aria-label="Fermer la notification" onClick={onFermer}>
          ×
        </button>
      )}
    </div>
  )
}
