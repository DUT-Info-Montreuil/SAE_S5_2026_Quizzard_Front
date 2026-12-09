// Règles d'affichage du classement projeté (UC11, E6) : plan UC11, D13, D14 et D15.
import { describe, expect, it } from 'vitest'
import { annoncerClassement, reduireClassement, separerPodium, titreClassement, trierParRang } from './classement.ts'
import type { ClassementAffiche, LigneClassement } from './classement.ts'

const ligne = (rang: number, pseudonyme: string, score = 1000 - rang * 10, evolution = 0): LigneClassement =>
  ({ cle: pseudonyme, rang, pseudonyme, score, evolution })

const classement = (position: number, lignes: LigneClassement[], plus: Partial<ClassementAffiche> = {}): ClassementAffiche =>
  ({ titre: 'Quiz 1', cumule: false, nombreParticipants: lignes.length, position, lignes, ...plus })

describe('titreClassement (E6-1)', () => {
  it('indique si le classement est simple ou cumulé', () => {
    expect(titreClassement(false)).toBe('Classement simple')
    expect(titreClassement(true)).toBe('Classement cumulé')
  })
})

describe('trierParRang (D14 : le rang vient du back, aucun départage inventé)', () => {
  it('trie par rang croissant', () => {
    expect(trierParRang([ligne(3, 'C'), ligne(1, 'A'), ligne(2, 'B')]).map((l) => l.pseudonyme)).toEqual(['A', 'B', 'C'])
  })

  it('ex æquo : même rang, ordre reçu conservé', () => {
    expect(trierParRang([ligne(2, 'Z'), ligne(1, 'B'), ligne(1, 'A')]).map((l) => l.pseudonyme)).toEqual(['B', 'A', 'Z'])
  })

  it('ne modifie pas la liste reçue', () => {
    const recues = [ligne(2, 'B'), ligne(1, 'A')]
    trierParRang(recues)
    expect(recues.map((l) => l.pseudonyme)).toEqual(['B', 'A'])
  })
})

describe('separerPodium (E6-2 et E6-4, D15)', () => {
  it('trois premiers sur le podium, les autres dans la suite, dans l\'ordre des rangs', () => {
    const { podium, suite } = separerPodium([ligne(5, 'E'), ligne(1, 'A'), ligne(2, 'B'), ligne(4, 'D'), ligne(3, 'C')])
    expect(podium.map((p) => [p.place, p.ligne.pseudonyme])).toEqual([[1, 'A'], [2, 'B'], [3, 'C']])
    expect(suite.map((l) => l.pseudonyme)).toEqual(['D', 'E'])
  })

  it('moins de trois participants : pas de trou, pas de place vide', () => {
    expect(separerPodium([ligne(1, 'A'), ligne(2, 'B')])).toEqual({
      podium: [{ place: 1, ligne: ligne(1, 'A') }, { place: 2, ligne: ligne(2, 'B') }],
      suite: [],
    })
    expect(separerPodium([ligne(1, 'A')]).podium).toHaveLength(1)
    expect(separerPodium([])).toEqual({ podium: [], suite: [] })
  })

  it('ex æquo en tête : le podium garde trois lignes au plus, sans départage', () => {
    const { podium, suite } = separerPodium([ligne(1, 'A'), ligne(1, 'B'), ligne(1, 'C'), ligne(1, 'D')])
    expect(podium.map((p) => p.place)).toEqual([1, 2, 3])
    expect(suite).toHaveLength(1)
  })

  it('300 participants : tout est dans la suite, sans bibliothèque', () => {
    const lignes = Array.from({ length: 300 }, (_, i) => ligne(i + 1, `P${i + 1}`))
    expect(separerPodium(lignes).suite).toHaveLength(297)
  })
})

describe('reduireClassement (D13) : l\'ordre entre REST et STOMP est sans effet', () => {
  const ancien = classement(2, [ligne(1, 'A')])

  it('premier classement reçu : affiché', () => {
    expect(reduireClassement(null, ancien)).toBe(ancien)
  })

  it('classement plus récent : remplace l\'affiché', () => {
    const recent = classement(3, [ligne(1, 'B')])
    expect(reduireClassement(ancien, recent)).toBe(recent)
  })

  it('même position : le dernier reçu gagne (participants entrés depuis)', () => {
    const autre = classement(2, [ligne(1, 'A')], { nombreParticipants: 40 })
    expect(reduireClassement(ancien, autre)).toBe(autre)
  })

  it('message en retard (position plus ancienne) : ignoré', () => {
    const enRetard = classement(1, [ligne(1, 'X')])
    expect(reduireClassement(ancien, enRetard)).toBe(ancien)
  })

  it('classement vide avant la première clôture, puis premier classement', () => {
    const vide = classement(0, [])
    const premier = classement(1, [ligne(1, 'A')])
    expect(reduireClassement(vide, premier)).toBe(premier)
    expect(reduireClassement(premier, vide)).toBe(premier)
  })
})

describe('annoncerClassement (zone aria-live polie)', () => {
  it('trio de tête et nombre de participants, jamais chaque ligne', () => {
    const lignes = [ligne(1, 'Alice'), ligne(2, 'Bob'), ligne(3, 'Chloé'), ligne(4, 'Dan')]
    const texte = annoncerClassement(classement(2, lignes, { nombreParticipants: 32 }))
    expect(texte).toBe('Premier : Alice. Deuxième : Bob. Troisième : Chloé. 32 participants.')
    expect(texte).not.toContain('Dan')
  })

  it('moins de trois participants, singulier', () => {
    expect(annoncerClassement(classement(1, [ligne(1, 'Alice')]))).toBe('Premier : Alice. 1 participant.')
  })

  it('sans ligne : le nombre de participants seulement', () => {
    expect(annoncerClassement(classement(0, [], { nombreParticipants: 8 }))).toBe('8 participants.')
  })

  it('un changement de score hors du trio ne change pas le texte annoncé', () => {
    const a = classement(2, [ligne(1, 'A'), ligne(2, 'B'), ligne(3, 'C'), ligne(4, 'D', 500)])
    const b = classement(3, [ligne(1, 'A', 1000), ligne(2, 'B'), ligne(3, 'C'), ligne(4, 'D', 700, 2)])
    expect(annoncerClassement(a)).toBe(annoncerClassement(b))
  })
})
