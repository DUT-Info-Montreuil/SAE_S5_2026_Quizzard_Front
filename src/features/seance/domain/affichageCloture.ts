// Ce que E5 affiche une fois la question close (UC14, QUIZZARD-178) : seulement les écrans choisis par l'enseignant dans
// « Après la question », dans leur ordre. Domaine pur.
//
// Le serveur envoie chaque écran à son heure (`…/ecran`). « Bonne réponse » et « Répartition » complètent la question
// et se cumulent, comme sur la maquette E5 (figure 34) ; « Classement » prend toute la place. Avant le premier écran, ou
// sans écran choisi, la question reste affichée sans la bonne réponse ni les nombres.
// Les écrans prévus (déroulé du quiz) servent après un rechargement ou une coupure : le serveur ne renvoie pas les
// messages manqués, le dernier écran prévu est alors affiché.

import type { EcranProjete, SeanceEnDirect } from './seanceAnimee.ts'

/** Écran choisi par l'enseignant pour une question, tel que réglé dans le déroulé du quiz. */
export type EcranPrevu = Omit<EcranProjete, 'idQuestion' | 'position'>

/** Écrans prévus de chaque question, triés par rang (clé : `idQuestion`). */
export type EcransPrevus = Readonly<Record<number, readonly EcranPrevu[]>>

export interface AffichageCloture {
  /** Dernier écran affiché ; `null` si aucun écran n'est encore venu ou n'est choisi. */
  courant: EcranProjete | null
  bonneReponse: boolean
  repartition: boolean
  /** Pourcentages à côté des nombres de la répartition (QUIZZARD-173). */
  pourcentages: boolean
}

export const SANS_ECRAN: AffichageCloture = { courant: null, bonneReponse: false, repartition: false, pourcentages: false }

export function affichageApresCloture(direct: SeanceEnDirect, prevus: EcransPrevus | null): AffichageCloture {
  const { question, questionOuverte } = direct.seance
  if (question === null || questionOuverte) return SANS_ECRAN
  const { idQuestion, position } = question
  const recus = (direct.ecrans ?? []).filter((e) => e.idQuestion === idQuestion)
  const planifies = (prevus?.[idQuestion] ?? []).map((e): EcranProjete => ({ ...e, idQuestion, position }))
  const dernierRecu = recus.at(-1) ?? null
  const courant = direct.reprise === true ? planifies.at(-1) ?? dernierRecu : dernierRecu
  if (courant === null) return SANS_ECRAN
  // Écrans déjà passés : ceux reçus, et ceux prévus avant l'écran courant (message manqué).
  const passes = [...recus, ...planifies].filter((e) => e.rang <= courant.rang)
  const repartition = passes.find((e) => e.typeEcran === 'REPARTITION')
  return {
    courant,
    bonneReponse: passes.some((e) => e.typeEcran === 'BONNE_REPONSE'),
    repartition: repartition !== undefined,
    pourcentages: repartition?.afficherPourcentages ?? false,
  }
}
