// Appels au back pour le contenu d'une question, UC4 « Choisir le type de question » (plan UC4, B2 ; docs/API.md du back,
// § 3.3). Tout passe par requete() ou requeteBinaire() de shared/http, jamais par fetch directement. Les réponses sont
// converties par convertirContenu.ts, seul endroit qui lit leur forme.
// Les fonctions lèvent l'erreur de requete() (ErreurHttp, ou erreur de fetch si le serveur n'a pas répondu), ou une
// `Error` si la réponse est mal formée ; quiz/domain/erreursContenu.ts en fait un message.

import { requete, requeteBinaire } from '../../../shared/http/clientHttp.ts'
import type { ContenuEnregistre, CorpsContenu, ImageTeleversee, ModeMotif } from '../domain/contenuQuestion.ts'
import { convertirContenuQuestion, convertirImageTeleversee, convertirResultatTest } from './convertirContenu.ts'

const cheminContenu = (idQuestion: number) => `/api/questions/${idQuestion}/contenu`

async function lire<T>(
  chemin: string,
  options: Parameters<typeof requete>[1],
  convertir: (valeur: unknown) => T | null,
): Promise<T> {
  const { donnees } = await requete<unknown>(chemin, options)
  const resultat = convertir(donnees)
  if (resultat === null) throw new Error(`Réponse mal formée : ${chemin}`)
  return resultat
}

/** `GET /api/questions/{idQuestion}/contenu` : contenu actuel, pour remplir l'éditeur (bonnes réponses comprises). */
export function lireContenu(idQuestion: number, signal?: AbortSignal): Promise<ContenuEnregistre> {
  return lire(cheminContenu(idQuestion), { signal }, convertirContenuQuestion)
}

/** `PUT /api/questions/{idQuestion}/contenu` : tout le contenu remplace le précédent (tout ou rien, idempotent). */
export function enregistrerContenu(
  idQuestion: number,
  corps: CorpsContenu,
  signal?: AbortSignal,
): Promise<ContenuEnregistre> {
  return lire(cheminContenu(idQuestion), { methode: 'PUT', corps, signal }, convertirContenuQuestion)
}

/** `POST /api/images` (`multipart/form-data`, champ `fichier`) : image orpheline jusqu'à l'enregistrement du contenu. */
export function televerserImage(fichier: File, signal?: AbortSignal): Promise<ImageTeleversee> {
  const formulaire = new FormData()
  formulaire.append('fichier', fichier)
  return lire('/api/images', { methode: 'POST', corps: formulaire, signal }, convertirImageTeleversee)
}

/** `GET /api/images/{idImage}` : octets de l'image, pour l'aperçu (propriétaire seulement, cookie de session). */
export function lireImage(idImage: number, signal?: AbortSignal): Promise<ArrayBuffer> {
  return requeteBinaire(`/api/images/${idImage}`, { signal })
}

export interface DemandeTestMotif {
  motif: string
  modeMotif: ModeMotif
  exemple: string
}

/** `POST /api/motifs/test` : « test d'un exemple » de l'élément 13, sans écriture ; `true` si le motif correspond. */
export function testerMotif(demande: DemandeTestMotif, signal?: AbortSignal): Promise<boolean> {
  return lire('/api/motifs/test', { methode: 'POST', corps: demande, signal }, convertirResultatTest)
}
