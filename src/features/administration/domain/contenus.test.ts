// Règles pures de l'UC20 : impact annoncé, tri, mise à jour après suppression, formats de la maquette E12.
import { describe, expect, it } from 'vitest'
import {
  appliquerSuppression,
  cleCible,
  formaterDateCourte,
  formaterTaille,
  impactPrevu,
  nomCible,
  trierParTaille,
} from './contenus.ts'
import type { Contenu, FichierOrphelin } from './contenus.ts'

const Mo = 1024 * 1024
const Go = 1024 * Mo

const contenu = (surcharge: Partial<Contenu> = {}): Contenu => ({
  type: 'COURS', id: 1, titre: 'CM 2 Réseaux', numeroVersion: 4, enseignant: 'J. Martin', taille: 2 * Go,
  nombreSeances: 6, dateDerniereSeance: '2026-09-12T10:00:00+02:00', archive: false, ...surcharge,
})
const fichier: FichierOrphelin = { idFichier: 'f-1', nom: 'import_3f9a.pdf.part', taille: 412 * Mo, date: '2026-09-14' }

describe('impactPrevu (cahier, figure 26)', () => {
  it('contenu avec des séances : archivé, historique conservé', () => {
    expect(impactPrevu({ genre: 'CONTENU', contenu: contenu() })).toEqual({ action: 'ARCHIVE', taille: 2 * Go, nombreSeances: 6 })
  })

  it('contenu sans séance : supprimé entièrement', () => {
    expect(impactPrevu({ genre: 'CONTENU', contenu: contenu({ nombreSeances: 0 }) }).action).toBe('SUPPRIME')
  })

  it('fichier orphelin : supprimé, aucune séance', () => {
    expect(impactPrevu({ genre: 'ORPHELIN', fichier })).toEqual({ action: 'SUPPRIME', taille: 412 * Mo, nombreSeances: 0 })
  })
})

describe('nomCible et cleCible', () => {
  it('cours : titre et version ; quiz : titre seul ; fichier : nom', () => {
    expect(nomCible({ genre: 'CONTENU', contenu: contenu() })).toBe('CM 2 Réseaux (v4)')
    expect(nomCible({ genre: 'CONTENU', contenu: contenu({ type: 'QUIZ', numeroVersion: null, titre: 'Quiz S3' }) })).toBe('Quiz S3')
    expect(nomCible({ genre: 'ORPHELIN', fichier })).toBe('import_3f9a.pdf.part')
  })

  it('un cours et un quiz de même identifiant ont des clés différentes', () => {
    expect(cleCible({ genre: 'CONTENU', contenu: contenu({ id: 3 }) }))
      .not.toBe(cleCible({ genre: 'CONTENU', contenu: contenu({ id: 3, type: 'QUIZ' }) }))
  })
})

describe('trierParTaille', () => {
  it('du plus volumineux au plus léger, puis par nom ; la liste d\'origine ne change pas', () => {
    const liste = [contenu({ id: 1, titre: 'B', taille: 10 }), contenu({ id: 2, titre: 'A', taille: 10 }), contenu({ id: 3, taille: 99 })]
    expect(trierParTaille(liste, (c) => c.titre).map((c) => c.id)).toEqual([3, 2, 1])
    expect(liste.map((c) => c.id)).toEqual([1, 2, 3])
  })
})

describe('appliquerSuppression', () => {
  const liste = [contenu({ id: 1 }), contenu({ id: 1, type: 'QUIZ', taille: 50 }), contenu({ id: 2 })]

  it('supprimé : la ligne disparaît (et seulement elle)', () => {
    const apres = appliquerSuppression(liste, liste[0], { resultat: 'SUPPRIME', espaceLibere: 2 * Go, nombreSeancesConservees: 0 })
    expect(apres.map((c) => `${c.type}-${c.id}`)).toEqual(['QUIZ-1', 'COURS-2'])
  })

  it('archivé : la ligne reste, archivée, taille diminuée de l\'espace libéré (jamais négative)', () => {
    const apres = appliquerSuppression(liste, liste[0], { resultat: 'ARCHIVE', espaceLibere: Go, nombreSeancesConservees: 6 })
    expect(apres[0]).toMatchObject({ archive: true, taille: Go })
    expect(apres[1]).toBe(liste[1])
    const trop = appliquerSuppression(liste, liste[1], { resultat: 'ARCHIVE', espaceLibere: 80, nombreSeancesConservees: 1 })
    expect(trop[1].taille).toBe(0)
  })
})

describe('formaterTaille (maquette E12)', () => {
  it.each([
    [1.8 * Go, '1,8 Go'],
    [1.2 * Go, '1,2 Go'],
    [640 * Mo, '640 Mo'],
    [3.4 * Mo, '3,4 Mo'],
    [412 * Mo, '412 Mo'],
    [9.96 * Mo, '10 Mo'],
    [512, '512 o'],
    [0, '0 o'],
    [-5, '0 o'],
  ])('%d octets → %s', (octets, texte) => {
    // Intl met une espace insécable entre le nombre et l'unité seulement pour les milliers : on compare le texte.
    expect(formaterTaille(octets).replace(/[\u202f\u00a0]/g, ' ')).toBe(texte)
  })
})

describe('formaterDateCourte', () => {
  const maintenant = new Date('2026-12-16T10:00:00+01:00')

  it('même année : jour et mois courts, comme la maquette', () => {
    expect(formaterDateCourte('2026-09-12T10:00:00+02:00', maintenant)).toBe('12 sept.')
  })

  it('autre année : l\'année est ajoutée', () => {
    expect(formaterDateCourte('2025-06-19T10:00:00+02:00', maintenant)).toBe('19 juin 2025')
  })

  it('date illisible : null', () => {
    expect(formaterDateCourte('pas une date', maintenant)).toBeNull()
  })
})
