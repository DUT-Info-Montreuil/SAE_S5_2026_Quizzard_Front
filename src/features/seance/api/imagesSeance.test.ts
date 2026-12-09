// Images de la séance (QUIZZARD-148, ticket back 146) : routes publiques et dimensions.
import { describe, expect, it } from 'vitest'
import { adresseImageSeance, lireDimensionsImage } from './imagesSeance.ts'

describe('adresseImageSeance', () => {
  it('routes publiques du back : question, proposition, élément de gauche ou de droite ; code d\'accès encodé', () => {
    const base = '/api/public/sessions/AB%2012/questions/13'
    expect(adresseImageSeance('AB 12', 13, { genre: 'QUESTION' })).toMatch(new RegExp(`${base}/image$`))
    expect(adresseImageSeance('AB 12', 13, { genre: 'PROPOSITION', idProposition: 41 })).toMatch(new RegExp(`${base}/propositions/41/image$`))
    expect(adresseImageSeance('AB 12', 13, { genre: 'ELEMENT', cote: 'gauche', id: 2 })).toMatch(new RegExp(`${base}/elements-gauche/2/image$`))
    expect(adresseImageSeance('AB 12', 13, { genre: 'ELEMENT', cote: 'droite', id: 3 })).toMatch(new RegExp(`${base}/elements-droite/3/image$`))
  })
})

describe('lireDimensionsImage', () => {
  it('absent ou null : pas d\'image ; dimensions entières positives ; sinon mal formé', () => {
    expect(lireDimensionsImage(undefined)).toBeNull()
    expect(lireDimensionsImage(null)).toBeNull()
    expect(lireDimensionsImage({ largeur: 1200, hauteur: 800 })).toEqual({ largeur: 1200, hauteur: 800 })
    expect(lireDimensionsImage('/images/1.png')).toBeUndefined()
    expect(lireDimensionsImage({ largeur: 0, hauteur: 800 })).toBeUndefined()
  })
})
