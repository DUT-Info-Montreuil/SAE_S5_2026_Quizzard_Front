// Image d'une proposition de QCM dans les résultats (QUIZZARD-147). Tout passe par shared/http.

import { requeteBinaire } from '../../../shared/http/clientHttp.ts'

/**
 * `GET /api/images/{idImage}` (route enseignant, cookie de session) : octets de l'image. Comme dans l'éditeur (plan UC4,
 * D8), jamais de `<img src>` direct vers l'API : l'image s'affiche par une URL d'objet.
 */
export function lireImage(idImage: number, signal?: AbortSignal): Promise<ArrayBuffer> {
  return requeteBinaire(`/api/images/${idImage}`, { signal })
}
