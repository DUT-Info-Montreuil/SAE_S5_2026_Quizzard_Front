// E5 et UC11 : « Afficher le classement » ouvre l'écran projeté E6. Le bouton est fourni par l'assemblage (`app`) : sans la
// propriété `onAfficherClassement`, E5 est celui de l'UC7, inchangé.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ClientTempsReel } from '../../../shared/tempsReel/ClientTempsReel.ts'
import { backSimule, etatJson, etatQuestionOuverteJson, reponseJson } from '../../../test/fabriquesAnimation.ts'
import { EcranQuizEnCours } from './EcranQuizEnCours.tsx'

const clientMuet = (): ClientTempsReel => ({ connecter: vi.fn(), sAbonner: () => () => undefined, deconnecter: vi.fn() })

async function afficher(etat: object, onAfficherClassement?: () => void) {
  backSimule(() => reponseJson(etat))
  render(
    <EcranQuizEnCours
      idSession={7}
      creerClient={clientMuet}
      onQuitter={vi.fn()}
      onNonConnecte={vi.fn()}
      onAfficherClassement={onAfficherClassement}
    />,
  )
  await screen.findByRole('heading', { level: 1 })
}

describe('E5, bouton « Afficher le classement » (UC11)', () => {
  it('question posée et propriété fournie : bouton proposé, il appelle onAfficherClassement', async () => {
    const onAfficherClassement = vi.fn()
    await afficher(etatQuestionOuverteJson(), onAfficherClassement)
    await userEvent.click(screen.getByRole('button', { name: 'Afficher le classement' }))
    expect(onAfficherClassement).toHaveBeenCalledOnce()
  })

  it('avant la première question : pas de bouton (le classement est vide)', async () => {
    await afficher(etatJson(), vi.fn())
    expect(screen.queryByRole('button', { name: 'Afficher le classement' })).toBeNull()
  })

  it('sans la propriété : E5 inchangé, aucun bouton', async () => {
    await afficher(etatQuestionOuverteJson())
    expect(screen.queryByRole('button', { name: 'Afficher le classement' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Clore maintenant' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clore le quiz' })).toBeInTheDocument()
  })
})
