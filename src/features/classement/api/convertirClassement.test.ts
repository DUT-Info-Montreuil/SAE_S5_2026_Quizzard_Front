// Lecture des classements du back (plan UC11, §3) : docs/API.md du back, §3.6. Une réponse mal formée est refusée.
import { describe, expect, it } from 'vitest'
import {
  convertirClassementSeance, convertirCodeAcces, convertirListeClassements, convertirMessageClassement,
} from './convertirClassement.ts'

const CORPS = {
  titre: 'Quiz réseaux',
  position: 2,
  cumule: false,
  nombreParticipants: 32,
  lignes: [
    { rang: 1, pseudonyme: 'Alice', scoreTotal: 3820, evolution: 0 },
    { rang: 2, pseudonyme: 'Bob', scoreTotal: 3610, evolution: 3 },
    { rang: 3, pseudonyme: 'Chloé', scoreTotal: 3540, evolution: -1 },
  ],
}

describe('convertirClassementSeance', () => {
  it('forme du back : scoreTotal devient score, nombreParticipants et position conservés', () => {
    expect(convertirClassementSeance(CORPS)).toEqual({
      titre: 'Quiz réseaux',
      cumule: false,
      nombreParticipants: 32,
      position: 2,
      lignes: [
        { cle: 'Alice', rang: 1, pseudonyme: 'Alice', score: 3820, evolution: 0 },
        { cle: 'Bob', rang: 2, pseudonyme: 'Bob', score: 3610, evolution: 3 },
        { cle: 'Chloé', rang: 3, pseudonyme: 'Chloé', score: 3540, evolution: -1 },
      ],
    })
  })

  it('séance sans clôture : liste vide, position 0 (pas une erreur)', () => {
    expect(convertirClassementSeance({ ...CORPS, position: 0, lignes: [] })).toMatchObject({ position: 0, lignes: [] })
  })

  it('aucun champ d\'identité n\'est lu, même s\'il est envoyé (CLAUDE.md, règle 6)', () => {
    const avecIdentite = {
      ...CORPS,
      lignes: [{ rang: 1, pseudonyme: 'Alice', scoreTotal: 10, evolution: 0, nom: 'Dupont', email: 'a@iut.fr', idParticipant: 4 }],
    }
    const ligne = convertirClassementSeance(avecIdentite)!.lignes[0]
    expect(Object.keys(ligne).sort()).toEqual(['cle', 'evolution', 'pseudonyme', 'rang', 'score'])
    expect(JSON.stringify(ligne)).not.toMatch(/Dupont|iut\.fr/)
  })

  it('pseudonyme en double (que le back ne doit pas envoyer) : deux clés distinctes', () => {
    const doublon = { ...CORPS, lignes: [
      { rang: 1, pseudonyme: 'Alice', scoreTotal: 10, evolution: 0 },
      { rang: 2, pseudonyme: 'Alice', scoreTotal: 5, evolution: 0 },
    ] }
    const cles = convertirClassementSeance(doublon)!.lignes.map((l) => l.cle)
    expect(new Set(cles).size).toBe(2)
  })

  it('titre absent : refusé, sauf si un titre par défaut est fourni (message STOMP)', () => {
    const sansTitre = Object.fromEntries(Object.entries(CORPS).filter(([cle]) => cle !== 'titre'))
    expect(convertirClassementSeance(sansTitre)).toBeNull()
    expect(convertirClassementSeance(sansTitre, 'Titre affiché')).toMatchObject({ titre: 'Titre affiché' })
    expect(convertirClassementSeance(CORPS, 'Autre')).toMatchObject({ titre: 'Quiz réseaux' })
  })

  it.each([
    ['pas un objet', [1, 2]],
    ['null', null],
    ['position absente', { ...CORPS, position: undefined }],
    ['position négative', { ...CORPS, position: -1 }],
    ['position décimale', { ...CORPS, position: 1.5 }],
    ['cumule non booléen', { ...CORPS, cumule: 'non' }],
    ['nombreParticipants texte', { ...CORPS, nombreParticipants: '32' }],
    ['lignes absentes', { ...CORPS, lignes: undefined }],
    ['ligne sans rang', { ...CORPS, lignes: [{ pseudonyme: 'A', scoreTotal: 1, evolution: 0 }] }],
    ['rang nul', { ...CORPS, lignes: [{ rang: 0, pseudonyme: 'A', scoreTotal: 1, evolution: 0 }] }],
    ['pseudonyme vide', { ...CORPS, lignes: [{ rang: 1, pseudonyme: '', scoreTotal: 1, evolution: 0 }] }],
    ['score texte', { ...CORPS, lignes: [{ rang: 1, pseudonyme: 'A', scoreTotal: '1', evolution: 0 }] }],
    ['évolution décimale', { ...CORPS, lignes: [{ rang: 1, pseudonyme: 'A', scoreTotal: 1, evolution: 0.5 }] }],
    ['une ligne sur deux mal formée', { ...CORPS, lignes: [CORPS.lignes[0], { rang: 'x' }] }],
  ])('%s → null (jamais un affichage à moitié rempli)', (_cas, corps) => {
    expect(convertirClassementSeance(corps)).toBeNull()
  })
})

describe('convertirMessageClassement (corps brut STOMP)', () => {
  it('JSON valide → classement', () => {
    expect(convertirMessageClassement(JSON.stringify(CORPS))).toMatchObject({ titre: 'Quiz réseaux', position: 2 })
  })

  it.each(['pas du json', '{"titre":', '[]', '{}'])('%j → null, le message est ignoré (REST rattrape)', (corps) => {
    expect(convertirMessageClassement(corps)).toBeNull()
  })
})

describe('convertirListeClassements (GET /api/classements)', () => {
  it('idClassement et nom seulement ; nombreQuiz et nombreCours relèvent de l\'UC10', () => {
    expect(convertirListeClassements([{ idClassement: 2, nom: 'Cumul', nombreQuiz: 2, nombreCours: 1 }])).toEqual([
      { idClassement: 2, nom: 'Cumul' },
    ])
  })

  it('liste vide acceptée', () => {
    expect(convertirListeClassements([])).toEqual([])
  })

  it.each([
    ['pas une liste', { idClassement: 1, nom: 'A' }],
    ['idClassement texte', [{ idClassement: '1', nom: 'A' }]],
    ['nom absent', [{ idClassement: 1 }]],
    ['un élément mal formé', [{ idClassement: 1, nom: 'A' }, null]],
  ])('%s → null', (_cas, corps) => {
    expect(convertirListeClassements(corps)).toBeNull()
  })
})

describe('convertirCodeAcces (GET /api/sessions/{idSession})', () => {
  it('lit le seul champ codeAcces', () => {
    expect(convertirCodeAcces({ idSession: 1, codeAcces: 'AB12', qrCode: 'iVBOR' })).toBe('AB12')
  })

  it.each([[null], [{}], [{ codeAcces: '' }], [{ codeAcces: 12 }]])('%j → null', (corps) => {
    expect(convertirCodeAcces(corps)).toBeNull()
  })
})
