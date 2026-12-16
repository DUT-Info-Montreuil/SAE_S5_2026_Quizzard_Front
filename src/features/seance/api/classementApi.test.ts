// Relecture du rang de l'étudiant : dossier UC12, partie 5.1.9 (GET …/classement/moi). Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { lireMonRang } from './classementApi.ts'

function fauxFetch(reponse: () => Response) {
  const faux = vi.fn<typeof fetch>(async () => reponse())
  vi.stubGlobal('fetch', faux)
  return faux
}

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const MON_RANG = { position: 2, rang: 3, nombreParticipants: 24, evolution: -1, points: 700, scoreTotal: 1600 }

describe('lireMonRang', () => {
  it('GET /api/public/sessions/{codeAcces}/classement/moi avec le jeton dans X-Jeton-Participant', async () => {
    const faux = fauxFetch(() => json(MON_RANG))
    expect(await lireMonRang('AB12', 'jeton-secret')).toEqual(MON_RANG)

    const [url, options] = faux.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/public\/sessions\/AB12\/classement\/moi$/)
    expect(options?.method ?? 'GET').toBe('GET')
    expect(new Headers(options?.headers).get('X-Jeton-Participant')).toBe('jeton-secret')
  })

  it('rang null avant la première question close', async () => {
    fauxFetch(() => json({ ...MON_RANG, position: 0, rang: null, evolution: 0, points: 0, scoreTotal: 0 }))
    expect((await lireMonRang('AB12', 'jeton')).rang).toBeNull()
  })

  it('401 JETON_INVALIDE : ErreurHttp levée telle quelle', async () => {
    fauxFetch(() => json({ error: 'Ta session a expiré.', request_id: 'r', code: 'JETON_INVALIDE' }, 401))
    await expect(lireMonRang('AB12', 'jeton')).rejects.toBeInstanceOf(ErreurHttp)
  })

  it.each([
    ['rang absent', { ...MON_RANG, rang: undefined }],
    ['position absente', { ...MON_RANG, position: undefined }],
    ['score en texte', { ...MON_RANG, scoreTotal: '1600' }],
  ])('corps mal formé (%s) : erreur', async (_cas, corps) => {
    fauxFetch(() => json(corps))
    await expect(lireMonRang('AB12', 'jeton')).rejects.toThrow('Rang mal formé.')
  })
})
