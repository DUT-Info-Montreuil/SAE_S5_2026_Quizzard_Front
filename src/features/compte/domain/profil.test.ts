import { describe, expect, it } from 'vitest'
import { estRole, nomAffiche } from './profil.ts'

describe('estRole', () => {
  it('seuls les deux rôles du back', () => {
    expect(estRole('ENSEIGNANT')).toBe(true)
    expect(estRole('ADMINISTRATEUR')).toBe(true)
    expect(estRole('ETUDIANT')).toBe(false)
    expect(estRole('enseignant')).toBe(false)
    expect(estRole(undefined)).toBe(false)
  })
})

describe('nomAffiche', () => {
  it('initiale du prénom et nom', () => {
    expect(nomAffiche({ prenom: 'aurélien', nom: 'Bossard' })).toBe('A. Bossard')
    expect(nomAffiche({ prenom: ' ', nom: 'Bossard' })).toBe('Bossard')
  })
})
