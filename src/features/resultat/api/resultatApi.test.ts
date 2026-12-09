// Routes de la feature `resultat` (UC17). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { lireResultats, listerSeances } from './resultatApi.ts'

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

const SEANCE = { idSession: 31, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: false, nbParticipants: 5 }
const RESULTATS = {
  idSession: 31, titreQuiz: 'Quiz 1', dateCloture: '2026-10-06T10:15:00+02:00', estNote: false, nbQuestions: 0,
  nbParticipants: 0, nbReponsesAExaminer: 0, synthese: null, questions: [], participants: [],
}

beforeEach(() => oublierJetonCsrf())

describe('listerSeances', () => {
  it('GET /api/cours/{idCours}/sessions, avec les cookies, lecture seule (aucun jeton CSRF demandé)', async () => {
    const faux = fauxFetch(() => json([SEANCE]))
    await expect(listerSeances(4)).resolves.toEqual([SEANCE])
    expect(dernierAppel(faux)).toEqual({ chemin: '/api/cours/4/sessions', methode: 'GET', credentials: 'include' })
    expect(faux.mock.calls.every(([url]) => !String(url).endsWith('/api/auth/csrf'))).toBe(true)
  })

  it('liste mal formée → Error ; 404 COURS_INTROUVABLE → ErreurHttp telle quelle', async () => {
    fauxFetch(() => json({ pas: 'une liste' }))
    await expect(listerSeances(4)).rejects.toThrow('illisible')
    fauxFetch(() => json({ error: 'Cours introuvable.', request_id: 'r', code: 'COURS_INTROUVABLE' }, 404))
    await expect(listerSeances(4)).rejects.toMatchObject({ statut: 404, code: 'COURS_INTROUVABLE' })
  })
})

describe('lireResultats', () => {
  it('GET /api/sessions/{idSession}/resultats, réponse convertie', async () => {
    const faux = fauxFetch(() => json(RESULTATS))
    await expect(lireResultats(31)).resolves.toMatchObject({ idSession: 31, titreQuiz: 'Quiz 1', participants: [] })
    expect(dernierAppel(faux)).toEqual({ chemin: '/api/sessions/31/resultats', methode: 'GET', credentials: 'include' })
  })

  it('réponse mal formée → Error', async () => {
    fauxFetch(() => json({ ...RESULTATS, questions: 'non' }))
    await expect(lireResultats(31)).rejects.toThrow('illisibles')
  })

  it.each([
    [403, undefined],
    [404, 'SEANCE_INTROUVABLE'],
    [409, 'SEANCE_NON_TERMINEE'],
    [500, 'ERREUR_SERVEUR'],
  ])('%i %s → ErreurHttp levée telle quelle', async (statut, code) => {
    fauxFetch(() => json({ error: 'x', request_id: 'r', code }, statut))
    await expect(lireResultats(31)).rejects.toMatchObject({ statut, code })
  })

  it('annulation : relancée telle quelle', async () => {
    const controleur = new AbortController()
    fauxFetch(() => {
      controleur.abort()
      return Promise.reject(new DOMException('Annulé', 'AbortError'))
    })
    await expect(lireResultats(31, controleur.signal)).rejects.toThrow('Annulé')
  })
})
