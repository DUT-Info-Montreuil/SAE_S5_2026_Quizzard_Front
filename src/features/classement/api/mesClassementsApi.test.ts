// Contrat de GET et POST /api/classements, GET, PUT et DELETE /api/classements/{id} (docs/API.md du back, §3.6).
// Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import {
  consulterClassement,
  creerClassement,
  listerMesClassements,
  listerQuizReliables,
  modifierClassement,
  supprimerClassement,
} from './mesClassementsApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function fauxFetch(reponse: () => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => String(url).endsWith('/api/auth/csrf') ? json({ token: 'csrf' }) : reponse())
  vi.stubGlobal('fetch', faux)
  return faux
}

const CREE = {
  idClassement: 4, nom: 'Réseaux – semestre 5', cumule: true, nombreQuiz: 3, nombreCours: 2, nombreParticipants: 0,
  quiz: [{ idQuiz: 12, titre: 'Quiz 1', archive: false, idCours: 3, titreCours: 'CM1', nombreSeances: 0 }],
  lignes: [],
}

describe('mesClassementsApi', () => {
  it('GET /api/classements : liste lue', async () => {
    fauxFetch(() => json([{ idClassement: 4, nom: 'Partiel', nombreQuiz: 1, nombreCours: 1 }]))
    expect(await listerMesClassements()).toEqual([{ idClassement: 4, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }])
  })

  it('GET : liste mal formée → erreur', async () => {
    fauxFetch(() => json([{ idClassement: '4', nom: 'Partiel', nombreQuiz: 1, nombreCours: 1 }]))
    await expect(listerMesClassements()).rejects.toThrow('Liste des classements illisible.')
  })

  it('GET /api/classements/quiz : quiz par cours, archivés compris ; cours sans quiz exclu (QUIZZARD-168)', async () => {
    const faux = fauxFetch(() => json([
      { idCours: 1, titre: 'CM1', archive: true, quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: true, nombreParticipants: 3 }] },
      { idCours: 2, titre: 'Vide', archive: false, quiz: [] },
    ]))
    expect(await listerQuizReliables()).toEqual([
      { idCours: 1, titre: 'CM1', archive: true, quiz: [{ idQuiz: 10, titre: 'Quiz 1', archive: true, nombreParticipants: 3 }] },
    ])
    expect(new URL(String(faux.mock.calls[0][0])).pathname).toBe('/api/classements/quiz')
  })

  it('GET /api/classements/quiz mal formé → erreur', async () => {
    fauxFetch(() => json([{ idCours: 1, titre: 'CM1', quiz: [] }]))
    await expect(listerQuizReliables()).rejects.toThrow('Liste des quiz à relier illisible.')
  })

  it('POST avec CSRF, {nom, idQuiz} sans doublon ; 201 lu', async () => {
    const faux = fauxFetch(() => json(CREE, 201))
    expect(await creerClassement('Réseaux – semestre 5', [12, 15, 12])).toEqual({
      idClassement: 4, nom: 'Réseaux – semestre 5', type: 'CUMULE', nbQuiz: 3, nbCours: 2,
    })
    const [url, options] = faux.mock.calls.find(([u]) => String(u).endsWith('/api/classements')) ?? []
    expect(new URL(String(url)).pathname).toBe('/api/classements')
    expect(options?.method).toBe('POST')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
    expect(JSON.parse(String(options?.body))).toEqual({ nom: 'Réseaux – semestre 5', idQuiz: [12, 15] })
  })

  it('GET : anciens champs nbQuiz / nbCours → erreur', async () => {
    fauxFetch(() => json([{ idClassement: 4, nom: 'Partiel', nbQuiz: 1, nbCours: 1 }]))
    await expect(listerMesClassements()).rejects.toThrow('Liste des classements illisible.')
  })

  it('201 avec un seul quiz : cumule false → SIMPLE', async () => {
    fauxFetch(() => json({ ...CREE, cumule: false, nombreQuiz: 1, nombreCours: 1 }, 201))
    expect(await creerClassement('Partiel', [12])).toMatchObject({ type: 'SIMPLE', nbQuiz: 1, nbCours: 1 })
  })

  it('409 NOM_CLASSEMENT_DEJA_UTILISE : ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'Vous avez déjà un classement de ce nom.', request_id: 'r', code: 'NOM_CLASSEMENT_DEJA_UTILISE' }, 409))
    const erreur = await creerClassement('Partiel', [1]).catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurHttp)
    expect((erreur as ErreurHttp).statut).toBe(409)
  })

  it('201 sans cumule booléen : erreur', async () => {
    fauxFetch(() => json({ ...CREE, cumule: 'oui' }, 201))
    await expect(creerClassement('Partiel', [1])).rejects.toThrow('Classement créé illisible.')
  })

  it('GET /api/classements/{id} : quiz reliés et lignes lus, sans champ d\'identité', async () => {
    const faux = fauxFetch(() => json({
      ...CREE,
      nombreParticipants: 2,
      quiz: [
        { idQuiz: 12, titre: 'Quiz 1', archive: false, idCours: 3, titreCours: 'CM1', nombreSeances: 2 },
        { idQuiz: 15, titre: 'Quiz 2', archive: true, idCours: 5, titreCours: 'TD3', nombreSeances: 1 },
      ],
      lignes: [
        { rang: 1, pseudonyme: 'Lili', scoreTotal: 1500, nombreSeances: 2, identite: 'ne pas lire' },
        { rang: 1, pseudonyme: 'Max', scoreTotal: 1500, nombreSeances: 1 },
      ],
    }))
    const detail = await consulterClassement(4)
    expect(new URL(String(faux.mock.calls[0]?.[0])).pathname).toBe('/api/classements/4')
    expect(detail).toMatchObject({ idClassement: 4, type: 'CUMULE', nbQuiz: 3, nbCours: 2, nombreParticipants: 2 })
    expect(detail.quiz[1]).toEqual({ idQuiz: 15, titre: 'Quiz 2', archive: true, idCours: 5, titreCours: 'TD3', nombreSeances: 1 })
    expect(detail.lignes).toEqual([
      { rang: 1, pseudonyme: 'Lili', scoreTotal: 1500, nombreSeances: 2 },
      { rang: 1, pseudonyme: 'Max', scoreTotal: 1500, nombreSeances: 1 },
    ])
  })

  it('GET détail : lignes vides (aucune séance close) → pas une erreur', async () => {
    fauxFetch(() => json(CREE))
    expect((await consulterClassement(4)).lignes).toEqual([])
  })

  it('GET détail mal formé (ligne sans score) → erreur', async () => {
    fauxFetch(() => json({ ...CREE, lignes: [{ rang: 1, pseudonyme: 'Lili', nombreSeances: 1 }] }))
    await expect(consulterClassement(4)).rejects.toThrow('Détail du classement illisible.')
  })

  it('404 CLASSEMENT_INTROUVABLE : ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'Classement introuvable.', request_id: 'r', code: 'CLASSEMENT_INTROUVABLE' }, 404))
    const erreur = await consulterClassement(4).catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurHttp)
    expect((erreur as ErreurHttp).code).toBe('CLASSEMENT_INTROUVABLE')
  })

  it('PUT /api/classements/{id} avec CSRF, {nom, idQuiz} sans doublon ; 200 détail recalculé', async () => {
    const faux = fauxFetch(() => json({ ...CREE, nom: 'Semestre 5', cumule: false, nombreQuiz: 1, nombreCours: 1 }))
    const detail = await modifierClassement(4, 'Semestre 5', [12, 12])
    expect(detail).toMatchObject({ idClassement: 4, nom: 'Semestre 5', type: 'SIMPLE', nbQuiz: 1 })
    const [url, options] = faux.mock.calls.find(([u]) => String(u).endsWith('/api/classements/4')) ?? []
    expect(new URL(String(url)).pathname).toBe('/api/classements/4')
    expect(options?.method).toBe('PUT')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
    expect(JSON.parse(String(options?.body))).toEqual({ nom: 'Semestre 5', idQuiz: [12] })
  })

  it('PUT : réponse mal formée → erreur', async () => {
    fauxFetch(() => json({ ...CREE, quiz: 'aucun' }))
    await expect(modifierClassement(4, 'Partiel', [1])).rejects.toThrow('Classement modifié illisible.')
  })

  it('DELETE /api/classements/{id} avec CSRF → 204', async () => {
    const faux = fauxFetch(() => new Response(null, { status: 204 }))
    await expect(supprimerClassement(4)).resolves.toBeUndefined()
    const [url, options] = faux.mock.calls.find(([u]) => String(u).endsWith('/api/classements/4')) ?? []
    expect(new URL(String(url)).pathname).toBe('/api/classements/4')
    expect(options?.method).toBe('DELETE')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
  })

  it('DELETE en 404 : ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'Classement introuvable.', request_id: 'r', code: 'CLASSEMENT_INTROUVABLE' }, 404))
    const erreur = await supprimerClassement(4).catch((e: unknown) => e)
    expect((erreur as ErreurHttp).statut).toBe(404)
  })
})
