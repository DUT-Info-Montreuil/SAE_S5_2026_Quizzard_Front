import { useEffect, useRef } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import type { EtapePresentation } from '../domain/presentationCours.ts'
import { LIBELLES_PRESENTATION as L } from './libellesPresentation.ts'

function nomEtape(etape: EtapePresentation): string {
  if (etape.genre === 'PAGE_PDF') return L.page(etape.numeroPage)
  if (etape.genre === 'CLASSEMENT') return etape.nomClassement === null ? L.classement : `${L.classement} : ${etape.nomClassement}`
  return etape.rang === null ? L.autreQuiz : L.question(etape.rang)
}

function texteEtape(etape: EtapePresentation) {
  if (etape.genre === 'PAGE_PDF') return etape.numeroPage
  if (etape.genre === 'CLASSEMENT') return <Icone nom="trophee" taille={20} />
  return L.questionCourte(etape.rang)
}

interface Props {
  etapes: readonly EtapePresentation[]
  /** Étape affichée, à partir de 1. */
  courante: number
  onAller: (etape: number) => void
}

/**
 * E13, bande des repères : pages du PDF, questions et classements, cliquables. Au clavier, seul le repère courant prend
 * le focus : un long cours ne demande pas des dizaines de tabulations, les flèches changent déjà de page.
 */
export function BandeReperes({ etapes, courante, onAller }: Props) {
  const repere = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // Absent de jsdom.
    repere.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [courante])

  return (
    <nav className="bande-reperes" aria-label={L.reperes}>
      <ol>
        {etapes.map((etape, i) => {
          const active = i + 1 === courante
          const autre = etape.genre === 'QUIZ' && etape.rang === null
          return (
            <li key={etape.genre === 'PAGE_PDF' ? `pdf-${etape.numeroPage}` : etape.idPage}>
              <button
                ref={active ? repere : undefined}
                type="button"
                className="repere"
                data-genre={autre ? 'AUTRE_QUIZ' : etape.genre}
                aria-label={nomEtape(etape)}
                aria-current={active ? 'page' : undefined}
                tabIndex={active ? 0 : -1}
                onClick={() => onAller(i + 1)}
              >
                {texteEtape(etape)}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
