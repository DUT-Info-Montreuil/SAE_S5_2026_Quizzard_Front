import { describe, expect, it } from 'vitest'
import type { PageInseree } from './cours.ts'
import { etapeAffichee, etapesPresentation, etatPageQuiz, numeroEtapeQuestion } from './presentationCours.ts'

const quiz = (idPage: number, numeroPage: number, ordre: number, idQuiz: number): PageInseree =>
  ({ idPage, numeroPage, ordre, type: 'QUIZ', titreQuiz: `Quiz ${idQuiz}`, idQuiz })
const classement = (idPage: number, numeroPage: number, ordre: number): PageInseree =>
  ({ idPage, numeroPage, ordre, type: 'CLASSEMENT', titreQuiz: null, nomClassement: 'Semestre' })

// 1, 2, Q1, (autre quiz), 3, Q2, classement ; pages données dans le désordre.
const PAGES = [classement(14, 3, 1), quiz(13, 3, 0, 5), quiz(12, 2, 1, 9), quiz(11, 2, 0, 5)]
const ETAPES = etapesPresentation(3, PAGES, 5)

describe('étapes de la présentation', () => {
  it('suivent l\'ordre de l\'éditeur, avec le rang des seules questions du quiz de la séance', () => {
    expect(ETAPES).toEqual([
      { genre: 'PAGE_PDF', numeroPage: 1 },
      { genre: 'PAGE_PDF', numeroPage: 2 },
      { genre: 'QUIZ', idPage: 11, titreQuiz: 'Quiz 5', rang: 1 },
      { genre: 'QUIZ', idPage: 12, titreQuiz: 'Quiz 9', rang: null },
      { genre: 'PAGE_PDF', numeroPage: 3 },
      { genre: 'QUIZ', idPage: 13, titreQuiz: 'Quiz 5', rang: 2 },
      { genre: 'CLASSEMENT', idPage: 14, nomClassement: 'Semestre' },
    ])
  })

  it('quiz de la séance inconnu : aucune question n\'est lançable', () => {
    expect(etapesPresentation(3, PAGES, undefined).filter((e) => e.genre === 'QUIZ').map((e) => e.rang)).toEqual([null, null, null])
  })

  it.each([
    [1, 0, 'A_LANCER'],
    [2, 0, 'PRECEDENTE_NON_POSEE'],
    [1, 1, 'DEJA_POSEE'],
    [2, 1, 'A_LANCER'],
    [2, 2, 'DEJA_POSEE'],
    [null, 0, 'AUTRE_QUIZ'],
  ] as const)('question de rang %s, séance en position %i : %s', (rang, position, attendu) => {
    expect(etatPageQuiz(rang, position)).toBe(attendu)
  })

  it('retrouve l\'étape d\'une question', () => {
    expect(numeroEtapeQuestion(ETAPES, 2)).toBe(6)
    expect(numeroEtapeQuestion(ETAPES, 3)).toBeNull()
  })

  it.each([
    ['lancement : première page', null, 0, 1],
    ['reprise : page qui suit la dernière question posée', null, 1, 4],
    ['page de l\'adresse', 5, 1, 5],
    ['page trop grande : la dernière', 99, 2, 7],
  ])('%s', (_, demandee, position, attendu) => {
    expect(etapeAffichee(ETAPES, demandee, position)).toBe(attendu)
  })
})
