// Résultats d'un classement sur plusieurs séances (E10Bis, QUIZZARD-223) : domaine pur. Le classement vient de la feature
// `classement`, par l'assemblage (`app`). Rangs, totaux, taux et temps sont calculés par le serveur, jamais ici.

import type { SeanceResumee, Synthese } from './resultat.ts'

export interface QuizDuClassement {
  idQuiz: number
  titre: string
  archive: boolean
  idCours: number
  titreCours: string
}

/** Ligne du classement : pseudonyme seulement, la route ne donne aucune identité. */
export interface LigneClassement {
  rang: number
  pseudonyme: string
  scoreTotal: number
  nombreSeances: number
}

export interface ClassementResultats {
  idClassement: number
  nom: string
  type: 'SIMPLE' | 'CUMULE'
  nbQuiz: number
  nbCours: number
  nombreParticipants: number
  quiz: readonly QuizDuClassement[]
  /** Triées par rang par le serveur. */
  lignes: readonly LigneClassement[]
}

/** Classement proposé dans le sélecteur de l'en-tête. */
export interface ClassementChoisissable {
  idClassement: number
  nom: string
}

/** Séance terminée d'un quiz du classement, avec son cours. */
export interface SeanceDuClassement extends SeanceResumee {
  idCours: number
  titreCours: string
}

/** Moyennes d'une séance, lues dans ses résultats ; absentes tant qu'elles ne sont pas lues, ou illisibles. */
export type SynthesesParSeance = Readonly<Record<number, Synthese>>

/**
 * Séances des quiz du classement, de la plus ancienne à la plus récente : elles se lisent dans l'ordre du semestre, comme
 * les questions d'une séance. Les séances d'autres quiz des mêmes cours sont écartées.
 */
export function seancesDuClassement(quiz: readonly QuizDuClassement[], seances: readonly SeanceResumee[]): SeanceDuClassement[] {
  return seances
    .flatMap((s) => {
      const q = quiz.find((x) => x.idQuiz === s.idQuiz)
      return q === undefined ? [] : [{ ...s, idCours: q.idCours, titreCours: q.titreCours }]
    })
    .sort((a, b) => Date.parse(a.dateCloture) - Date.parse(b.dateCloture) || a.idSession - b.idSession)
}

export function quizSansSeance(quiz: readonly QuizDuClassement[], seances: readonly SeanceDuClassement[]): QuizDuClassement[] {
  return quiz.filter((q) => !seances.some((s) => s.idQuiz === q.idQuiz))
}
