import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

interface Props {
  /** Commande en cours : confirmation désactivée. */
  desactive: boolean
  onConfirmer: () => void
  onAnnuler: () => void
}

/** Confirmation de « Clore le quiz », à la place des commandes (E5 et E13). */
export function ConfirmationFin({ desactive, onConfirmer, onAnnuler }: Props) {
  return (
    <div className="alerte-projetee" role="alertdialog" aria-labelledby="titre-fin-seance">
      <p id="titre-fin-seance">{L.confirmerFin}</p>
      <div className="boutons-projetes">
        <button type="button" className="bouton-projete bouton-projete-action" disabled={desactive} onClick={onConfirmer}>
          {L.confirmerFinBouton}
        </button>
        <button type="button" className="bouton-projete bouton-projete-discret" autoFocus onClick={onAnnuler}>
          {L.annuler}
        </button>
      </div>
    </div>
  )
}
