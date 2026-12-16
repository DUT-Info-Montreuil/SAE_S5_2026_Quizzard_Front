import { describe, expect, it } from 'vitest'
import { lireErreurCorrection } from './erreursCorrection.ts'
import type { ErreurRecue, OperationCorrection } from './erreursCorrection.ts'

const erreur = (statut: number, code?: string, error: string | null = 'Message du back'): ErreurRecue =>
  ({ statut, code, error, request_id: 'req-1' })

function message(e: ErreurRecue | null, operation: OperationCorrection) {
  const suite = lireErreurCorrection(e, operation)
  if (suite.decision !== 'AFFICHER') throw new Error('Erreur affichée attendue')
  return suite.erreur
}

describe('messages du dossier UC16, mot pour mot', () => {
  it.each([
    [403, undefined, 'Action non autorisée.', 'RETOUR_RESULTATS'],
    [404, 'SEANCE_INTROUVABLE', 'Cette séance n\'existe pas ou a été supprimée.', 'RETOUR_RESULTATS'],
    [409, 'SEANCE_NON_TERMINEE', 'La correction se fait après la séance : clôturez-la d\'abord.', 'RETOUR_RESULTATS'],
    [404, 'QUESTION_INTROUVABLE', 'Question introuvable.', 'RETOUR_RESULTATS'],
    [422, 'QUESTION_NON_LIBRE', 'Seules les réponses libres se corrigent.', 'RETOUR_RESULTATS'],
    [422, 'GROUPE_INCONNU', 'Les réponses ont changé : rechargez la page.', 'RECHARGER'],
    [422, 'MOTIF_INVALIDE', 'Motif invalide : 500 caractères au plus, syntaxe correcte.', 'AUCUNE'],
    [400, 'REQUETE_INVALIDE', 'Certaines valeurs sont invalides.', 'AUCUNE'],
    [400, undefined, 'Certaines valeurs sont invalides.', 'AUCUNE'],
    [500, 'ERREUR_SERVEUR', 'La correction a échoué, réessayez.', 'REESSAYER'],
  ] as const)('%i %s', (statut, code, attendu, action) => {
    const e = message(erreur(statut, code), 'ENREGISTRER')
    expect(e.message).toBe(attendu)
    expect(e.action).toBe(action)
  })

  it('le message ne vient jamais du back pour un code connu', () => {
    expect(message(erreur(422, 'GROUPE_INCONNU', 'Autre texte'), 'ENREGISTRER').message)
      .toBe('Les réponses ont changé : rechargez la page.')
  })

  it('401 : retour à l\'écran de connexion', () => {
    expect(lireErreurCorrection(erreur(401), 'ENREGISTRER')).toEqual({ decision: 'CONNEXION' })
  })

  it('l\'identifiant de requête est gardé pour un incident', () => {
    expect(message(erreur(500, 'ERREUR_SERVEUR'), 'ENREGISTRER').requestId).toBe('req-1')
  })
})

describe('message d\'échec selon l\'opération', () => {
  it('panne réseau (aucune réponse HTTP) : message de l\'opération, à réessayer, sans identifiant', () => {
    expect(message(null, 'ENREGISTRER')).toEqual({ message: 'La correction a échoué, réessayez.', action: 'REESSAYER', requestId: null })
    expect(message(null, 'LIRE').message).toBe('Les réponses n\'ont pas pu être chargées, réessayez.')
    expect(message(null, 'TESTER').message).toBe('Le test du motif a échoué, réessayez.')
  })

  it('un 500 reçoit le message de son opération (provisoire pour la lecture et le test)', () => {
    expect(message(erreur(500), 'LIRE').message).toBe('Les réponses n\'ont pas pu être chargées, réessayez.')
    expect(message(erreur(500), 'TESTER').message).toBe('Le test du motif a échoué, réessayez.')
  })

  it('aucun message ne contient le texte du back, qui pourrait citer une réponse', () => {
    for (const operation of ['LIRE', 'TESTER', 'ENREGISTRER'] as const) {
      expect(message(erreur(502, undefined, 'réponse de Capybara : LDAP'), operation).message).not.toContain('Capybara')
    }
  })
})
