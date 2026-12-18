// Messages d'erreur de E12 (UC20). Le cahier des charges (§3.5.2) et le back ne donnent encore aucun message ni code
// d'erreur pour l'administration : tous les textes ci-dessous sont provisoires (plan UC20, Q3). Ils ne citent jamais le
// nom d'un contenu ni d'un enseignant (journaux, console).

import type { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'

// TODO(UC20): messages absents du cahier et du back (plan UC20, Q3). Valeurs provisoires.
export const MESSAGES_ADMINISTRATION = {
  contenus: 'Impossible de charger les contenus, réessayez.',
  orphelins: 'Impossible de charger les fichiers orphelins, réessayez.',
  pasDeReponse: 'Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.',
  nonAutorise: 'Cette action est réservée à l\'administrateur.',
  introuvable: 'Ce contenu n\'existe plus : la liste a été mise à jour.',
  echecSuppression: 'La suppression a échoué, réessayez.',
}

/** Erreur lue d'une suppression, affichée dans la fenêtre de confirmation. */
export interface ErreurSuppression {
  /** 401 : retour à l'écran de connexion. */
  sessionExpiree: boolean
  /** 404 : le contenu a déjà disparu ; la fenêtre se ferme et les listes sont relues. */
  introuvable: boolean
  message: string
  requestId: string | null
}

/**
 * Erreur de `DELETE` → message. `erreur` vaut `null` quand le serveur n'a pas répondu (panne réseau) : rien ne dit
 * alors si la suppression a eu lieu, les listes seront relues. Un `409` ou un `422` affiche le message du back (en
 * français, sans donnée personnelle), faute de message dans le cahier.
 */
export function lireErreurSuppression(erreur: ErreurHttp | null): ErreurSuppression {
  const base = { sessionExpiree: false, introuvable: false, requestId: erreur?.request_id ?? null }
  if (erreur === null) return { ...base, message: MESSAGES_ADMINISTRATION.pasDeReponse }
  switch (erreur.statut) {
    case 401:
      return { ...base, sessionExpiree: true, message: '' }
    case 403:
      return { ...base, message: MESSAGES_ADMINISTRATION.nonAutorise }
    case 404:
      return { ...base, introuvable: true, message: MESSAGES_ADMINISTRATION.introuvable }
    default:
      return {
        ...base,
        message: (erreur.statut < 500 && erreur.error) || MESSAGES_ADMINISTRATION.echecSuppression,
      }
  }
}
