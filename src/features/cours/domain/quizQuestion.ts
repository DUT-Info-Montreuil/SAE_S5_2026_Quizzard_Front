// Quiz d'une question ajoutée par le menu du « + » (QUIZZARD-228) : l'enseignant ne le choisit plus. Pour le back, une
// séance correspond à un quiz : ranger les questions dans le même quiz évite aux étudiants de se reconnecter.

import type { Emplacement, PageInseree, QuizResume } from './cours.ts'

/**
 * Quiz de la question ajoutée à `emplacement` : celui de la page de quiz qui précède dans l'ordre du cours, sinon celui
 * de la page de quiz qui suit ; les pages de classement ne comptent pas. `null` : aucun quiz, le back en crée un.
 *
 * Les pages font foi : `quiz` en est déduit au chargement (`convertirQuiz`), un quiz sans page n'y figure donc pas. Mais
 * il y reste après le retrait de sa dernière page, jusqu'au rechargement : il est alors repris, plutôt que d'en créer un
 * second à côté d'un quiz vide.
 */
export function quizDeLaQuestion(
  emplacement: Emplacement,
  pages: readonly PageInseree[],
  quiz: readonly QuizResume[],
): number | null {
  const pagesQuiz = pages
    .filter((p) => p.type === 'QUIZ' && p.idQuiz !== undefined)
    .sort((a, b) => a.numeroPage - b.numeroPage || a.ordre - b.ordre)
  // `ordre` de l'emplacement : la page insérée prend ce rang, celles qui l'ont ou le dépassent passent après.
  const precedente = pagesQuiz.findLast((p) => p.numeroPage < emplacement.numeroPage
    || (p.numeroPage === emplacement.numeroPage && p.ordre < emplacement.ordre))
  return (precedente ?? pagesQuiz[0])?.idQuiz ?? quiz.at(-1)?.idQuiz ?? null
}
