import { useEffect, useRef, useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'

interface BoutonAgrandirProps {
  adresse: string
  alt: string
  /** Vrai : le bouton couvre toute l'image, un tap n'importe où l'agrandit (image de la question). */
  surImage?: boolean
}

/**
 * Ouvre une image de la question en plein écran (QUIZZARD-189), dans un `<dialog>` modal natif : un tap n'importe où ou
 * Échap revient à la question. À placer à côté de la carte de réponse et non dedans : toucher la carte choisit la
 * réponse, toucher ce bouton non.
 */
export function BoutonAgrandir({ adresse, alt, surImage = false }: BoutonAgrandirProps) {
  const [ouvert, setOuvert] = useState(false)
  const dialogue = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (ouvert) dialogue.current?.showModal()
  }, [ouvert])

  return (
    <>
      <button
        type="button"
        className={surImage ? 'bouton-agrandir bouton-agrandir-sur-image' : 'bouton-agrandir'}
        aria-label={LIBELLES_IMAGES.agrandir(alt)}
        onClick={() => setOuvert(true)}
      >
        <span className="bouton-agrandir-icone"><Icone nom="agrandir" taille={18} /></span>
      </button>
      {ouvert && (
        <dialog
          ref={dialogue}
          className="image-agrandie"
          aria-label={alt}
          onClick={() => dialogue.current?.close()}
          onClose={() => setOuvert(false)}
        >
          <img src={adresse} alt={alt} />
          <button type="button" className="image-agrandie-fermer" aria-label={LIBELLES_IMAGES.fermer}>
            <Icone nom="croix" taille={24} />
          </button>
        </dialog>
      )}
    </>
  )
}
