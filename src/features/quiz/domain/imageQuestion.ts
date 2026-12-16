// Image d'une question (E3, élément 18 ; UC4). Domaine pur : contrôles faits avant l'envoi, pour éviter un appel inutile
// (le serveur contrôle à son tour le type réel et la taille, et fait foi).

/** Types d'image acceptés et taille maximale (élément 18, maquette : « PNG, JPEG ou WebP · 2 Mo maximum »). */
export const TYPES_IMAGE = ['image/png', 'image/jpeg', 'image/webp'] as const
export const TAILLE_IMAGE_MAX = 2 * 1024 * 1024

export type RefusImage = 'TYPE' | 'TAILLE'

/** Refus d'un fichier choisi, ou `null` s'il peut être envoyé. Le type est contrôlé avant la taille. */
export function refusImage(fichier: { type: string, size: number }): RefusImage | null {
  if (!(TYPES_IMAGE as readonly string[]).includes(fichier.type)) return 'TYPE'
  return fichier.size > TAILLE_IMAGE_MAX ? 'TAILLE' : null
}

export function imageAcceptee(fichier: { type: string, size: number }): boolean {
  return refusImage(fichier) === null
}

/**
 * Type d'une image d'après ses premiers octets (signature PNG, JPEG ou WebP) ; `null` sinon. Sert à fabriquer l'URL
 * d'aperçu d'une image déjà enregistrée : le back ne donne pas son type à la lecture.
 */
export function typeImageDepuisOctets(octets: Uint8Array): (typeof TYPES_IMAGE)[number] | null {
  const egal = (debut: number, signature: readonly number[]) =>
    octets.length >= debut + signature.length && signature.every((valeur, i) => octets[debut + i] === valeur)
  if (egal(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (egal(0, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  // WebP : « RIFF », 4 octets de taille, « WEBP ».
  if (egal(0, [0x52, 0x49, 0x46, 0x46]) && egal(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp'
  return null
}
