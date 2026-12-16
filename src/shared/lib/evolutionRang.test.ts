// Évolution d'un rang (E6-3 et E9-3) : symbole et nombre de places, jamais la couleur seule (docs/DESIGN.md §3).
import { describe, expect, it } from 'vitest'
import { decrireEvolution } from './evolutionRang.ts'

describe('decrireEvolution', () => {
  it('positif : hausse, ▲ et nombre de places gagnées', () => {
    expect(decrireEvolution(3)).toEqual({ sens: 'hausse', symbole: '▲', nombre: 3, texte: '3 places gagnées' })
  })

  it('négatif : baisse, ▼ et nombre de places perdues', () => {
    expect(decrireEvolution(-2)).toEqual({ sens: 'baisse', symbole: '▼', nombre: 2, texte: '2 places perdues' })
  })

  it('une seule place : singulier', () => {
    expect(decrireEvolution(1).texte).toBe('1 place gagnée')
    expect(decrireEvolution(-1).texte).toBe('1 place perdue')
  })

  it('zéro : égalité, = sans nombre, « Rang inchangé »', () => {
    expect(decrireEvolution(0)).toEqual({ sens: 'egalite', symbole: '=', nombre: null, texte: 'Rang inchangé' })
  })
})
