import { useEffect, useId, useRef } from 'react'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

interface Props {
  onConfirmer(): void
  onAnnuler(): void
}

/**
 * Confirmation avant un changement de type qui effacerait des réponses déjà saisies (dossier UC4) : `<dialog>` modal natif,
 * ouvert au montage et fermé au démontage, comme `DialogueConfirmationRetrait` de `cours`. Le focus va à « Annuler »
 * (action sans risque) ; Échap = « Annuler ». Les classes `dialogue-quiz…` sont celles de l'éditeur E3 (`.editeur-cours`).
 */
export function DialogueChangementType({ onConfirmer, onAnnuler }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const annuler = useRef<HTMLButtonElement>(null)
  const idTitre = useId()
  const idTexte = useId()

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
      className="dialogue-quiz"
      aria-labelledby={idTitre}
      aria-describedby={idTexte}
      onCancel={(evenement) => {
        evenement.preventDefault()
        onAnnuler()
      }}
    >
      <h2 id={idTitre} className="dialogue-quiz-titre">{L.changerTypeTitre}</h2>
      <p id={idTexte}>{L.changerTypeTexte}</p>
      <div className="dialogue-quiz-actions">
        <button ref={annuler} type="button" className="bouton-secondaire" onClick={onAnnuler}>{L.annuler}</button>
        <button type="button" className="bouton-action" onClick={onConfirmer}>{L.changerType}</button>
      </div>
    </dialog>
  )
}
