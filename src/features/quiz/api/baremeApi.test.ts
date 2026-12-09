// Routes du barème (UC13). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { enregistrerBareme, lireBareme } from './baremeApi.ts'
import { convertirBareme } from './convertirBareme.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const BAREME = {
  idQuestion: 12, pointsMax: 1000, decroissanceTemps: true, pointsPartiels: false, dureeSec: null,
  dureeEffectiveSec: 20, pointsMinimumJuste: 500, modifiable: true,
}

/** Faux `fetch` : le jeton CSRF est servi par `/api/auth/csrf`, le reste par `reponse`. */
function fauxFetch(reponse: () => Response | Promise<Response>) {
  const faux = vi.fn<typeof fetch>(async (url) => {
    if (String(url).endsWith('/api/auth/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'jeton-test' })
    return reponse()
  })
  vi.stubGlobal('fetch', faux)
  return faux
}

function dernierAppel(faux: ReturnType<typeof fauxFetch>) {
  const [url, init] = faux.mock.calls.filter(([u]) => !String(u).endsWith('/api/auth/csrf')).at(-1)!
  return {
    chemin: new URL(String(url)).pathname,
    methode: init?.method,
    credentials: init?.credentials,
    corps: init?.body,
    csrf: new Headers(init?.headers).get('X-XSRF-TOKEN'),
  }
}

beforeEach(() => oublierJetonCsrf())

describe('lireBareme', () => {
  it('GET /api/questions/{idQuestion}/bareme, avec les cookies, sans jeton CSRF', async () => {
    const faux = fauxFetch(() => json(BAREME))
    const r = await lireBareme(12)
    expect(r).toEqual({
      idQuestion: 12,
      bareme: { pointsMax: 1000, decroissance: true, pointsPartiels: false, dureeSec: null },
      dureeEffectiveSec: 20,
      pointsMinimumJuste: 500,
      modifiable: true,
    })
    expect(dernierAppel(faux)).toMatchObject({ chemin: '/api/questions/12/bareme', methode: 'GET', credentials: 'include', csrf: null })
  })

  it('réponse mal formée → Error ; 404 QUESTION_INTROUVABLE → ErreurHttp telle quelle', async () => {
    fauxFetch(() => json({ pas: 'un barème' }))
    await expect(lireBareme(12)).rejects.toThrow('Réponse mal formée')
    fauxFetch(() => json({ error: 'Question introuvable : rechargez l\'éditeur.', request_id: 'r', code: 'QUESTION_INTROUVABLE' }, 404))
    await expect(lireBareme(12)).rejects.toMatchObject({ statut: 404, code: 'QUESTION_INTROUVABLE' })
  })
})

describe('enregistrerBareme', () => {
  it('PUT avec les quatre valeurs en JSON et le jeton CSRF', async () => {
    const faux = fauxFetch(() => json({ ...BAREME, dureeSec: 30, dureeEffectiveSec: 30 }))
    const corps = { pointsMax: 800, decroissanceTemps: false, pointsPartiels: true, dureeSec: 30 }
    const r = await enregistrerBareme(12, corps)
    expect(r.bareme.dureeSec).toBe(30)
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({ chemin: '/api/questions/12/bareme', methode: 'PUT', credentials: 'include', csrf: 'jeton-test' })
    expect(JSON.parse(String(appel.corps))).toEqual(corps)
  })

  it('durée nulle envoyée telle quelle (reprendre la durée du quiz)', async () => {
    const faux = fauxFetch(() => json(BAREME))
    await enregistrerBareme(12, { pointsMax: 1000, decroissanceTemps: true, pointsPartiels: false, dureeSec: null })
    expect(JSON.parse(String(dernierAppel(faux).corps))).toHaveProperty('dureeSec', null)
  })

  it('422 BAREME_INVALIDE, 409 QUIZ_EN_SEANCE : l\'ErreurHttp garde le code et les champs', async () => {
    fauxFetch(() => json({ error: 'Les points maximum vont de 0 à 2 000.', request_id: 'r', code: 'BAREME_INVALIDE', champs: { pointsMax: 'x' } }, 422))
    await expect(enregistrerBareme(12, { pointsMax: 5000, decroissanceTemps: true, pointsPartiels: false, dureeSec: null }))
      .rejects.toMatchObject({ statut: 422, code: 'BAREME_INVALIDE', champs: { pointsMax: 'x' } })
    fauxFetch(() => json({ error: 'x', request_id: 'r', code: 'QUIZ_EN_SEANCE' }, 409))
    await expect(enregistrerBareme(12, { pointsMax: 1000, decroissanceTemps: true, pointsPartiels: false, dureeSec: null }))
      .rejects.toMatchObject({ statut: 409, code: 'QUIZ_EN_SEANCE' })
  })
})

describe('convertirBareme', () => {
  it('durée propre, quiz en séance, points minimum non entier', () => {
    expect(convertirBareme({ ...BAREME, dureeSec: 45, dureeEffectiveSec: 45, modifiable: false, pointsMinimumJuste: 500.5 }))
      .toMatchObject({ bareme: { dureeSec: 45 }, dureeEffectiveSec: 45, modifiable: false, pointsMinimumJuste: 500.5 })
  })

  it('durée absente = durée du quiz', () => {
    expect(convertirBareme({ ...BAREME, dureeSec: undefined })?.bareme.dureeSec).toBeNull()
  })

  it.each([
    ['pas un objet', 'x'],
    ['idQuestion absent', { ...BAREME, idQuestion: undefined }],
    ['pointsMax mal typé', { ...BAREME, pointsMax: '1000' }],
    ['décroissance absente', { ...BAREME, decroissanceTemps: undefined }],
    ['points partiels mal typés', { ...BAREME, pointsPartiels: 'non' }],
    ['durée mal typée', { ...BAREME, dureeSec: '20' }],
    ['durée effective absente', { ...BAREME, dureeEffectiveSec: undefined }],
    ['points minimum absents', { ...BAREME, pointsMinimumJuste: undefined }],
    ['modifiable absent', { ...BAREME, modifiable: undefined }],
  ])('%s → null', (_nom, valeur) => {
    expect(convertirBareme(valeur)).toBeNull()
  })
})
