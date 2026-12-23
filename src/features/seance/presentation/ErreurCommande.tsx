import { PopIn, ZonePopIns } from '../../../shared/ui/PopIn.tsx'
import type { ErreurSeance } from '../application/useSeanceEnDirect.ts'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

/**
 * Erreur d'une commande (E5 et E13), en pop-in hors du flux : elle ne décale pas l'écran projeté (QUIZZARD-64). Avec une
 * référence (erreur 5xx), elle reste affichée le temps de la noter.
 */
export function ErreurCommande({ erreur, onFermer }: { erreur: ErreurSeance | null, onFermer: () => void }) {
  if (erreur === null) return null
  return (
    <ZonePopIns>
      <PopIn ton="erreur" onFermer={onFermer} dureeMs={erreur.requestId === null ? undefined : null}>
        <p>{erreur.message}</p>
        {erreur.requestId !== null && <p className="alerte-reference">{L.reference} {erreur.requestId}</p>}
      </PopIn>
    </ZonePopIns>
  )
}
