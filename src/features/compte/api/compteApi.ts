// Connexion, profil et déconnexion (docs/API.md du back, §3.1 ; dossier docs/uc/UC1-s-authentifier.md).
// TODO(UC1): routes documentées, pas encore écrites côté back (QUIZZARD-198).
// Le mot de passe n'est jamais écrit dans la console ni dans un message d'erreur.

import { requete } from '../../../shared/http/clientHttp.ts'
import { jetonCsrf, oublierJetonCsrf } from '../../../shared/http/csrf.ts'
import { estRole } from '../domain/profil.ts'
import type { Profil } from '../domain/profil.ts'

/** Le serveur a répondu `200`, mais le profil n'a pas la forme attendue (à distinguer d'une panne réseau). */
export class ProfilIllisible extends Error {
  constructor() {
    super('Profil illisible')
    this.name = 'ProfilIllisible'
  }
}

/** Profil `{idEnseignant, nom, prenom, role}` du back ; `ProfilIllisible` si un champ manque ou si le rôle est inconnu. */
export function convertirProfil(corps: unknown): Profil {
  const { idEnseignant, nom, prenom, role } = (corps ?? {}) as Record<string, unknown>
  if (
    typeof idEnseignant !== 'number' || typeof nom !== 'string' || typeof prenom !== 'string' || !estRole(role)
  ) {
    throw new ProfilIllisible()
  }
  return { idEnseignant, nom, prenom, role }
}

export async function lireProfil(signal?: AbortSignal): Promise<Profil> {
  const { donnees } = await requete<unknown>('/api/auth/moi', { signal })
  return convertirProfil(donnees)
}

/** E1-3 : `401` si l'identifiant, le mot de passe ou le rôle est refusé (message générique). */
export async function connecter(identifiant: string, motDePasse: string): Promise<Profil> {
  const { donnees } = await requete<unknown>('/api/auth/connexion', {
    methode: 'POST',
    corps: { identifiant, motDePasse },
  })
  // Spring crée un nouveau jeton CSRF avec la session : le suivant sera redemandé au premier besoin.
  oublierJetonCsrf()
  return convertirProfil(donnees)
}

export async function deconnecter(): Promise<void> {
  await requete<unknown>('/api/auth/deconnexion', { methode: 'POST' })
  // Le jeton CSRF suit la session : on en redemande un.
  oublierJetonCsrf()
  await jetonCsrf()
}
