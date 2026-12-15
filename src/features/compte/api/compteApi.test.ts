// Connexion, profil et déconnexion (UC1 ; docs/API.md du back, §3.1). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requete } from '../../../shared/http/clientHttp.ts'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { connecter, convertirProfil, lireProfil, ProfilIllisible } from './compteApi.ts'

const PROFIL = { idEnseignant: 3, nom: 'Bossard', prenom: 'Aurélien', role: 'ENSEIGNANT' }
const json = (corps: unknown, statut = 200) => Response.json(corps, { status: statut })

/** `routes` : réponse par fin d'adresse ; une liste est consommée dans l'ordre. */
function fauxFetch(routes: Record<string, (() => Response)[]>) {
  const faux = vi.fn<typeof fetch>(async (url) => {
    const cle = Object.keys(routes).find((fin) => String(url).endsWith(fin))
    const reponse = cle === undefined ? undefined : routes[cle].shift()
    if (reponse === undefined) throw new Error(`Route non prévue : ${String(url)}`)
    return reponse()
  })
  vi.stubGlobal('fetch', faux)
  return faux
}

const adresses = (faux: ReturnType<typeof fauxFetch>) => faux.mock.calls.map(([url]) => new URL(String(url)).pathname)

beforeEach(() => oublierJetonCsrf())

describe('convertirProfil', () => {
  it('profil complet', () => {
    expect(convertirProfil({ ...PROFIL, autre: 1 })).toEqual(PROFIL)
    expect(convertirProfil({ ...PROFIL, role: 'ADMINISTRATEUR' }).role).toBe('ADMINISTRATEUR')
  })

  it.each([
    ['rôle inconnu', { ...PROFIL, role: 'ETUDIANT' }],
    ['identifiant absent', { nom: 'Bossard', prenom: 'Aurélien', role: 'ENSEIGNANT' }],
    ['corps vide', null],
  ])('%s → ProfilIllisible', (_cas, corps) => {
    expect(() => convertirProfil(corps)).toThrow(ProfilIllisible)
  })
})

describe('connecter', () => {
  it('POST /api/auth/connexion avec CSRF, identifiant et mot de passe ; profil lu', async () => {
    const faux = fauxFetch({
      '/api/auth/csrf': [() => json({ token: 'jeton-1' })],
      '/api/auth/connexion': [() => json(PROFIL)],
    })

    expect(await connecter('abossard', 'secret')).toEqual(PROFIL)

    const [, options] = faux.mock.calls[1]
    expect(options?.method).toBe('POST')
    expect(options?.credentials).toBe('include')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('jeton-1')
    expect(JSON.parse(String(options?.body))).toEqual({ identifiant: 'abossard', motDePasse: 'secret' })
  })

  it('après la connexion, le jeton CSRF est redemandé (il change avec la session)', async () => {
    const faux = fauxFetch({
      '/api/auth/csrf': [() => json({ token: 'avant' }), () => json({ token: 'apres' })],
      '/api/auth/connexion': [() => json(PROFIL)],
      '/api/cours': [() => json({}, 201)],
    })

    await connecter('abossard', 'secret')
    await requete('/api/cours', { methode: 'POST', corps: {} })

    expect(adresses(faux)).toEqual(['/api/auth/csrf', '/api/auth/connexion', '/api/auth/csrf', '/api/cours'])
    expect(new Headers(faux.mock.calls[3][1]?.headers).get('X-XSRF-TOKEN')).toBe('apres')
  })

  it('401 : ErreurHttp, sans le mot de passe dans le message', async () => {
    fauxFetch({
      '/api/auth/csrf': [() => json({ token: 'jeton' })],
      '/api/auth/connexion': [() => json({ error: 'Identifiants invalides.', request_id: 'r1' }, 401)],
    })

    const erreur = await connecter('abossard', 'mot-de-passe-secret').catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurHttp)
    expect((erreur as ErreurHttp).statut).toBe(401)
    expect(String((erreur as Error).message)).not.toContain('mot-de-passe-secret')
  })
})

describe('lireProfil', () => {
  it('GET /api/auth/moi', async () => {
    const faux = fauxFetch({ '/api/auth/moi': [() => json(PROFIL)] })
    expect(await lireProfil()).toEqual(PROFIL)
    expect(adresses(faux)).toEqual(['/api/auth/moi'])
  })
})
