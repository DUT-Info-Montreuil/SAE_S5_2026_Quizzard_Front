// Stockage de l'étudiant sur son appareil (QUIZZARD-80) : `localStorage`, pour reprendre le quiz après avoir fermé
// l'onglet ou le navigateur. Chaque valeur expire seule après `DUREE_CONSERVATION_MS` : la séance peut se terminer
// onglet fermé, sans que l'appareil le sache. Stockage indisponible ou plein : rien ne plante, rien n'est gardé.

const PREFIXE = 'quizzard.'

/** Bien plus long qu'une séance, assez court pour ne pas garder un pseudonyme sur l'appareil. */
export const DUREE_CONSERVATION_MS = 24 * 60 * 60 * 1000

/** Garde `valeur` sous `quizzard.<cle>` ; `false` si le stockage est indisponible ou plein. */
export function ecrire(cle: string, valeur: unknown): boolean {
  try {
    localStorage.setItem(PREFIXE + cle, JSON.stringify({ valeur, expireLe: Date.now() + DUREE_CONSERVATION_MS }))
    return true
  } catch {
    return false
  }
}

/** Valeur gardée ; `null` si elle est absente, illisible ou expirée (elle est alors effacée). */
export function lire(cle: string): unknown {
  try {
    const texte = localStorage.getItem(PREFIXE + cle)
    if (texte === null) return null
    const garde = lireGarde(texte)
    if (garde !== null && garde.expireLe > Date.now()) return garde.valeur
    localStorage.removeItem(PREFIXE + cle)
  } catch {
    // Stockage indisponible.
  }
  return null
}

function lireGarde(texte: string): { valeur: unknown, expireLe: number } | null {
  try {
    const v = JSON.parse(texte) as { valeur?: unknown, expireLe?: unknown } | null
    return typeof v?.expireLe === 'number' ? { valeur: v.valeur, expireLe: v.expireLe } : null
  } catch {
    return null
  }
}

export function effacer(cle: string): void {
  try {
    localStorage.removeItem(PREFIXE + cle)
  } catch {
    // Stockage indisponible : rien à supprimer.
  }
}

/** Efface ce qui reste d'anciennes séances jamais rouvertes. */
export function effacerExpires(): void {
  try {
    for (const cle of Object.keys(localStorage)) {
      if (cle.startsWith(PREFIXE)) lire(cle.slice(PREFIXE.length))
    }
  } catch {
    // Stockage indisponible : rien à supprimer.
  }
}
