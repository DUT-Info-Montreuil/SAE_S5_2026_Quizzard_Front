// Jeton de participant de l'étudiant, conservé par `codeAcces` (docs/ARCHITECTURE.md §5) pour survivre à un rechargement
// et à la fermeture de l'onglet (QUIZZARD-80), 24 h au plus. Écrit par E7 « Rejoindre » (UC8, UC15), lu par la garde de
// la route de E8 et E9.

import { ecrire, effacer, effacerExpires, lire } from './stockageParticipant.ts'

const cle = (codeAcces: string) => `jeton.${codeAcces}`

/** Jeton conservé pour ce code d'accès, ou `null` (absent, expiré, ou stockage indisponible). */
export function lireJeton(codeAcces: string): string | null {
  const jeton = lire(cle(codeAcces))
  return typeof jeton === 'string' ? jeton : null
}

/** Garde le jeton reçu à l'entrée dans le quiz (UC8, D2) ; `false` si le stockage est indisponible ou plein. */
export function enregistrerJeton(codeAcces: string, jeton: string): boolean {
  effacerExpires()
  return ecrire(cle(codeAcces), jeton)
}

/** Supprime le jeton : session expirée (`JETON_INVALIDE`) ou séance close. */
export const supprimerJeton = (codeAcces: string): void => effacer(cle(codeAcces))
