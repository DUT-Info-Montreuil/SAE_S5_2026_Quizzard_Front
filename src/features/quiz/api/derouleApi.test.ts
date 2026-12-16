// Déroulé d'un quiz : dossier UC14, contrat de PUT / GET /api/quiz/{idQuiz}/deroule. Faux `fetch`, aucun serveur.
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { DEROULE_EDITE_PAR_DEFAUT } from '../domain/deroule.ts'
import type { DerouleEdite } from '../domain/deroule.ts'
import { basculerEcran, DEROULE_PAR_DEFAUT } from '../domain/questionEditee.ts'
import { enregistrerDeroule, lireDeroule, versContrat } from './derouleApi.ts'

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json' } })

function fauxFetch(reponse: (url: string) => Response) {
  const faux = vi.fn<typeof fetch>(async (url) => String(url).endsWith('/api/auth/csrf')
    ? json({ token: 'csrf' })
    : reponse(String(url)))
  vi.stubGlobal('fetch', faux)
  return faux
}

const REPONSE = {
  idQuiz: 4,
  estNote: true,
  passageAutomatique: true,
  delaiPassageAutoSec: 15,
  affichageCours: 'AUSSI_ETUDIANTS',
  ecransParQuestion: [{
    idQuestion: 21,
    ecrans: [
      { typeEcran: 'CLASSEMENT', rang: 2, delaiApresClotureSec: 5, parametres: { nbLignes: 8 } },
      { typeEcran: 'BONNE_REPONSE', rang: 1, delaiApresClotureSec: 0, parametres: null },
    ],
  }],
  modeModifie: true,
}

describe('versContrat', () => {
  it('manuel : délai null, écrans actifs seulement, rangs 1, 2… dans l\'ordre affiché', () => {
    const ecrans = basculerEcran(basculerEcran(DEROULE_PAR_DEFAUT, 'BONNE_REPONSE'), 'CLASSEMENT').ecrans
    const deroule: DerouleEdite = { ...DEROULE_EDITE_PAR_DEFAUT, ecransParQuestion: { 30: ecrans, 7: DEROULE_PAR_DEFAUT.ecrans } }
    expect(versContrat(deroule)).toEqual({
      estNote: false,
      passageAutomatique: false,
      delaiPassageAutoSec: null,
      affichageCours: 'PROJETE_SEUL',
      ecransParQuestion: [
        {
          idQuestion: 7,
          ecrans: [
            { typeEcran: 'BONNE_REPONSE', rang: 1, delaiApresClotureSec: 0 },
            { typeEcran: 'REPARTITION', rang: 2, delaiApresClotureSec: 3, parametres: { afficherPourcentages: true } },
          ],
        },
        {
          idQuestion: 30,
          ecrans: [
            { typeEcran: 'REPARTITION', rang: 1, delaiApresClotureSec: 3, parametres: { afficherPourcentages: true } },
            { typeEcran: 'CLASSEMENT', rang: 2, delaiApresClotureSec: 6, parametres: { nbLignes: 5 } },
          ],
        },
      ],
    })
  })

  it('automatique et cours aussi sur les téléphones', () => {
    const contrat = versContrat({ ...DEROULE_EDITE_PAR_DEFAUT, passage: 'AUTO', delaiPassageAutoSec: 12, coursSurTelephones: true })
    expect(contrat).toMatchObject({ passageAutomatique: true, delaiPassageAutoSec: 12, affichageCours: 'AUSSI_ETUDIANTS' })
  })
})

describe('lireDeroule', () => {
  it('GET /api/quiz/{idQuiz}/deroule : écrans triés par rang, types absents désactivés, paramètres par défaut', async () => {
    const faux = fauxFetch(() => json(REPONSE))
    const { deroule, modeModifie } = await lireDeroule(4)
    expect(new URL(String(faux.mock.calls[0][0])).pathname).toBe('/api/quiz/4/deroule')
    expect(modeModifie).toBe(true)
    expect(deroule).toMatchObject({ note: true, passage: 'AUTO', delaiPassageAutoSec: 15, coursSurTelephones: true })
    expect(deroule.ecransParQuestion[21]).toEqual([
      { type: 'BONNE_REPONSE', actif: true, delaiSec: 0 },
      { type: 'CLASSEMENT', actif: true, delaiSec: 5, parametres: { nbLignes: 8 } },
      { type: 'REPARTITION', actif: false, delaiSec: 3, parametres: { afficherPourcentages: true } },
    ])
  })

  it('manuel : délai par défaut proposé pour un futur passage en automatique', async () => {
    fauxFetch(() => json({ ...REPONSE, passageAutomatique: false, delaiPassageAutoSec: null, ecransParQuestion: [] }))
    const { deroule } = await lireDeroule(4)
    expect(deroule).toMatchObject({ passage: 'MANUEL', delaiPassageAutoSec: DEROULE_PAR_DEFAUT.delaiPassageAutoSec })
  })

  it.each([
    ['affichage inconnu', { ...REPONSE, affichageCours: 'TOUS' }],
    ['type d\'écran inconnu', { ...REPONSE, ecransParQuestion: [{ idQuestion: 1, ecrans: [{ typeEcran: 'PODIUM', rang: 1, delaiApresClotureSec: 0 }] }] }],
    ['estNote absent', { ...REPONSE, estNote: undefined }],
    ['délai en texte', { ...REPONSE, delaiPassageAutoSec: '15' }],
  ])('corps mal formé (%s) : erreur', async (_cas, corps) => {
    fauxFetch(() => json(corps))
    await expect(lireDeroule(4)).rejects.toThrow('Déroulé mal formé.')
  })
})

describe('enregistrerDeroule', () => {
  it('PUT avec le jeton CSRF et le corps du contrat', async () => {
    const faux = fauxFetch(() => json(REPONSE))
    await enregistrerDeroule(4, DEROULE_EDITE_PAR_DEFAUT)
    const [url, options] = faux.mock.calls.find(([u]) => String(u).endsWith('/deroule')) ?? []
    expect(new URL(String(url)).pathname).toBe('/api/quiz/4/deroule')
    expect(options?.method).toBe('PUT')
    expect(new Headers(options?.headers).get('X-XSRF-TOKEN')).toBe('csrf')
    expect(JSON.parse(String(options?.body))).toEqual(versContrat(DEROULE_EDITE_PAR_DEFAUT))
  })

  it('409 QUIZ_EN_SEANCE : ErreurHttp avec le code', async () => {
    fauxFetch(() => json({ error: 'Ce quiz est en cours de séance : réessayez après sa clôture.', request_id: 'r', code: 'QUIZ_EN_SEANCE' }, 409))
    const erreur = await enregistrerDeroule(4, DEROULE_EDITE_PAR_DEFAUT).catch((e: unknown) => e)
    expect(erreur).toBeInstanceOf(ErreurHttp)
    expect((erreur as ErreurHttp).code).toBe('QUIZ_EN_SEANCE')
  })
})
