// Numérotation et emplacements : plan UC3, §5 ; UC3, « Calcul de l'emplacement et de la numérotation ».
import { describe, expect, it } from 'vitest'
import type { PageInseree } from './cours.ts'
import { emplacementDeplacement, emplacementsInsertion, listeAffichee } from './numerotation.ts'

const quiz = (idPage: number, numeroPage: number, ordre: number): PageInseree => ({
  idPage,
  numeroPage,
  ordre,
  type: 'QUIZ',
  titreQuiz: 'Quiz 1',
})

describe('listeAffichee', () => {
  it('une page insérée n\'a pas de numéro et ne décale pas les pages du PDF (QUIZZARD-155)', () => {
    const liste = listeAffichee(12, [quiz(1, 2, 0), quiz(2, 4, 0)])
    expect(liste).toHaveLength(14)
    expect(liste.flatMap((e) => (e.genre === 'PAGE_PDF' ? [e.numeroPage] : []))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(liste[5]).toEqual({ genre: 'PAGE_INSEREE', page: quiz(2, 4, 0) })
    expect(liste[6]).toEqual({ genre: 'PAGE_PDF', numeroPage: 5 })
  })

  it('ordre d\'affichage : insérées à 0, page 1, insérées à 1…', () => {
    // Données dans le désordre : la fonction trie par (numeroPage, ordre).
    const liste = listeAffichee(2, [quiz(13, 2, 0), quiz(11, 0, 1), quiz(10, 0, 0), quiz(12, 1, 0)])
    expect(liste.map((e) => (e.genre === 'PAGE_PDF' ? `p${e.numeroPage}` : `q${e.page.idPage}`))).toEqual([
      'q10', 'q11', 'p1', 'q12', 'p2', 'q13',
    ])
  })

  it('sans page insérée : pages du PDF seules', () => {
    expect(listeAffichee(3, [])).toEqual([
      { genre: 'PAGE_PDF', numeroPage: 1 },
      { genre: 'PAGE_PDF', numeroPage: 2 },
      { genre: 'PAGE_PDF', numeroPage: 3 },
    ])
  })
})

describe('emplacementsInsertion', () => {
  const pages = [quiz(1, 0, 0), quiz(2, 2, 0), quiz(3, 2, 1), quiz(4, 3, 0)]
  const emplacements = emplacementsInsertion(3, pages)

  it('un emplacement avant le premier élément, entre chaque paire et après le dernier', () => {
    expect(emplacements).toHaveLength(listeAffichee(3, pages).length + 1)
    expect(emplacements).toEqual([
      { numeroPage: 0, ordre: 0 }, // début
      { numeroPage: 0, ordre: 1 }, // après la page insérée (0, 0)
      { numeroPage: 1, ordre: 0 }, // après la page 1 du PDF
      { numeroPage: 2, ordre: 0 }, // après la page 2 du PDF
      { numeroPage: 2, ordre: 1 }, // après (2, 0)
      { numeroPage: 2, ordre: 2 }, // après (2, 1)
      { numeroPage: 3, ordre: 0 }, // après la page 3 du PDF
      { numeroPage: 3, ordre: 1 }, // après (3, 0) : fin
    ])
  })

  it('chaque emplacement valide figure une seule fois, et aucun autre', () => {
    const valides: string[] = []
    for (let n = 0; n <= 3; n++) {
      const nb = pages.filter((p) => p.numeroPage === n).length
      for (let o = 0; o <= nb; o++) valides.push(`${n},${o}`)
    }
    const obtenus = emplacements.map((e) => `${e.numeroPage},${e.ordre}`)
    expect(new Set(obtenus).size).toBe(obtenus.length)
    expect([...obtenus].sort()).toEqual([...valides].sort())
  })
})

describe('numérotation : cas limites (B6)', () => {
  const ordre = (nbPages: number, pages: PageInseree[]) =>
    listeAffichee(nbPages, pages).map((e) => (e.genre === 'PAGE_PDF' ? `p${e.numeroPage}` : `q${e.page.idPage}`))

  it('plusieurs pages au même endroit : à la suite, par ordre', () => {
    expect(ordre(6, [quiz(3, 4, 2), quiz(1, 4, 0), quiz(2, 4, 1)])).toEqual(['p1', 'p2', 'p3', 'p4', 'q1', 'q2', 'q3', 'p5', 'p6'])
  })

  it('pages avant la première (numeroPage 0) en tête, après la dernière (nbPages) en fin', () => {
    expect(ordre(2, [quiz(1, 0, 0), quiz(2, 0, 1), quiz(3, 2, 0)])).toEqual(['q1', 'q2', 'p1', 'p2', 'q3'])
  })
})

describe('emplacements : bornes et pages au même endroit (B6)', () => {
  const pages = [quiz(1, 4, 0), quiz(2, 4, 1)]
  const emplacements = emplacementsInsertion(5, pages)
  const texte = emplacements.map((e) => `${e.numeroPage},${e.ordre}`)

  it('premier (0, 0), dernier (nbPages, 0) ; rien hors de 0 ≤ numeroPage ≤ nbPages', () => {
    expect(texte[0]).toBe('0,0')
    expect(texte[texte.length - 1]).toBe('5,0')
    expect(emplacements.every((e) => e.numeroPage >= 0 && e.numeroPage <= 5 && e.ordre >= 0)).toBe(true)
  })

  it('autour de deux pages en (4, x) : (4,0) juste avant, (4,1) entre, (4,2) juste après', () => {
    const i = texte.indexOf('4,0')
    expect(texte.slice(i, i + 3)).toEqual(['4,0', '4,1', '4,2'])
    expect(texte[i + 3]).toBe('5,0')
    expect(texte).not.toContain('4,3')
  })

  it('aucune page insérée : un emplacement par espace, (p, 0) pour p de 0 à nbPages', () => {
    expect(emplacementsInsertion(3, [])).toEqual([0, 1, 2, 3].map((numeroPage) => ({ numeroPage, ordre: 0 })))
  })
})

describe('emplacementDeplacement : `ordre` compté parmi les autres pages (PATCH du back)', () => {
  // Trois pages après la page 4 du PDF : A (4, 0), B (4, 1), C (4, 2). Espaces : (4, 0) à (4, 3).
  const [a, b, c] = [quiz(1, 4, 0), quiz(2, 4, 1), quiz(3, 4, 2)]
  const pages = [a, b, c]

  it('vers un autre endroit : emplacement inchangé', () => {
    expect(emplacementDeplacement(b, { numeroPage: 7, ordre: 0 }, pages)).toEqual({ numeroPage: 7, ordre: 0 })
  })

  it('les deux espaces autour de la page : elle ne bouge pas (null)', () => {
    expect(emplacementDeplacement(b, { numeroPage: 4, ordre: 1 }, pages)).toBeNull()
    expect(emplacementDeplacement(b, { numeroPage: 4, ordre: 2 }, pages)).toBeNull()
  })

  it('au même endroit, avant la page : rang inchangé ; après : rang - 1', () => {
    expect(emplacementDeplacement(c, { numeroPage: 4, ordre: 0 }, pages)).toEqual({ numeroPage: 4, ordre: 0 })
    expect(emplacementDeplacement(a, { numeroPage: 4, ordre: 3 }, pages)).toEqual({ numeroPage: 4, ordre: 2 })
  })
})
