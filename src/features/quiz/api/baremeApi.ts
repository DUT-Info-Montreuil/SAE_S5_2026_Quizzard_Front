// Appels au back pour le barème et la durée d'une question, UC13 « Paramétrer le barème d'une question » (plan UC13, B2 ;
// docs/API.md du back, § 3.3). Tout passe par requete() de shared/http, jamais par fetch directement. La réponse est
// convertie par convertirBareme.ts, seul endroit qui lit sa forme.
// Les fonctions lèvent l'erreur de requete() (ErreurHttp, ou erreur de fetch si le serveur n'a pas répondu), ou une
// `Error` si la réponse est mal formée ; quiz/domain/erreursContenu.ts en fait un message.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { BaremeEnregistre, CorpsBareme } from '../domain/bareme.ts'
import { convertirBareme } from './convertirBareme.ts'

const cheminBareme = (idQuestion: number) => `/api/questions/${idQuestion}/bareme`

async function lire(chemin: string, options: Parameters<typeof requete>[1]): Promise<BaremeEnregistre> {
  const { donnees } = await requete<unknown>(chemin, options)
  const resultat = convertirBareme(donnees)
  if (resultat === null) throw new Error(`Réponse mal formée : ${chemin}`)
  return resultat
}

/** `GET /api/questions/{idQuestion}/bareme` : barème et durée actuels (`modifiable: false` pendant une séance du quiz). */
export function lireBareme(idQuestion: number, signal?: AbortSignal): Promise<BaremeEnregistre> {
  return lire(cheminBareme(idQuestion), { signal })
}

/** `PUT /api/questions/{idQuestion}/bareme` : les quatre valeurs ensemble (tout ou rien, idempotent). */
export function enregistrerBareme(idQuestion: number, corps: CorpsBareme, signal?: AbortSignal): Promise<BaremeEnregistre> {
  return lire(cheminBareme(idQuestion), { methode: 'PUT', corps, signal })
}
