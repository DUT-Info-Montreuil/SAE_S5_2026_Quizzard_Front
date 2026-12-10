// Contrat de POST et GET /api/classements (docs/API.md du back, §3.6). Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { creerClassement, listerMesClassements } from './mesClassementsApi.ts'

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
})
