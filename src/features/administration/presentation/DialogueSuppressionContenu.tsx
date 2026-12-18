import { useEffect, useId, useRef } from 'react'
import type { Suppression } from '../application/useSuppressionContenus.ts'
import { impactPrevu, nomCible } from '../domain/contenus.ts'
import { LIBELLES_ADMINISTRATION as L } from './libellesAdministration.ts'

interface Props {
  suppression: Suppression
  onConfirmer(): void
  onAnnuler(): void
}

/**
 * Fenêtre de confirmation de E12-5 (UC20, cahier figure 26 : « Confirmer après lecture de l'impact ») : espace libéré
 * attendu, archivage ou suppression selon les séances conservées, rappel que l'historique reste. `<dialog>` modal
 * natif, ouvert au montage et fermé au démontage ; le focus va à « Annuler » (action sans risque) ; Échap = « Annuler »,
 * sauf pendant l'envoi.
 */
export function DialogueSuppressionContenu({ suppression, onConfirmer, onAnnuler }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const annuler = useRef<HTMLButtonElement>(null)
  const idTitre = useId()
  const idTexte = useId()
  const { cible, envoi, erreur } = suppression
  const impact = impactPrevu(cible)
  const genre = cible.genre === 'ORPHELIN' ? 'fichier' : cible.contenu.type === 'COURS' ? 'cours' : 'quiz'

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
      className="carte administration-dialogue"
      aria-labelledby={idTitre}
      aria-describedby={idTexte}
      onCancel={(evenement) => {
        evenement.preventDefault()
        if (!envoi) onAnnuler()
      }}
    >
      <h2 id={idTitre}>{L.confirmationTitre(nomCible(cible))}</h2>
      <div id={idTexte} className="administration-impact">
        <p>{L.confirmationImpact(impact, genre)}</p>
        {genre !== 'fichier' && <p>{L.confirmationHistorique}</p>}
        <p>{L.confirmationIrreversible}</p>
      </div>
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
          {envoi ? L.suppressionEnCours : L.confirmer}
        </button>
      </div>
    </dialog>
  )
}
