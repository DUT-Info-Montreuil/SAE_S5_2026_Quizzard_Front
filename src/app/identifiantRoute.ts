/** Identifiant d'une adresse : entier strictement positif, sans signe ni décimale ; sinon `null` (aucun appel au back). */
export const identifiantValide = (texte: string | null): number | null =>
  texte !== null && /^[1-9]\d*$/.test(texte) && Number.isSafeInteger(Number(texte)) ? Number(texte) : null
