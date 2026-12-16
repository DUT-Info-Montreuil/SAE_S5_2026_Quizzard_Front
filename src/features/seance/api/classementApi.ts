// Appel au back pour l'UC12 « Consulter le classement » côté étudiant (dossier UC12, partie 5.1.9).
// Tout passe par requete() de shared/http, jamais par fetch directement.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { RangConnu } from '../domain/question.ts'
import { convertirMonRang } from './messagesSeance.ts'

/**
 * `GET /api/public/sessions/{codeAcces}/classement/moi` : rang de la dernière question close, relu au chargement
 * de E9 et après chaque reconnexion STOMP (le broker ne rejoue pas les messages manqués). Le participant est reconnu
 * par l'en-tête X-Jeton-Participant. Lève l'erreur de `requete()` (`ErreurHttp` : 401 JETON_INVALIDE, 404
 * SESSION_INTROUVABLE, 500 ; ou panne réseau), ou une `Error` si le corps est mal formé.
 */
export async function lireMonRang(
  codeAcces: string,
  jetonParticipant: string,
  signal?: AbortSignal,
): Promise<RangConnu> {
  const { donnees } = await requete<unknown>(
    `/api/public/sessions/${encodeURIComponent(codeAcces)}/classement/moi`,
    { jetonParticipant, signal },
  )
  const rang = convertirMonRang(donnees)
  if (rang === null) throw new Error('Rang mal formé.')
  return rang
}
