// Durée par défaut d'un quiz (UC5, PUT / GET /api/quiz/{idQuiz}/duree). Elle s'applique aux questions sans durée
// propre (la durée propre d'une question relève de l'UC13). Bornes « à valider » du dossier : 10 à 600 s.

export const DUREE_QUIZ_MIN_SEC = 10
export const DUREE_QUIZ_MAX_SEC = 600
/** Valeur d'un quiz créé par l'UC3. */
export const DUREE_QUIZ_PAR_DEFAUT_SEC = 20

export interface DureeQuestion {
  idQuestion: number
  /** Durée propre de la question ; `null` : elle reprend la durée du quiz. */
  dureeSec: number | null
  dureeEffectiveSec: number
}

export interface DureeQuiz {
  idQuiz: number
  dureeParDefautSec: number
  /** Faux quand une séance du quiz est lancée et pas terminée : le champ est grisé. */
  modifiable: boolean
  questions: DureeQuestion[]
}

// Messages du dossier UC5 (« Cas d'erreur »).
export const MESSAGES_DUREE = {
  invalide: 'La durée va de 10 s à 10 min.',
  enSeance: 'Ce quiz est en cours de séance : réessayez après sa clôture.',
  introuvable: 'Quiz introuvable : rechargez l\'éditeur.',
  echec: 'L\'enregistrement a échoué, réessayez.',
}

export function dureeValide(secondes: number): boolean {
  return Number.isInteger(secondes) && secondes >= DUREE_QUIZ_MIN_SEC && secondes <= DUREE_QUIZ_MAX_SEC
}
