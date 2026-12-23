// Quiz d'une question ajoutée par le menu du « + » (QUIZZARD-228).
import { describe, expect, it } from 'vitest'
import type { PageInseree } from './cours.ts'
import { quizDeLaQuestion } from './quizQuestion.ts'

let prochainId = 1
const pageQuiz = (idQuiz: number, numeroPage: number, ordre = 0): PageInseree =>
  ({ idPage: prochainId++, numeroPage, ordre, type: 'QUIZ', titreQuiz: `Quiz ${idQuiz}`, idQuiz })
const pageClassement = (numeroPage: number, ordre = 0): PageInseree =>
  ({ idPage: prochainId++, numeroPage, ordre, type: 'CLASSEMENT', titreQuiz: null, idClassement: 9 })
const resumes = (...ids: number[]) => ids.map((idQuiz) => ({ idQuiz, titre: `Quiz ${idQuiz}` }))

describe('quizDeLaQuestion', () => {
  it('aucun quiz dans le cours, même avec une page de classement : nouveau quiz (null)', () => {
    expect(quizDeLaQuestion({ numeroPage: 2, ordre: 0 }, [], [])).toBeNull()
    expect(quizDeLaQuestion({ numeroPage: 2, ordre: 0 }, [pageClassement(1)], [])).toBeNull()
  })

  it('un seul quiz : celui-là, avant comme après sa page', () => {
    const pages = [pageQuiz(1, 3)]
    for (const numeroPage of [0, 3, 8]) expect(quizDeLaQuestion({ numeroPage, ordre: 0 }, pages, resumes(1))).toBe(1)
  })

  describe('plusieurs quiz', () => {
    // Dans le désordre : l'ordre du cours vient de (numeroPage, ordre), pas de la liste.
    const pages = [pageQuiz(3, 6), pageQuiz(1, 2), pageClassement(4), pageQuiz(2, 2, 1)]
    const quiz = resumes(3, 1, 2)

    it.each([
      ['avant toute page de quiz : le quiz suivant', { numeroPage: 0, ordre: 0 }, 1],
      ['juste avant la première page de quiz : elle suit encore', { numeroPage: 2, ordre: 0 }, 1],
      ['entre deux pages de quiz au même endroit', { numeroPage: 2, ordre: 1 }, 1],
      ['après la seconde', { numeroPage: 2, ordre: 2 }, 2],
      ['après une page de classement, qui ne compte pas', { numeroPage: 4, ordre: 1 }, 2],
      ['à la page du PDF d\'une page de quiz, mais avant elle', { numeroPage: 6, ordre: 0 }, 2],
      ['à la fin', { numeroPage: 9, ordre: 0 }, 3],
    ])('%s', (_, emplacement, attendu) => {
      expect(quizDeLaQuestion(emplacement, pages, quiz)).toBe(attendu)
    })
  })

  it('page relue après une panne : son quiz compte, même absent de la liste des quiz', () => {
    expect(quizDeLaQuestion({ numeroPage: 5, ordre: 0 }, [pageQuiz(7, 1)], [])).toBe(7)
  })

  it('dernière page de quiz retirée : le quiz encore connu est repris', () => {
    expect(quizDeLaQuestion({ numeroPage: 5, ordre: 0 }, [], resumes(1))).toBe(1)
  })

  it('ne modifie pas la liste des pages', () => {
    const pages = [pageQuiz(2, 6), pageQuiz(1, 2)]
    const avant = [...pages]
    quizDeLaQuestion({ numeroPage: 4, ordre: 0 }, pages, [])
    expect(pages).toEqual(avant)
  })
})
