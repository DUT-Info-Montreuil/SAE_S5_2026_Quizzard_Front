// Aperçu d'une image lue en binaire (QUIZZARD-147) : URL d'objet créée à la lecture, libérée au changement d'image et au
// démontage. Une image illisible ou absente donne `null` : l'écran garde le texte de la réponse.

import { useEffect, useState } from 'react'
import { lireImage } from '../api/imageApi.ts'

export interface OptionsApercuImage {
  lire?: typeof lireImage
  creerUrl?: (blob: Blob) => string
  libererUrl?: (url: string) => void
}

/** URL d'objet de l'image `idImage`, ou `null` tant qu'elle n'est pas lue (ou si elle ne peut pas l'être). */
export function useApercuImage(idImage: number, options: OptionsApercuImage = {}): string | null {
  const {
    lire = lireImage,
    // Fonctions fléchées : `URL.createObjectURL` appelée sans son objet lèverait « Illegal invocation ».
    creerUrl = (blob: Blob) => URL.createObjectURL(blob),
    libererUrl = (url: string) => URL.revokeObjectURL(url),
  } = options
  const [apercu, setApercu] = useState<{ idImage: number, url: string } | null>(null)

  useEffect(() => {
    const controleur = new AbortController()
    let creee: string | null = null
    lire(idImage, controleur.signal).then(
      (octets) => {
        if (controleur.signal.aborted) return
        creee = creerUrl(new Blob([octets]))
        setApercu({ idImage, url: creee })
      },
      () => undefined,
    )
    return () => {
      controleur.abort()
      if (creee !== null) libererUrl(creee)
    }
    // Les fonctions injectées sont lues au premier rendu seulement (tests).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idImage])

  return apercu?.idImage === idImage ? apercu.url : null
}
