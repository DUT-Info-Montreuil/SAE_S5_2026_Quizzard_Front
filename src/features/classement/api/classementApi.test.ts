// Routes de la feature `classement` (plan UC11, §3). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { lireClassementSeance, lireCodeAcces, listerClassements } from './classementApi.ts'
import { destinationsClassement } from './destinationsClassement.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function fauxFetch(reponse: () => Response | Promise<Response>) {
  const faux = vi.fn<typeof fetch>(async () => reponse())
  vi.stubGlobal('fetch', faux)
  return faux
}

const dernierAppel = (faux: ReturnType<typeof fauxFetch>) => {
  const [url, init] = faux.mock.calls[faux.mock.calls.length - 1]
  return { chemin: new URL(String(url)).pathname, methode: init?.method, credentials: init?.credentials }
}

const CORPS = { titre: 'Quiz 1', position: 1, cumule: false, nombreParticipants: 1, lignes: [{ rang: 1, pseudonyme: 'Alice', scoreTotal: 900, evolution: 0 }] }

beforeEach(() => oublierJetonCsrf())

describe('lireClassementSeance', () => {
  it('GET /api/sessions/{idSession}/classement, avec les cookies, réponse convertie', async () => {
    const faux = fauxFetch(() => json(CORPS))
    await expect(lireClassementSeance(12)).resolves.toMatchObject({ titre: 'Quiz 1', lignes: [{ pseudonyme: 'Alice', score: 900 }] })
    expect(dernierAppel(faux)).toEqual({ chemin: '/api/sessions/12/classement', methode: 'GET', credentials: 'include' })
  })

  it('réponse mal formée → Error', async () => {
    fauxFetch(() => json({ ...CORPS, lignes: 'non' }))
    await expect(lireClassementSeance(12)).rejects.toThrow('illisible')
  })

  it.each([403, 404])('%i → ErreurHttp levée telle quelle', async (statut) => {
    fauxFetch(() => json({ error: 'Cette séance n\'existe pas ou a été supprimée.', request_id: 'r', code: 'SEANCE_INTROUVABLE' }, statut))
    await expect(lireClassementSeance(12)).rejects.toMatchObject({ statut })
  })
})

describe('lireCodeAcces', () => {
  it('GET /api/sessions/{idSession} : seul le codeAcces est lu', async () => {
    const faux = fauxFetch(() => json({ idSession: 12, codeAcces: 'AB12', qrCode: 'iVBOR', connectes: 4 }))
    await expect(lireCodeAcces(12)).resolves.toBe('AB12')
    expect(dernierAppel(faux).chemin).toBe('/api/sessions/12')
  })

  it('codeAcces absent → Error', async () => {
    fauxFetch(() => json({ idSession: 12 }))
    await expect(lireCodeAcces(12)).rejects.toThrow('illisible')
  })
})

describe('listerClassements', () => {
  it('GET /api/classements : idClassement et nom', async () => {
    const faux = fauxFetch(() => json([{ idClassement: 1, nom: 'Semestre', nombreQuiz: 3, nombreCours: 2 }]))
    await expect(listerClassements()).resolves.toEqual([{ idClassement: 1, nom: 'Semestre' }])
    expect(dernierAppel(faux)).toEqual({ chemin: '/api/classements', methode: 'GET', credentials: 'include' })
  })

  it('401 → ErreurHttp ; liste mal formée → Error', async () => {
    fauxFetch(() => json({ error: 'Vous devez être connecté.', request_id: 'r' }, 401))
    await expect(listerClassements()).rejects.toMatchObject({ statut: 401 })
    fauxFetch(() => json({ pas: 'une liste' }))
    await expect(listerClassements()).rejects.toThrow('illisible')
  })
})

describe('destinationsClassement', () => {
  it('destinations du back (docs/API.md §4) : classement, etat et connectes qui déclenchent la relecture', () => {
    expect(destinationsClassement('AB12')).toEqual({
      classement: '/topic/sessions/AB12/classement',
      etat: '/topic/sessions/AB12/etat',
      connectes: '/topic/sessions/AB12/connectes',
    })
  })
})
