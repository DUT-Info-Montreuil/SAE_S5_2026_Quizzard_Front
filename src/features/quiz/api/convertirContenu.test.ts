import { describe, expect, it } from 'vitest'
import { convertirContenuQuestion, convertirImageTeleversee, convertirResultatTest } from './convertirContenu.ts'

const QCM = {
  idQuestion: 40,
  idQuestionRemplacee: null,
  type: 'QCM',
  enonce: 'Quel protocole sert à l\'annuaire de l\'IUT ?',
  verrouillee: false,
  propositions: [
    { idProposition: 92, libelle: 'SMTP', estCorrecte: false, rang: 2 },
    { idProposition: 91, libelle: 'LDAP', estCorrecte: true, rang: 1 },
  ],
  paires: [],
  motifs: [],
  image: { idImage: 31, url: '/api/images/31', largeur: 1200, hauteur: 800 },
  complete: true,
  manques: [],
  pointsPartielsDesactives: false,
}

describe('convertirContenuQuestion', () => {
  it('QCM : propositions rangées par `rang`, image gardée, identifiants du serveur non repris', () => {
    const r = convertirContenuQuestion(QCM)
    expect(r).toMatchObject({
      idQuestion: 40, idQuestionRemplacee: null, verrouillee: false, complete: true, manques: [],
      pointsPartielsDesactives: false,
    })
    expect(r?.contenu.type).toBe('QCM')
    expect(r?.contenu.propositions.map((p) => [p.libelle, p.correcte])).toEqual([['LDAP', true], ['SMTP', false]])
    expect(r?.contenu.image).toEqual({ idImage: 31, largeur: 1200, hauteur: 800 })
    expect(JSON.stringify(r)).not.toContain('/api/images/31')
  })

  it('points à relier et réponse libre (mode du motif), brouillon avec ses manques', () => {
    const relier = convertirContenuQuestion({
      ...QCM, type: 'POINTS_A_RELIER', propositions: [], image: null, complete: false,
      manques: ['Ajoutez au moins 2 paires.'],
      paires: [{ idPaire: 1, elementGauche: 'Java', elementDroit: 'Objet' }],
    })
    expect(relier?.contenu.paires[0]).toMatchObject({ gauche: 'Java', droite: 'Objet' })
    expect(relier).toMatchObject({ complete: false, manques: ['Ajoutez au moins 2 paires.'] })
    expect(relier?.contenu.image).toBeNull()

    const libre = convertirContenuQuestion({
      ...QCM, type: 'REPONSE_LIBRE', propositions: [], image: null,
      motifs: [{ idMotif: 5, motif: 't[cr]p', modeMotif: 'REGEX' }],
    })
    expect(libre?.contenu.motifs[0]).toMatchObject({ motif: 't[cr]p', mode: 'REGEX' })
  })

  it('question remplacée et verrouillée', () => {
    expect(convertirContenuQuestion({ ...QCM, idQuestion: 41, idQuestionRemplacee: 40, verrouillee: true }))
      .toMatchObject({ idQuestion: 41, idQuestionRemplacee: 40, verrouillee: true })
  })

  it.each([
    ['pas un objet', 'x'],
    ['type inconnu', { ...QCM, type: 'VRAI_FAUX' }],
    ['idQuestion absent', { ...QCM, idQuestion: undefined }],
    ['verrouillee absent', { ...QCM, verrouillee: undefined }],
    ['complete absent', { ...QCM, complete: 'oui' }],
    ['manques mal formés', { ...QCM, manques: [1] }],
    ['proposition sans rang', { ...QCM, propositions: [{ libelle: 'A', estCorrecte: true }] }],
    ['paire mal formée', { ...QCM, paires: [{ elementGauche: 'A' }] }],
    ['mode de motif inconnu', { ...QCM, motifs: [{ motif: 'a', modeMotif: 'GLOB' }] }],
    ['image mal formée', { ...QCM, image: { idImage: 'a' } }],
    ['idQuestionRemplacee mal formé', { ...QCM, idQuestionRemplacee: 'a' }],
  ])('%s → null', (_nom, valeur) => {
    expect(convertirContenuQuestion(valeur)).toBeNull()
  })
})

describe('convertirImageTeleversee et convertirResultatTest', () => {
  it('image téléversée', () => {
    expect(convertirImageTeleversee({
      idImage: 31, typeMime: 'image/png', tailleOctets: 48213, largeur: 1200, hauteur: 800, url: '/api/images/31',
    })).toEqual({ idImage: 31, largeur: 1200, hauteur: 800, typeMime: 'image/png', tailleOctets: 48213 })
    expect(convertirImageTeleversee({ idImage: 31 })).toBeNull()
    expect(convertirImageTeleversee(null)).toBeNull()
  })

  it('résultat du test d\'un motif : un booléen', () => {
    expect(convertirResultatTest({ correspond: true })).toBe(true)
    expect(convertirResultatTest({ correspond: false })).toBe(false)
    expect(convertirResultatTest({ correspond: 'oui' })).toBeNull()
    expect(convertirResultatTest(undefined)).toBeNull()
  })
})
