// Textes alternatifs des images de la séance (QUIZZARD-148), sur E8 et sur l'écran projeté E5.
// TODO(QUIZZARD-148): textes absents de la spec et des messages du back (aucun texte alternatif fourni). Valeurs
// provisoires, à valider.
export const LIBELLES_IMAGES = {
  question: 'Image de la question',
  proposition: (lettre: string) => `Image de la réponse ${lettre}`,
  element: (numero: number, cote: 'gauche' | 'droite') => `Image de l'élément ${numero} à ${cote}`,
  // Image en plein écran (QUIZZARD-189)
  agrandir: (image: string) => `Agrandir : ${image}`,
  fermer: 'Fermer l\'image',
} as const
