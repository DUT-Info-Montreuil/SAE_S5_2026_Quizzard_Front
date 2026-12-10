// Règles d'affichage des résultats (UC17, E10) : plan UC17, D4, D8, D9 et D10.
import { describe, expect, it } from 'vitest'
import {
  FILTRES_VIDES, filtrerParticipants, filtrerSeances, heureDeLaDate, jourDeLaDate, joursDesSeances, participantNonVerifie,
  pointsALaQuestion, segmentsAffiches, texteSegment, trierSeances, utilisablePourEvaluation, premiereQuestionACorriger, reponsesAExaminer,
} from './resultat.ts'
import type { ParticipantResultat, QuestionResultat, SeanceResumee } from './resultat.ts'

const seance = (idSession: number, dateCloture: string, estNote = false): SeanceResumee =>
  ({ idSession, dateCloture, idQuiz: 7, titreQuiz: 'Quiz 1', estNote, nbParticipants: 10 })

const participant = (plus: Partial<ParticipantResultat> = {}): ParticipantResultat => ({
  rang: 1, idParticipant: 1, pseudonyme: 'Capybara', identite: null, identiteVerifiee: true,
  points: [{ idQuestion: 12, points: 900 }], total: 900, ...plus,
})

describe('jour et heure de la séance : lus dans la chaîne du serveur, pas dans le fuseau de l\'appareil', () => {
  it('jour AAAA-MM-JJ et heure HH:MM', () => {
    expect(jourDeLaDate('2026-10-06T23:45:00+02:00')).toBe('2026-10-06')
    expect(heureDeLaDate('2026-10-06T23:45:00+02:00')).toBe('23:45')
  })
})

describe('historique des séances (élément 1)', () => {
  const S1 = seance(1, '2026-10-06T10:15:00+02:00', true)
  const S2 = seance(2, '2026-10-13T14:00:00+02:00')
  const S3 = seance(3, '2026-10-06T16:30:00+02:00')
  const TOUTES = [S1, S2, S3]

  it('trierSeances : de la plus récente à la plus ancienne, sans modifier la liste reçue', () => {
    expect(trierSeances(TOUTES).map((s) => s.idSession)).toEqual([2, 3, 1])
    expect(TOUTES.map((s) => s.idSession)).toEqual([1, 2, 3])
  })

  it('trierSeances : décalages horaires différents comparés sur l\'instant réel', () => {
    const tot = seance(10, '2026-10-06T09:00:00+00:00')
    const tard = seance(11, '2026-10-06T10:30:00+02:00') // 08:30 UTC : plus ancienne malgré l'heure affichée
    expect(trierSeances([tard, tot]).map((s) => s.idSession)).toEqual([10, 11])
  })

  it('trierSeances : à date égale, identifiant décroissant', () => {
    expect(trierSeances([seance(5, '2026-10-06T10:00:00+02:00'), seance(9, '2026-10-06T10:00:00+02:00')]).map((s) => s.idSession))
      .toEqual([9, 5])
  })

  it('joursDesSeances : jours distincts, du plus récent au plus ancien', () => {
    expect(joursDesSeances(TOUTES)).toEqual(['2026-10-13', '2026-10-06'])
    expect(joursDesSeances([])).toEqual([])
  })

  it('filtre « Noté » : toutes, notées, non notées', () => {
    expect(filtrerSeances(TOUTES, FILTRES_VIDES)).toEqual(TOUTES)
    expect(filtrerSeances(TOUTES, { note: 'NOTEES', jour: null })).toEqual([S1])
    expect(filtrerSeances(TOUTES, { note: 'NON_NOTEES', jour: null })).toEqual([S2, S3])
  })

  it('filtre « Date » : les séances du jour choisi ; les deux filtres se combinent', () => {
    expect(filtrerSeances(TOUTES, { note: 'TOUTES', jour: '2026-10-06' })).toEqual([S1, S3])
    expect(filtrerSeances(TOUTES, { note: 'NON_NOTEES', jour: '2026-10-06' })).toEqual([S3])
    expect(filtrerSeances(TOUTES, { note: 'NOTEES', jour: '2026-10-13' })).toEqual([])
  })
})

describe('filtre « Étudiant… » (D4 et Q1) : les lignes du tableau de la séance affichée', () => {
  const P = [
    participant({ idParticipant: 1, pseudonyme: 'Capybara', identite: 'Camille Roux (croux)' }),
    participant({ idParticipant: 2, pseudonyme: 'Octet42', identite: 'Noah Béziers (nbeziers)' }),
    participant({ idParticipant: 3, pseudonyme: 'Zébulon' }),
  ]

  it('texte vide ou espaces : tout', () => {
    expect(filtrerParticipants(P, '')).toHaveLength(3)
    expect(filtrerParticipants(P, '   ')).toHaveLength(3)
  })

  it('pseudonyme ou identité, sans tenir compte de la casse ni des accents', () => {
    expect(filtrerParticipants(P, 'OCTET').map((p) => p.idParticipant)).toEqual([2])
    expect(filtrerParticipants(P, 'beziers').map((p) => p.idParticipant)).toEqual([2])
    expect(filtrerParticipants(P, 'zebu').map((p) => p.idParticipant)).toEqual([3])
    expect(filtrerParticipants(P, 'CROUX').map((p) => p.idParticipant)).toEqual([1])
  })

  it('aucune correspondance : liste vide ; une identité absente (quiz non noté) ne plante pas', () => {
    expect(filtrerParticipants(P, 'inconnu')).toEqual([])
    expect(filtrerParticipants([participant({ identite: null })], 'x')).toEqual([])
  })
})

describe('règles de la séance affichée', () => {
  it('quiz noté avec des réponses à examiner : non utilisable pour l\'évaluation (D10)', () => {
    expect(utilisablePourEvaluation({ estNote: true, nbReponsesAExaminer: 12 })).toBe(false)
  })

  it('quiz noté sans réponse à examiner, ou quiz non noté : utilisable', () => {
    expect(utilisablePourEvaluation({ estNote: true, nbReponsesAExaminer: 0 })).toBe(true)
    expect(utilisablePourEvaluation({ estNote: false, nbReponsesAExaminer: 12 })).toBe(true)
  })

  it('« identité non vérifiée » : seulement en quiz noté (le back met faux pour tous en quiz non noté, D9)', () => {
    expect(participantNonVerifie(true, { identiteVerifiee: false })).toBe(true)
    expect(participantNonVerifie(true, { identiteVerifiee: true })).toBe(false)
    expect(participantNonVerifie(false, { identiteVerifiee: false })).toBe(false)
  })

  it('pointsALaQuestion : points de la question, 0 sans entrée', () => {
    const p = participant({ points: [{ idQuestion: 12, points: 900 }, { idQuestion: 13, points: 0 }] })
    expect(pointsALaQuestion(p, 12)).toBe(900)
    expect(pointsALaQuestion(p, 13)).toBe(0)
    expect(pointsALaQuestion(p, 99)).toBe(0)
  })
})

describe('segmentsAffiches (D8) : barre de répartition', () => {
  const qcm = (nombres: number[]) => ({
    type: 'QCM' as const,
    repartition: nombres.map((nombre, i) => ({ cle: 'ABCDEF'[i], libelle: `Proposition ${'ABCDEF'[i]}`, nombre })),
  })

  it('QCM : un segment par proposition, couleurs A à D dans l\'ordre, largeurs entières de somme 100', () => {
    const segments = segmentsAffiches(qcm([3, 20, 6, 3]))
    expect(segments.map((s) => s.ton)).toEqual(['reponse-a', 'reponse-b', 'reponse-c', 'reponse-d'])
    expect(segments.reduce((somme, s) => somme + s.largeur, 0)).toBe(100)
    // 9,375 ; 62,5 ; 18,75 ; 9,375 : les deux points restants vont aux plus forts restes (18,75 puis 62,5).
    expect(segments.map((s) => s.largeur)).toEqual([9, 63, 19, 9])
    expect(segments.every((s) => Number.isInteger(s.largeur))).toBe(true)
  })

  it('un segment sans réponse est omis, les autres se partagent 100 %', () => {
    const segments = segmentsAffiches(qcm([0, 10, 0, 10]))
    expect(segments.map((s) => s.cle)).toEqual(['B', 'D'])
    expect(segments.map((s) => s.largeur)).toEqual([50, 50])
    // La couleur suit la place de la proposition, pas celle du segment affiché.
    expect(segments.map((s) => s.ton)).toEqual(['reponse-b', 'reponse-d'])
  })

  it('trois parts égales : 34, 33, 33 (plus fort reste), jamais 99 ni 101', () => {
    const segments = segmentsAffiches(qcm([1, 1, 1]))
    expect(segments.map((s) => s.largeur)).toEqual([34, 33, 33])
  })

  it('aucune réponse : aucun segment', () => {
    expect(segmentsAffiches(qcm([0, 0]))).toEqual([])
    expect(segmentsAffiches({ type: 'QCM', repartition: [] })).toEqual([])
  })

  it('plus de quatre propositions : les couleurs reprennent, la lettre écrite distingue', () => {
    expect(segmentsAffiches(qcm([1, 1, 1, 1, 1])).map((s) => s.ton)[4]).toBe('reponse-a')
  })

  it('réponse libre : acceptées (vert d\'eau), à examiner (ambre), refusées (lavande)', () => {
    const segments = segmentsAffiches({
      type: 'REPONSE_LIBRE',
      repartition: [
        { cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 14 },
        { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: 6 },
        { cle: 'REFUSEES', libelle: 'Refusées', nombre: 2 },
      ],
    })
    expect(segments.map((s) => s.ton)).toEqual(['accepte', 'a-examiner', 'refuse'])
    expect(segments.map((s) => s.largeur)).toEqual([64, 27, 9])
  })

  it('points à relier : toutes les paires, partiel, aucune ; clé inconnue : couleur neutre', () => {
    const segments = segmentsAffiches({
      type: 'POINTS_A_RELIER',
      repartition: [
        { cle: 'TOUTES', libelle: 'Toutes les paires', nombre: 5 },
        { cle: 'PARTIEL', libelle: 'Partiel', nombre: 5 },
        { cle: 'AUCUNE', libelle: 'Aucune', nombre: 5 },
        { cle: 'AUTRE', libelle: 'Autre', nombre: 5 },
      ],
    })
    expect(segments.map((s) => s.ton)).toEqual(['accepte', 'a-examiner', 'refuse', 'neutre'])
  })

  it('texteSegment : jamais la couleur seule (lettre et libellé pour un QCM, nombre et libellé sinon)', () => {
    expect(texteSegment('QCM', { cle: 'A', libelle: 'Tableau', nombre: 3 })).toBe('A (Tableau) : 3')
    expect(texteSegment('REPONSE_LIBRE', { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: 6 })).toBe('6 à examiner')
    expect(texteSegment('POINTS_A_RELIER', { cle: 'TOUTES', libelle: 'Toutes les paires', nombre: 5 })).toBe('5 toutes les paires')
  })
})

describe('correction des réponses libres : question à ouvrir (UC16)', () => {
  const question = (idQuestion: number, type: QuestionResultat['type'], aExaminer?: number): QuestionResultat => ({
    idQuestion, position: idQuestion, enonce: 'Q', type, tauxReussite: null, tempsMoyenMs: null,
    repartition: aExaminer === undefined ? [] : [{ cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: 9 }, { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: aExaminer }],
  })

  it('réponses à examiner : la clé A_EXAMINER de la répartition, 0 sans elle', () => {
    expect(reponsesAExaminer(question(1, 'REPONSE_LIBRE', 6))).toBe(6)
    expect(reponsesAExaminer(question(2, 'QCM'))).toBe(0)
  })

  it('première question libre qui a des réponses à examiner', () => {
    const questions = [question(1, 'QCM'), question(2, 'REPONSE_LIBRE', 0), question(3, 'REPONSE_LIBRE', 4), question(4, 'REPONSE_LIBRE', 9)]
    expect(premiereQuestionACorriger(questions)?.idQuestion).toBe(3)
  })

  it('aucune à examiner : la première question libre ; aucune question libre : null', () => {
    expect(premiereQuestionACorriger([question(1, 'QCM'), question(2, 'REPONSE_LIBRE', 0)])?.idQuestion).toBe(2)
    expect(premiereQuestionACorriger([question(1, 'QCM'), question(2, 'POINTS_A_RELIER')])).toBeNull()
    expect(premiereQuestionACorriger([])).toBeNull()
  })
})

describe('texte d\'un segment avec image (QUIZZARD-147)', () => {
  it('proposition qui n\'a qu\'une image : « B (image) : 3 » ; avec texte et image : le texte', () => {
    const image = { idImage: 32, largeur: 600, hauteur: 400 }
    expect(texteSegment('QCM', { cle: 'B', libelle: '', nombre: 3, image })).toBe('B (image) : 3')
    expect(texteSegment('QCM', { cle: 'A', libelle: '80', nombre: 21, image })).toBe('A (80) : 21')
  })
})
