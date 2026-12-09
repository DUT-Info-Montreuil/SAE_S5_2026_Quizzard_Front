import type { ChargeurQuizParCours } from '../features/classement/application/useMesClassements.ts'
import { listerCours, lireQuizDuCours, ouvrirCours } from '../features/cours/api/coursApi.ts'

/**
 * Quiz de l'enseignant par cours, pour le choix de E4 (UC10) : `GET /api/cours`, puis pour chaque cours qui a des quiz
 * sa dernière version et ses pages (quiz déduits des pages, comme dans l'éditeur). Assemblé ici : la feature
 * `classement` ne connaît pas la feature `cours`.
 * TODO(UC10): une route `GET /api/quiz` (tous mes quiz avec leur cours) remplacerait ces appels (dossier UC10).
 */
export const chargerQuizParCours: ChargeurQuizParCours = async (signal) => {
  const cours = (await listerCours(signal)).filter((c) => c.nbQuiz > 0)
  const avecQuiz = await Promise.all(cours.map(async (c) => {
    const { idVersion } = await ouvrirCours(c.idCours, signal)
    const quiz = await lireQuizDuCours(c.idCours, idVersion, signal)
    return { idCours: c.idCours, titre: c.titre, quiz }
  }))
  return avecQuiz.filter((c) => c.quiz.length > 0)
}
