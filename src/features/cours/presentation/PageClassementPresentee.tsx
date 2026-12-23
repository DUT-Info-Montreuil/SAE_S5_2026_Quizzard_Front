import { Icone } from '../../../shared/ui/Icone.tsx'
import { LIBELLES_PRESENTATION as L } from './libellesPresentation.ts'

/** E13, page de classement : ouvre l'écran projeté E6. */
export function PageClassementPresentee({ nom, onAfficher }: { nom: string | null, onAfficher: () => void }) {
  return (
    <div className="presentation-carte presentation-carte-classement">
      <h2 className="presentation-carte-titre"><Icone nom="trophee" taille={40} /> {nom ?? L.classement}</h2>
      <button type="button" className="bouton-projete bouton-projete-action" onClick={onAfficher}>
        {L.afficherClassement} <Icone nom="ouvrir" />
      </button>
    </div>
  )
}
