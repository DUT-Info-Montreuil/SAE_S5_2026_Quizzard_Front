// Erreurs de l'écran E10 (UC17, dossier de conception §4.13.1, « Cas d'erreur » ; plan UC17, §4). Messages repris du
// dossier ; le message est choisi par `code` puis par statut, jamais par le `error` du back pour un code connu.

export const MESSAGE_MAL_FORMEE = 'La requête est mal formée.'
export const MESSAGE_NON_AUTORISE = 'Action non autorisée.'
export const MESSAGE_COURS_INTROUVABLE = 'Cours introuvable.'
export const MESSAGE_SEANCE_INTROUVABLE = 'Cette séance n\'existe pas ou a été supprimée.'
export const MESSAGE_SEANCE_NON_TERMINEE = 'Cette séance n\'est pas encore terminée.'
/** `500` `ERREUR_SERVEUR` ; aussi la panne réseau, faute de texte propre dans le dossier (plan UC17, U1). */
export const MESSAGE_ECHEC = 'Les résultats n\'ont pas pu être chargés, réessayez.'

/** Erreur HTTP reçue du back (compatible avec `ErreurHttp` de shared/http, sans l'importer). */
export interface ErreurRecue {
  statut: number
  code?: string
  error: string | null
  request_id?: string | null
}

/** Bouton proposé avec le message. */
export type ActionErreur = 'REESSAYER' | 'RETOUR_COURS' | 'AUCUNE'

export interface ErreurResultat {
  message: string
  action: ActionErreur
  /** À transmettre à l'équipe pour un incident ; `null` hors réponse du back. */
  requestId: string | null
  /** `SEANCE_INTROUVABLE` : la séance est retirée de la liste (plan UC17, §4). */
  seanceIntrouvable: boolean
}

/** Ce que l'écran fait d'une lecture en échec : retour à la connexion (401) ou affichage d'une erreur. */
export type SuiteErreur = { decision: 'CONNEXION' } | { decision: 'AFFICHER', erreur: ErreurResultat }

const afficher = (message: string, action: ActionErreur, erreur: ErreurRecue | null, seanceIntrouvable = false): SuiteErreur => ({
  decision: 'AFFICHER',
  erreur: { message, action, requestId: erreur?.request_id ?? null, seanceIntrouvable },
})

/** Erreur d'une lecture (liste des séances ou résultats d'une séance) ; `null` : pas de réponse HTTP. */
export function lireErreurResultat(erreur: ErreurRecue | null): SuiteErreur {
  if (erreur === null) return afficher(MESSAGE_ECHEC, 'REESSAYER', null)
  if (erreur.statut === 401) return { decision: 'CONNEXION' }
  if (erreur.statut === 403) return afficher(MESSAGE_NON_AUTORISE, 'AUCUNE', erreur)
  if (erreur.code === 'COURS_INTROUVABLE') return afficher(MESSAGE_COURS_INTROUVABLE, 'RETOUR_COURS', erreur)
  if (erreur.code === 'SEANCE_INTROUVABLE') return afficher(MESSAGE_SEANCE_INTROUVABLE, 'AUCUNE', erreur, true)
  if (erreur.code === 'SEANCE_NON_TERMINEE') return afficher(MESSAGE_SEANCE_NON_TERMINEE, 'REESSAYER', erreur)
  if (erreur.statut === 400) return afficher(MESSAGE_MAL_FORMEE, 'REESSAYER', erreur)
  if (erreur.statut >= 500) return afficher(MESSAGE_ECHEC, 'REESSAYER', erreur)
  // Autre 4xx sans code connu : `error` du back, sinon le texte du 500.
  return afficher(erreur.error ?? MESSAGE_ECHEC, 'REESSAYER', erreur)
}
