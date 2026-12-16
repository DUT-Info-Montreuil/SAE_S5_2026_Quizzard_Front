// Erreurs de lecture du classement projeté E6 (plan UC11, §4 et D12). Messages : ceux du back
// (docs/API.md du back, §3.4 et §3.6), repris tels quels. La liste des classements du dialogue de E3 relève de la
// feature `cours` (`cours/domain/erreursEditeur.ts`) : une feature n'importe pas l'autre.

/** Message du back pour une séance inconnue ou supprimée (`SEANCE_INTROUVABLE`). */
export const MESSAGE_SEANCE_INTROUVABLE = 'Cette séance n\'existe pas ou a été supprimée.'
/** Message du back pour une séance d'un autre enseignant (403). */
export const MESSAGE_ACTION_NON_AUTORISEE = 'Action non autorisée.'

/** Erreur HTTP reçue du back (compatible avec `ErreurHttp` de shared/http, sans l'importer). */
export interface ErreurLecture {
  statut: number
  error: string | null
  request_id?: string | null
}

/** Que faire d'une lecture du classement d'une séance en échec. */
export type DecisionLecture =
  /** 401 : retour à l'écran de connexion. */
  | { decision: 'CONNEXION' }
  /** 4xx (403, 404…) : rien à afficher, plus rien à relire. */
  | { decision: 'REFUS', message: string, requestId: string | null }
  /** 5xx ou pas de réponse : bandeau « Connexion perdue », la relecture continue. */
  | { decision: 'RELIRE' }

/** Lecture de `GET /api/sessions/{idSession}/classement` en échec (`null` : pas de réponse HTTP). */
export function lireErreurClassement(erreur: ErreurLecture | null): DecisionLecture {
  if (erreur === null || erreur.statut >= 500) return { decision: 'RELIRE' }
  if (erreur.statut === 401) return { decision: 'CONNEXION' }
  const repli = erreur.statut === 403 ? MESSAGE_ACTION_NON_AUTORISEE : MESSAGE_SEANCE_INTROUVABLE
  return { decision: 'REFUS', message: erreur.error ?? repli, requestId: erreur.request_id ?? null }
}
