import { useEffect, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { IconePage } from './IconePage.tsx'
import { LIBELLES } from './libelles.ts'

interface Props {
  /** Bouton « + » cliqué : le menu se place au-dessus et lui rend le focus. */
  bouton: HTMLButtonElement
  onQuestion(): void
  /** Absent : pas de classements fournis par l'assemblage (`app`). */
  onClassement?(): void
  /** Absent : le cours n'a pas de quiz, « Question » en crée déjà un. */
  onQuestionNouveauQuiz?(): void
  onFermer(): void
}

/** Écart avec le bouton, et marge gardée avec le bord de la fenêtre. */
const ECART_PX = 8

/**
 * Menu du « + » de la bande des pages (QUIZZARD-228) : ajoute tout de suite une question, ou ouvre le choix du
 * classement. Placé par rapport à la fenêtre (`position: fixed`), hors de la bande, dont le défilement le couperait.
 * Clavier : flèches, Début et Fin ; Échap et Tab ferment. Un clic à l'extérieur ou un défilement ferme aussi.
 */
export function MenuAjout({ bouton, onQuestion, onClassement, onQuestionNouveauQuiz, onFermer }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const fermer = useRef(onFermer)
  useEffect(() => {
    fermer.current = onFermer
  })

  useLayoutEffect(() => {
    const element = menu.current
    if (!element) return
    const b = bouton.getBoundingClientRect()
    const { width, height } = element.getBoundingClientRect()
    const gauche = Math.min(b.left + b.width / 2 - width / 2, window.innerWidth - width - ECART_PX)
    element.style.left = `${Math.max(ECART_PX, gauche)}px`
    // La bande est en bas de l'écran : au-dessus du bouton, sauf si la place manque (petit écran, page défilée).
    const dessus = b.top - ECART_PX - height
    element.style.top = `${dessus >= ECART_PX ? dessus : b.bottom + ECART_PX}px`
    element.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
  }, [bouton])

  useEffect(() => {
    const surPression = (evenement: MouseEvent) => {
      const cible = evenement.target as Node
      // Le « + » du menu le ferme lui-même, par son clic.
      if (menu.current?.contains(cible) || bouton.contains(cible)) return
      fermer.current()
      // Clic sur une zone sans focus : il revient au « + » ; sinon l'élément cliqué le garde.
      window.setTimeout(() => {
        if (document.activeElement === document.body) bouton.focus({ preventScroll: true })
      })
    }
    const surDeplacement = (evenement: Event) => {
      if (evenement.type === 'scroll' && !(evenement.target as Node).contains(bouton)) return
      fermer.current()
      bouton.focus({ preventScroll: true })
    }
    document.addEventListener('mousedown', surPression, true)
    // `capture` : le défilement de la bande ne remonte pas.
    document.addEventListener('scroll', surDeplacement, true)
    window.addEventListener('resize', surDeplacement)
    return () => {
      document.removeEventListener('mousedown', surPression, true)
      document.removeEventListener('scroll', surDeplacement, true)
      window.removeEventListener('resize', surDeplacement)
    }
  }, [bouton])

  function surTouche(evenement: KeyboardEvent<HTMLDivElement>) {
    if (evenement.key === 'Escape' || evenement.key === 'Tab') {
      if (evenement.key === 'Escape') evenement.preventDefault()
      // Tab : le navigateur part du « + » vers l'élément suivant.
      bouton.focus({ preventScroll: true })
      onFermer()
      return
    }
    const entrees = [...evenement.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    const rang = entrees.indexOf(document.activeElement as HTMLElement)
    const suivante = {
      ArrowDown: (rang + 1) % entrees.length,
      ArrowUp: (rang - 1 + entrees.length) % entrees.length,
      Home: 0,
      End: entrees.length - 1,
    }[evenement.key]
    if (suivante === undefined) return
    evenement.preventDefault()
    entrees[suivante].focus()
  }

  return (
    <div ref={menu} role="menu" aria-label={LIBELLES.insererPage} className="menu-ajout" onKeyDown={surTouche}>
      <button type="button" role="menuitem" tabIndex={-1} className="menu-ajout-entree" onClick={onQuestion}>
        <IconePage type="QUIZ" />
        {LIBELLES.ajouterQuestion}
      </button>
      {onClassement && (
        <button type="button" role="menuitem" tabIndex={-1} className="menu-ajout-entree" onClick={onClassement}>
          <IconePage type="CLASSEMENT" />
          {LIBELLES.ajouterClassement}
        </button>
      )}
      {onQuestionNouveauQuiz && (
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="menu-ajout-entree menu-ajout-secondaire"
          onClick={onQuestionNouveauQuiz}
        >
          {LIBELLES.ajouterQuestionNouveauQuiz}
        </button>
      )}
    </div>
  )
}
