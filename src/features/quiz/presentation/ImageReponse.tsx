import { useRef } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import type { ApercuImage } from '../application/etatContenus.ts'
import type { ImageQuestion } from '../domain/contenuQuestion.ts'
import { TYPES_IMAGE } from '../domain/imageQuestion.ts'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

interface ImageReponseProps {
  /** « proposition A », « réponse 2 à gauche » : nom de la réponse dans les libellés lus. */
  reponse: string
  image: ImageQuestion | null
  /** Aperçu de l'image (URL d'objet) ; absent tant qu'il n'est pas lu. */
  apercu?: ApercuImage
  desactive: boolean
  onChoisir(fichier: File): void
  onRetirer(): void
}

/**
 * Image d'une réponse dans le panneau de E3 (QUIZZARD-147) : sans image, un bouton qui ouvre le choix du fichier
 * (PNG, JPEG ou WebP, 2 Mo, contrôlés comme l'image de la question) ; avec, une vignette et un bouton pour la retirer.
 */
export function ImageReponse({ reponse, image, apercu, desactive, onChoisir, onRetirer }: ImageReponseProps) {
  const fichier = useRef<HTMLInputElement>(null)
  if (image !== null) {
    return (
      <span className="image-reponse">
        {apercu !== undefined && 'url' in apercu
          ? <img className="image-reponse-vignette" src={apercu.url} alt={L.imageReponse(reponse)} />
          : <Icone nom="image" taille={20} className="image-reponse-vignette" />}
        {!desactive && (
          <button type="button" className="bouton-icone" aria-label={L.retirerImageReponse(reponse)} onClick={onRetirer}>
            <Icone nom="croix" taille={12} />
          </button>
        )}
      </span>
    )
  }
  return (
    <>
      <input
        ref={fichier}
        type="file"
        className="visuellement-cache"
        tabIndex={-1}
        accept={TYPES_IMAGE.join(',')}
        aria-hidden="true"
        onChange={(e) => {
          const choisi = e.target.files?.[0]
          if (choisi) onChoisir(choisi)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className="bouton-icone"
        aria-label={L.ajouterImageReponse(reponse)}
        title={L.formatsImage}
        disabled={desactive}
        onClick={() => fichier.current?.click()}
      >
        <Icone nom="image" taille={16} />
      </button>
    </>
  )
}
