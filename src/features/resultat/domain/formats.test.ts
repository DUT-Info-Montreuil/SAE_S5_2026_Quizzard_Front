// Mise en forme des résultats (UC17, plan D13).
import { describe, expect, it } from 'vitest'
import {
  TIRET, anneeDeLaDate, formaterDateCourte, formaterDateLongue, formaterHeure, formaterScore, formaterTaux, formaterTemps,
  libelleSeance,
} from './formats.ts'
import type { SeanceResumee } from './resultat.ts'

const NBSP = '\u00a0'

describe('nombres', () => {
  it('score : espace insécable entre les milliers', () => {
    expect(formaterScore(3214)).toBe(`3${NBSP}214`)
    expect(formaterScore(4820)).toBe(`4${NBSP}820`)
    expect(formaterScore(1_250_000)).toBe(`1${NBSP}250${NBSP}000`)
    expect(formaterScore(950)).toBe('950')
    expect(formaterScore(0)).toBe('0')
  })

  it('score décimal : arrondi à l\'entier', () => {
    expect(formaterScore(3213.6)).toBe(`3${NBSP}214`)
  })

  it('taux : pourcentage entier, espace insécable avant « % »', () => {
    expect(formaterTaux(0.66)).toBe(`66${NBSP}%`)
    expect(formaterTaux(0.534)).toBe(`53${NBSP}%`)
    expect(formaterTaux(0)).toBe(`0${NBSP}%`)
    expect(formaterTaux(1)).toBe(`100${NBSP}%`)
  })

  it('temps : secondes entières', () => {
    expect(formaterTemps(14_000)).toBe(`14${NBSP}s`)
    expect(formaterTemps(31_400)).toBe(`31${NBSP}s`)
    expect(formaterTemps(0)).toBe(`0${NBSP}s`)
  })

  it('valeur absente : tiret, jamais « 0 % » ni « 0 s »', () => {
    expect(formaterTaux(null)).toBe(TIRET)
    expect(formaterTemps(null)).toBe(TIRET)
  })
})

describe('dates : jour et heure de la séance, lus dans la chaîne du serveur', () => {
  it('date courte, avec ou sans année', () => {
    expect(formaterDateCourte('2026-10-06T10:15:00+02:00')).toBe('6 oct.')
    expect(formaterDateCourte('2026-10-06T10:15:00+02:00', true)).toBe('6 oct. 2026')
  })

  it('date longue : titre de la séance', () => {
    expect(formaterDateLongue('2026-10-06T10:15:00+02:00')).toBe('6 octobre')
    expect(formaterDateLongue('2026-01-01T00:05:00+01:00')).toBe('1 janvier')
  })

  it('une séance de 23 h 45 reste au jour du serveur, quel que soit le fuseau de l\'appareil', () => {
    expect(formaterDateCourte('2026-10-06T23:45:00+02:00')).toBe('6 oct.')
  })

  it('heure : « 10 h 15 »', () => {
    expect(formaterHeure('2026-10-06T10:15:00+02:00')).toBe('10 h 15')
    expect(formaterHeure('2026-10-06T09:05:00+02:00')).toBe('9 h 05')
  })

  it('année', () => {
    expect(anneeDeLaDate('2026-10-06T10:15:00+02:00')).toBe(2026)
  })
})

describe('libelleSeance (élément 1)', () => {
  const seance = (plus: Partial<SeanceResumee> = {}): SeanceResumee => ({
    idSession: 1, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: true, nbParticipants: 32, ...plus,
  })

  it('date, heure, quiz, mode noté, participants', () => {
    expect(libelleSeance(seance(), 2026)).toBe('6 oct. · 10 h 15 · Quiz 1 · noté · 32 participants')
  })

  it('quiz non noté, un seul participant : singulier', () => {
    expect(libelleSeance(seance({ estNote: false, nbParticipants: 1 }), 2026)).toBe('6 oct. · 10 h 15 · Quiz 1 · non noté · 1 participant')
  })

  it('l\'année n\'apparaît que si elle diffère de l\'année de référence', () => {
    expect(libelleSeance(seance({ dateCloture: '2025-12-02T10:15:00+01:00' }), 2026)).toContain('2 déc. 2025')
    expect(libelleSeance(seance(), 2026)).not.toContain('2026')
  })
})
