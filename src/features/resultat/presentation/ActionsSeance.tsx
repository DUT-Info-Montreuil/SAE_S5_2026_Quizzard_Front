import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/**
 * Éléments 4 et 5 de E10 : « Réponses libres à corriger » (UC16, avec le nombre, seulement s'il en reste) et « Exporter en
 * CSV » (UC18). Emplacements seulement, **désactivés** : ils s'activeront avec les UC16 et UC18 sans changer le reste de
 * l'écran (plan UC17, D6 ; précédent : « Nouvelle version » de E2). L'infobulle et le texte lu par les lecteurs d'écran
 * disent pourquoi.
 */
export function ActionsSeance({ nbReponsesAExaminer }: { nbReponsesAExaminer: number }) {
  const idCorriger = useId()
  const idExporter = useId()
  return (
    <div className="resultats-actions">
      {nbReponsesAExaminer > 0 && (
        <button type="button" className="bouton-corriger" disabled title={L.aVenirUc16} aria-describedby={idCorriger}>
          <Icone nom="crayon" taille={18} />
          {L.reponsesACorriger(nbReponsesAExaminer)}
          <span id={idCorriger} className="visuellement-cache"> ({L.aVenirUc16})</span>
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
