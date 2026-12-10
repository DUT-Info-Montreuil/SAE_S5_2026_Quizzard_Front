// Lecture des réponses de l'UC17 (plan UC17, §3) : docs/API.md du back, §3.7. Une réponse mal formée est refusée.
import { describe, expect, it } from 'vitest'
import { convertirResultats, convertirSeances } from './convertirResultat.ts'

const SEANCE = { idSession: 31, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: true, nbParticipants: 32 }

describe('convertirSeances (GET /api/cours/{idCours}/sessions)', () => {
  it('forme du back', () => {
    expect(convertirSeances([SEANCE])).toEqual([SEANCE])
  })

  it('cours sans séance terminée : liste vide', () => {
    expect(convertirSeances([])).toEqual([])
  })

  it('aucun autre champ n\'est lu', () => {
    expect(Object.keys(convertirSeances([{ ...SEANCE, nom: 'Dupont' }])![0]).sort())
      .toEqual(['dateCloture', 'estNote', 'idQuiz', 'idSession', 'nbParticipants', 'titreQuiz'])
  })

  it.each([
    ['pas une liste', { idSession: 1 }],
    ['idSession texte', [{ ...SEANCE, idSession: '31' }]],
    ['date absente', [{ ...SEANCE, dateCloture: undefined }]],
    ['date sans heure', [{ ...SEANCE, dateCloture: '2026-10-06' }]],
    ['date illisible', [{ ...SEANCE, dateCloture: '2026-13-45T99:99:00+02:00' }]],
    ['estNote texte', [{ ...SEANCE, estNote: 'oui' }]],
    ['participants négatifs', [{ ...SEANCE, nbParticipants: -1 }]],
    ['un élément sur deux mal formé', [SEANCE, null]],
  ])('%s → null', (_cas, corps) => {
    expect(convertirSeances(corps)).toBeNull()
  })
})

const RESULTATS = {
  idSession: 31, titreQuiz: 'Quiz 1', dateCloture: '2026-10-06T10:15:00+02:00', estNote: true,
  nbQuestions: 3, nbParticipants: 32, nbReponsesAExaminer: 12,
  synthese: { reussiteMoyenne: 0.53, scoreMoyen: 3214, tempsMoyenMs: 31000 },
  questions: [
    { idQuestion: 12, position: 1, enonce: 'Quel port pour HTTP ?', type: 'QCM', tauxReussite: 0.66, tempsMoyenMs: 14000,
      repartition: [{ cle: 'A', libelle: '80', nombre: 21 }, { cle: 'B', libelle: '443', nombre: 11 }] },
    { idQuestion: 13, position: 2, enonce: 'Expliquez le polymorphisme', type: 'REPONSE_LIBRE', tauxReussite: 0.41, tempsMoyenMs: 38000,
      repartition: [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 14 }, { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: 6 }] },
    { idQuestion: 14, position: 3, enonce: 'Reliez', type: 'POINTS_A_RELIER', tauxReussite: 0.52, tempsMoyenMs: 41000,
      repartition: [{ cle: 'TOUTES', libelle: 'Toutes les paires', nombre: 5 }] },
  ],
  participants: [
    { rang: 1, idParticipant: 304, pseudonyme: 'Capybara', identite: 'Camille Roux (croux)', identiteVerifiee: true,
      points: [{ idQuestion: 12, points: 1000 }, { idQuestion: 13, points: 900 }, { idQuestion: 14, points: 2920 }], total: 4820 },
    { rang: 2, idParticipant: 305, pseudonyme: 'NullPointer', identiteVerifiee: false,
      points: [{ idQuestion: 12, points: 760 }, { idQuestion: 13, points: 620 }, { idQuestion: 14, points: 2600 }], total: 3980 },
  ],
}

describe('convertirResultats (GET /api/sessions/{idSession}/resultats)', () => {
  it('forme du back : séance, synthèse, questions et participants', () => {
    const r = convertirResultats(RESULTATS)!
    expect(r).toMatchObject({ idSession: 31, titreQuiz: 'Quiz 1', estNote: true, nbQuestions: 3, nbParticipants: 32, nbReponsesAExaminer: 12 })
    expect(r.synthese).toEqual({ reussiteMoyenne: 0.53, scoreMoyen: 3214, tempsMoyenMs: 31000 })
    expect(r.questions.map((q) => q.type)).toEqual(['QCM', 'REPONSE_LIBRE', 'POINTS_A_RELIER'])
    expect(r.questions[0].repartition).toEqual([{ cle: 'A', libelle: '80', nombre: 21 }, { cle: 'B', libelle: '443', nombre: 11 }])
    expect(r.participants[0]).toEqual({
      rang: 1, idParticipant: 304, pseudonyme: 'Capybara', identite: 'Camille Roux (croux)', identiteVerifiee: true,
      points: RESULTATS.participants[0].points, total: 4820,
    })
  })

  it('quiz noté : l\'identité absente d\'un participant donne null, `identiteVerifiee` faux conservé', () => {
    const p = convertirResultats(RESULTATS)!.participants[1]
    expect(p.identite).toBeNull()
    expect(p.identiteVerifiee).toBe(false)
  })

  it('quiz non noté : l\'identité n\'est jamais lue, même si le back en envoyait une (CLAUDE.md, règle 6)', () => {
    const r = convertirResultats({ ...RESULTATS, estNote: false })!
    expect(r.participants.every((p) => p.identite === null)).toBe(true)
    expect(JSON.stringify(r)).not.toContain('Camille')
  })

  it('aucun champ nominatif ou inattendu n\'est lu', () => {
    const avecExtras = { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], nom: 'Roux', prenom: 'Camille', email: 'c@iut.fr' }] }
    const p = convertirResultats(avecExtras)!.participants[0]
    expect(Object.keys(p).sort()).toEqual(['identite', 'identiteVerifiee', 'idParticipant', 'points', 'pseudonyme', 'rang', 'total'].sort())
    expect(JSON.stringify(p)).not.toMatch(/Roux"|iut\.fr/)
  })

  it('valeurs nulles du back : taux d\'une question sans participant, temps sans réponse, synthèse vide', () => {
    const r = convertirResultats({
      ...RESULTATS,
      synthese: { reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null },
      questions: [{ ...RESULTATS.questions[0], tauxReussite: null, tempsMoyenMs: null, repartition: [] }],
      participants: [],
    })!
    expect(r.synthese).toEqual({ reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null })
    expect(r.questions[0]).toMatchObject({ tauxReussite: null, tempsMoyenMs: null, repartition: [] })
    expect(r.participants).toEqual([])
  })

  it('synthèse absente ou nulle : aucune carte (toutes valeurs nulles)', () => {
    const vide = { reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null }
    expect(convertirResultats({ ...RESULTATS, synthese: undefined })!.synthese).toEqual(vide)
    expect(convertirResultats({ ...RESULTATS, synthese: null })!.synthese).toEqual(vide)
  })

  it.each([
    ['pas un objet', [1]],
    ['dateCloture absente', { ...RESULTATS, dateCloture: undefined }],
    ['estNote texte', { ...RESULTATS, estNote: 'oui' }],
    ['nbReponsesAExaminer négatif', { ...RESULTATS, nbReponsesAExaminer: -1 }],
    ['synthèse d\'un mauvais type', { ...RESULTATS, synthese: { reussiteMoyenne: '53 %', scoreMoyen: 1, tempsMoyenMs: 1 } }],
    ['questions absentes', { ...RESULTATS, questions: undefined }],
    ['type de question inconnu', { ...RESULTATS, questions: [{ ...RESULTATS.questions[0], type: 'IMAGE' }] }],
    ['taux texte', { ...RESULTATS, questions: [{ ...RESULTATS.questions[0], tauxReussite: '66' }] }],
    ['répartition mal formée', { ...RESULTATS, questions: [{ ...RESULTATS.questions[0], repartition: [{ cle: 'A', libelle: 'x', nombre: -2 }] }] }],
    ['participants absents', { ...RESULTATS, participants: undefined }],
    ['participant sans idParticipant', { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], idParticipant: undefined }] }],
    ['rang nul', { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], rang: 0 }] }],
    ['identiteVerifiee texte', { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], identiteVerifiee: 'oui' }] }],
    ['identité d\'un mauvais type', { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], identite: 12 }] }],
    ['points mal formés', { ...RESULTATS, participants: [{ ...RESULTATS.participants[0], points: [{ idQuestion: 12 }] }] }],
  ])('%s → null (jamais un affichage à moitié rempli)', (_cas, corps) => {
    expect(convertirResultats(corps)).toBeNull()
  })

  it('300 participants et 20 questions : lus sans perte', () => {
    const questions = Array.from({ length: 20 }, (_, i) => ({ ...RESULTATS.questions[0], idQuestion: i + 1, position: i + 1 }))
    const participants = Array.from({ length: 300 }, (_, i) => ({
      rang: i + 1, idParticipant: i + 1, pseudonyme: `Étudiant_${i + 1}`, identiteVerifiee: true,
      points: questions.map((q) => ({ idQuestion: q.idQuestion, points: 500 })), total: 10_000 - i,
    }))
    const r = convertirResultats({ ...RESULTATS, estNote: false, nbQuestions: 20, nbParticipants: 300, questions, participants })!
    expect(r.participants).toHaveLength(300)
    expect(r.participants[299].points).toHaveLength(20)
  })
})

describe('image d\'une proposition de QCM (QUIZZARD-147)', () => {
  const avecRepartition = (repartition: unknown[]) => ({
    ...RESULTATS,
    questions: [{ ...RESULTATS.questions[0], repartition }],
  })

  it('`image` lue, libellé vide gardé ; champ absent → pas d\'image', () => {
    const r = convertirResultats(avecRepartition([
      { cle: 'A', libelle: '80', nombre: 21 },
      { cle: 'B', libelle: '', nombre: 3, image: { idImage: 32, url: '/api/images/32', largeur: 600, hauteur: 400 } },
    ]))!
    expect(r.questions[0].repartition).toEqual([
      { cle: 'A', libelle: '80', nombre: 21 },
      { cle: 'B', libelle: '', nombre: 3, image: { idImage: 32, largeur: 600, hauteur: 400 } },
    ])
  })

  it('image mal formée : réponse mal formée', () => {
    expect(convertirResultats(avecRepartition([{ cle: 'B', libelle: '', nombre: 3, image: { idImage: 'x' } }]))).toBeNull()
  })
})
