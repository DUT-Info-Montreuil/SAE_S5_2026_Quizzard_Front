// Table des erreurs de E10 : dossier de conception §4.13.1 ; plan UC17, §4.
import { describe, expect, it } from 'vitest'
import {
  MESSAGE_COURS_INTROUVABLE, MESSAGE_ECHEC, MESSAGE_MAL_FORMEE, MESSAGE_NON_AUTORISE, MESSAGE_SEANCE_INTROUVABLE,
  MESSAGE_SEANCE_NON_TERMINEE, lireErreurResultat,
} from './erreursResultat.ts'

const afficher = (statut: number, code?: string, error: string | null = 'texte du back', request_id: string | null = 'req-1') =>
  lireErreurResultat({ statut, code, error, request_id })

describe('lireErreurResultat : messages exacts du dossier', () => {
  it.each([
    [404, 'COURS_INTROUVABLE', 'Cours introuvable.', 'RETOUR_COURS'],
    [404, 'SEANCE_INTROUVABLE', 'Cette séance n\'existe pas ou a été supprimée.', 'AUCUNE'],
    [409, 'SEANCE_NON_TERMINEE', 'Cette séance n\'est pas encore terminée.', 'REESSAYER'],
    [500, 'ERREUR_SERVEUR', 'Les résultats n\'ont pas pu être chargés, réessayez.', 'REESSAYER'],
  ])('%i %s : « %s », action %s, jamais le `error` du back', (statut, code, message, action) => {
    expect(afficher(statut, code)).toEqual({
      decision: 'AFFICHER',
      erreur: { message, action, requestId: 'req-1', seanceIntrouvable: code === 'SEANCE_INTROUVABLE' },
    })
  })

  it('les constantes sont celles du dossier', () => {
    expect(MESSAGE_COURS_INTROUVABLE).toBe('Cours introuvable.')
    expect(MESSAGE_SEANCE_INTROUVABLE).toBe('Cette séance n\'existe pas ou a été supprimée.')
    expect(MESSAGE_SEANCE_NON_TERMINEE).toBe('Cette séance n\'est pas encore terminée.')
    expect(MESSAGE_NON_AUTORISE).toBe('Action non autorisée.')
    expect(MESSAGE_MAL_FORMEE).toBe('La requête est mal formée.')
    expect(MESSAGE_ECHEC).toBe('Les résultats n\'ont pas pu être chargés, réessayez.')
  })

  it('401 : retour à la connexion, sans message', () => {
    expect(afficher(401)).toEqual({ decision: 'CONNEXION' })
  })

  it('403 (séance d\'un autre enseignant) : « Action non autorisée. », sans « Réessayer »', () => {
    expect(afficher(403)).toMatchObject({ erreur: { message: 'Action non autorisée.', action: 'AUCUNE' } })
  })

  it('400 : « La requête est mal formée. » ; seule la séance introuvable retire la séance de la liste', () => {
    expect(afficher(400)).toMatchObject({ erreur: { message: 'La requête est mal formée.' } })
    expect(afficher(404, 'COURS_INTROUVABLE')).toMatchObject({ erreur: { seanceIntrouvable: false } })
    expect(afficher(500)).toMatchObject({ erreur: { seanceIntrouvable: false } })
  })

  it('5xx sans code : message du 500', () => {
    expect(afficher(503, undefined, null)).toMatchObject({ erreur: { message: MESSAGE_ECHEC, action: 'REESSAYER' } })
  })

  it('autre 4xx sans code connu : `error` du back, sinon le message du 500', () => {
    expect(afficher(422, undefined, 'Détail du back.')).toMatchObject({ erreur: { message: 'Détail du back.' } })
    expect(afficher(422, undefined, null)).toMatchObject({ erreur: { message: MESSAGE_ECHEC } })
  })

  it('pas de réponse du serveur : message du 500 avec « Réessayer », sans identifiant de requête', () => {
    expect(lireErreurResultat(null)).toEqual({
      decision: 'AFFICHER',
      erreur: { message: MESSAGE_ECHEC, action: 'REESSAYER', requestId: null, seanceIntrouvable: false },
    })
  })

  it('l\'identifiant de requête est transmis pour un incident', () => {
    expect(afficher(500, 'ERREUR_SERVEUR', null, 'abc-9')).toMatchObject({ erreur: { requestId: 'abc-9' } })
    expect(lireErreurResultat({ statut: 500, error: null })).toMatchObject({ erreur: { requestId: null } })
  })
})
