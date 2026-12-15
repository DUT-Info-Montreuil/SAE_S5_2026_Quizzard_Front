// Bonne réponse affichée sur E9 (QUIZZARD-157) : propositions et paires avec leur image, sinon le texte reçu.
import { describe, expect, it } from 'vitest'
import { questionARelier, questionLibre, questionQcm } from '../../../test/fabriques.ts'
import { elementsBonneReponse } from './bonneReponse.ts'
import type { CorrectionRecue } from './bonneReponse.ts'

const image = { largeur: 600, hauteur: 400 }
const qcm = questionQcm({
  propositions: [
    { idProposition: 11, libelle: 'Liste chaînée' },
    { idProposition: 12, libelle: '', image },
    { idProposition: 13, libelle: 'Arbre', image },
  ],
})
const correctionQcm: CorrectionRecue = { idQuestion: 1, bonnesPropositions: [12, 13], paires: [] }

describe('elementsBonneReponse', () => {
  it('QCM avec sa correction : propositions correctes, image et lettre comprises', () => {
    expect(elementsBonneReponse(['', 'Arbre'], 1, qcm, correctionQcm)).toEqual([
      { genre: 'PROPOSITION', proposition: { idProposition: 12, libelle: '', image }, lettre: 'B' },
      { genre: 'PROPOSITION', proposition: { idProposition: 13, libelle: 'Arbre', image }, lettre: 'C' },
    ])
  })

  it('points à relier avec sa correction : paires d\'éléments, avec leur place dans la colonne', () => {
    const question = questionARelier({
      elementsGauche: [{ id: 1, libelle: '', image }, { id: 2, libelle: 'Java' }],
    })
    const correction: CorrectionRecue = {
      idQuestion: 2, bonnesPropositions: [], paires: [{ gauche: 1, droite: 101 }, { gauche: 2, droite: 102 }],
    }
    expect(elementsBonneReponse([' → Fonctionnel', 'Java → Objet'], 2, question, correction)).toEqual([
      {
        genre: 'PAIRE', gauche: { id: 1, libelle: '', image }, droite: { id: 101, libelle: 'Fonctionnel' },
        rangGauche: 1, rangDroite: 1,
      },
      {
        genre: 'PAIRE', gauche: { id: 2, libelle: 'Java' }, droite: { id: 102, libelle: 'Objet' },
        rangGauche: 2, rangDroite: 2,
      },
    ])
  })

  it('sans correction : texte reçu, sans ligne vide pour une image seule', () => {
    expect(elementsBonneReponse(['', 'Arbre', '  '], 1, qcm, null)).toEqual([{ genre: 'TEXTE', libelle: 'Arbre' }])
  })

  it.each([
    ['correction d\'une autre question', qcm, { ...correctionQcm, idQuestion: 9 }, 1],
    ['résultat d\'une autre question', qcm, correctionQcm, 9],
    ['proposition inconnue de la question', qcm, { ...correctionQcm, bonnesPropositions: [99] }, 1],
    ['question inconnue', null, correctionQcm, 1],
  ])('%s : texte reçu', (_cas, question, correction, idQuestion) => {
    expect(elementsBonneReponse(['Arbre'], idQuestion, question, correction)).toEqual([{ genre: 'TEXTE', libelle: 'Arbre' }])
  })

  it('réponse libre : texte reçu', () => {
    const correction: CorrectionRecue = { idQuestion: 3, bonnesPropositions: [], paires: [] }
    expect(elementsBonneReponse(['HyperText Transfer Protocol'], 3, questionLibre(), correction))
      .toEqual([{ genre: 'TEXTE', libelle: 'HyperText Transfer Protocol' }])
  })

  it('rien de reçu : aucun élément', () => {
    expect(elementsBonneReponse(undefined, undefined, null, null)).toEqual([])
  })
})
