import { useState } from 'react'
import type { DimensionsImage } from '../domain/question.ts'

interface ImageSeanceProps {
  /** Adresse du fichier sur la route publique de la séance (`adresseImage` des hooks). */
  adresse: string
  dimensions: DimensionsImage
  alt: string
  className?: string
}

/**
 * Image de la séance (QUIZZARD-148) : la place est réservée aux proportions reçues, pour que l'écran ne saute pas au
 * chargement. Le serveur ne sert l'image que pour la question courante d'une séance en cours (sinon `404`) : en cas
 * d'échec, l'image est masquée et le texte de la réponse reste.
 */
export function ImageSeance({ adresse, dimensions, alt, className }: ImageSeanceProps) {
  // Adresse en échec : une autre adresse (question suivante) est retentée.
  const [echec, setEchec] = useState<string | null>(null)
  if (echec === adresse) return null
  return (
    <span
      className={className === undefined ? 'image-seance' : `image-seance ${className}`}
      style={{ aspectRatio: `${dimensions.largeur} / ${dimensions.hauteur}` }}
    >
      <img src={adresse} alt={alt} onError={() => setEchec(adresse)} />
    </span>
  )
}
