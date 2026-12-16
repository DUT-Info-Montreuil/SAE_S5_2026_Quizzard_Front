// Erreurs de l'écran E11 « Correction des réponses libres » (UC16, dossier de conception § 4.7.1 « Cas d'erreur » ; plan
// UC16, D9). Messages repris mot pour mot du dossier (fiche docs/uc/UC16) : ne pas les reformuler. Le message est choisi
// par `code` puis par statut, jamais par le `error` du back pour un code connu. Aucun texte de réponse ni pseudonyme
// dans un message.

export type OperationCorrection = 'LIRE' | 'TESTER' | 'ENREGISTRER'

export const MESSAGES_CORRECTION = {
  actionNonAutorisee: 'Action non autorisée.',
  valeursInvalides: 'Certaines valeurs sont invalides.',
  seanceIntrouvable: 'Cette séance n\'existe pas ou a été supprimée.',
  seanceNonTerminee: 'La correction se fait après la séance : clôturez-la d\'abord.',
  questionIntrouvable: 'Question introuvable.',
  questionNonLibre: 'Seules les réponses libres se corrigent.',
  groupeInconnu: 'Les réponses ont changé : rechargez la page.',
  motifInvalide: 'Motif invalide : 500 caractères au plus, syntaxe correcte.',
  correctionEchouee: 'La correction a échoué, réessayez.',
  // Absents du dossier : textes provisoires (plan UC16, Q4).
  lectureEchouee: 'Les réponses n\'ont pas pu être chargées, réessayez.',
  testEchoue: 'Le test du motif a échoué, réessayez.',
} as const

const MESSAGE_PAR_DEFAUT: Readonly<Record<OperationCorrection, string>> = {
  LIRE: MESSAGES_CORRECTION.lectureEchouee,
  TESTER: MESSAGES_CORRECTION.testEchoue,
  ENREGISTRER: MESSAGES_CORRECTION.correctionEchouee,
}

/** Erreur HTTP reçue du back (compatible avec `ErreurHttp` de shared/http, sans l'importer). */
export interface ErreurRecue {
  statut: number
  code?: string
  error: string | null
  request_id?: string | null
}

/** Bouton proposé avec le message : relire la page, ou retourner aux résultats. */
export type ActionErreurCorrection = 'RECHARGER' | 'REESSAYER' | 'RETOUR_RESULTATS' | 'AUCUNE'

export interface ErreurCorrection {
  message: string
  action: ActionErreurCorrection
  /** À transmettre à l'équipe pour un incident ; `null` hors réponse du back. */
  requestId: string | null
}

export type SuiteErreurCorrection = { decision: 'CONNEXION' } | { decision: 'AFFICHER', erreur: ErreurCorrection }

const afficher = (message: string, action: ActionErreurCorrection, erreur: ErreurRecue | null): SuiteErreurCorrection => ({
  decision: 'AFFICHER',
  erreur: { message, action, requestId: erreur?.request_id ?? null },
})

/**
 * Ce que l'écran fait d'un échec : retour à la connexion (401) ou un message. `null` : pas de réponse HTTP du serveur
 * (panne réseau, réponse mal formée) : message d'échec de l'opération, à réessayer.
 */
export function lireErreurCorrection(erreur: ErreurRecue | null, operation: OperationCorrection): SuiteErreurCorrection {
  const echec = MESSAGE_PAR_DEFAUT[operation]
  if (erreur === null) return afficher(echec, 'REESSAYER', null)
  if (erreur.statut === 401) return { decision: 'CONNEXION' }
  if (erreur.statut === 403) return afficher(MESSAGES_CORRECTION.actionNonAutorisee, 'RETOUR_RESULTATS', erreur)
  switch (erreur.code) {
    case 'SEANCE_INTROUVABLE': return afficher(MESSAGES_CORRECTION.seanceIntrouvable, 'RETOUR_RESULTATS', erreur)
    case 'SEANCE_NON_TERMINEE': return afficher(MESSAGES_CORRECTION.seanceNonTerminee, 'RETOUR_RESULTATS', erreur)
    case 'QUESTION_INTROUVABLE': return afficher(MESSAGES_CORRECTION.questionIntrouvable, 'RETOUR_RESULTATS', erreur)
    case 'QUESTION_NON_LIBRE': return afficher(MESSAGES_CORRECTION.questionNonLibre, 'RETOUR_RESULTATS', erreur)
    case 'GROUPE_INCONNU': return afficher(MESSAGES_CORRECTION.groupeInconnu, 'RECHARGER', erreur)
    case 'MOTIF_INVALIDE': return afficher(MESSAGES_CORRECTION.motifInvalide, 'AUCUNE', erreur)
    case 'REQUETE_INVALIDE': return afficher(MESSAGES_CORRECTION.valeursInvalides, 'AUCUNE', erreur)
    default:
  }
  // JSON illisible ou décision inconnue : le dossier ne lui donne pas de message propre, comme « valeurs invalides ».
  if (erreur.statut === 400) return afficher(MESSAGES_CORRECTION.valeursInvalides, 'AUCUNE', erreur)
  return afficher(echec, 'REESSAYER', erreur)
}
