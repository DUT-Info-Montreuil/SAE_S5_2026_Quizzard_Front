// Appels au back pour la correction des réponses libres, UC16 (plan UC16, B2 ; docs/API.md du back, § 3.7). Tout passe par
// `requete()` de shared/http, jamais par fetch directement : le jeton CSRF part sur `POST` et `PUT`. Les réponses sont
// converties par convertirCorrection.ts, seul endroit qui lit leur forme.
// Les fonctions lèvent l'erreur de requete() (`ErreurHttp`, ou erreur de fetch si le serveur n'a pas répondu), ou une
// `Error` si la réponse est mal formée ; resultat/domain/erreursCorrection.ts en fait un message. Les textes des réponses
// ne figurent dans aucun message d'erreur.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { DecisionEnvoyee, EffetCorrection, ModeMotif, ReponsesLibres } from '../domain/correction.ts'
import { convertirEffet, convertirGroupesAcceptes, convertirReponsesLibres } from './convertirCorrection.ts'

const chemin = (idSession: number, idQuestion: number) => `/api/sessions/${idSession}/questions/${idQuestion}`

/**
 * `GET .../reponses-libres` : énoncé, motifs et groupes de réponses identiques avec leur statut. `403` séance d'un autre
 * enseignant, `404` `SEANCE_INTROUVABLE` ou `QUESTION_INTROUVABLE`, `409` `SEANCE_NON_TERMINEE`, `422` `QUESTION_NON_LIBRE`.
 */
export async function lireReponsesLibres(idSession: number, idQuestion: number, signal?: AbortSignal): Promise<ReponsesLibres> {
  const { donnees } = await requete<unknown>(`${chemin(idSession, idQuestion)}/reponses-libres`, { signal })
  const reponses = convertirReponsesLibres(donnees)
  if (reponses === null) throw new Error('Réponses libres illisibles')
  return reponses
}

/**
 * `POST .../motifs/test` : applique le motif aux seuls groupes `A_EXAMINER`, sans écrire ni ajouter le motif à la
 * question ; renvoie les `texteNormalise` des groupes qu'il accepte. `422` `MOTIF_INVALIDE`.
 */
export async function testerMotifCorrection(
  idSession: number,
  idQuestion: number,
  motif: { motif: string, mode: ModeMotif },
  signal?: AbortSignal,
): Promise<string[]> {
  const { donnees } = await requete<unknown>(`${chemin(idSession, idQuestion)}/motifs/test`, { methode: 'POST', corps: motif, signal })
  const acceptes = convertirGroupesAcceptes(donnees)
  if (acceptes === null) throw new Error('Résultat du test illisible')
  return acceptes
}

/**
 * `PUT .../corrections` : « Enregistrer et recalculer ». 1 à 300 décisions, une par groupe, enregistrées tout ou rien ;
 * renvoie l'effet sur les scores. `422` `GROUPE_INCONNU` si les réponses ont changé.
 */
export async function enregistrerCorrections(
  idSession: number,
  idQuestion: number,
  decisions: readonly DecisionEnvoyee[],
  signal?: AbortSignal,
): Promise<EffetCorrection> {
  const { donnees } = await requete<unknown>(`${chemin(idSession, idQuestion)}/corrections`, {
    methode: 'PUT',
    corps: { decisions },
    signal,
  })
  const effet = convertirEffet(donnees)
  if (effet === null) throw new Error('Effet de la correction illisible')
  return effet
}
