// Détail d'un classement de E4 (QUIZZARD-164, UC10) : `GET /api/classements/{idClassement}` (docs/API.md du back, §3.6).
// Domaine pur : types et regroupement des quiz reliés par cours. Les lignes sont calculées par le back à la lecture
// (scores additionnés sur les séances closes des quiz reliés, ex aequo au même rang) : le front ne recalcule rien.

import type { TypeClassement } from './nouveauClassement.ts'

/** Quiz relié au classement, avec son cours. */
export interface QuizRelie {
  idQuiz: number
  titre: string
  /** Quiz ou cours archivé : toujours relié, son historique compte. */
  archive: boolean
  idCours: number
  titreCours: string
  /** Séances closes du quiz qui comptent dans le classement. */
  nombreSeances: number
}

/** Ligne du classement total : pseudonyme seulement, jamais une identité. */
export interface LigneCumulee {
  rang: number
  pseudonyme: string
  scoreTotal: number
  nombreSeances: number
}

export interface DetailClassement {
  idClassement: number
  nom: string
  /** Déduit de `cumule` : cumulé dès que plusieurs quiz sont reliés. */
  type: TypeClassement
  nbQuiz: number
  nbCours: number
  nombreParticipants: number
  quiz: QuizRelie[]
  /** Triées par rang ; vide tant qu'aucune séance d'un quiz relié n'est close (pas une erreur). */
  lignes: LigneCumulee[]
}

export interface CoursDesQuizRelies {
  idCours: number
  titreCours: string
  quiz: QuizRelie[]
}

/** Quiz reliés regroupés par cours, dans l'ordre où le back les donne. */
export function quizParCours(quiz: readonly QuizRelie[]): CoursDesQuizRelies[] {
  const groupes: CoursDesQuizRelies[] = []
  for (const q of quiz) {
    const groupe = groupes.find((g) => g.idCours === q.idCours)
    if (groupe) groupe.quiz.push(q)
    else groupes.push({ idCours: q.idCours, titreCours: q.titreCours, quiz: [q] })
  }
  return groupes
}
