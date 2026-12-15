// Écran d'arrivée après la connexion (UC1 ; plan UC1, D2 et D3).
import type { Role } from '../features/compte/domain/profil.ts'

export const ROUTE_CONNEXION = '/connexion'
/** E2 « Mes cours », accueil de l'enseignant. */
export const ROUTE_ACCUEIL_ENSEIGNANT = '/cours'
// TODO(UC1): chemin de E12 (plan UC1, Q3). Valeur provisoire : proposition de l'équipe.
/** E12 « Administration », seul écran de l'administrateur. */
export const ROUTE_ADMINISTRATION = '/administration'

/** `/connexion?retour=…` : E1, puis `chemin` après la connexion. */
export function routeConnexion(chemin: string): string {
  return `${ROUTE_CONNEXION}?retour=${encodeURIComponent(chemin)}`
}

/**
 * `retour` s'il désigne un écran de l'application, sinon `null` : un lien piégé
 * (`/connexion?retour=https://…` ou `//autre-site`) ne doit pas emmener l'enseignant hors de l'application.
 */
export function retourInterne(valeur: unknown): string | null {
  if (typeof valeur !== 'string' || !valeur.startsWith('/')) return null
  // `//hote` et `/\hote` sont lus comme une autre origine par le navigateur.
  if (valeur.startsWith('//') || valeur.startsWith('/\\')) return null
  // Caractères de contrôle (tabulation, retour à la ligne) : retirés par le navigateur, ils masqueraient `//`.
  if ([...valeur].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f)) return null
  const chemin = valeur.split(/[?#]/, 1)[0]
  if (chemin === ROUTE_CONNEXION || chemin.startsWith(`${ROUTE_CONNEXION}/`)) return null
  return valeur
}

/** L'administrateur arrive toujours sur E12 ; l'enseignant sur l'écran demandé, sinon E2. */
export function ecranArrivee(role: Role, retour: unknown): string {
  if (role === 'ADMINISTRATEUR') return ROUTE_ADMINISTRATION
  return retourInterne(retour) ?? ROUTE_ACCUEIL_ENSEIGNANT
}
