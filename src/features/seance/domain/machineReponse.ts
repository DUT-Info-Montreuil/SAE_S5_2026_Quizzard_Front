// Machine à états de l'écran de l'étudiant (plan UC9, §5). Reducer pur : ni React, ni réseau, ni horloge.
// Le temps restant est calculé par l'appelant et passé dans `resteDuTemps` (t > 0).
//
// Transitions (toute action absente de cette liste laisse l'état inchangé) :
//
//   ATTENTE         ──QUESTION_RECUE────────────────────────────▶ SAISIE
//   SAISIE          ──VALIDER (réponse complète, t > 0)─────────▶ ENVOI (renvoi = false ; Valider désactivé)
//   SAISIE          ──TEMPS_ECOULE──────────────────────────────▶ TEMPS_ECOULE (E9)
//   ENVOI           ──ENVOI_REUSSI (201)────────────────────────▶ CONFIRMEE (E8 en lecture seule, QUIZZARD-188)
//   ENVOI (renvoi)  ──ENVOI_REFUSE (DEJA_REPONDU)───────────────▶ CONFIRMEE (D14)
//   ENVOI           ──ENVOI_REFUSE (401)────────────────────────▶ SESSION_EXPIREE (retour à E7)
//   ENVOI           ──ENVOI_REFUSE (422 ou 500, t > 0)──────────▶ SAISIE + message (E8)
//   ENVOI           ──ENVOI_REFUSE (422 ou 500 avec t = 0, 409, 400)──▶ REFUSEE (E9 + message)
//   ENVOI           ──ECHEC_RESEAU (t > 0)──────────────────────▶ ENVOI (renvoi = true : l'appelant renvoie le même corps)
//   ENVOI           ──ECHEC_RESEAU (t = 0)──────────────────────▶ CHARGEMENT (réponse peut-être enregistrée : état relu)
//   ENVOI (renvoi)  ──ECHEC_RESEAU (le renvoi a échoué)─────────▶ CHARGEMENT (idem)
//   ENVOI (renvoi)  ──RECONNEXION (renvoi parti ou en cours)────▶ ENVOI
//   ENVOI (renvoi)  ──RECONNEXION (renvoi impossible, t = 0)────▶ CHARGEMENT
//   CONFIRMEE | TEMPS_ECOULE | REFUSEE | CHARGEMENT ──RESULTAT_RECU──▶ RESULTAT (E9)
//   tout état sauf SESSION_EXPIREE ──QUESTION_RECUE (nouvelle)──▶ SAISIE (remise à zéro)
//   tout état       ──SEANCE_CLOTUREE───────────────────────────▶ SEANCE_CLOSE
//   tout état sauf SESSION_EXPIREE ──JETON_REFUSE (trame ERROR STOMP)──▶ SESSION_EXPIREE (message de JETON_INVALIDE)
//   tout état sauf SESSION_EXPIREE ──CONNEXION_PERDUE───────────▶ même écran, temps réel coupé
//   tout autre état sauf SESSION_EXPIREE ──RECONNEXION──────────▶ même écran, temps réel rétabli (une réponse en cours
//                   d'envoi attend sa réponse HTTP ; l'écran est ensuite corrigé par RESYNCHRONISEE)
//   SESSION_EXPIREE : l'étudiant revient à E7 (QUIZZARD-226). Seule transition : SEANCE_CLOTUREE, quand le jeton est refusé
//                   parce que la séance est close (dossier UC12) : E9 garde alors le dernier rang.
//
//   RESYNCHRONISEE (état relu par REST, à la connexion, après chaque reconnexion et en CHARGEMENT) corrige l'écran
//   sans effacer ce que l'appareil sait déjà :
//     autre question en cours que celle de l'écran ──▶ SAISIE, ou CONFIRMEE si dejaRepondu
//     même question ──▶ écran gardé (saisie, envoi en cours, confirmation, refus, temps écoulé) ;
//                       SAISIE avec dejaRepondu ──▶ CONFIRMEE
//     aucune question en cours ──▶ CHARGEMENT et SAISIE passent en ATTENTE (CHARGEMENT avec dejaRepondu : CONFIRMEE) ;
//                                  CONFIRMEE quitte la question (`idQuestion` null, QUIZZARD-188) ;
//                                  les autres écrans sont gardés
//
//   Rang (UC12, E9-3), à part de l'écran et gardé dans tous les états, y compris SEANCE_CLOSE et SESSION_EXPIREE :
//     RESULTAT_RECU ──▶ rang du message (dans tout état, même si l'écran n'affiche pas le résultat)
//     RANG_LU (GET …/classement/moi, après chaque connexion STOMP) ──▶ rang relu, sauf s'il est plus ancien que le
//                   dernier message reçu (position inférieure)
//     RESYNCHRONISEE avec un score (GET …/etat, QUIZZARD-84) ──▶ score et rang relus, seulement si aucun rang n'est
//                   encore connu : un message ou `classement/moi` (avec évolution et position) l'emporte toujours
//
//   Question et correction (QUIZZARD-157), à part de l'écran et gardées après la clôture, pour la bonne réponse de E9 :
//     QUESTION_RECUE ou RESYNCHRONISEE avec une autre question ──▶ question gardée, correction effacée
//     CORRECTION_RECUE de la question gardée ──▶ correction gardée (l'écran ne change pas)
//
// « Nouvelle » question : identifiant différent de la question courante ; la même question rediffusée est ignorée.
// Bandeau « connexion perdue » (`connexionInterrompue`) : temps réel coupé, ou réponse en attente de son renvoi.

import type { CorrectionRecue } from './bonneReponse.ts'
import { corpsReponse } from './corpsReponse.ts'
import type { CorpsReponse } from './corpsReponse.ts'
import { codeErreur, lireErreurEnvoi } from './erreursReponse.ts'
import type { ErreurAffichee, ErreurEnvoi } from './erreursReponse.ts'
import { reponseComplete } from './question.ts'
import { rangDeEtat, rangDeResultat, rangPlusRecent } from './question.ts'
import type { Question, RangConnu, ReponseSaisie, ResultatQuestion, ScoreEtat } from './question.ts'

export type Ecran =
  | { nom: 'CHARGEMENT' }
  | { nom: 'ATTENTE' }
  | { nom: 'SAISIE', question: Question, erreur: ErreurAffichee | null }
  | { nom: 'ENVOI', question: Question, corps: CorpsReponse, renvoi: boolean }
  | { nom: 'CONFIRMEE', idQuestion: number | null }
  | { nom: 'TEMPS_ECOULE', idQuestion: number }
  | { nom: 'REFUSEE', idQuestion: number, erreur: ErreurAffichee }
  | { nom: 'SESSION_EXPIREE', erreur: ErreurAffichee }
  | { nom: 'RESULTAT', resultat: ResultatQuestion }
  | { nom: 'SEANCE_CLOSE' }

export interface EtatReponse {
  ecran: Ecran
  /** Indicateur à part : temps réel (STOMP) coupé. Le bandeau se décide avec `connexionInterrompue`. */
  connexionPerdue: boolean
  /** Dernier rang connu (UC12) ; `null` tant que rien n'a été reçu ni relu. */
  rang: RangConnu | null
  /**
   * Dernière question reçue, gardée après la clôture pour afficher sa bonne réponse sur E9 (QUIZZARD-157) ; absente ou
   * `null` tant qu'aucune n'a été reçue.
   */
  question?: Question | null
  /** Correction de la dernière question close (`…/correction`) ; absente ou `null` tant qu'elle n'est pas reçue. */
  correction?: CorrectionRecue | null
}

export type ActionReponse =
  // Question en cours, `dejaRepondu` et, si le back les donne, score et rang de la dernière question close
  // (QUIZZARD-84), déjà convertis par la couche api.
  | { type: 'RESYNCHRONISEE', question: Question | null, dejaRepondu: boolean, score?: ScoreEtat | null }
  | { type: 'QUESTION_RECUE', question: Question }
  | { type: 'VALIDER', saisie: ReponseSaisie, resteDuTemps: boolean }
  | { type: 'TEMPS_ECOULE' }
  | { type: 'ENVOI_REUSSI' }
  | { type: 'ENVOI_REFUSE', erreur: ErreurEnvoi, resteDuTemps: boolean }
  | { type: 'ECHEC_RESEAU', resteDuTemps: boolean }
  | { type: 'CONNEXION_PERDUE' }
  /** `renvoiEnCours` : en ENVOI (renvoi), le renvoi D14 est parti, maintenant ou avant, et sa réponse est attendue. */
  | { type: 'RECONNEXION', renvoiEnCours: boolean }
  | { type: 'RESULTAT_RECU', resultat: ResultatQuestion }
  | { type: 'SEANCE_CLOTUREE' }
  /** Jeton refusé à la connexion STOMP (plan UC9, B6). */
  | { type: 'JETON_REFUSE' }
  /** Rang relu par `GET …/classement/moi` (UC12, reprise après une coupure). */
  | { type: 'RANG_LU', rang: RangConnu }
  /** Correction de la question close (`…/correction`, QUIZZARD-157) : ne change pas l'écran. */
  | { type: 'CORRECTION_RECUE', correction: CorrectionRecue }

export const ETAT_INITIAL: EtatReponse = { ecran: { nom: 'CHARGEMENT' }, connexionPerdue: false, rang: null }

/** Identifiant de la question à laquelle se rapporte l'écran, s'il y en a une. */
function idQuestionCourante(ecran: Ecran): number | null {
  switch (ecran.nom) {
    case 'SAISIE':
    case 'ENVOI':
      return ecran.question.idQuestion
    case 'CONFIRMEE':
    case 'TEMPS_ECOULE':
    case 'REFUSEE':
      return ecran.idQuestion
    default:
      return null
  }
}

function vers(etat: EtatReponse, ecran: Ecran): EtatReponse {
  return { ...etat, ecran }
}

/**
 * Vrai si une question a déjà été posée dans la séance : reçue par l'appareil, ou close avant l'arrivée de l'étudiant
 * (position ou rang connus). Choisit le message d'attente (QUIZZARD-179).
 */
export function quizCommence(etat: EtatReponse): boolean {
  return etat.question != null || (etat.rang !== null && (etat.rang.rang !== null || (etat.rang.position ?? 0) > 0))
}

/** Bandeau « connexion perdue » : temps réel coupé, ou réponse en attente de son renvoi après une panne réseau (D14). */
export function connexionInterrompue(etat: EtatReponse): boolean {
  return etat.connexionPerdue || (etat.ecran.nom === 'ENVOI' && etat.ecran.renvoi)
}

/**
 * Score et rang relus par `GET …/etat` (QUIZZARD-84) : gardés seulement si aucun rang n'est encore connu, ou si le rang
 * connu est encore vide alors que l'état en donne un. Un résultat reçu ou un rang relu par `classement/moi` porte la
 * position et l'évolution : il n'est jamais remplacé par cette lecture, qui peut être partie avant la clôture.
 */
function avecScoreEtat(etat: EtatReponse, score: ScoreEtat | null): EtatReponse {
  if (score === null || score.rang === null) return etat
  if (etat.rang !== null && etat.rang.rang !== null) return etat
  return { ...etat, rang: rangDeEtat(score) }
}

/** Écran corrigé par l'état relu (RESYNCHRONISEE), sans effacer ce que l'appareil sait déjà. */
function resynchroniserEcran(etat: EtatReponse, question: Question | null, dejaRepondu: boolean): EtatReponse {
  const { ecran } = etat
  if (question === null) {
    if (ecran.nom === 'CHARGEMENT' && dejaRepondu) return vers(etat, { nom: 'CONFIRMEE', idQuestion: null })
    // Réponse confirmée, question close entre-temps : E8 en lecture seule laisse la place à E9 (QUIZZARD-188).
    if (ecran.nom === 'CONFIRMEE' && ecran.idQuestion !== null) return vers(etat, { nom: 'CONFIRMEE', idQuestion: null })
    // Question close pendant la coupure (SAISIE) ; les écrans E9 et un envoi en cours sont gardés.
    if (ecran.nom === 'CHARGEMENT' || ecran.nom === 'SAISIE') return vers(etat, { nom: 'ATTENTE' })
    return etat
  }
  if (question.idQuestion !== idQuestionCourante(ecran)) {
    return vers(etat, dejaRepondu
      ? { nom: 'CONFIRMEE', idQuestion: question.idQuestion }
      : { nom: 'SAISIE', question, erreur: null })
  }
  if (dejaRepondu && ecran.nom === 'SAISIE') return vers(etat, { nom: 'CONFIRMEE', idQuestion: question.idQuestion })
  return etat
}

/**
 * Dernière question reçue et sa correction (QUIZZARD-157), à part de l'écran. Une question reçue (ou relue) qui change
 * l'état devient la question gardée, et sa correction est effacée si c'est une autre question ; une correction n'est
 * gardée que pour la question gardée. Une action sans effet laisse l'état identique.
 */
export function reducerReponse(etat: EtatReponse, action: ActionReponse): EtatReponse {
  if (etat.ecran.nom === 'SESSION_EXPIREE' && action.type !== 'SEANCE_CLOTUREE') return etat
  const gardee = etat.question ?? null
  if (action.type === 'CORRECTION_RECUE') {
    return gardee?.idQuestion === action.correction.idQuestion ? { ...etat, correction: action.correction } : etat
  }
  const suivant = reducerEcran(etat, action)
  const recue = action.type === 'QUESTION_RECUE' || action.type === 'RESYNCHRONISEE' ? action.question : null
  if (suivant === etat || recue === null) return suivant
  if (gardee?.idQuestion === recue.idQuestion) return { ...suivant, question: recue }
  return { ...suivant, question: recue, correction: null }
}

function reducerEcran(etat: EtatReponse, action: ActionReponse): EtatReponse {
  const { ecran } = etat

  switch (action.type) {
    case 'RESYNCHRONISEE': {
      const { question, dejaRepondu, score = null } = action
      return resynchroniserEcran(avecScoreEtat(etat, score), question, dejaRepondu)
    }

    case 'QUESTION_RECUE':
      if (idQuestionCourante(ecran) === action.question.idQuestion) return etat
      return vers(etat, { nom: 'SAISIE', question: action.question, erreur: null })

    case 'VALIDER': {
      if (ecran.nom !== 'SAISIE' || !action.resteDuTemps) return etat
      if (!reponseComplete(ecran.question, action.saisie)) return etat
      const corps = corpsReponse(ecran.question, action.saisie)
      if (corps === null) return etat
      return vers(etat, { nom: 'ENVOI', question: ecran.question, corps, renvoi: false })
    }

    case 'TEMPS_ECOULE':
      if (ecran.nom !== 'SAISIE') return etat
      return vers(etat, { nom: 'TEMPS_ECOULE', idQuestion: ecran.question.idQuestion })

    case 'ENVOI_REUSSI':
      if (ecran.nom !== 'ENVOI') return etat
      return vers(etat, { nom: 'CONFIRMEE', idQuestion: ecran.question.idQuestion })

    case 'ENVOI_REFUSE': {
      if (ecran.nom !== 'ENVOI') return etat
      const { idQuestion } = ecran.question
      if (ecran.renvoi && codeErreur(action.erreur) === 'DEJA_REPONDU') {
        return vers(etat, { nom: 'CONFIRMEE', idQuestion })
      }
      const erreur = lireErreurEnvoi(action.erreur, action.resteDuTemps)
      if (erreur.code === 'JETON_INVALIDE') return vers(etat, { nom: 'SESSION_EXPIREE', erreur })
      if (erreur.corrigeable) return vers(etat, { nom: 'SAISIE', question: ecran.question, erreur })
      return vers(etat, { nom: 'REFUSEE', idQuestion, erreur })
    }

    case 'ECHEC_RESEAU':
      if (ecran.nom !== 'ENVOI') return etat
      // Un seul renvoi (D14) : s'il échoue aussi, ou s'il n'a plus le temps de partir, la réponse a peut-être été
      // enregistrée ; l'état est relu par REST depuis CHARGEMENT.
      if (ecran.renvoi || !action.resteDuTemps) return vers(etat, { nom: 'CHARGEMENT' })
      return vers(etat, { ...ecran, renvoi: true })

    case 'CONNEXION_PERDUE':
      return { ...etat, connexionPerdue: true }

    case 'RECONNEXION': {
      const renvoiImpossible = ecran.nom === 'ENVOI' && ecran.renvoi && !action.renvoiEnCours
      return { ...etat, ecran: renvoiImpossible ? { nom: 'CHARGEMENT' } : ecran, connexionPerdue: false }
    }

    case 'RESULTAT_RECU': {
      const avecRang = { ...etat, rang: rangDeResultat(action.resultat) }
      // CHARGEMENT : résultat reçu avant (ou sans) la relecture de l'état, par exemple après l'échec du renvoi.
      if (!['CONFIRMEE', 'TEMPS_ECOULE', 'REFUSEE', 'CHARGEMENT'].includes(ecran.nom)) return avecRang
      return vers(avecRang, { nom: 'RESULTAT', resultat: action.resultat })
    }

    case 'RANG_LU':
      return rangPlusRecent(action.rang, etat.rang) ? { ...etat, rang: action.rang } : etat

    case 'CORRECTION_RECUE':
      return etat

    case 'SEANCE_CLOTUREE':
      return vers(etat, { nom: 'SEANCE_CLOSE' })

    case 'JETON_REFUSE':
      return {
        ...etat,
        ecran: {
          nom: 'SESSION_EXPIREE',
          erreur: lireErreurEnvoi({ statut: 401, code: 'JETON_INVALIDE', error: null }, false),
        },
        connexionPerdue: false,
      }
  }
}
