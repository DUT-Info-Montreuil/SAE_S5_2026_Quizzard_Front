import { useEffect, useId, useRef } from 'react'
import type { PageInseree } from '../domain/cours.ts'
import { LIBELLES } from './libelles.ts'

interface Props {
  /** Page à retirer : de quiz (titre du quiz cité dans le message) ou de classement (UC11, nom du classement). */
  page: PageInseree
  onConfirmer(): void
  onAnnuler(): void
}

/**
 * Confirmation avant de retirer une page insérée (`DELETE /api/pages/{idPage}`) : `<dialog>` modal natif, ouvert au
 * montage et fermé au démontage. Le focus va à « Annuler » (action sans risque) ; Échap = « Annuler ».
 */
export function DialogueConfirmationRetrait({ page, onConfirmer, onAnnuler }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null)
  const annuler = useRef<HTMLButtonElement>(null)
  const idTitre = useId()
  const idTexte = useId()
  const classement = page.type === 'CLASSEMENT'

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
      // Échap : l'état de l'éditeur ferme le dialogue (ANNULER_CHOIX), pas le navigateur.
      onCancel={(evenement) => {
        evenement.preventDefault()
        onAnnuler()
      }}
    >
      <h2 id={idTitre} className="dialogue-quiz-titre">
        {classement ? LIBELLES.retraitClassementTitre : LIBELLES.retraitTitre}
      </h2>
      <p id={idTexte}>
        {classement
          ? page.nomClassement === undefined ? LIBELLES.retraitClassementSansNom : LIBELLES.retraitClassementTexte(page.nomClassement)
          : LIBELLES.retraitTexte(page.titreQuiz ?? '')}
      </p>
      <div className="dialogue-quiz-actions">
        <button ref={annuler} type="button" className="bouton-secondaire" onClick={onAnnuler}>{LIBELLES.annuler}</button>
        <button type="button" className="bouton-action" onClick={onConfirmer}>{LIBELLES.retirer}</button>
      </div>
    </dialog>
  )
}
