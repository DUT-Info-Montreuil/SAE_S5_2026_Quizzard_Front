/** Rôle lu dans l'annuaire (UC1) : l'enseignant ouvre l'espace enseignant, l'administrateur l'écran E12 seulement. */
export type Role = 'ENSEIGNANT' | 'ADMINISTRATEUR'

/** Utilisateur connecté (`POST /api/auth/connexion`, `GET /api/auth/moi`). */
export interface Profil {
  idEnseignant: number
  nom: string
  prenom: string
  role: Role
}

const ROLES: readonly Role[] = ['ENSEIGNANT', 'ADMINISTRATEUR']

export function estRole(valeur: unknown): valeur is Role {
  return ROLES.includes(valeur as Role)
}

/** « A. Bossard » : initiale du prénom et nom (en-tête E2). */
export function nomAffiche({ prenom, nom }: Pick<Profil, 'nom' | 'prenom'>): string {
  const initiale = prenom.trim().charAt(0).toUpperCase()
  return initiale === '' ? nom : `${initiale}. ${nom}`
}
