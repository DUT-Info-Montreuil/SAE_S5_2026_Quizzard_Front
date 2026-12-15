// E6 : lecture REST à l'ouverture, mises à jour STOMP, relecture sans temps réel (plan UC11, D12 et D13).
// Fausses routes (injectées), faux client temps réel piloté par le test, faux timers.
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ClientTempsReel, EcouteursConnexion } from '../../../shared/tempsReel/ClientTempsReel.ts'
import { convertirClassementSeance } from '../api/convertirClassement.ts'
import type { ClassementAffiche } from '../domain/classement.ts'
import { DELAI_RELECTURE_PARTICIPANTS_MS, useClassementEnDirect } from './useClassementEnDirect.ts'
import type { ApiClassementEnDirect } from './useClassementEnDirect.ts'

const CLASSEMENT = '/topic/sessions/AB12/classement'
const ETAT = '/topic/sessions/AB12/etat'
const CONNECTES = '/topic/sessions/AB12/connectes'

const corps = (position: number, pseudos: string[], plus: object = {}) => ({
  titre: 'Quiz 1',
  position,
  cumule: false,
  nombreParticipants: pseudos.length,
  lignes: pseudos.map((pseudonyme, i) => ({ rang: i + 1, pseudonyme, scoreTotal: 1000 - i * 100, evolution: 0 })),
  ...plus,
})
const lu = (c: object): ClassementAffiche => convertirClassementSeance(c)!

/** Client temps réel piloté par le test : abonnements, connexion, coupure, messages. */
function clientPilote() {
  const rappels = new Map<string, (corps: string) => void>()
  let ecouteurs: EcouteursConnexion | undefined
  const deconnecter = vi.fn()
  const client: ClientTempsReel = {
    connecter: (_enTetes, e) => {
      ecouteurs = e
    },
    sAbonner: (destination, rappel) => {
      rappels.set(destination, rappel)
      return () => rappels.delete(destination)
    },
    deconnecter,
  }
  return {
    creerClient: vi.fn(() => client),
    deconnecter,
    abonnements: () => [...rappels.keys()],
    connecte: (reconnexion = false) => act(async () => ecouteurs!.connecte(reconnexion)),
    coupe: () => act(async () => ecouteurs!.coupe()),
    refuse: () => act(async () => ecouteurs!.refuse('ABONNEMENT_REFUSE')),
    recevoir: (destination: string, message: unknown) =>
      act(async () => rappels.get(destination)!(typeof message === 'string' ? message : JSON.stringify(message))),
  }
}

function fausseApi(surcharge: Partial<ApiClassementEnDirect> = {}) {
  const parDefaut = {
    lireClassementSeance: vi.fn<ApiClassementEnDirect['lireClassementSeance']>(async () => lu(corps(1, ['Alice', 'Bob']))),
    lireCodeAcces: vi.fn<ApiClassementEnDirect['lireCodeAcces']>(async () => 'AB12'),
  }
  return { ...parDefaut, ...surcharge } as typeof parDefaut
}

/** Corps sans le champ `cle`. */
const sans = (objet: object, cle: string) => Object.fromEntries(Object.entries(objet).filter(([k]) => k !== cle))

function monter(api = fausseApi(), stomp = clientPilote()) {
  const onNonConnecte = vi.fn()
  const vue = renderHook(() => useClassementEnDirect({ idSession: 7, onNonConnecte, creerClient: stomp.creerClient, api }))
  return { api, stomp, onNonConnecte, vue, etat: () => vue.result.current }
}

/** Laisse passer les promesses en attente, sans avancer l'horloge. */
const attendre = () => act(async () => vi.advanceTimersByTimeAsync(0))
const avancer = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('ouverture', () => {
  it('lit le classement par REST, puis le code d\'accès, puis s\'abonne à `…/classement` et `…/etat`', async () => {
    const { api, stomp, etat } = monter()
    expect(etat().classement).toBeNull()
    await attendre()
    expect(api.lireClassementSeance).toHaveBeenCalledWith(7, expect.any(AbortSignal))
    expect(etat().classement).toMatchObject({ titre: 'Quiz 1', position: 1 })
    expect(api.lireCodeAcces).toHaveBeenCalledWith(7, expect.any(AbortSignal))
    expect(stomp.creerClient).toHaveBeenCalledOnce()
    expect(stomp.abonnements()).toEqual([CLASSEMENT, ETAT, CONNECTES])
  })

  it('le front n\'envoie rien par STOMP : aucun en-tête de connexion, aucune commande (règle 4)', async () => {
    const connecter = vi.fn()
    const client: ClientTempsReel = { connecter, sAbonner: () => () => undefined, deconnecter: vi.fn() }
    renderHook(() => useClassementEnDirect({ idSession: 7, onNonConnecte: vi.fn(), creerClient: () => client, api: fausseApi() }))
    await attendre()
    expect(connecter).toHaveBeenCalledWith({}, expect.any(Object))
    expect(Object.keys(client)).toEqual(['connecter', 'sAbonner', 'deconnecter'])
  })

  it('à la connexion STOMP, le classement est relu (le broker ne rejoue rien)', async () => {
    const { api, stomp } = monter()
    await attendre()
    const avant = api.lireClassementSeance.mock.calls.length
    await stomp.connecte()
    expect(api.lireClassementSeance.mock.calls.length).toBe(avant + 1)
  })

  it('démontage : connexion fermée', async () => {
    const { stomp, vue } = monter()
    await attendre()
    vue.unmount()
    expect(stomp.deconnecter).toHaveBeenCalled()
  })
})

describe('mises à jour par STOMP', () => {
  it('un classement reçu remplace l\'affiché, sans relecture REST', async () => {
    const { api, stomp, etat } = monter()
    await attendre()
    await stomp.connecte()
    const lectures = api.lireClassementSeance.mock.calls.length
    await stomp.recevoir(CLASSEMENT, corps(2, ['Bob', 'Alice', 'Chloé']))
    expect(etat().classement).toMatchObject({ position: 2, lignes: [{ pseudonyme: 'Bob' }, { pseudonyme: 'Alice' }, { pseudonyme: 'Chloé' }] })
    expect(api.lireClassementSeance.mock.calls.length).toBe(lectures)
  })

  it('message sans titre : le titre affiché est repris', async () => {
    const { stomp, etat } = monter()
    await attendre()
    await stomp.connecte()
    await stomp.recevoir(CLASSEMENT, sans(corps(2, ['Bob']), 'titre'))
    expect(etat().classement).toMatchObject({ titre: 'Quiz 1', position: 2 })
  })

  it('message en retard (position plus ancienne) : ignoré', async () => {
    const { stomp, etat } = monter()
    await attendre()
    await stomp.connecte()
    await stomp.recevoir(CLASSEMENT, corps(3, ['Chloé']))
    await stomp.recevoir(CLASSEMENT, corps(2, ['Zoé']))
    expect(etat().classement).toMatchObject({ position: 3, lignes: [{ pseudonyme: 'Chloé' }] })
  })

  it.each(['pas du json', '{"position": "x"}', '[]'])('message mal formé %j : ignoré', async (message) => {
    const { stomp, etat } = monter()
    await attendre()
    await stomp.connecte()
    const avant = etat().classement
    await stomp.recevoir(CLASSEMENT, message)
    expect(etat().classement).toBe(avant)
  })

  it('un message `…/etat` (clôture d\'une question) fait relire le classement par REST', async () => {
    const api = fausseApi()
    const { stomp, etat } = monter(api)
    await attendre()
    await stomp.connecte()
    api.lireClassementSeance.mockResolvedValueOnce(lu(corps(2, ['Bob', 'Alice'])))
    await stomp.recevoir(ETAT, { etat: 'CLOTUREE', position: 2 })
    expect(etat().classement).toMatchObject({ position: 2, lignes: [{ pseudonyme: 'Bob' }, { pseudonyme: 'Alice' }] })
  })

  it('REST et STOMP dans le désordre : le plus récent reste affiché', async () => {
    const api = fausseApi()
    const { stomp, etat } = monter(api)
    await attendre()
    await stomp.connecte()
    await stomp.recevoir(CLASSEMENT, corps(3, ['Chloé']))
    api.lireClassementSeance.mockResolvedValueOnce(lu(corps(2, ['Bob'])))
    await stomp.recevoir(ETAT, {})
    expect(etat().classement).toMatchObject({ position: 3 })
  })
})

describe('nombre de participants avant la première clôture (QUIZZARD-153)', () => {
  it('E6 ouvert avant l\'entrée des étudiants : chaque entrée fait relire le nombre de participants', async () => {
    const api = fausseApi({
      lireClassementSeance: vi.fn<ApiClassementEnDirect['lireClassementSeance']>(async () => lu(corps(0, []))),
    })
    const { stomp, etat } = monter(api)
    await attendre()
    await stomp.connecte()
    expect(etat().classement).toMatchObject({ position: 0, nombreParticipants: 0 })

    api.lireClassementSeance.mockResolvedValue(lu({ ...corps(0, []), nombreParticipants: 3 }))
    await stomp.recevoir(CONNECTES, { nombre: 3 })
    await avancer(DELAI_RELECTURE_PARTICIPANTS_MS)
    expect(etat().classement).toMatchObject({ position: 0, nombreParticipants: 3, lignes: [] })
  })

  it('entrées rapprochées : une seule relecture', async () => {
    const { api, stomp } = monter()
    await attendre()
    await stomp.connecte()
    const avant = api.lireClassementSeance.mock.calls.length
    for (let nombre = 1; nombre <= 5; nombre++) await stomp.recevoir(CONNECTES, { nombre })
    await avancer(DELAI_RELECTURE_PARTICIPANTS_MS - 1)
    expect(api.lireClassementSeance.mock.calls.length).toBe(avant)
    await avancer(1)
    expect(api.lireClassementSeance.mock.calls.length).toBe(avant + 1)
  })

  it('démontage pendant le regroupement : aucune relecture', async () => {
    const { api, stomp, vue } = monter()
    await attendre()
    await stomp.connecte()
    const avant = api.lireClassementSeance.mock.calls.length
    await stomp.recevoir(CONNECTES, { nombre: 1 })
    vue.unmount()
    await avancer(DELAI_RELECTURE_PARTICIPANTS_MS)
    expect(api.lireClassementSeance.mock.calls.length).toBe(avant)
  })
})

describe('sans temps réel : relecture par REST toutes les 2 s (plan UC11, D12)', () => {
  it('tant que STOMP n\'est pas connecté, le classement est relu régulièrement', async () => {
    const { api } = monter()
    await attendre()
    const apres = api.lireClassementSeance.mock.calls.length
    await avancer(2000)
    await avancer(2000)
    expect(api.lireClassementSeance.mock.calls.length).toBe(apres + 2)
  })

  it('STOMP connecté : plus de relecture périodique', async () => {
    const { api, stomp } = monter()
    await attendre()
    await stomp.connecte()
    const apres = api.lireClassementSeance.mock.calls.length
    await avancer(10_000)
    expect(api.lireClassementSeance.mock.calls.length).toBe(apres)
  })

  it('coupure : la relecture reprend ; reconnexion : relu une fois, puis plus de relecture', async () => {
    const { api, stomp } = monter()
    await attendre()
    await stomp.connecte()
    await stomp.coupe()
    const coupe = api.lireClassementSeance.mock.calls.length
    await avancer(2000)
    expect(api.lireClassementSeance.mock.calls.length).toBeGreaterThan(coupe)
    await stomp.connecte(true)
    const reconnecte = api.lireClassementSeance.mock.calls.length
    await avancer(10_000)
    expect(api.lireClassementSeance.mock.calls.length).toBe(reconnecte)
  })

  it('connexion STOMP refusée : déconnexion, la relecture par REST prend le relais', async () => {
    const { api, stomp } = monter()
    await attendre()
    await stomp.refuse()
    expect(stomp.deconnecter).toHaveBeenCalled()
    const avant = api.lireClassementSeance.mock.calls.length
    await avancer(2000)
    expect(api.lireClassementSeance.mock.calls.length).toBeGreaterThan(avant)
  })
})

describe('erreurs de lecture', () => {
  it('REST en panne (500) : « connexion perdue », classement déjà affiché conservé, la relecture continue', async () => {
    const api = fausseApi()
    const { etat } = monter(api)
    await attendre()
    api.lireClassementSeance.mockRejectedValue(new ErreurHttp(500, { error: 'Erreur du serveur.', request_id: 'r' }))
    await avancer(2000)
    expect(etat().connexionPerdue).toBe(true)
    expect(etat().classement).toMatchObject({ position: 1 })
    expect(etat().refus).toBeNull()
    api.lireClassementSeance.mockResolvedValue(lu(corps(2, ['Bob'])))
    await avancer(2000)
    expect(etat().connexionPerdue).toBe(false)
    expect(etat().classement).toMatchObject({ position: 2 })
  })

  it('pas de réponse du serveur : « connexion perdue »', async () => {
    const api = fausseApi({ lireClassementSeance: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    const { etat } = monter(api)
    await attendre()
    expect(etat().connexionPerdue).toBe(true)
    expect(etat().classement).toBeNull()
  })

  it('401 : retour à l\'écran de connexion', async () => {
    const api = fausseApi({ lireClassementSeance: vi.fn(async () => { throw new ErreurHttp(401, null) }) })
    const { onNonConnecte, etat } = monter(api)
    await attendre()
    expect(onNonConnecte).toHaveBeenCalled()
    expect(etat().refus).toBeNull()
  })

  it.each([
    [403, 'Action non autorisée.'],
    [404, 'Cette séance n\'existe pas ou a été supprimée.'],
  ])('%i : message du back, plus rien à relire, aucune connexion STOMP', async (statut, error) => {
    const api = fausseApi({
      lireClassementSeance: vi.fn(async () => { throw new ErreurHttp(statut, { error, request_id: 'req-3' }) }),
    })
    const { stomp, etat } = monter(api)
    await attendre()
    expect(etat().refus).toEqual({ message: error, requestId: 'req-3' })
    const lectures = api.lireClassementSeance.mock.calls.length
    await avancer(10_000)
    expect(api.lireClassementSeance.mock.calls.length).toBe(lectures)
    // Aucune connexion ne reste ouverte : soit elle n'a pas été créée, soit elle a été fermée au refus.
    expect(stomp.creerClient.mock.calls.length === 0 || stomp.deconnecter.mock.calls.length > 0).toBe(true)
  })

  it('code d\'accès illisible (500) : relu plus tard ; le classement s\'affiche quand même par REST', async () => {
    const api = fausseApi()
    api.lireCodeAcces.mockRejectedValueOnce(new ErreurHttp(500, null))
    const { stomp, etat } = monter(api)
    await attendre()
    expect(etat().classement).not.toBeNull()
    expect(stomp.creerClient).not.toHaveBeenCalled()
    await avancer(2000)
    expect(api.lireCodeAcces).toHaveBeenCalledTimes(2)
    expect(stomp.creerClient).toHaveBeenCalledOnce()
  })

  it('code d\'accès refusé (404) : jamais relu', async () => {
    const api = fausseApi({ lireCodeAcces: vi.fn(async () => { throw new ErreurHttp(404, null) }) })
    monter(api)
    await attendre()
    await avancer(10_000)
    expect(api.lireCodeAcces).toHaveBeenCalledOnce()
  })
})
