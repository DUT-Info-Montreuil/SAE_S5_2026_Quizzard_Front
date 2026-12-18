// Contrat PROPOSÉ des routes d'administration (plan UC20, Q1 et Q2), à ajuster quand le back l'aura validé.
// Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { Contenu, FichierOrphelin } from '../domain/contenus.ts'
import {
  cheminSuppression,
  listerContenus,
  listerFichiersOrphelins,
  lireContenus,
  lireFichiersOrphelins,
  lireResultatSuppression,
  supprimerContenu,
} from './administrationApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function fauxFetch(reponse: () => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => String(url).endsWith('/api/auth/csrf') ? json({ token: 'csrf' }) : reponse())
  vi.stubGlobal('fetch', faux)
  return faux
}

const CONTENU = {
  type: 'COURS', id: 3, titre: 'CM 2 Réseaux', numeroVersion: 4, enseignant: 'J. Martin', taille: 1_900_000_000,
  nombreSeances: 6, dateDerniereSeance: '2026-09-12T10:00:00+02:00', archive: false,
}
const ORPHELIN = { idFichier: 'f/3f9a', nom: 'import_3f9a.pdf.part', taille: 432_000_000, date: '2026-09-14T08:00:00+02:00' }
const contenu = CONTENU as Contenu
const fichier: FichierOrphelin = ORPHELIN

describe('lecture des listes', () => {
  it('contenu complet lu ; version et date absentes → null', () => {
    expect(lireContenus([CONTENU])).toEqual([CONTENU])
    const sans: Record<string, unknown> = { ...CONTENU }
    delete sans.numeroVersion
    delete sans.dateDerniereSeance
    expect(lireContenus([{ ...sans, type: 'QUIZ' }])).toEqual([
      { ...CONTENU, type: 'QUIZ', numeroVersion: null, dateDerniereSeance: null },
    ])
  })

  it.each([
    ['type inconnu', { ...CONTENU, type: 'IMAGE' }],
    ['taille négative', { ...CONTENU, taille: -1 }],
    ['taille non entière', { ...CONTENU, taille: 1.5 }],
    ['séances en texte', { ...CONTENU, nombreSeances: '6' }],
    ['archive absent', { ...CONTENU, archive: undefined }],
    ['version en texte', { ...CONTENU, numeroVersion: 'v4' }],
  ])('contenu mal formé (%s) → null', (_cas, ligne) => {
    expect(lireContenus([ligne])).toBeNull()
  })

  it('pas un tableau → null', () => {
    expect(lireContenus({ contenus: [] })).toBeNull()
    expect(lireFichiersOrphelins(null)).toBeNull()
  })

  it('fichiers orphelins : lus ; identifiant vide → null', () => {
    expect(lireFichiersOrphelins([ORPHELIN])).toEqual([ORPHELIN])
    expect(lireFichiersOrphelins([{ ...ORPHELIN, idFichier: '' }])).toBeNull()
  })

  it('aucun champ inattendu n\'est recopié (pas de donnée d\'étudiant)', () => {
    expect(lireContenus([{ ...CONTENU, participants: ['Lili'] }])?.[0]).not.toHaveProperty('participants')
  })
})

describe('lireResultatSuppression', () => {
  it('ARCHIVE et SUPPRIME lus ; autre chose → null', () => {
    const lu = { resultat: 'ARCHIVE', espaceLibere: 10, nombreSeancesConservees: 2 }
    expect(lireResultatSuppression(lu)).toEqual(lu)
    expect(lireResultatSuppression({ ...lu, resultat: 'DETRUIT' })).toBeNull()
    expect(lireResultatSuppression({ ...lu, espaceLibere: -1 })).toBeNull()
    expect(lireResultatSuppression(null)).toBeNull()
  })
})

describe('appels', () => {
  it('GET /api/admin/contenus et GET /api/admin/fichiers/orphelins, avec les cookies', async () => {
    const faux = fauxFetch(() => json([CONTENU]))
    expect(await listerContenus()).toEqual([CONTENU])
    const [url, options] = faux.mock.calls[0]
    expect(new URL(String(url)).pathname).toBe('/api/admin/contenus')
    expect(options?.credentials).toBe('include')

    fauxFetch(() => json([ORPHELIN]))
    expect(await listerFichiersOrphelins()).toEqual([ORPHELIN])
  })

  it('liste illisible → erreur', async () => {
    fauxFetch(() => json([{ ...CONTENU, taille: 'gros' }]))
    await expect(listerContenus()).rejects.toThrow('Liste des contenus illisible.')
    fauxFetch(() => json({}))
    await expect(listerFichiersOrphelins()).rejects.toThrow('Liste des fichiers orphelins illisible.')
  })

  it('chemins de suppression : cours, quiz, fichier (identifiant encodé)', () => {
    expect(cheminSuppression({ genre: 'CONTENU', contenu })).toBe('/api/admin/cours/3')
    expect(cheminSuppression({ genre: 'CONTENU', contenu: { ...contenu, type: 'QUIZ', id: 8 } })).toBe('/api/admin/quiz/8')
    expect(cheminSuppression({ genre: 'ORPHELIN', fichier })).toBe('/api/admin/fichiers/orphelins/f%2F3f9a')
  })

  it('DELETE avec le jeton CSRF ; résultat lu', async () => {
    const faux = fauxFetch(() => json({ resultat: 'ARCHIVE', espaceLibere: 1_800_000_000, nombreSeancesConservees: 6 }))
    expect(await supprimerContenu({ genre: 'CONTENU', contenu })).toEqual({
      resultat: 'ARCHIVE', espaceLibere: 1_800_000_000, nombreSeancesConservees: 6,
    })
    const [url, options] = faux.mock.calls.find(([u]) => String(u).includes('/api/admin/')) ?? []
    expect(new URL(String(url)).pathname).toBe('/api/admin/cours/3')
    expect(options?.method).toBe('DELETE')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
  })

  it('DELETE : réponse illisible → erreur ; 404 → ErreurHttp', async () => {
    fauxFetch(() => new Response(null, { status: 204 }))
    await expect(supprimerContenu({ genre: 'ORPHELIN', fichier })).rejects.toThrow('Résultat de la suppression illisible.')
    fauxFetch(() => json({ error: 'Contenu introuvable.', request_id: 'r1' }, 404))
    await expect(supprimerContenu({ genre: 'ORPHELIN', fichier })).rejects.toBeInstanceOf(ErreurHttp)
  })
})
