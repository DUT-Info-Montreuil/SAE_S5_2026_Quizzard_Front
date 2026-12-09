// E10 : historique, filtres, séance choisie et détail annulable (plan UC17, D3, D4, D5 et §6). Fausses routes injectées
// (promesses pilotées par le test), aucun réseau.
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ResultatsSeance, SeanceResumee } from '../domain/resultat.ts'
import { useResultatsCours } from './useResultatsCours.ts'
import type { ApiResultats } from './useResultatsCours.ts'

const seance = (idSession: number, dateCloture: string, estNote = false): SeanceResumee =>
  ({ idSession, dateCloture, idQuiz: 7, titreQuiz: `Quiz ${idSession}`, estNote, nbParticipants: 10 })

// Du plus ancien au plus récent : le hook doit les remettre dans l'ordre.
const S1 = seance(1, '2026-10-06T10:15:00+02:00', true)
const S2 = seance(2, '2026-10-13T14:00:00+02:00')
const S3 = seance(3, '2026-10-13T16:30:00+02:00', true)
const SEANCES = [S1, S2, S3]

const resultats = (idSession: number, plus: Partial<ResultatsSeance> = {}): ResultatsSeance => ({
  idSession, titreQuiz: `Quiz ${idSession}`, dateCloture: '2026-10-06T10:15:00+02:00', estNote: false, nbQuestions: 0,
  nbParticipants: 0, nbReponsesAExaminer: 0, synthese: { reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null },
  questions: [], participants: [], ...plus,
})

/** Promesse que le test résout à la main. */
function differee<T>() {
  let resoudre: (valeur: T) => void = () => undefined
  let rejeter: (erreur: unknown) => void = () => undefined
  const promesse = new Promise<T>((ok, ko) => {
    resoudre = ok
    rejeter = ko
  })
  return { promesse, resoudre, rejeter }
}

function fausseApi(surcharge: Partial<ApiResultats> = {}) {
  const parDefaut = {
    listerSeances: vi.fn<ApiResultats['listerSeances']>(async () => SEANCES),
    lireResultats: vi.fn<ApiResultats['lireResultats']>(async (id) => resultats(id)),
  }
  return { ...parDefaut, ...surcharge } as typeof parDefaut
}

function monter(api = fausseApi(), idSeanceInitiale: number | null = null) {
  const onNonConnecte = vi.fn()
  const vue = renderHook(() => useResultatsCours({ idCours: 4, idSeanceInitiale, onNonConnecte, api }))
  return { api, onNonConnecte, vue, hook: () => vue.result.current }
}

/** Attend que la séance choisie ait ses résultats (ou son erreur) : ni « aucune séance » ni chargement. */
const attendreDetail = (hook: () => ReturnType<typeof useResultatsCours>) =>
  waitFor(() => expect(['PRET', 'ERREUR']).toContain(hook().detail.phase))

describe('ouverture', () => {
  it('liste en chargement, puis séances triées de la plus récente à la plus ancienne', async () => {
    const { hook } = monter()
    expect(hook().liste.phase).toBe('CHARGEMENT')
    expect(hook().detail.phase).toBe('AUCUNE')
    await waitFor(() => expect(hook().liste.phase).toBe('PRETE'))
    expect(hook().seances.map((s) => s.idSession)).toEqual([3, 2, 1])
  })

  it('la séance la plus récente est choisie et ses résultats sont lus (annulables)', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    expect(hook().idSelectionne).toBe(3)
    expect(api.listerSeances).toHaveBeenCalledWith(4, expect.any(AbortSignal))
    expect(api.lireResultats).toHaveBeenCalledOnce()
    expect(api.lireResultats).toHaveBeenCalledWith(3, expect.any(AbortSignal))
    expect(hook().detail).toMatchObject({ phase: 'PRET', resultats: { idSession: 3 } })
  })

  it('?seance= : cette séance est ouverte ; une séance inconnue est ignorée (la plus récente)', async () => {
    const { hook } = monter(fausseApi(), 1)
    await attendreDetail(hook)
    expect(hook().idSelectionne).toBe(1)

    const autre = monter(fausseApi(), 999)
    await attendreDetail(autre.hook)
    expect(autre.hook().idSelectionne).toBe(3)
  })

  it('cours sans séance terminée : liste prête et vide, aucune lecture de résultats', async () => {
    const api = fausseApi({ listerSeances: vi.fn(async () => []) })
    const { hook } = monter(api)
    await waitFor(() => expect(hook().liste).toEqual({ phase: 'PRETE', seances: [] }))
    expect(hook().detail.phase).toBe('AUCUNE')
    expect(hook().idSelectionne).toBeNull()
    expect(api.lireResultats).not.toHaveBeenCalled()
  })

  it('démontage : requêtes en cours annulées', async () => {
    const attente = differee<ResultatsSeance>()
    const api = fausseApi({ lireResultats: vi.fn(() => attente.promesse) })
    const { vue, hook } = monter(api)
    await waitFor(() => expect(api.lireResultats).toHaveBeenCalledOnce())
    const signal = api.lireResultats.mock.calls[0][1]!
    vue.unmount()
    expect(signal.aborted).toBe(true)
    expect(hook().detail.phase).toBe('CHARGEMENT')
  })
})

describe('choix d\'une séance (D5)', () => {
  it('lit les résultats de la séance choisie', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    act(() => hook().choisirSeance(1))
    expect(hook().detail.phase).toBe('CHARGEMENT')
    await attendreDetail(hook)
    expect(api.lireResultats).toHaveBeenLastCalledWith(1, expect.any(AbortSignal))
    expect(hook().detail).toMatchObject({ phase: 'PRET', resultats: { idSession: 1 } })
  })

  it('changer vite de séance : la requête précédente est annulée, sa réponse tardive est ignorée', async () => {
    const a = differee<ResultatsSeance>()
    const b = differee<ResultatsSeance>()
    const api = fausseApi({
      lireResultats: vi.fn((id: number) => (id === 3 ? a.promesse : b.promesse)),
    })
    const { hook } = monter(api)
    await waitFor(() => expect(api.lireResultats).toHaveBeenCalledOnce())
    const signalA = api.lireResultats.mock.calls[0][1]!
    act(() => hook().choisirSeance(2))
    await waitFor(() => expect(api.lireResultats).toHaveBeenCalledTimes(2))
    expect(signalA.aborted).toBe(true)

    await act(async () => b.resoudre(resultats(2)))
    expect(hook().detail).toMatchObject({ phase: 'PRET', resultats: { idSession: 2 } })
    await act(async () => a.resoudre(resultats(3)))
    expect(hook().detail).toMatchObject({ phase: 'PRET', resultats: { idSession: 2 } })
  })

  it('aucun cache : revenir à une séance déjà vue relit ses résultats (un score peut avoir changé, UC16)', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    act(() => hook().choisirSeance(2))
    await attendreDetail(hook)
    act(() => hook().choisirSeance(3))
    await attendreDetail(hook)
    expect(api.lireResultats.mock.calls.map(([id]) => id)).toEqual([3, 2, 3])
  })
})

describe('filtres (élément 1, D4)', () => {
  it('« Noté » : séances notées ; la séance choisie, plus listée, est remplacée par la première de la liste filtrée', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    act(() => hook().choisirSeance(2))
    await attendreDetail(hook)
    act(() => hook().changerNote('NOTEES'))
    expect(hook().seancesFiltrees.map((s) => s.idSession)).toEqual([3, 1])
    expect(hook().idSelectionne).toBe(3)
    await attendreDetail(hook)
    expect(api.lireResultats).toHaveBeenLastCalledWith(3, expect.any(AbortSignal))
  })

  it('la séance choisie reste affichée tant qu\'elle est encore listée (aucune nouvelle lecture)', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    act(() => hook().choisirSeance(1))
    await attendreDetail(hook)
    const lectures = api.lireResultats.mock.calls.length
    act(() => hook().changerNote('NOTEES'))
    expect(hook().idSelectionne).toBe(1)
    expect(hook().detail.phase).toBe('PRET')
    expect(api.lireResultats.mock.calls.length).toBe(lectures)
  })

  it('« Date » : séances du jour choisi ; jours proposés selon le filtre « Noté »', async () => {
    const { hook } = monter()
    await attendreDetail(hook)
    expect(hook().jours).toEqual(['2026-10-13', '2026-10-06'])
    act(() => hook().changerJour('2026-10-13'))
    expect(hook().seancesFiltrees.map((s) => s.idSession)).toEqual([3, 2])
    act(() => hook().changerNote('NON_NOTEES'))
    expect(hook().jours).toEqual(['2026-10-13'])
    expect(hook().seancesFiltrees.map((s) => s.idSession)).toEqual([2])
  })

  it('un jour qui n\'est plus proposé après un changement de « Noté » est abandonné', async () => {
    const { hook } = monter()
    await attendreDetail(hook)
    act(() => hook().changerJour('2026-10-06'))
    expect(hook().filtres.jour).toBe('2026-10-06')
    act(() => hook().changerNote('NON_NOTEES'))
    expect(hook().filtres).toEqual({ note: 'NON_NOTEES', jour: null })
    expect(hook().seancesFiltrees.map((s) => s.idSession)).toEqual([2])
  })

  it('filtres sans résultat : aucune séance choisie, aucune lecture de résultats', async () => {
    const api = fausseApi({ listerSeances: vi.fn(async () => [S2]) })
    const { hook } = monter(api)
    await attendreDetail(hook)
    const lectures = api.lireResultats.mock.calls.length
    act(() => hook().changerNote('NOTEES'))
    expect(hook().seancesFiltrees).toEqual([])
    expect(hook().idSelectionne).toBeNull()
    expect(hook().detail.phase).toBe('AUCUNE')
    expect(api.lireResultats.mock.calls.length).toBe(lectures)
    act(() => hook().changerNote('TOUTES'))
    expect(hook().idSelectionne).toBe(2)
  })

  it('« Étudiant… » : texte conservé (il filtre les lignes du tableau, sans appel réseau)', async () => {
    const { api, hook } = monter()
    await attendreDetail(hook)
    const lectures = api.lireResultats.mock.calls.length
    act(() => hook().changerEtudiant('cap'))
    expect(hook().etudiant).toBe('cap')
    expect(api.lireResultats.mock.calls.length).toBe(lectures)
  })
})

describe('erreurs de la liste', () => {
  it('500 : message du dossier, « Réessayer » relit la liste', async () => {
    const api = fausseApi()
    api.listerSeances.mockRejectedValueOnce(new ErreurHttp(500, { error: 'Erreur.', request_id: 'req-5', code: 'ERREUR_SERVEUR' }))
    const { hook } = monter(api)
    await waitFor(() => expect(hook().liste.phase).toBe('ERREUR'))
    expect(hook().liste).toMatchObject({
      erreur: { message: 'Les résultats n\'ont pas pu être chargés, réessayez.', action: 'REESSAYER', requestId: 'req-5' },
    })
    expect(hook().detail.phase).toBe('AUCUNE')
    act(() => hook().rechargerListe())
    expect(hook().liste.phase).toBe('CHARGEMENT')
    await waitFor(() => expect(hook().liste.phase).toBe('PRETE'))
    expect(api.listerSeances).toHaveBeenCalledTimes(2)
  })

  it('404 COURS_INTROUVABLE : « Cours introuvable. » avec retour à mes cours', async () => {
    const api = fausseApi({ listerSeances: vi.fn(async () => { throw new ErreurHttp(404, { error: 'x', request_id: 'r', code: 'COURS_INTROUVABLE' }) }) })
    const { hook } = monter(api)
    await waitFor(() => expect(hook().liste.phase).toBe('ERREUR'))
    expect(hook().liste).toMatchObject({ erreur: { message: 'Cours introuvable.', action: 'RETOUR_COURS' } })
  })

  it('pas de réponse du serveur : message du dossier avec « Réessayer »', async () => {
    const api = fausseApi({ listerSeances: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    const { hook } = monter(api)
    await waitFor(() => expect(hook().liste.phase).toBe('ERREUR'))
    expect(hook().liste).toMatchObject({ erreur: { action: 'REESSAYER', requestId: null } })
  })

  it('401 : retour à la connexion, aucun message', async () => {
    const api = fausseApi({ listerSeances: vi.fn(async () => { throw new ErreurHttp(401, null) }) })
    const { hook, onNonConnecte } = monter(api)
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
    expect(hook().liste.phase).toBe('CHARGEMENT')
  })
})

describe('erreurs du détail : la liste et les filtres restent utilisables', () => {
  it('409 SEANCE_NON_TERMINEE : message du dossier, « Réessayer » relit la séance', async () => {
    const api = fausseApi()
    api.lireResultats.mockRejectedValueOnce(new ErreurHttp(409, { error: 'x', request_id: 'r', code: 'SEANCE_NON_TERMINEE' }))
    const { hook } = monter(api)
    await waitFor(() => expect(hook().detail.phase).toBe('ERREUR'))
    expect(hook().detail).toMatchObject({ erreur: { message: 'Cette séance n\'est pas encore terminée.', action: 'REESSAYER' } })
    expect(hook().liste.phase).toBe('PRETE')
    expect(hook().seancesFiltrees).toHaveLength(3)
    act(() => hook().rechargerDetail())
    expect(hook().detail.phase).toBe('CHARGEMENT')
    await attendreDetail(hook)
    expect(hook().detail.phase).toBe('PRET')
  })

  it('403 (séance d\'un autre enseignant) : « Action non autorisée. », sans bouton', async () => {
    const api = fausseApi({ lireResultats: vi.fn(async () => { throw new ErreurHttp(403, { error: 'x', request_id: 'r' }) }) })
    const { hook } = monter(api)
    await waitFor(() => expect(hook().detail.phase).toBe('ERREUR'))
    expect(hook().detail).toMatchObject({ erreur: { message: 'Action non autorisée.', action: 'AUCUNE' } })
  })

  it('401 : retour à la connexion', async () => {
    const api = fausseApi({ lireResultats: vi.fn(async () => { throw new ErreurHttp(401, null) }) })
    const { onNonConnecte } = monter(api)
    await waitFor(() => expect(onNonConnecte).toHaveBeenCalled())
  })

  it('404 SEANCE_INTROUVABLE : la séance est retirée de la liste, la suivante est ouverte, le message est conservé', async () => {
    const api = fausseApi()
    api.lireResultats.mockRejectedValueOnce(new ErreurHttp(404, { error: 'x', request_id: 'r', code: 'SEANCE_INTROUVABLE' }))
    const { hook } = monter(api)
    await waitFor(() => expect(hook().avertissement).not.toBeNull())
    expect(hook().avertissement?.message).toBe('Cette séance n\'existe pas ou a été supprimée.')
    expect(hook().seances.map((s) => s.idSession)).toEqual([2, 1])
    await waitFor(() => expect(hook().detail).toMatchObject({ phase: 'PRET', resultats: { idSession: 2 } }))
    expect(hook().idSelectionne).toBe(2)
    // Le message disparaît dès que l'enseignant agit.
    act(() => hook().choisirSeance(1))
    expect(hook().avertissement).toBeNull()
  })

  it('une réponse mal formée est une erreur affichée, pas un écran à moitié rempli', async () => {
    const api = fausseApi({ lireResultats: vi.fn(async () => { throw new Error('Résultats de la séance illisibles') }) })
    const { hook } = monter(api)
    await waitFor(() => expect(hook().detail.phase).toBe('ERREUR'))
  })
})
