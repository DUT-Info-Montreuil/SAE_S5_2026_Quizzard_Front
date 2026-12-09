import { describe, expect, it } from 'vitest'
import { imageAcceptee, refusImage, TAILLE_IMAGE_MAX, typeImageDepuisOctets } from './imageQuestion.ts'

describe('fichier choisi pour l\'image', () => {
  it('accepte PNG, JPEG et WebP jusqu\'à 2 Mo', () => {
    for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
      expect(refusImage({ type, size: TAILLE_IMAGE_MAX })).toBeNull()
      expect(imageAcceptee({ type, size: 1 })).toBe(true)
    }
  })

  it('refuse un autre type (GIF, SVG) puis une taille trop grande', () => {
    expect(refusImage({ type: 'image/gif', size: 10 })).toBe('TYPE')
    expect(refusImage({ type: 'image/svg+xml', size: 10 })).toBe('TYPE')
    expect(refusImage({ type: '', size: 10 })).toBe('TYPE')
    expect(refusImage({ type: 'image/png', size: TAILLE_IMAGE_MAX + 1 })).toBe('TAILLE')
    // Le type est contrôlé avant la taille.
    expect(refusImage({ type: 'image/gif', size: TAILLE_IMAGE_MAX + 1 })).toBe('TYPE')
    expect(imageAcceptee({ type: 'image/webp', size: TAILLE_IMAGE_MAX + 1 })).toBe(false)
  })
})

describe('type d\'une image lu dans ses octets', () => {
  const octets = (...valeurs: number[]) => new Uint8Array(valeurs)
  const ascii = (texte: string) => [...texte].map((c) => c.charCodeAt(0))

  it('reconnaît PNG, JPEG et WebP', () => {
    expect(typeImageDepuisOctets(octets(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe('image/png')
    expect(typeImageDepuisOctets(octets(0xff, 0xd8, 0xff, 0xe0, 0))).toBe('image/jpeg')
    expect(typeImageDepuisOctets(octets(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WEBP'), 0))).toBe('image/webp')
  })

  it('refuse le reste : GIF, SVG, RIFF qui n\'est pas du WebP, fichier trop court', () => {
    expect(typeImageDepuisOctets(octets(...ascii('GIF89a')))).toBeNull()
    expect(typeImageDepuisOctets(octets(...ascii('<svg xmlns')))).toBeNull()
    expect(typeImageDepuisOctets(octets(...ascii('RIFF'), 1, 2, 3, 4, ...ascii('WAVE')))).toBeNull()
    expect(typeImageDepuisOctets(octets(0x89, 0x50))).toBeNull()
    expect(typeImageDepuisOctets(octets())).toBeNull()
  })
})
