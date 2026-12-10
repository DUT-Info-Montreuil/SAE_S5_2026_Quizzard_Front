// Appels au back de la feature `classement` : classement projeté d'une séance (E6) et liste des classements de
// l'enseignant (dialogue de E3). Tout passe par `requete()` de shared/http, jamais par fetch directement.
// Les fonctions lèvent l'erreur de requete() (`ErreurHttp`, ou erreur de fetch si le serveur n'a pas répondu), ou une
// `Error` si la réponse est mal formée.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { ClassementAffiche, ClassementListe } from '../domain/classement.ts'
import {
  convertirClassementSeance, convertirCodeAcces, convertirListeClassements,
} from './convertirClassement.ts'

/**
 * `GET /api/sessions/{idSession}/classement` : classement projeté, calculé à la dernière question close, jamais
 * stocké. `403` séance d'un autre enseignant, `404` `SEANCE_INTROUVABLE`.
 */
export async function lireClassementSeance(idSession: number, signal?: AbortSignal): Promise<ClassementAffiche> {
  const { donnees } = await requete<unknown>(`/api/sessions/${idSession}/classement`, { signal })
  const classement = convertirClassementSeance(donnees)
  if (classement === null) throw new Error('Classement de la séance illisible')
  return classement
}

/**
 * `codeAcces` de la séance, dans `GET /api/sessions/{idSession}` (déjà lu par E5) : il donne les destinations STOMP.
 * Relu ici plutôt qu'importé de `seance`, une feature n'importe pas l'autre (CLAUDE.md, règle 1).
 */
export async function lireCodeAcces(idSession: number, signal?: AbortSignal): Promise<string> {
  const { donnees } = await requete<unknown>(`/api/sessions/${idSession}`, { signal })
  const code = convertirCodeAcces(donnees)
  if (code === null) throw new Error('Code d\'accès de la séance illisible')
  return code
}

/** `GET /api/classements` : classements de l'enseignant connecté (UC10 ; l'UC11 s'en sert pour le dialogue de E3). */
export async function listerClassements(signal?: AbortSignal): Promise<ClassementListe[]> {
  const { donnees } = await requete<unknown>('/api/classements', { signal })
  const liste = convertirListeClassements(donnees)
  if (liste === null) throw new Error('Liste des classements illisible')
  return liste
}
