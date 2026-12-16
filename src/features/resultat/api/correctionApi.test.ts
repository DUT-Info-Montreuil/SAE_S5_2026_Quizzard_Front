// Routes de la correction des réponses libres (UC16). Faux `fetch`, aucun serveur.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { convertirEffet, convertirGroupesAcceptes, convertirReponsesLibres } from './convertirCorrection.ts'
import { enregistrerCorrections, lireReponsesLibres, testerMotifCorrection } from './correctionApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

const REPONSES = {
  idSession: 4,
  idQuestion: 12,
  enonce: 'Quel protocole sert à l\'annuaire ?',
  motifs: [{ motif: 'ldap', mode: 'SIMPLE' }, { motif: '^(le )?ldap$', mode: 'REGEX' }],
  groupes: [
    { texteNormalise: 'annuaire ldap', exemple: 'Annuaire LDAP', nbReponses: 2, statut: 'A_EXAMINER' },
    { texteNormalise: 'ldap', exemple: 'LDAP', nbReponses: 5, statut: 'VALIDEE', decision: 'VALIDEE' },
    { texteNormalise: 'smtp', exemple: 'SMTP', nbReponses: 1, statut: 'REFUSEE', decision: 'REFUSEE' },
    { texteNormalise: 'le ldap', exemple: 'Le LDAP', nbReponses: 3, statut: 'ACCEPTEE_PAR_MOTIF', decision: null },
  ],
  resteAExaminer: 2,
}

const EFFET = {
  idSession: 4, idQuestion: 12, nbGroupesCorriges: 2, nbReponsesModifiees: 3, resteAExaminer: 0,
  participantsModifies: [{ idParticipant: 31, pseudonyme: 'Chloé', ancienScore: 0, nouveauScore: 800 }],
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

describe('lireReponsesLibres', () => {
  it('GET .../reponses-libres, avec les cookies, sans jeton CSRF ; groupes dans l\'ordre du serveur', async () => {
    const faux = fauxFetch(() => json(REPONSES))
    const r = await lireReponsesLibres(4, 12)
    expect(dernierAppel(faux)).toMatchObject({
      chemin: '/api/sessions/4/questions/12/reponses-libres', methode: 'GET', credentials: 'include', csrf: null,
    })
    expect(r).toMatchObject({ idSession: 4, idQuestion: 12, resteAExaminer: 2 })
    expect(r.motifs).toEqual([{ motif: 'ldap', mode: 'SIMPLE' }, { motif: '^(le )?ldap$', mode: 'REGEX' }])
    expect(r.groupes.map((g) => g.texteNormalise)).toEqual(['annuaire ldap', 'ldap', 'smtp', 'le ldap'])
  })

  it('décision absente ou nulle : groupe pas encore tranché', async () => {
    fauxFetch(() => json(REPONSES))
    const { groupes } = await lireReponsesLibres(4, 12)
    expect(groupes.map((g) => g.decision)).toEqual([null, 'VALIDEE', 'REFUSEE', null])
  })

  it('réponse mal formée → Error ; 409 SEANCE_NON_TERMINEE → ErreurHttp telle quelle', async () => {
    fauxFetch(() => json({ pas: 'des réponses' }))
    await expect(lireReponsesLibres(4, 12)).rejects.toThrow('illisibles')
    fauxFetch(() => json({ error: 'x', request_id: 'r', code: 'SEANCE_NON_TERMINEE' }, 409))
    await expect(lireReponsesLibres(4, 12)).rejects.toMatchObject({ statut: 409, code: 'SEANCE_NON_TERMINEE' })
  })
})

describe('testerMotifCorrection', () => {
  it('POST .../motifs/test avec le motif et son mode, le jeton CSRF ; renvoie les groupes acceptés', async () => {
    const faux = fauxFetch(() => json({ groupesAcceptes: ['annuaire ldap'] }))
    await expect(testerMotifCorrection(4, 12, { motif: '*ldap', mode: 'SIMPLE' })).resolves.toEqual(['annuaire ldap'])
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({ chemin: '/api/sessions/4/questions/12/motifs/test', methode: 'POST', csrf: 'jeton-test' })
    expect(JSON.parse(String(appel.corps))).toEqual({ motif: '*ldap', mode: 'SIMPLE' })
  })

  it('aucun groupe accepté : liste vide ; 422 MOTIF_INVALIDE → ErreurHttp ; réponse mal formée → Error', async () => {
    fauxFetch(() => json({ groupesAcceptes: [] }))
    await expect(testerMotifCorrection(4, 12, { motif: 'x', mode: 'SIMPLE' })).resolves.toEqual([])
    fauxFetch(() => json({ error: 'x', request_id: 'r', code: 'MOTIF_INVALIDE', champs: { motif: 'x' } }, 422))
    await expect(testerMotifCorrection(4, 12, { motif: '(', mode: 'REGEX' })).rejects.toMatchObject({ statut: 422, code: 'MOTIF_INVALIDE' })
    fauxFetch(() => json({ groupesAcceptes: 'non' }))
    await expect(testerMotifCorrection(4, 12, { motif: 'x', mode: 'SIMPLE' })).rejects.toThrow('illisible')
  })
})

describe('enregistrerCorrections', () => {
  it('PUT .../corrections avec la liste des décisions et le jeton CSRF ; renvoie l\'effet', async () => {
    const faux = fauxFetch(() => json(EFFET))
    const decisions = [{ texteNormalise: 'annuaire ldap', decision: 'VALIDEE' as const }, { texteNormalise: 'smtp', decision: 'REFUSEE' as const }]
    const effet = await enregistrerCorrections(4, 12, decisions)
    expect(effet).toEqual({
      nbGroupesCorriges: 2,
      nbReponsesModifiees: 3,
      resteAExaminer: 0,
      participantsModifies: [{ idParticipant: 31, pseudonyme: 'Chloé', ancienScore: 0, nouveauScore: 800 }],
    })
    const appel = dernierAppel(faux)
    expect(appel).toMatchObject({ chemin: '/api/sessions/4/questions/12/corrections', methode: 'PUT', credentials: 'include', csrf: 'jeton-test' })
    expect(JSON.parse(String(appel.corps))).toEqual({ decisions })
  })

  it('422 GROUPE_INCONNU, 500 : l\'ErreurHttp garde le code ; effet mal formé → Error', async () => {
    fauxFetch(() => json({ error: 'x', request_id: 'r', code: 'GROUPE_INCONNU' }, 422))
    await expect(enregistrerCorrections(4, 12, [{ texteNormalise: 'x', decision: 'VALIDEE' }])).rejects
      .toMatchObject({ statut: 422, code: 'GROUPE_INCONNU' })
    fauxFetch(() => json({ error: 'x', request_id: 'r', code: 'ERREUR_SERVEUR' }, 500))
    await expect(enregistrerCorrections(4, 12, [{ texteNormalise: 'x', decision: 'VALIDEE' }])).rejects.toMatchObject({ statut: 500 })
    fauxFetch(() => json({ nbGroupesCorriges: 1 }))
    await expect(enregistrerCorrections(4, 12, [{ texteNormalise: 'x', decision: 'VALIDEE' }])).rejects.toThrow('illisible')
  })
})

describe('conversions strictes', () => {
  it.each([
    ['pas un objet', 'x'],
    ['énoncé absent', { ...REPONSES, enonce: undefined }],
    ['reste à examiner négatif', { ...REPONSES, resteAExaminer: -1 }],
    ['motif sans mode connu', { ...REPONSES, motifs: [{ motif: 'a', mode: 'GLOB' }] }],
    ['groupe sans texte', { ...REPONSES, groupes: [{ exemple: 'a', nbReponses: 1, statut: 'A_EXAMINER' }] }],
    ['statut inconnu', { ...REPONSES, groupes: [{ texteNormalise: 'a', exemple: 'a', nbReponses: 1, statut: 'SANS_OBJET' }] }],
    ['décision inconnue', { ...REPONSES, groupes: [{ texteNormalise: 'a', exemple: 'a', nbReponses: 1, statut: 'VALIDEE', decision: 'PEUT_ETRE' }] }],
    ['nombre de réponses mal typé', { ...REPONSES, groupes: [{ texteNormalise: 'a', exemple: 'a', nbReponses: '1', statut: 'VALIDEE' }] }],
  ])('réponses libres : %s → null', (_nom, valeur) => {
    expect(convertirReponsesLibres(valeur)).toBeNull()
  })

  it.each([
    ['pas un objet', null],
    ['participant sans score', { ...EFFET, participantsModifies: [{ idParticipant: 1, pseudonyme: 'a', ancienScore: 0 }] }],
    ['pseudonyme mal typé', { ...EFFET, participantsModifies: [{ idParticipant: 1, pseudonyme: 5, ancienScore: 0, nouveauScore: 1 }] }],
    ['compteur absent', { ...EFFET, nbReponsesModifiees: undefined }],
  ])('effet : %s → null', (_nom, valeur) => {
    expect(convertirEffet(valeur)).toBeNull()
  })

  it('groupes acceptés : liste de textes seulement', () => {
    expect(convertirGroupesAcceptes({ groupesAcceptes: ['a', 'b'] })).toEqual(['a', 'b'])
    expect(convertirGroupesAcceptes({ groupesAcceptes: [1] })).toBeNull()
    expect(convertirGroupesAcceptes({})).toBeNull()
  })

  it('l\'identité d\'un participant éventuellement envoyée n\'est jamais reprise', () => {
    const effet = convertirEffet({
      ...EFFET,
      participantsModifies: [{ idParticipant: 1, pseudonyme: 'Chloé', identite: 'Chloé Martin (cmartin)', ancienScore: 0, nouveauScore: 1 }],
    })
    expect(JSON.stringify(effet)).not.toContain('cmartin')
    expect(effet?.participantsModifies[0]).not.toHaveProperty('identite')
  })
})
