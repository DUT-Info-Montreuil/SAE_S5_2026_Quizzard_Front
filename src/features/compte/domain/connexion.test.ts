// Connexion à E1 (UC1) : champs remplis et message d'un échec (dossier UC1, tableau « Cas d'erreur »).
import { describe, expect, it } from 'vitest'
import {
  champsRemplis,
  identifiantNettoye,
  MESSAGE_ANNUAIRE_INDISPONIBLE,
  MESSAGE_ERREUR_SERVEUR,
  MESSAGE_IDENTIFIANTS_INCORRECTS,
  MESSAGE_SERVEUR_INJOIGNABLE,
  MESSAGE_TENTATIVES_DEPASSEES,
  messageEchecConnexion,
} from './connexion.ts'

describe('champsRemplis (E1-3)', () => {
  it.each([
    ['abossard', 'secret', true],
    ['', 'secret', false],
    ['abossard', '', false],
    ['   ', 'secret', false],
    // Le mot de passe est pris tel quel : un espace peut en faire partie.
    ['abossard', ' ', true],
  ])('« %s » / « %s » → %s', (identifiant, motDePasse, attendu) => {
    expect(champsRemplis(identifiant, motDePasse)).toBe(attendu)
  })

  it('identifiant envoyé sans espaces autour', () => {
    expect(identifiantNettoye('  abossard ')).toBe('abossard')
  })
})

describe('messageEchecConnexion (E1-4)', () => {
  it('message de la maquette, mot pour mot', () => {
    expect(MESSAGE_IDENTIFIANTS_INCORRECTS).toBe(
      'Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez.',
    )
  })

  it('401 : message générique, même si le back en donne un autre', () => {
    expect(messageEchecConnexion({ statut: 401, error: 'Compte étudiant.' })).toBe(MESSAGE_IDENTIFIANTS_INCORRECTS)
    expect(messageEchecConnexion({ statut: 401, error: null })).toBe(MESSAGE_IDENTIFIANTS_INCORRECTS)
  })

  it('autre statut : message du back', () => {
    expect(messageEchecConnexion({ statut: 503, error: 'Annuaire en maintenance.' })).toBe('Annuaire en maintenance.')
    expect(messageEchecConnexion({ statut: 400, error: 'Certaines valeurs sont invalides.' }))
      .toBe('Certaines valeurs sont invalides.')
  })

  it.each([
    [429, MESSAGE_TENTATIVES_DEPASSEES],
    [503, MESSAGE_ANNUAIRE_INDISPONIBLE],
    [500, MESSAGE_ERREUR_SERVEUR],
    [502, MESSAGE_ERREUR_SERVEUR],
  ])('%i sans message du back → message proposé', (statut, attendu) => {
    expect(messageEchecConnexion({ statut, error: null })).toBe(attendu)
    expect(messageEchecConnexion({ statut, error: '  ' })).toBe(attendu)
  })

  it('panne réseau', () => {
    expect(messageEchecConnexion(null)).toBe(MESSAGE_SERVEUR_INJOIGNABLE)
  })
})
