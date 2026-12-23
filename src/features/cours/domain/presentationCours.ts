// Présentation du cours en séance, écran projeté E13 (QUIZZARD-181) : ordre des étapes et état d'une page de quiz.
// Règle du back (docs/API.md du back, §3.4) : les questions d'une séance sont les pages de quiz de SON quiz, dans l'ordre
// des pages ; `position` est le rang de la dernière question posée (0 avant la première).

import type { PageInseree } from './cours.ts'
import { listeAffichee } from './numerotation.ts'

export type EtapePresentation =
  | { genre: 'PAGE_PDF', numeroPage: number }
  /** `rang` : rang de la question dans la séance (à partir de 1) ; `null` si la page est celle d'un autre quiz. */
  | { genre: 'QUIZ', idPage: number, titreQuiz: string | null, rang: number | null }
  | { genre: 'CLASSEMENT', idPage: number, nomClassement: string | null }

/** Pages du PDF et pages insérées dans l'ordre de l'éditeur, avec le rang des questions du quiz de la séance. */
export function etapesPresentation(nbPages: number, pages: readonly PageInseree[], idQuiz: number | undefined): EtapePresentation[] {
  let rang = 0
  return listeAffichee(nbPages, pages).map((element) => {
    if (element.genre === 'PAGE_PDF') return element
    const { page } = element
    if (page.type === 'CLASSEMENT') {
      return { genre: 'CLASSEMENT', idPage: page.idPage, nomClassement: page.nomClassement ?? null }
    }
    const duQuiz = idQuiz !== undefined && page.idQuiz === idQuiz
    return { genre: 'QUIZ', idPage: page.idPage, titreQuiz: page.titreQuiz, rang: duQuiz ? ++rang : null }
  })
}

export type EtatPageQuiz = 'A_LANCER' | 'DEJA_POSEE' | 'PRECEDENTE_NON_POSEE' | 'AUTRE_QUIZ'

/** Ce que l'enseignant peut faire sur une page de quiz, d'après la `position` de la séance. */
export function etatPageQuiz(rang: number | null, position: number): EtatPageQuiz {
  if (rang === null) return 'AUTRE_QUIZ'
  if (rang <= position) return 'DEJA_POSEE'
  return rang === position + 1 ? 'A_LANCER' : 'PRECEDENTE_NON_POSEE'
}

/** Numéro (à partir de 1) de l'étape de la question `rang` ; `null` si elle n'a pas de page. */
export function numeroEtapeQuestion(etapes: readonly EtapePresentation[], rang: number): number | null {
  const index = etapes.findIndex((e) => e.genre === 'QUIZ' && e.rang === rang)
  return index === -1 ? null : index + 1
}

/**
 * Étape affichée, de 1 au nombre d'étapes : celle demandée par l'adresse, ramenée dans les bornes ; sans demande
 * (lancement, reprise), la page qui suit la dernière question posée, sinon la première.
 */
export function etapeAffichee(etapes: readonly EtapePresentation[], demandee: number | null, position: number): number {
  const voulue = demandee ?? (position === 0 ? 1 : (numeroEtapeQuestion(etapes, position) ?? 0) + 1)
  return Math.max(1, Math.min(voulue, etapes.length))
}
