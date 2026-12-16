// Appels au back de la feature `resultat` (UC17) : historique des séances d'un cours et résultats d'une séance. Tout
// passe par `requete()` de shared/http, jamais par fetch directement. Lectures seules : aucun CSRF, rien n'est écrit.
// Les fonctions lèvent l'erreur de requete() (`ErreurHttp`, ou erreur de fetch si le serveur n'a pas répondu), ou une
// `Error` si la réponse est mal formée.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { ResultatsSeance, SeanceResumee } from '../domain/resultat.ts'
import { convertirResultats, convertirSeances } from './convertirResultat.ts'

/**
 * `GET /api/cours/{idCours}/sessions` : séances terminées du cours, de la plus récente à la plus ancienne, même si le
 * cours est archivé. `404` `COURS_INTROUVABLE`.
 */
export async function listerSeances(idCours: number, signal?: AbortSignal): Promise<SeanceResumee[]> {
  const { donnees } = await requete<unknown>(`/api/cours/${idCours}/sessions`, { signal })
  const seances = convertirSeances(donnees)
  if (seances === null) throw new Error('Liste des séances illisible')
  return seances
}

/**
 * `GET /api/sessions/{idSession}/resultats` : résultats par question et par participant, synthèse. `403` séance d'un
 * autre enseignant, `404` `SEANCE_INTROUVABLE`, `409` `SEANCE_NON_TERMINEE`.
 */
export async function lireResultats(idSession: number, signal?: AbortSignal): Promise<ResultatsSeance> {
  const { donnees } = await requete<unknown>(`/api/sessions/${idSession}/resultats`, { signal })
  const resultats = convertirResultats(donnees)
  if (resultats === null) throw new Error('Résultats de la séance illisibles')
  return resultats
}
