// Écran d'arrivée après la connexion (plan UC1, D2 et D3).
import { describe, expect, it } from 'vitest'
import { ecranArrivee, retourInterne, routeConnexion } from './retourConnexion.ts'

describe('retourInterne', () => {
  it.each(['/cours', '/cours/4/editeur', '/cours/4/resultats?seance=9', '/classements#haut'])('%s : suivi', (chemin) => {
    expect(retourInterne(chemin)).toBe(chemin)
  })

  it.each([
    ['adresse absolue', 'https://exemple.test/piege'],
    ['autre origine', '//exemple.test'],
    ['barre oblique inverse', '/\\exemple.test'],
    ['tabulation masquant //', '/\t/exemple.test'],
    ['chemin relatif', 'cours'],
    ['javascript:', 'javascript:alert(1)'],
    ['boucle sur E1', '/connexion?retour=/cours'],
    ['vide', ''],
    ['pas une chaîne', 42],
  ])('%s : refusé', (_cas, valeur) => {
    expect(retourInterne(valeur)).toBeNull()
  })
})

describe('ecranArrivee', () => {
  it('administrateur : toujours E12, même avec un retour', () => {
    expect(ecranArrivee('ADMINISTRATEUR', '/cours/4/editeur')).toBe('/administration')
  })

  it('enseignant : écran demandé, sinon E2', () => {
    expect(ecranArrivee('ENSEIGNANT', '/cours/4/editeur')).toBe('/cours/4/editeur')
    expect(ecranArrivee('ENSEIGNANT', null)).toBe('/cours')
    expect(ecranArrivee('ENSEIGNANT', '//exemple.test')).toBe('/cours')
  })
})

it('routeConnexion encode le chemin', () => {
  expect(routeConnexion('/cours/4/resultats?seance=9')).toBe('/connexion?retour=%2Fcours%2F4%2Fresultats%3Fseance%3D9')
})
