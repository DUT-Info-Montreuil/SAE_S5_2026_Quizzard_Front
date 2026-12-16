// Lecture du classement de la séance en échec (E6) : plan UC11, §4 et D12.
import { describe, expect, it } from 'vitest'
import {
  MESSAGE_ACTION_NON_AUTORISEE, MESSAGE_SEANCE_INTROUVABLE, lireErreurClassement,
} from './erreursClassement.ts'

describe('lireErreurClassement', () => {
  it('401 : retour à l\'écran de connexion', () => {
    expect(lireErreurClassement({ statut: 401, error: 'Vous devez être connecté.' })).toEqual({ decision: 'CONNEXION' })
  })

  it('404 : message du back, rien à relire', () => {
    expect(lireErreurClassement({ statut: 404, error: 'Cette séance n\'existe pas ou a été supprimée.', request_id: 'r1' })).toEqual({
      decision: 'REFUS',
      message: 'Cette séance n\'existe pas ou a été supprimée.',
      requestId: 'r1',
    })
  })

  it('403 sans `error` : « Action non autorisée. » ; 404 sans `error` : séance introuvable', () => {
    expect(lireErreurClassement({ statut: 403, error: null })).toMatchObject({ decision: 'REFUS', message: MESSAGE_ACTION_NON_AUTORISEE })
    expect(lireErreurClassement({ statut: 404, error: null })).toMatchObject({ decision: 'REFUS', message: MESSAGE_SEANCE_INTROUVABLE })
  })

  it('5xx ou pas de réponse : la relecture continue (bandeau « Connexion perdue »)', () => {
    expect(lireErreurClassement({ statut: 500, error: 'Erreur du serveur.' })).toEqual({ decision: 'RELIRE' })
    expect(lireErreurClassement({ statut: 503, error: null })).toEqual({ decision: 'RELIRE' })
    expect(lireErreurClassement(null)).toEqual({ decision: 'RELIRE' })
  })
})
