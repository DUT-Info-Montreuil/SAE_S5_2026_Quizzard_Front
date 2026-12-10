// Images de la séance (QUIZZARD-148, ticket back 146, docs/API.md du back §3.5) : dimensions lues dans les messages,
// fichiers servis par des routes publiques. Une balise `<img>` ne peut pas envoyer d'en-tête : pas de jeton, le code
// d'accès suffit ; l'écran projeté n'a pas de jeton non plus.

import { urlApi } from '../../../shared/config/config.ts'
import type { DimensionsImage } from '../domain/question.ts'

/** Image demandée : celle de la question, d'une proposition, ou d'un élément à relier (par son `id` reçu). */
export type CibleImageSeance =
  | { genre: 'QUESTION' }
  | { genre: 'PROPOSITION', idProposition: number }
  | { genre: 'ELEMENT', cote: 'gauche' | 'droite', id: number }

/**
 * Adresse du fichier : `GET /api/public/sessions/{codeAcces}/questions/{idQuestion}/image`,
 * `…/propositions/{idProposition}/image`, `…/elements-gauche/{id}/image`, `…/elements-droite/{id}/image`.
 * Servie seulement pour la question de la position courante d'une séance en cours, sinon `404` : l'écran masque
 * l'image en cas d'échec.
 */
export function adresseImageSeance(codeAcces: string, idQuestion: number, cible: CibleImageSeance): string {
  const question = `${urlApi}/api/public/sessions/${encodeURIComponent(codeAcces)}/questions/${idQuestion}`
  switch (cible.genre) {
    case 'QUESTION':
      return `${question}/image`
    case 'PROPOSITION':
      return `${question}/propositions/${cible.idProposition}/image`
    case 'ELEMENT':
      return `${question}/elements-${cible.cote}/${cible.id}/image`
  }
}

/**
 * Dimensions `{largeur, hauteur}` d'une image ; `null` si le champ est absent (pas d'image), `undefined` s'il est mal
 * formé (le message entier l'est alors).
 */
export function lireDimensionsImage(valeur: unknown): DimensionsImage | null | undefined {
  if (valeur === undefined || valeur === null) return null
  if (typeof valeur !== 'object') return undefined
  const { largeur, hauteur } = valeur as Record<string, unknown>
  const entierPositif = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0
  return entierPositif(largeur) && entierPositif(hauteur) ? { largeur, hauteur } : undefined
}

/** `{image}` à étaler dans un objet lu, ou rien sans image. */
export const avecImage = (image: DimensionsImage | null) => image === null ? {} : { image }
