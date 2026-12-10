import { useEffect, useId, useRef } from 'react'
import type { Suppression } from '../application/useMesClassements.ts'
import { LIBELLES_MES_CLASSEMENTS as L } from './libellesMesClassements.ts'

interface Props {
  /** Nom du classement, cité dans le message. */
  nom: string
  suppression: Suppression
  onConfirmer(): void
  onAnnuler(): void
}

/**
 * Confirmation avant `DELETE /api/classements/{idClassement}` (QUIZZARD-165) : prévient que les pages de ce classement
 * insérées dans les cours sont retirées aussi. `<dialog>` modal natif, ouvert au montage et fermé au démontage ; le
 * focus va à « Annuler » (action sans risque) ; Échap = « Annuler », sauf pendant l'envoi.
 */
export function DialogueSuppressionClassement({ nom, suppression, onConfirmer, onAnnuler }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const annuler = useRef<HTMLButtonElement>(null)
  const idTitre = useId()
  const idTexte = useId()
  const { envoi, erreur } = suppression

  useEffect(() => {
    const element = dialogue.current
    if (!element) return
    element.showModal()
    annuler.current?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialogue}
      className="carte classements-dialogue"
      aria-labelledby={idTitre}
      aria-describedby={idTexte}
      onCancel={(evenement) => {
        evenement.preventDefault()
        onAnnuler()
      }}
    >
      <h2 id={idTitre}>{L.suppressionTitre}</h2>
      <p id={idTexte}>{L.suppressionTexte(nom)}</p>
      {erreur !== null && erreur.message !== '' && (
        <div className="alerte" role="alert">
          <p>{erreur.message}</p>
          {erreur.requestId !== null && <p className="reference">{L.reference} {erreur.requestId}</p>}
        </div>
      )}
      <div className="boutons">
        <button ref={annuler} type="button" className="bouton bouton-secondaire" disabled={envoi} onClick={onAnnuler}>
          {L.annuler}
        </button>
        <button type="button" className="bouton bouton-action" disabled={envoi} onClick={onConfirmer}>
          {envoi ? L.suppressionEnCours : L.supprimer}
        </button>
      </div>
    </dialog>
  )
}
