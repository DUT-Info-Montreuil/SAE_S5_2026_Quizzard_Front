// Machine à états de l'écran de l'étudiant : plan UC9, §5 (et D14 ; action JETON_REFUSE ajoutée en B6 ; bandeau
// effacé par une réponse au renvoi, précisé en B7) ; rang gardé à part de l'écran (dossier UC12).
import { describe, expect, it } from 'vitest'
import { questionQcm } from '../../../test/fabriques.ts'
import type { CorpsReponse } from './corpsReponse.ts'
import { connexionInterrompue, ETAT_INITIAL, quizCommence, reducerReponse } from './machineReponse.ts'
import type { ActionReponse, Ecran, EtatReponse } from './machineReponse.ts'
import type { Question, RangConnu, ResultatQuestion, ScoreEtat } from './question.ts'

const question = questionQcm()
const autreQuestion = questionQcm({ idQuestion: 7 })
const corps: CorpsReponse = { idQuestion: 1, idPropositions: [12] }
const resultat: ResultatQuestion = { points: 875, scoreTotal: 1200, rang: 3, nombreParticipants: 24, evolution: 2 }
const erreurAffichee = {
  code: 'HORS_DELAI' as const,
  message: 'Temps écoulé : réponse non prise en compte.',
  corrigeable: false,
  ecran: 'E9' as const,
  supprimerJeton: false,
}

const etat = (ecran: Ecran, connexionPerdue = false, rang: RangConnu | null = null): EtatReponse =>
  ({ ecran, connexionPerdue, rang })
const rangLu: RangConnu = { position: 2, rang: 5, nombreParticipants: 24, evolution: -1, points: 300, scoreTotal: 900 }

/** Un exemple de chaque écran de la machine. */
const ECRANS: Record<Ecran['nom'], Ecran> = {
  CHARGEMENT: { nom: 'CHARGEMENT' },
  ATTENTE: { nom: 'ATTENTE' },
  SAISIE: { nom: 'SAISIE', question, erreur: null },
  ENVOI: { nom: 'ENVOI', question, corps, renvoi: false },
  CONFIRMEE: { nom: 'CONFIRMEE', idQuestion: 1 },
  TEMPS_ECOULE: { nom: 'TEMPS_ECOULE', idQuestion: 1 },
  REFUSEE: { nom: 'REFUSEE', idQuestion: 1, erreur: erreurAffichee },
  SESSION_EXPIREE: { nom: 'SESSION_EXPIREE', erreur: { ...erreurAffichee, code: 'JETON_INVALIDE' } },
  RESULTAT: { nom: 'RESULTAT', resultat },
  SEANCE_CLOSE: { nom: 'SEANCE_CLOSE' },
}

/** Un exemple de chaque action. */
const ACTIONS: Record<ActionReponse['type'], ActionReponse> = {
  RESYNCHRONISEE: { type: 'RESYNCHRONISEE', question, dejaRepondu: false },
  QUESTION_RECUE: { type: 'QUESTION_RECUE', question: autreQuestion },
  VALIDER: { type: 'VALIDER', saisie: { type: 'QCM', propositions: [12] }, resteDuTemps: true },
  TEMPS_ECOULE: { type: 'TEMPS_ECOULE' },
  ENVOI_REUSSI: { type: 'ENVOI_REUSSI' },
  ENVOI_REFUSE: { type: 'ENVOI_REFUSE', erreur: { statut: 409, code: 'HORS_DELAI', error: null }, resteDuTemps: true },
  ECHEC_RESEAU: { type: 'ECHEC_RESEAU', resteDuTemps: true },
  CONNEXION_PERDUE: { type: 'CONNEXION_PERDUE' },
  RECONNEXION: { type: 'RECONNEXION', renvoiEnCours: true },
  RESULTAT_RECU: { type: 'RESULTAT_RECU', resultat },
  SEANCE_CLOTUREE: { type: 'SEANCE_CLOTUREE' },
  JETON_REFUSE: { type: 'JETON_REFUSE' },
  RANG_LU: { type: 'RANG_LU', rang: rangLu },
  CORRECTION_RECUE: { type: 'CORRECTION_RECUE', correction: { idQuestion: 1, bonnesPropositions: [12], paires: [] } },
}

/** Couples (écran, action) qui ont une transition dans le plan (§5) ; tous les autres laissent l'état inchangé. */
function transitionPrevue(ecran: Ecran['nom'], action: ActionReponse['type']): boolean {
  if (ecran === 'SESSION_EXPIREE') return action === 'SEANCE_CLOTUREE'
  switch (action) {
    case 'QUESTION_RECUE':
    case 'SEANCE_CLOTUREE':
    case 'JETON_REFUSE':
    case 'CONNEXION_PERDUE':
    case 'RECONNEXION':
      return true
    case 'RESYNCHRONISEE':
      // L'exemple porte sur la question de ces écrans : ils sont gardés.
      return !['SAISIE', 'ENVOI', 'CONFIRMEE', 'TEMPS_ECOULE', 'REFUSEE'].includes(ecran)
    case 'VALIDER':
    case 'TEMPS_ECOULE':
      return ecran === 'SAISIE'
    case 'ENVOI_REUSSI':
    case 'ENVOI_REFUSE':
    case 'ECHEC_RESEAU':
      return ecran === 'ENVOI'
    case 'RESULTAT_RECU':
    case 'RANG_LU':
      // Le rang (UC12) est noté dans tout état ; seul l'écran dépend de l'état de départ.
      return true
    case 'CORRECTION_RECUE':
      // Gardée à part de l'écran (QUIZZARD-157) ; sans question gardée, sans effet.
      return false
  }
}

describe('reducerReponse : aucune transition hors du plan', () => {
  const couples = Object.keys(ECRANS).flatMap((ecran) =>
    Object.keys(ACTIONS).map((action) => [ecran, action] as [Ecran['nom'], ActionReponse['type']]),
  ).filter(([ecran, action]) => !transitionPrevue(ecran, action))

  it.each(couples)('%s + %s : état inchangé', (ecran, action) => {
    const avant = etat(ECRANS[ecran])
    expect(reducerReponse(avant, ACTIONS[action])).toEqual(avant)
  })
})

describe('reducerReponse : transitions du plan', () => {
  it('état initial : CHARGEMENT, connexion non perdue', () => {
    expect(ETAT_INITIAL).toEqual(etat({ nom: 'CHARGEMENT' }))
  })

  describe('CHARGEMENT ──resynchronisation', () => {
    const depart = etat(ECRANS.CHARGEMENT)

    it('question en cours → SAISIE', () => {
      expect(reducerReponse(depart, { type: 'RESYNCHRONISEE', question, dejaRepondu: false }).ecran)
        .toEqual({ nom: 'SAISIE', question, erreur: null })
    })

    it('aucune question → ATTENTE', () => {
      expect(reducerReponse(depart, { type: 'RESYNCHRONISEE', question: null, dejaRepondu: false }).ecran)
        .toEqual({ nom: 'ATTENTE' })
    })

    it('dejaRepondu → CONFIRMEE', () => {
      expect(reducerReponse(depart, { type: 'RESYNCHRONISEE', question, dejaRepondu: true }).ecran)
        .toEqual({ nom: 'CONFIRMEE', idQuestion: 1 })
    })
  })

  it('ATTENTE ──question reçue──▶ SAISIE', () => {
    expect(reducerReponse(etat(ECRANS.ATTENTE), { type: 'QUESTION_RECUE', question }).ecran)
      .toEqual({ nom: 'SAISIE', question, erreur: null })
  })

  describe('SAISIE ──Valider', () => {
    const depart = etat(ECRANS.SAISIE)

    it('réponse complète et t > 0 → ENVOI (renvoi = false) avec le corps', () => {
      const apres = reducerReponse(depart, ACTIONS.VALIDER)
      expect(apres.ecran).toEqual({ nom: 'ENVOI', question, corps, renvoi: false })
    })

    it('réponse incomplète → reste en SAISIE', () => {
      const apres = reducerReponse(depart, { type: 'VALIDER', saisie: { type: 'QCM', propositions: [] }, resteDuTemps: true })
      expect(apres).toEqual(depart)
    })

    it('t = 0 → reste en SAISIE', () => {
      const apres = reducerReponse(depart, { type: 'VALIDER', saisie: { type: 'QCM', propositions: [12] }, resteDuTemps: false })
      expect(apres).toEqual(depart)
    })

    it('double clic : le second Valider ne change rien (déjà en ENVOI)', () => {
      const unClic = reducerReponse(depart, ACTIONS.VALIDER)
      expect(reducerReponse(unClic, ACTIONS.VALIDER)).toBe(unClic)
    })
  })

  it('SAISIE ──t = 0──▶ TEMPS_ECOULE', () => {
    expect(reducerReponse(etat(ECRANS.SAISIE), ACTIONS.TEMPS_ECOULE).ecran).toEqual({ nom: 'TEMPS_ECOULE', idQuestion: 1 })
  })

  it('ENVOI ──201──▶ CONFIRMEE', () => {
    expect(reducerReponse(etat(ECRANS.ENVOI), ACTIONS.ENVOI_REUSSI).ecran).toEqual({ nom: 'CONFIRMEE', idQuestion: 1 })
  })

  describe('ENVOI ──erreur', () => {
    const depart = etat(ECRANS.ENVOI)
    const refus = (statut: number, code: string, resteDuTemps: boolean) =>
      reducerReponse(depart, { type: 'ENVOI_REFUSE', erreur: { statut, code, error: null }, resteDuTemps })

    it.each([
      [422, 'REPONSE_INVALIDE', 'Réponse incomplète, vérifie ta saisie.'],
      [500, 'ERREUR_SERVEUR', 'Réponse non enregistrée, réessaie.'],
    ])('%i avec t > 0 → SAISIE + message (E8)', (statut, code, message) => {
      const { ecran } = refus(statut, code, true)
      expect(ecran.nom).toBe('SAISIE')
      expect(ecran.nom === 'SAISIE' && ecran.erreur?.message).toBe(message)
    })

    it.each([
      [422, 'REPONSE_INVALIDE'],
      [500, 'ERREUR_SERVEUR'],
    ])('%i avec t = 0 → REFUSEE (E9)', (statut, code) => {
      expect(refus(statut, code, false).ecran.nom).toBe('REFUSEE')
    })

    it.each([
      ['QUESTION_CLOSE', 'Cette session est terminée.'],
      ['HORS_DELAI', 'Temps écoulé : réponse non prise en compte.'],
      ['DEJA_REPONDU', 'Tu as déjà répondu.'],
    ])('409 %s → REFUSEE avec le message exact', (code, message) => {
      const { ecran } = refus(409, code, true)
      expect(ecran).toEqual({ nom: 'REFUSEE', idQuestion: 1, erreur: expect.objectContaining({ message }) })
    })

    it('401 → SESSION_EXPIREE, dont seule la clôture de la séance fait sortir', () => {
      const apres = refus(401, 'JETON_INVALIDE', true)
      expect(apres.ecran.nom).toBe('SESSION_EXPIREE')
      for (const action of Object.values(ACTIONS)) {
        if (action.type !== 'SEANCE_CLOTUREE') expect(reducerReponse(apres, action)).toBe(apres)
      }
    })
  })

  describe('panne réseau et renvoi (D14)', () => {
    const enRenvoi = etat({ nom: 'ENVOI', question, corps, renvoi: true })

    it('ENVOI ──échec réseau, t > 0──▶ ENVOI (renvoi = true), bandeau', () => {
      const apres = reducerReponse(etat(ECRANS.ENVOI), ACTIONS.ECHEC_RESEAU)
      expect(apres).toEqual(enRenvoi)
      expect(connexionInterrompue(apres)).toBe(true)
    })

    it('ENVOI ──échec réseau, t = 0──▶ CHARGEMENT (renvoi impossible, état relu)', () => {
      expect(reducerReponse(etat(ECRANS.ENVOI), { type: 'ECHEC_RESEAU', resteDuTemps: false }))
        .toEqual(etat(ECRANS.CHARGEMENT))
    })

    it('ENVOI (renvoi) ──échec du renvoi──▶ CHARGEMENT (un seul renvoi, état relu)', () => {
      expect(reducerReponse(enRenvoi, ACTIONS.ECHEC_RESEAU)).toEqual(etat(ECRANS.CHARGEMENT))
    })

    it('ENVOI (renvoi) ──reconnexion, renvoi parti──▶ reste en ENVOI, même corps', () => {
      expect(reducerReponse(etat(enRenvoi.ecran, true), { type: 'RECONNEXION', renvoiEnCours: true })).toEqual(enRenvoi)
    })

    it('ENVOI (renvoi) ──reconnexion, renvoi impossible (t = 0)──▶ CHARGEMENT', () => {
      expect(reducerReponse(etat(enRenvoi.ecran, true), { type: 'RECONNEXION', renvoiEnCours: false }))
        .toEqual(etat(ECRANS.CHARGEMENT))
    })

    it('ENVOI en cours (sans renvoi) ──reconnexion──▶ reste en ENVOI : la réponse HTTP est attendue', () => {
      expect(reducerReponse(etat(ECRANS.ENVOI, true), { type: 'RECONNEXION', renvoiEnCours: false }))
        .toEqual(etat(ECRANS.ENVOI))
    })

    it('ENVOI (renvoi) ──201──▶ CONFIRMEE, bandeau effacé', () => {
      const apres = reducerReponse(enRenvoi, ACTIONS.ENVOI_REUSSI)
      expect(apres).toEqual(etat({ nom: 'CONFIRMEE', idQuestion: 1 }))
      expect(connexionInterrompue(apres)).toBe(false)
    })

    it('ENVOI (renvoi) ──DEJA_REPONDU──▶ CONFIRMEE (pas une erreur)', () => {
      const apres = reducerReponse(enRenvoi, {
        type: 'ENVOI_REFUSE',
        erreur: { statut: 409, code: 'DEJA_REPONDU', error: null },
        resteDuTemps: true,
      })
      expect(apres).toEqual(etat({ nom: 'CONFIRMEE', idQuestion: 1 }))
    })

    it('DEJA_REPONDU sans renvoi reste une erreur (REFUSEE)', () => {
      const apres = reducerReponse(etat(ECRANS.ENVOI), {
        type: 'ENVOI_REFUSE',
        erreur: { statut: 409, code: 'DEJA_REPONDU', error: null },
        resteDuTemps: true,
      })
      expect(apres.ecran.nom).toBe('REFUSEE')
    })
  })

  it.each(['CONFIRMEE', 'TEMPS_ECOULE', 'REFUSEE', 'CHARGEMENT'] as const)('%s ──résultat reçu──▶ RESULTAT', (nom) => {
    expect(reducerReponse(etat(ECRANS[nom]), ACTIONS.RESULTAT_RECU).ecran).toEqual({ nom: 'RESULTAT', resultat })
  })

  const saufExpiree = (Object.keys(ECRANS) as Ecran['nom'][]).filter((nom) => nom !== 'SESSION_EXPIREE')

  describe('nouvelle question : retour sur E8 remis à zéro', () => {
    it.each(saufExpiree)('%s ──nouvelle question──▶ SAISIE sans erreur', (nom) => {
      expect(reducerReponse(etat(ECRANS[nom]), ACTIONS.QUESTION_RECUE).ecran)
        .toEqual({ nom: 'SAISIE', question: autreQuestion, erreur: null })
    })

    it('SAISIE avec un message d\'erreur : la nouvelle question efface le message', () => {
      const avecErreur = etat({ nom: 'SAISIE', question, erreur: { ...erreurAffichee, corrigeable: true, ecran: 'E8' } })
      expect(reducerReponse(avecErreur, ACTIONS.QUESTION_RECUE).ecran).toEqual({ nom: 'SAISIE', question: autreQuestion, erreur: null })
    })

    it.each(['SAISIE', 'ENVOI', 'CONFIRMEE', 'TEMPS_ECOULE', 'REFUSEE'] as const)(
      '%s : la même question rediffusée est ignorée',
      (nom) => {
        const avant = etat(ECRANS[nom])
        expect(reducerReponse(avant, { type: 'QUESTION_RECUE', question })).toEqual(avant)
      },
    )
  })

  it.each(saufExpiree)('%s ──séance clôturée──▶ SEANCE_CLOSE', (nom) => {
    expect(reducerReponse(etat(ECRANS[nom]), ACTIONS.SEANCE_CLOTUREE).ecran).toEqual({ nom: 'SEANCE_CLOSE' })
  })

  it.each(saufExpiree)('%s ──connexion perdue──▶ même écran, bandeau', (nom) => {
    expect(reducerReponse(etat(ECRANS[nom]), ACTIONS.CONNEXION_PERDUE)).toEqual(etat(ECRANS[nom], true))
  })

  it.each(saufExpiree)('%s ──reconnexion──▶ même écran, bandeau retiré', (nom) => {
    const apres = reducerReponse(etat(ECRANS[nom], true), ACTIONS.RECONNEXION)
    expect(apres).toEqual(etat(ECRANS[nom]))
    expect(connexionInterrompue(apres)).toBe(false)
  })

  describe('resynchronisation par REST : l\'écran est corrigé, pas effacé', () => {
    const resync = (question: Question | null, dejaRepondu = false): ActionReponse =>
      ({ type: 'RESYNCHRONISEE', question, dejaRepondu })

    it.each(['SAISIE', 'ENVOI', 'CONFIRMEE', 'TEMPS_ECOULE', 'REFUSEE'] as const)(
      '%s, même question en cours : écran gardé',
      (nom) => {
        const avant = etat(ECRANS[nom])
        expect(reducerReponse(avant, resync(question))).toEqual(avant)
      },
    )

    it('SAISIE avec un message d\'erreur, même question : saisie et message gardés', () => {
      const avecErreur = etat({ nom: 'SAISIE', question, erreur: { ...erreurAffichee, corrigeable: true, ecran: 'E8' } })
      expect(reducerReponse(avecErreur, resync(question))).toEqual(avecErreur)
    })

    it('SAISIE, même question, dejaRepondu → CONFIRMEE', () => {
      expect(reducerReponse(etat(ECRANS.SAISIE), resync(question, true)).ecran).toEqual({ nom: 'CONFIRMEE', idQuestion: 1 })
    })

    it('CONFIRMEE, aucune question en cours (close) : E8 en lecture seule laisse la place à E9 (QUIZZARD-188)', () => {
      const apres = reducerReponse(etat(ECRANS.CONFIRMEE), resync(null))
      expect(apres.ecran).toEqual({ nom: 'CONFIRMEE', idQuestion: null })
      expect(reducerReponse(apres, resync(null))).toEqual(apres)
    })

    it.each(['RESULTAT', 'TEMPS_ECOULE', 'REFUSEE', 'ENVOI', 'ATTENTE'] as const)(
      '%s, aucune question en cours : écran gardé',
      (nom) => {
        const avant = etat(ECRANS[nom])
        expect(reducerReponse(avant, resync(null))).toEqual(avant)
      },
    )

    it('SAISIE, aucune question en cours (close pendant la coupure) → ATTENTE', () => {
      expect(reducerReponse(etat(ECRANS.SAISIE), resync(null)).ecran).toEqual({ nom: 'ATTENTE' })
    })

    it.each(['RESULTAT', 'CONFIRMEE', 'SAISIE', 'ATTENTE'] as const)(
      '%s, autre question en cours (manquée pendant la coupure) → SAISIE, ou CONFIRMEE si dejaRepondu',
      (nom) => {
        expect(reducerReponse(etat(ECRANS[nom]), resync(autreQuestion)).ecran)
          .toEqual({ nom: 'SAISIE', question: autreQuestion, erreur: null })
        expect(reducerReponse(etat(ECRANS[nom]), resync(autreQuestion, true)).ecran)
          .toEqual({ nom: 'CONFIRMEE', idQuestion: 7 })
      },
    )
  })

  describe('bandeau « connexion perdue » (connexionInterrompue)', () => {
    it('temps réel coupé : bandeau, quel que soit l\'écran', () => {
      expect(connexionInterrompue(etat(ECRANS.RESULTAT, true))).toBe(true)
    })

    it('réponse en attente de son renvoi : bandeau, même avec STOMP connecté', () => {
      expect(connexionInterrompue(etat({ nom: 'ENVOI', question, corps, renvoi: true }))).toBe(true)
    })

    it('envoi en cours sans panne : pas de bandeau', () => {
      expect(connexionInterrompue(etat(ECRANS.ENVOI))).toBe(false)
    })
  })

  it.each(saufExpiree)('%s ──jeton refusé (STOMP)──▶ SESSION_EXPIREE avec le message de JETON_INVALIDE', (nom) => {
    const { ecran } = reducerReponse(etat(ECRANS[nom]), ACTIONS.JETON_REFUSE)
    expect(ecran).toEqual({
      nom: 'SESSION_EXPIREE',
      erreur: expect.objectContaining({ message: 'Ta session a expiré, rejoins le quiz à nouveau.' }),
    })
  })
})

describe('rang de l\'étudiant (UC12) : gardé à part de l\'écran', () => {
  const recu: RangConnu = { position: null, rang: 3, nombreParticipants: 24, evolution: 2, points: 875, scoreTotal: 1200 }

  it('RESULTAT_RECU note le rang, même quand l\'écran ne montre pas le résultat', () => {
    const apres = reducerReponse(etat(ECRANS.SAISIE), { type: 'RESULTAT_RECU', resultat })
    expect(apres.ecran).toEqual(ECRANS.SAISIE)
    expect(apres.rang).toEqual(recu)
  })

  it('RESULTAT_RECU garde la position du message', () => {
    const apres = reducerReponse(etat(ECRANS.CONFIRMEE), { type: 'RESULTAT_RECU', resultat: { ...resultat, position: 4 } })
    expect(apres.rang?.position).toBe(4)
  })

  it('RANG_LU remplace le rang connu, y compris par un rang absent avant la première clôture', () => {
    const avant = { ...rangLu, position: 0, rang: null, evolution: 0, points: 0, scoreTotal: 0 }
    expect(reducerReponse(etat(ECRANS.ATTENTE), { type: 'RANG_LU', rang: avant }).rang).toEqual(avant)
    expect(reducerReponse(etat(ECRANS.ATTENTE, false, avant), { type: 'RANG_LU', rang: rangLu }).rang).toEqual(rangLu)
  })

  it('RANG_LU plus ancien que le dernier message reçu (position inférieure) est ignoré', () => {
    const connu = { ...rangLu, position: 3 }
    const depart = etat(ECRANS.RESULTAT, false, connu)
    expect(reducerReponse(depart, { type: 'RANG_LU', rang: rangLu })).toBe(depart)
    expect(reducerReponse(depart, { type: 'RANG_LU', rang: { ...rangLu, position: 3, rang: 1 } }).rang?.rang).toBe(1)
  })

  it('le rang survit à la clôture de la séance, au refus du jeton et à une reconnexion', () => {
    const depart = etat(ECRANS.RESULTAT, true, rangLu)
    expect(reducerReponse(depart, { type: 'SEANCE_CLOTUREE' }).rang).toBe(rangLu)
    expect(reducerReponse(depart, { type: 'JETON_REFUSE' }).rang).toBe(rangLu)
    expect(reducerReponse(depart, { type: 'RECONNEXION', renvoiEnCours: false }).rang).toBe(rangLu)
  })

  it('SESSION_EXPIREE parce que la séance est close : SEANCE_CLOSE, dernier rang gardé (QUIZZARD-226)', () => {
    const apres = reducerReponse(etat(ECRANS.SESSION_EXPIREE, false, rangLu), { type: 'SEANCE_CLOTUREE' })
    expect(apres.ecran).toEqual({ nom: 'SEANCE_CLOSE' })
    expect(apres.rang).toBe(rangLu)
  })

  it('SESSION_EXPIREE : le rang n\'est plus modifié', () => {
    const depart = etat(ECRANS.SESSION_EXPIREE, false, rangLu)
    expect(reducerReponse(depart, { type: 'RESULTAT_RECU', resultat })).toBe(depart)
  })
})

describe('score et rang relus par GET …/etat (QUIZZARD-84)', () => {
  const score: ScoreEtat = { scoreTotal: 1250, rang: 3, nombreParticipants: 28 }
  const resync = (rangConnu: RangConnu | null, scoreEtat: ScoreEtat | null = score) =>
    reducerReponse(etat(ECRANS.CONFIRMEE, false, rangConnu), {
      type: 'RESYNCHRONISEE', question: null, dejaRepondu: true, score: scoreEtat,
    })

  it('aucun rang connu : score et rang de l\'état, sans position, évolution ni points', () => {
    expect(resync(null).rang).toEqual(
      { position: null, rang: 3, nombreParticipants: 28, evolution: null, points: null, scoreTotal: 1250 },
    )
  })

  it('rang connu vide (avant la première clôture) : remplacé par le rang de l\'état', () => {
    expect(resync({ ...rangLu, position: 0, rang: null }).rang?.rang).toBe(3)
  })

  it('rang déjà reçu ou relu : gardé, la lecture de l\'état peut être partie avant la clôture', () => {
    expect(resync(rangLu).rang).toBe(rangLu)
  })

  it('état sans score, ou avec un rang nul : rang connu inchangé', () => {
    expect(resync(null, null).rang).toBeNull()
    expect(resync(null, { ...score, rang: null }).rang).toBeNull()
  })

  it('l\'écran est corrigé comme sans score', () => {
    const depart = etat(ECRANS.CHARGEMENT)
    const apres = reducerReponse(depart, { type: 'RESYNCHRONISEE', question: null, dejaRepondu: true, score })
    expect(apres.ecran).toEqual({ nom: 'CONFIRMEE', idQuestion: null })
  })

  it('un résultat reçu ensuite remplace le rang tiré de l\'état', () => {
    const apres = reducerReponse(resync(null), { type: 'RESULTAT_RECU', resultat })
    expect(apres.rang).toEqual({ position: null, rang: 3, nombreParticipants: 24, evolution: 2, points: 875, scoreTotal: 1200 })
  })
})

describe('quizCommence : message de l\'écran d\'attente (QUIZZARD-179)', () => {
  const rang: RangConnu = { position: 0, rang: null, nombreParticipants: 3, evolution: 0, points: 0, scoreTotal: 0 }

  it.each([
    ['rien de connu', etat(ECRANS.ATTENTE), false],
    ['classement avant la première clôture', etat(ECRANS.ATTENTE, false, rang), false],
    ['arrivée entre deux questions', etat(ECRANS.ATTENTE, false, { ...rang, position: 2 }), true],
    ['rang relu par l\'état', etat(ECRANS.ATTENTE, false, { ...rang, position: null, rang: 4 }), true],
    ['question déjà reçue', { ...etat(ECRANS.ATTENTE), question }, true],
  ])('%s', (_, avant, attendu) => {
    expect(quizCommence(avant)).toBe(attendu)
  })
})

describe('question et correction gardées pour E9 (QUIZZARD-157)', () => {
  const correction = { idQuestion: 1, bonnesPropositions: [12], paires: [] }

  it('question reçue, clôture, correction puis résultat : la question et sa correction restent connues', () => {
    let e = reducerReponse(etat(ECRANS.ATTENTE), { type: 'QUESTION_RECUE', question })
    e = reducerReponse(e, { type: 'TEMPS_ECOULE' })
    e = reducerReponse(e, { type: 'CORRECTION_RECUE', correction })
    e = reducerReponse(e, { type: 'RESULTAT_RECU', resultat })
    expect(e.ecran.nom).toBe('RESULTAT')
    expect(e.question).toBe(question)
    expect(e.correction).toBe(correction)
  })

  it('correction d\'une autre question : ignorée', () => {
    const e = reducerReponse(etat(ECRANS.ATTENTE), { type: 'QUESTION_RECUE', question })
    expect(reducerReponse(e, { type: 'CORRECTION_RECUE', correction: { ...correction, idQuestion: 7 } })).toBe(e)
  })

  it('nouvelle question : la correction de la précédente est effacée', () => {
    let e = reducerReponse(etat(ECRANS.ATTENTE), { type: 'QUESTION_RECUE', question })
    e = reducerReponse(e, { type: 'CORRECTION_RECUE', correction })
    e = reducerReponse(e, { type: 'QUESTION_RECUE', question: autreQuestion })
    expect(e.question).toBe(autreQuestion)
    expect(e.correction).toBeNull()
  })

  it('question relue (RESYNCHRONISEE) après une coupure : gardée', () => {
    const e = reducerReponse(etat(ECRANS.CHARGEMENT), { type: 'RESYNCHRONISEE', question, dejaRepondu: true })
    expect(e.ecran).toEqual({ nom: 'CONFIRMEE', idQuestion: 1 })
    expect(e.question).toBe(question)
  })
})
