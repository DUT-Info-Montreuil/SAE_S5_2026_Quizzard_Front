// Stockage du jeton de participant : plan UC8, D2.
import { describe, expect, it, vi } from 'vitest'
import { enregistrerJeton, lireJeton, supprimerJeton } from './jetonParticipant.ts'
import { DUREE_CONSERVATION_MS } from './stockageParticipant.ts'

describe('jetonParticipant', () => {
  it('aller-retour : enregistrer, lire, supprimer', () => {
    expect(enregistrerJeton('AB12', 'jeton')).toBe(true)
    expect(lireJeton('AB12')).toBe('jeton')
    supprimerJeton('AB12')
    expect(lireJeton('AB12')).toBeNull()
  })

  it('une clé par code d\'accès', () => {
    enregistrerJeton('AB12', 'j1')
    enregistrerJeton('CD34', 'j2')
    supprimerJeton('AB12')
    expect(lireJeton('AB12')).toBeNull()
    expect(lireJeton('CD34')).toBe('j2')
  })

  it('stockage indisponible : rien ne plante', () => {
    const panne = () => { throw new DOMException('Bloqué', 'SecurityError') }
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(panne)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(panne)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(panne)

    expect(enregistrerJeton('AB12', 'jeton')).toBe(false)
    expect(lireJeton('AB12')).toBeNull()
    expect(() => supprimerJeton('AB12')).not.toThrow()
  })
})

describe('reprise après la fermeture de l\'onglet (QUIZZARD-80)', () => {
  it('le jeton ne dépend pas de l\'onglet', () => {
    enregistrerJeton('AB12', 'jeton')
    sessionStorage.clear()
    expect(lireJeton('AB12')).toBe('jeton')
  })

  it('gardé 24 h, puis oublié et effacé de l\'appareil', () => {
    vi.useFakeTimers()
    enregistrerJeton('AB12', 'jeton')
    vi.advanceTimersByTime(DUREE_CONSERVATION_MS - 1)
    expect(lireJeton('AB12')).toBe('jeton')
    vi.advanceTimersByTime(1)
    expect(lireJeton('AB12')).toBeNull()
    expect(localStorage).toHaveLength(0)
  })

  it('une nouvelle entrée efface les restes expirés des autres séances, et rien d\'autre', () => {
    vi.useFakeTimers()
    localStorage.setItem('autre-site', 'x')
    enregistrerJeton('VIEUX', 'j1')
    vi.advanceTimersByTime(DUREE_CONSERVATION_MS)
    enregistrerJeton('AB12', 'j2')
    expect(Object.keys(localStorage).sort()).toEqual(['autre-site', 'quizzard.jeton.AB12'])
  })

  it('valeur illisible : ignorée et effacée', () => {
    localStorage.setItem('quizzard.jeton.AB12', 'pas du JSON')
    expect(lireJeton('AB12')).toBeNull()
    expect(localStorage).toHaveLength(0)
  })
})

describe('jetonParticipant (B5)', () => {
  it('enregistrer remplace le jeton du même code', () => {
    enregistrerJeton('AB12', 'ancien')
    enregistrerJeton('AB12', 'nouveau')
    expect(lireJeton('AB12')).toBe('nouveau')
  })

  it('des codes proches ne se mélangent pas', () => {
    enregistrerJeton('AB', 'j1')
    enregistrerJeton('AB.12', 'j2')
    enregistrerJeton('AB/12', 'j3')
    supprimerJeton('AB.12')
    expect(lireJeton('AB')).toBe('j1')
    expect(lireJeton('AB.12')).toBeNull()
    expect(lireJeton('AB/12')).toBe('j3')
  })

  it('stockage plein à l\'écriture : false, sans erreur levée, rien de gardé', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Plein', 'QuotaExceededError')
    })
    expect(() => enregistrerJeton('AB12', 'jeton')).not.toThrow()
    expect(enregistrerJeton('AB12', 'jeton')).toBe(false)
    expect(lireJeton('AB12')).toBeNull()
  })
})
