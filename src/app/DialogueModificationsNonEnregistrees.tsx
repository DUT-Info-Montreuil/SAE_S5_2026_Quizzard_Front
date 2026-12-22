import { useEffect, useId, useRef } from 'react'

// QUIZZARD-149 : texte proposé par le ticket, à valider par l'équipe.
const LIBELLES = {
  titre: 'Des modifications ne sont pas enregistrées. Quitter quand même ?',
  rester: 'Rester',
  quitter: 'Quitter',
} as const

/**
 * Confirmation avant de quitter E3 avec des modifications non enregistrées (QUIZZARD-149) : `<dialog>` modal natif,
 * comme les autres confirmations de l'éditeur. Le focus va à « Rester » (action sans risque) ; Échap = « Rester ».
 */
export function DialogueModificationsNonEnregistrees({ onRester, onQuitter }: { onRester(): void, onQuitter(): void }) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const rester = useRef<HTMLButtonElement>(null)
  const idTitre = useId()

  useEffect(() => {
    const element = dialogue.current
    if (!element) return
    element.showModal()
    rester.current?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialogue}
      className="dialogue-quiz"
      aria-labelledby={idTitre}
      onCancel={(evenement) => {
        evenement.preventDefault()
        onRester()
      }}
    >
      <h2 id={idTitre} className="dialogue-quiz-titre">{LIBELLES.titre}</h2>
      <div className="dialogue-quiz-actions">
        <button ref={rester} type="button" className="bouton-secondaire" onClick={onRester}>{LIBELLES.rester}</button>
        <button type="button" className="bouton-action" onClick={onQuitter}>{LIBELLES.quitter}</button>
      </div>
    </dialog>
  )
}
