// Routes de la feature `quiz` pour le contenu d'une question (UC4). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { enregistrerContenu, lireContenu, lireImage, televerserImage, testerMotif } from './contenuApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const CONTENU = {
  idQuestion: 40, idQuestionRemplacee: null, type: 'QCM', enonce: 'Q ?', verrouillee: false,
  propositions: [{ idProposition: 1, libelle: 'A', estCorrecte: true, rang: 1 }],
  paires: [], motifs: [], image: null, complete: false, manques: ['Ajoutez au moins 2 propositions.'],
  pointsPartielsDesactives: false,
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

const appelsApi = (faux: ReturnType<typeof fauxFetch>) =>
  faux.mock.calls.filter(([url]) => !String(url).endsWith('/api/auth/csrf'))

function dernierAppel(faux: ReturnType<typeof fauxFetch>) {
  const [url, init] = appelsApi(faux).at(-1)!
  return {
    chemin: new URL(String(url)).pathname,
    methode: init?.method,
    credentials: init?.credentials,
    corps: init?.body,
    csrf: new Headers(init?.headers).get('X-XSRF-TOKEN'),
    contentType: new Headers(init?.headers).get('Content-Type'),
  }
}

beforeEach(() => oublierJetonCsrf())

describe('lireContenu', () => {
  it('GET /api/questions/{idQuestion}/contenu, avec les cookies, sans jeton CSRF', async () => {
    const faux = fauxFetch(() => json(CONTENU))
    const r = await lireContenu(40)
    expect(r.idQuestion).toBe(40)
    expect(r.manques).toEqual(['Ajoutez au moins 2 propositions.'])
    expect(dernierAppel(faux)).toMatchObject({
      chemin: '/api/questions/40/contenu', methode: 'GET', credentials: 'include', csrf: null,
    })
  })

  it('réponse mal formée → Error ; 404 QUESTION_INTROUVABLE → ErreurHttp telle quelle', async () => {
    fauxFetch(() => json({ pas: 'un contenu' }))
    await expect(lireContenu(40)).rejects.toThrow('Réponse mal formée')
    fauxFetch(() => json({ error: 'Question introuvable : rechargez l\'éditeur.', request_id: 'r', code: 'QUESTION_INTROUVABLE' }, 404))
    await expect(lireContenu(40)).rejects.toMatchObject({ statut: 404, code: 'QUESTION_INTROUVABLE' })
  })
})

describe('enregistrerContenu', () => {
  it('PUT avec le corps JSON et le jeton CSRF', async () => {
    const faux = fauxFetch(() => json(CONTENU))
    const corps = {
      type: 'QCM' as const, enonce: 'Q ?', propositions: [{ libelle: 'A', estCorrecte: true }], idImage: null,
    }
    await enregistrerContenu(40, corps)
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({
      chemin: '/api/questions/40/contenu', methode: 'PUT', credentials: 'include', csrf: 'jeton-test',
      contentType: 'application/json',
    })
    expect(JSON.parse(String(appel.corps))).toEqual(corps)
  })

  it('422 CONTENU_INVALIDE : l\'ErreurHttp garde le code et les champs', async () => {
    fauxFetch(() => json({
      error: '10 propositions au plus.', request_id: 'r', code: 'CONTENU_INVALIDE', champs: { propositions: 'x' },
    }, 422))
    await expect(enregistrerContenu(40, { type: 'QCM', enonce: '', idImage: null }))
      .rejects.toMatchObject({ statut: 422, code: 'CONTENU_INVALIDE', champs: { propositions: 'x' } })
  })
})

describe('televerserImage', () => {
  it('POST /api/images en multipart, champ « fichier », sans Content-Type fixé à la main', async () => {
    const faux = fauxFetch(() => json({
      idImage: 31, typeMime: 'image/png', tailleOctets: 4, largeur: 10, hauteur: 5, url: '/api/images/31',
    }, 201))
    const fichier = new File(['abcd'], 'schema.png', { type: 'image/png' })
    await expect(televerserImage(fichier)).resolves.toMatchObject({ idImage: 31, largeur: 10, hauteur: 5 })
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({ chemin: '/api/images', methode: 'POST', csrf: 'jeton-test', contentType: null })
    expect(appel.corps).toBeInstanceOf(FormData)
    expect((appel.corps as FormData).get('fichier')).toBeInstanceOf(File)
  })

  it('413 IMAGE_TROP_VOLUMINEUSE → ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'L\'image dépasse 2 Mo.', request_id: 'r', code: 'IMAGE_TROP_VOLUMINEUSE' }, 413))
    await expect(televerserImage(new File(['a'], 'a.png', { type: 'image/png' })))
      .rejects.toMatchObject({ statut: 413, code: 'IMAGE_TROP_VOLUMINEUSE' })
  })
})

describe('lireImage', () => {
  it('GET /api/images/{idImage} : les octets, avec les cookies', async () => {
    const faux = fauxFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
    const octets = await lireImage(31)
    expect([...new Uint8Array(octets)]).toEqual([1, 2, 3])
    expect(dernierAppel(faux)).toMatchObject({ chemin: '/api/images/31', methode: 'GET', credentials: 'include' })
  })

  it('404 IMAGE_INTROUVABLE → ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'Image introuvable.', request_id: 'r', code: 'IMAGE_INTROUVABLE' }, 404))
    await expect(lireImage(31)).rejects.toMatchObject({ statut: 404, code: 'IMAGE_INTROUVABLE' })
  })
})

describe('testerMotif', () => {
  it('POST /api/motifs/test : le motif, son mode et l\'exemple ; renvoie correspond', async () => {
    const faux = fauxFetch(() => json({ correspond: true }))
    await expect(testerMotif({ motif: 't[cr]p', modeMotif: 'REGEX', exemple: 'TCP' })).resolves.toBe(true)
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({ chemin: '/api/motifs/test', methode: 'POST', csrf: 'jeton-test' })
    expect(JSON.parse(String(appel.corps))).toEqual({ motif: 't[cr]p', modeMotif: 'REGEX', exemple: 'TCP' })
  })

  it('« ne correspond pas » est une réponse valide (false), pas une erreur', async () => {
    fauxFetch(() => json({ correspond: false }))
    await expect(testerMotif({ motif: 'a', modeMotif: 'SIMPLE', exemple: 'b' })).resolves.toBe(false)
  })

  it('422 MOTIF_INVALIDE → ErreurHttp', async () => {
    fauxFetch(() => json({ error: 'Ce motif n\'est pas une expression régulière valide.', request_id: 'r', code: 'MOTIF_INVALIDE' }, 422))
    await expect(testerMotif({ motif: '(', modeMotif: 'REGEX', exemple: 'x' })).rejects.toMatchObject({ code: 'MOTIF_INVALIDE' })
  })
})
