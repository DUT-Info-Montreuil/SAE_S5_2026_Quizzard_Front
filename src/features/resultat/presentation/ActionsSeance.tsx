import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/**
 * Éléments 4 et 5 de E10 : « Réponses libres à corriger » (UC16, avec le nombre, seulement s'il en reste) et « Exporter en
 * CSV » (UC18). « Réponses libres à corriger » ouvre E11 quand `onCorriger` est fourni (UC16, plan UC16, D2) ; sans lui, comme
 * « Exporter en CSV » (UC18), c'est un emplacement **désactivé** : il s'activera sans changer le reste de l'écran (plan UC17,
 * D6 ; précédent : « Nouvelle version » de E2). L'infobulle et le texte lu par les lecteurs d'écran disent pourquoi.
 */
export function ActionsSeance({ nbReponsesAExaminer, onCorriger }: {
  nbReponsesAExaminer: number
  /** Ouvre E11 (UC16) ; absent : le bouton reste un emplacement désactivé. */
  onCorriger?: () => void
}) {
  const idCorriger = useId()
  const idExporter = useId()
  return (
    <div className="resultats-actions">
      {nbReponsesAExaminer > 0 && (
        <button
          type="button"
          className="bouton-corriger"
          disabled={onCorriger === undefined}
          title={onCorriger === undefined ? L.aVenirUc16 : undefined}
          aria-describedby={onCorriger === undefined ? idCorriger : undefined}
          onClick={onCorriger}
        >
          <Icone nom="crayon" taille={18} />
          {L.reponsesACorriger(nbReponsesAExaminer)}
          {onCorriger === undefined && <span id={idCorriger} className="visuellement-cache"> ({L.aVenirUc16})</span>}
        </button>
      )}
      <button type="button" className="bouton-exporter" disabled title={L.aVenirUc18} aria-describedby={idExporter}>
        <Icone nom="telecharger" taille={18} />
        {L.exporterCsv}
        <span id={idExporter} className="visuellement-cache"> ({L.aVenirUc18})</span>
      </button>
    </div>
  )
}
