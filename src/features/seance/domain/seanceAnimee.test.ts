import { describe, expect, it } from 'vitest'
import { correctionJson, etatJson, etatQuestionOuverteJson, questionJson } from '../../../test/fabriquesAnimation.ts'
import { convertirMessageAnimation, lireEtatSeance } from '../api/lecturesAnimation.ts'
import type { CanalAnimation } from '../api/destinationsAnimation.ts'
import { barres, etapeSuivante, peutLancerQuestion, reduireSeance } from './seanceAnimee.ts'
import type { SeanceEnDirect } from './seanceAnimee.ts'

const relu = (etat: SeanceEnDirect | null, json: unknown, recuA = 1000) =>
  reduireSeance(etat, { type: 'ETAT_RELU', seance: lireEtatSeance(json)!, ecartMs: 0, recuA })

const message = (etat: SeanceEnDirect | null, canal: CanalAnimation, corps: object) => {
  const action = convertirMessageAnimation(canal, JSON.stringify(corps), 1000)
  return action === null ? etat : reduireSeance(etat, action)
}

describe('réducteur de la séance', () => {
  it('cale la fin de la question sur le temps restant donné par le serveur', () => {
    expect(relu(null, etatQuestionOuverteJson())?.fin).toEqual({ echeanceMs: 16_000, ecartMs: 0 })
  })

  it('démarre une question reçue par STOMP avec l\'échéance et l\'écart du serveur', () => {
    const s = message(relu(null, etatJson()), 'question', questionJson())
    expect(s?.seance).toMatchObject({ statut: 'EN_COURS', position: 1, questionOuverte: true })
    expect(s?.fin).toEqual({ echeanceMs: Date.UTC(2026, 10, 25, 13, 1, 20), ecartMs: 0 })
  })

  it('ignore une lecture REST partie avant la clôture et arrivée après', () => {
    const close = message(relu(null, etatQuestionOuverteJson()), 'correction', correctionJson())
    const apres = relu(close, etatQuestionOuverteJson())
    expect(apres?.seance.questionOuverte).toBe(false)
    expect(apres?.seance.correction).not.toBeNull()
    expect(apres?.fin).toBeNull()
  })

  it('ignore une question, une correction et une répartition d\'une autre question', () => {
    const s = relu(null, etatQuestionOuverteJson({ position: 2, question: questionJson({ idQuestion: 13, position: 2 }) }))
    expect(message(s, 'question', questionJson())).toBe(s)
    expect(message(s, 'correction', correctionJson())).toBe(s)
    expect(message(s, 'repartition', { idQuestion: 12, total: 3, propositions: [] })).toBe(s)
  })

  it('garde la répartition la plus complète', () => {
    const s = message(relu(null, etatQuestionOuverteJson()), 'repartition', { idQuestion: 12, total: 5, propositions: [] })
    expect(relu(s, etatQuestionOuverteJson())?.seance.repartition?.total).toBe(5)
  })

  it('met à jour le compteur de connectés', () => {
    expect(message(relu(null, etatJson()), 'connectes', { nombre: 31 })?.seance.connectes).toBe(31)
  })

  it('révèle la correction et fige la répartition à la clôture', () => {
    const s = message(relu(null, etatQuestionOuverteJson()), 'correction', correctionJson())
    expect(s?.seance).toMatchObject({ questionOuverte: false, repartition: { total: 10 } })
    expect(s?.fin).toBeNull()
  })

  it('termine la séance : plus de lien, de QR code ni d\'action possible', () => {
    const s = message(relu(null, etatQuestionOuverteJson()), 'etat', { etat: 'CLOTUREE', position: 1 })
    expect(s?.seance).toMatchObject({ statut: 'CLOTUREE', lienAcces: null, qrCode: null })
    expect(message(s, 'question', questionJson({ position: 2 }))).toBe(s)
    expect(relu(s, etatQuestionOuverteJson())?.seance.statut).toBe('CLOTUREE')
  })
})

describe('lecture des données du back', () => {
  it('refuse un état ou un message mal formé', () => {
    expect(lireEtatSeance(etatJson({ statut: 'EN_ATTENTE' }))).toBeNull()
    expect(lireEtatSeance(etatJson({ question: { idQuestion: 1 } }))).toBeNull()
    expect(convertirMessageAnimation('question', '{', 0)).toBeNull()
    expect(convertirMessageAnimation('connectes', '{}', 0)).toBeNull()
  })

  it('accepte le QR code en base64 brut ou déjà en adresse data:', () => {
    expect(lireEtatSeance(etatJson({ qrCode: 'iVBORw0KGgo=' }))?.qrCode).toBe('data:image/png;base64,iVBORw0KGgo=')
    expect(lireEtatSeance(etatJson({ qrCode: 'data:image/png;base64,iVBORw0KGgo=' }))?.qrCode)
      .toBe('data:image/png;base64,iVBORw0KGgo=')
    expect(lireEtatSeance(etatJson({ qrCode: 'javascript:alert(1)' }))?.qrCode).toBeNull()
  })

  it('lit une séance terminée sans lien ni QR code', () => {
    const sansAcces: Record<string, unknown> = etatJson({ statut: 'CLOTUREE' })
    delete sansAcces.lienAcces
    delete sansAcces.qrCode
    expect(lireEtatSeance(sansAcces)).toMatchObject({ statut: 'CLOTUREE', lienAcces: null, qrCode: null })
  })
})

describe('règles d\'affichage', () => {
  it('choisit la commande selon la position', () => {
    expect(etapeSuivante({ position: 0, nbQuestions: 2 })).toBe('DEMARRER')
    expect(etapeSuivante({ position: 1, nbQuestions: 2 })).toBe('SUIVANT')
    expect(etapeSuivante({ position: 2, nbQuestions: 2 })).toBe('TERMINER')
  })

  it('compte zéro pour une proposition jamais cochée', () => {
    const b = barres(
      [{ idProposition: 41, libelle: 'LDAP' }, { idProposition: 42, libelle: 'SMTP' }],
      { idQuestion: 12, total: 4, propositions: [{ idProposition: 41, nombre: 4 }] }, null)
    expect(b.map((x) => [x.lettre, x.nombre, x.part, x.bonne])).toEqual([['A', 4, 1, false], ['B', 0, 0, false]])
  })
})

describe('écrans intermédiaires et passage automatique (UC14)', () => {
  const close = () => message(relu(null, etatQuestionOuverteJson()), 'correction', correctionJson())

  // Message réel du back (StompDiffuseurSeance.EcranMessage, docs/API.md du back §4).
  const ecranJson = (champs: Record<string, unknown> = {}) => ({
    idQuestion: 12, position: 1, type: 'REPARTITION', rang: 2, delaiApresClotureSec: 4,
    parametres: { afficherPourcentages: true }, ...champs,
  })
  const classementJson = (position = 1) => ({
    titre: 'Quiz réseaux', position, cumule: false, nombreParticipants: 9,
    lignes: [{ rang: 1, pseudonyme: 'Renard', scoreTotal: 1800, evolution: 2 }],
  })

  it('écran d\'une autre question ou mal formé : ignoré', () => {
    const s = close()
    expect(message(s, 'ecran', ecranJson({ idQuestion: 99 }))).toBe(s)
    expect(message(s, 'ecran', ecranJson({ type: 'PODIUM' }))).toBe(s)
    expect(message(s, 'ecran', ecranJson({ type: undefined, typeEcran: 'REPARTITION' }))).toBe(s)
    expect(message(s, 'ecran', ecranJson({ position: '1' }))).toBe(s)
  })

  it('écran reçu gardé ; une relecture REST de la même étape le conserve', () => {
    const s = message(close(), 'ecran', ecranJson())
    expect(s?.ecrans).toEqual([{ idQuestion: 12, position: 1, typeEcran: 'REPARTITION', rang: 2, nbLignes: 5, afficherPourcentages: true }])
    const relue = relu(s, etatJson({ statut: 'EN_COURS', position: 1, questionOuverte: false, question: questionJson(), correction: correctionJson() }))
    expect(relue?.ecrans).toEqual(s?.ecrans)
  })

  it('classement : nbLignes de parametres (5 par défaut ou illisible)', () => {
    const lire = (parametres: unknown) => message(close(), 'ecran', ecranJson({ type: 'CLASSEMENT', parametres }))?.ecrans?.at(-1)?.nbLignes
    expect(lire({ nbLignes: 3 })).toBe(3)
    expect(lire({})).toBe(5)
    expect(lire({ nbLignes: 0 })).toBe(5)
    expect(lire(null)).toBe(5)
  })

  it('…/classement : gardé, un classement plus ancien ne remplace pas le plus récent, mal formé ignoré', () => {
    const s = message(close(), 'classement', classementJson(2))
    expect(s?.classement).toEqual({
      position: 2, nombreParticipants: 9, lignes: [{ rang: 1, pseudonyme: 'Renard', scoreTotal: 1800, evolution: 2 }],
    })
    expect(message(s, 'classement', classementJson(1))).toBe(s)
    expect(message(s, 'classement', { position: 3, nombreParticipants: 9, lignes: 'x' })).toBe(s)
  })

  it('prochainPassage : échéance sur l\'heure du serveur ; null ou illisible : plus de passage prévu', () => {
    const s = message(close(), 'etat', { etat: 'EN_COURS', prochainPassage: '2026-12-08T10:00:00Z' })
    expect(s?.prochainPassage).toEqual({ echeanceMs: Date.UTC(2026, 11, 8, 10), ecartMs: 0 })
    expect(message(s, 'etat', { etat: 'EN_COURS', prochainPassage: null })?.prochainPassage).toBeNull()
    expect(message(s, 'etat', { etat: 'EN_COURS', prochainPassage: 'bientôt' })?.prochainPassage).toBeNull()
    // Message sans le champ (back sans UC14) : sans effet.
    expect(message(s, 'etat', { etat: 'EN_COURS' })).toBe(s)
  })
})

describe('lancer une question depuis le cours (QUIZZARD-181)', () => {
  const seance = (position: number, remplacements: object = {}) =>
    lireEtatSeance(etatJson({ statut: 'EN_COURS', position, nbQuestions: 2, ...remplacements }))!

  it('seulement la prochaine question, jamais après la dernière (la commande terminerait la séance)', () => {
    expect(peutLancerQuestion(seance(0, { statut: 'PREPAREE' }), 1)).toBe(true)
    expect(peutLancerQuestion(seance(0), 2)).toBe(false)
    expect(peutLancerQuestion(seance(1), 1)).toBe(false)
    expect(peutLancerQuestion(seance(1), 2)).toBe(true)
    expect(peutLancerQuestion(seance(2), 3)).toBe(false)
  })

  it('jamais pendant une question ouverte ni après la fin de la séance', () => {
    expect(peutLancerQuestion(seance(1, { questionOuverte: true, question: questionJson() }), 2)).toBe(false)
    expect(peutLancerQuestion(seance(1, { statut: 'CLOTUREE' }), 2)).toBe(false)
  })
})
