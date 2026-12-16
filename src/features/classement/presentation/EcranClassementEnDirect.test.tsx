// E6 branché sur le back (plan UC11, D11 et D12) : chargement, refus, connexion perdue, affichage. Fausses routes et faux
// client temps réel injectés ; faux timers pour la relecture.
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ClientTempsReel } from '../../../shared/tempsReel/ClientTempsReel.ts'
import { convertirClassementSeance } from '../api/convertirClassement.ts'
import type { ApiClassementEnDirect } from '../application/useClassementEnDirect.ts'
import { EcranClassementEnDirect } from './EcranClassementEnDirect.tsx'

const CORPS = {
  titre: 'Quiz 1',
  position: 1,
  cumule: false,
  nombreParticipants: 2,
  lignes: [
    { rang: 1, pseudonyme: 'Alice', scoreTotal: 900, evolution: 0 },
    { rang: 2, pseudonyme: 'Bob', scoreTotal: 700, evolution: 0 },
  ],
}

const clientMuet = (): ClientTempsReel => ({ connecter: vi.fn(), sAbonner: () => () => undefined, deconnecter: vi.fn() })

function afficher(api: ApiClassementEnDirect) {
  const props = { onNonConnecte: vi.fn(), onPageSuivante: vi.fn(), onQuitter: vi.fn() }
  render(<EcranClassementEnDirect idSession={7} api={api} creerClient={clientMuet} {...props} />)
  return props
}

const apiOk = (): ApiClassementEnDirect => ({
  lireClassementSeance: vi.fn(async () => convertirClassementSeance(CORPS)!),
  lireCodeAcces: vi.fn(async () => 'AB12'),
})
const attendre = () => act(async () => vi.advanceTimersByTimeAsync(0))

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('E6 en direct', () => {
  it('chargement annoncé, puis classement affiché', async () => {
    afficher(apiOk())
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du classement…')
    await attendre()
    expect(screen.getByRole('heading', { level: 1, name: 'Classement simple' })).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('900 pts')).toBeInTheDocument()
  })

  it('« Page suivante du cours » → onPageSuivante', async () => {
    const { onPageSuivante } = afficher(apiOk())
    await attendre()
    await act(async () => screen.getByRole('button', { name: 'Page suivante du cours' }).click())
    expect(onPageSuivante).toHaveBeenCalledOnce()
  })

  it.each([
    [404, 'Cette séance n\'existe pas ou a été supprimée.'],
    [403, 'Action non autorisée.'],
  ])('séance inaccessible (%i) : message du back, « Retour à l\'éditeur », aucun classement', async (statut, message) => {
    const api = apiOk()
    api.lireClassementSeance = vi.fn(async () => { throw new ErreurHttp(statut, { error: message, request_id: 'req-8' }) })
    const { onQuitter } = afficher(api)
    await attendre()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('alert')).toHaveTextContent('Référence : req-8')
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    await act(async () => screen.getByRole('button', { name: 'Retour à l\'éditeur' }).click())
    expect(onQuitter).toHaveBeenCalledOnce()
  })

  it('REST en panne avant tout affichage : « Connexion perdue » et message de chargement', async () => {
    const api = apiOk()
    api.lireClassementSeance = vi.fn(async () => { throw new ErreurHttp(500, null) })
    afficher(api)
    await attendre()
    expect(screen.getByRole('alert')).toHaveTextContent('Connexion perdue, reconnexion en cours…')
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du classement…')
  })

  it('REST qui revient : le bandeau disparaît et le classement s\'affiche', async () => {
    const api = apiOk()
    const lecture = vi.fn<ApiClassementEnDirect['lireClassementSeance']>()
      .mockRejectedValueOnce(new ErreurHttp(500, null))
      .mockResolvedValue(convertirClassementSeance(CORPS)!)
    api.lireClassementSeance = lecture
    afficher(api)
    await attendre()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await act(async () => vi.advanceTimersByTimeAsync(2000))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('401 : onNonConnecte', async () => {
    const api = apiOk()
    api.lireClassementSeance = vi.fn(async () => { throw new ErreurHttp(401, null) })
    const { onNonConnecte } = afficher(api)
    await attendre()
    expect(onNonConnecte).toHaveBeenCalled()
  })
})
