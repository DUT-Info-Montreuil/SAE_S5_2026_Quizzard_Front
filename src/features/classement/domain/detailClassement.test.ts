// Regroupement des quiz reliés par cours (QUIZZARD-164).
import { describe, expect, it } from 'vitest'
import { quizParCours } from './detailClassement.ts'
import type { QuizRelie } from './detailClassement.ts'

const quiz = (idQuiz: number, idCours: number, titreCours: string): QuizRelie =>
  ({ idQuiz, titre: `Quiz ${idQuiz}`, archive: false, idCours, titreCours, nombreSeances: 0 })

describe('quizParCours', () => {
  it('regroupe par cours en gardant l\'ordre du back', () => {
    const groupes = quizParCours([quiz(1, 7, 'CM'), quiz(2, 3, 'TD'), quiz(3, 7, 'CM')])
    expect(groupes.map((g) => [g.titreCours, g.quiz.map((q) => q.idQuiz)])).toEqual([['CM', [1, 3]], ['TD', [2]]])
  })

  it('aucun quiz : aucun groupe', () => {
    expect(quizParCours([])).toEqual([])
  })
})
