// Durée par défaut d'un quiz : contrat de PUT / GET /api/quiz/{idQuiz}/duree (dossier UC5). Faux `fetch`.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { definirDuree, lireDuree } from './dureeQuizApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function fauxFetch(reponse: () => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => String(url).endsWith('/api/auth/csrf') ? json({ token: 'csrf' }) : reponse())
  vi.stubGlobal('fetch', faux)
  return faux
}

const REPONSE = {
  idQuiz: 7, dureeParDefautSec: 30, modifiable: true,
  questions: [{ idQuestion: 12, dureeSec: null, dureeEffectiveSec: 30 }, { idQuestion: 13, dureeSec: 45, dureeEffectiveSec: 45 }],
}

describe('dureeQuizApi', () => {
  it('GET /api/quiz/{idQuiz}/duree', async () => {
    const faux = fauxFetch(() => json(REPONSE))
    expect(await lireDuree(7)).toEqual(REPONSE)
    expect(new URL(String(faux.mock.calls[0][0])).pathname).toBe('/api/quiz/7/duree')
  })

  it('PUT avec CSRF et {dureeParDefautSec}', async () => {
    const faux = fauxFetch(() => json(REPONSE))
    await definirDuree(7, 30)
    const [, options] = faux.mock.calls.find(([u]) => String(u).endsWith('/duree')) ?? []
    expect(options?.method).toBe('PUT')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
    expect(JSON.parse(String(options?.body))).toEqual({ dureeParDefautSec: 30 })
  })

  it.each([
    ['modifiable absent', { ...REPONSE, modifiable: undefined }],
    ['durée en texte', { ...REPONSE, dureeParDefautSec: '30' }],
    ['question mal formée', { ...REPONSE, questions: [{ idQuestion: 1, dureeSec: 'x', dureeEffectiveSec: 30 }] }],
  ])('corps mal formé (%s) : erreur', async (_cas, corps) => {
    fauxFetch(() => json(corps))
    await expect(lireDuree(7)).rejects.toThrow('Durée du quiz mal formée.')
  })

  it('422 DUREE_INVALIDE : ErreurHttp avec champs', async () => {
    fauxFetch(() => json({ error: 'La durée va de 10 s à 10 min.', request_id: 'r', code: 'DUREE_INVALIDE', champs: { dureeParDefautSec: 'La durée va de 10 s à 10 min.' } }, 422))
    const erreur = await definirDuree(7, 9).catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurHttp)
    expect((erreur as ErreurHttp).champs).toEqual({ dureeParDefautSec: 'La durée va de 10 s à 10 min.' })
  })
})
