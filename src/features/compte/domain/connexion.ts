// Connexion à E1 (UC1, dossier docs/uc/UC1-s-authentifier.md, tableau « Cas d'erreur »). Seul endroit où les
// messages d'échec de la connexion sont écrits.

/** Ce que le domaine lit d'une erreur HTTP, sans dépendre de `shared/http`. */
export interface RefusConnexion {
  statut: number
  /** Message du back ; `null` si le corps n'est pas au format du back. */
  error: string | null
}

/** E1-4, `401` : message de la maquette E1, générique, sans préciser le champ erroné. */
export const MESSAGE_IDENTIFIANTS_INCORRECTS =
  'Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez.'

// TODO(UC1): messages proposés par le dossier UC1 (points V4, plan UC1 Q1), à valider. Utilisés seulement quand le
// back ne donne pas de message (corps absent ou hors format) : sinon son `error` s'affiche.
export const MESSAGE_TENTATIVES_DEPASSEES = 'Trop de tentatives de connexion. Réessayez dans quelques minutes.'
export const MESSAGE_ANNUAIRE_INDISPONIBLE = 'L\'annuaire de l\'IUT ne répond pas. Réessayez plus tard.'
export const MESSAGE_ERREUR_SERVEUR = 'Une erreur est survenue. Réessayez dans un instant.'
export const MESSAGE_SERVEUR_INJOIGNABLE = 'Le serveur ne répond pas. Vérifiez votre connexion et réessayez.'

/** Identifiant envoyé : sans espaces autour (un espace copié avec l'identifiant ne doit pas faire échouer). */
export function identifiantNettoye(identifiant: string): string {
  return identifiant.trim()
}

/** E1-3 : « Se connecter » actif quand les deux champs sont remplis. Le mot de passe est pris tel quel. */
export function champsRemplis(identifiant: string, motDePasse: string): boolean {
  return identifiantNettoye(identifiant) !== '' && motDePasse !== ''
}

/**
 * Message affiché après un échec de la connexion.
 * @param refus `null` si le serveur n'a pas répondu (panne réseau).
 */
export function messageEchecConnexion(refus: RefusConnexion | null): string {
  if (refus === null) return MESSAGE_SERVEUR_INJOIGNABLE
  const { statut, error } = refus
  // Tout 401 de la connexion : message générique de la maquette, même si le back en donne un autre.
  if (statut === 401) return MESSAGE_IDENTIFIANTS_INCORRECTS
  if (error !== null && error.trim() !== '') return error
  if (statut === 429) return MESSAGE_TENTATIVES_DEPASSEES
  if (statut === 503) return MESSAGE_ANNUAIRE_INDISPONIBLE
  return MESSAGE_ERREUR_SERVEUR
}
