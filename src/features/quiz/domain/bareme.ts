// Barème et durée d'une question en cours d'édition dans E3 (éléments 12 et 8 ; UC13 « Paramétrer le barème d'une
// question »). Domaine pur : aucun import de React ni du réseau. Règles du dossier de conception (fiche docs/uc/UC13) :
//   - points maximum : entier de 0 à 2 000, 1 000 par défaut ;
//   - décroissance avec le temps : oui par défaut (une réponse juste à la dernière milliseconde vaut la moitié) ;
//   - points partiels : non par défaut, sans objet pour une réponse libre (tout ou rien) ;
//   - durée : entier de 10 à 600 secondes, ou vide pour reprendre la durée du quiz.
// Les bornes sont celles du back (« à valider avec le client ») ; le serveur fait foi. Le calcul des points n'est jamais
// refait ici : l'aperçu affiche `pointsMinimumJuste` et `dureeEffectiveSec` de la réponse du serveur.

import type { TypeQuestion } from './contenuQuestion.ts'
import { MESSAGES_CONTENU } from './erreursContenu.ts'

export interface BaremeEdite {
  pointsMax: number
  /** Les points baissent avec le temps de réponse (case « Décroissance, moitié des points à la limite »). */
  decroissance: boolean
  pointsPartiels: boolean
  /** Durée propre de la question en secondes ; `null` : la question reprend la durée du quiz. */
  dureeSec: number | null
}

export const POINTS_MAX_MIN = 0
export const POINTS_MAX_MAX = 2_000
export const DUREE_MIN = 10
export const DUREE_MAX = 600

/** Valeurs d'une question neuve (docs/DESIGN.md, E3 : 1 000 points, décroissance, sans points partiels). */
export const BAREME_PAR_DEFAUT: BaremeEdite = { pointsMax: 1_000, decroissance: true, pointsPartiels: false, dureeSec: null }

/** Barème lu ou enregistré (`GET` et `PUT /api/questions/{idQuestion}/bareme`), déjà converti par la couche api. */
export interface BaremeEnregistre {
  idQuestion: number
  bareme: BaremeEdite
  /** Durée appliquée en séance : celle de la question, sinon celle du quiz. */
  dureeEffectiveSec: number
  /** Points d'une réponse juste donnée à la dernière milliseconde (calculés par le serveur). */
  pointsMinimumJuste: number
  /** Faux si une séance du quiz est lancée et pas terminée : un enregistrement recevrait `409`. */
  modifiable: boolean
}

export type ActionBareme =
  | { type: 'POINTS_MAX', valeur: number }
  | { type: 'BASCULER_DECROISSANCE' }
  | { type: 'BASCULER_POINTS_PARTIELS' }
  /** `null` : reprendre la durée du quiz. */
  | { type: 'DUREE', valeur: number | null }

export function reduireBareme<T extends BaremeEdite>(b: T, action: ActionBareme): T {
  switch (action.type) {
    case 'POINTS_MAX':
      // Hors bornes accepté : la saisie reste visible avec son message (`controlerBareme`).
      return Number.isInteger(action.valeur) && action.valeur >= 0 ? { ...b, pointsMax: action.valeur } : b
    case 'BASCULER_DECROISSANCE':
      return { ...b, decroissance: !b.decroissance }
    case 'BASCULER_POINTS_PARTIELS':
      return { ...b, pointsPartiels: !b.pointsPartiels }
    case 'DUREE':
      return action.valeur === null || (Number.isInteger(action.valeur) && action.valeur > 0) ? { ...b, dureeSec: action.valeur } : b
  }
}

/** Message sous chaque champ fautif (clés de `champs` du back). */
export interface ErreursBareme {
  pointsMax?: string
  pointsPartiels?: string
  dureeSec?: string
}

/** Contrôle du navigateur avant l'envoi (le serveur fait foi) : messages du dossier UC13. */
export function controlerBareme(b: BaremeEdite): ErreursBareme {
  const erreurs: ErreursBareme = {}
  if (b.pointsMax < POINTS_MAX_MIN || b.pointsMax > POINTS_MAX_MAX) erreurs.pointsMax = MESSAGES_CONTENU.pointsMaxHorsBornes
  if (b.dureeSec !== null && (b.dureeSec < DUREE_MIN || b.dureeSec > DUREE_MAX)) erreurs.dureeSec = MESSAGES_CONTENU.dureeHorsBornes
  return erreurs
}

export const baremeValide = (b: BaremeEdite) => Object.keys(controlerBareme(b)).length === 0

/** Corps du `PUT` : les quatre valeurs ensemble ; une réponse libre est toujours « tout ou rien ». */
export interface CorpsBareme {
  pointsMax: number
  decroissanceTemps: boolean
  pointsPartiels: boolean
  dureeSec: number | null
}

export function corpsBareme(b: BaremeEdite, type: TypeQuestion): CorpsBareme {
  return {
    pointsMax: b.pointsMax,
    decroissanceTemps: b.decroissance,
    pointsPartiels: type === 'REPONSE_LIBRE' ? false : b.pointsPartiels,
    dureeSec: b.dureeSec,
  }
}

/** Vrai si le barème envoyé différerait de celui du serveur. */
export function baremeModifie(courant: BaremeEdite, enregistre: BaremeEdite, type: TypeQuestion): boolean {
  return JSON.stringify(corpsBareme(courant, type)) !== JSON.stringify(corpsBareme(enregistre, type))
}

/**
 * Durée par défaut du quiz, quand le serveur l'a donnée : la question n'avait pas de durée propre, donc la durée
 * effective est celle du quiz (UC5). `null` sinon : après une durée propre, la valeur du quiz n'est pas connue.
 */
export function dureeDuQuiz(enregistre: BaremeEnregistre): number | null {
  return enregistre.bareme.dureeSec === null ? enregistre.dureeEffectiveSec : null
}

/** Durée affichée pour la saisie en cours : la durée propre saisie, sinon celle du quiz si elle est connue. */
export function dureeAffichee(courant: BaremeEdite, enregistre: BaremeEnregistre): number | null {
  return courant.dureeSec ?? dureeDuQuiz(enregistre)
}

/** Message sous le champ désigné par un `422` (`champs.pointsMax`, `champs.pointsPartiels`, `champs.dureeSec`). */
export function erreursBaremeDuServeur(champs: Record<string, string> | undefined): ErreursBareme {
  const erreurs: ErreursBareme = {}
  if (champs?.pointsMax !== undefined) erreurs.pointsMax = MESSAGES_CONTENU.pointsMaxHorsBornes
  if (champs?.pointsPartiels !== undefined) erreurs.pointsPartiels = MESSAGES_CONTENU.pasDePointsPartiels
  if (champs?.dureeSec !== undefined) erreurs.dureeSec = MESSAGES_CONTENU.dureeHorsBornes
  return erreurs
}
