import { useApercuImage } from '../application/useApercuImage.ts'
import type { ImageSegment } from '../domain/resultat.ts'

/**
 * Vignette de l'image d'une proposition dans la répartition d'un QCM (E10, QUIZZARD-147). La place est réservée aux
 * proportions de l'image pendant sa lecture ; illisible, la case reste vide et la lettre de la proposition suffit.
 */
export function ImageProposition({ image, alt }: { image: ImageSegment, alt: string }) {
  const url = useApercuImage(image.idImage)
  return (
    <span className="repartition-image" style={{ aspectRatio: `${image.largeur} / ${image.hauteur}` }}>
      {url !== null && <img src={url} alt={alt} />}
    </span>
  )
}
