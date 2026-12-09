// Question et déroulé d'un quiz en cours d'édition dans E3 (éléments 5 à 8 et 12 à 18 ; UC4, UC5, UC13, UC14).
// Domaine pur : aucun import de React ni du réseau. Règles reprises de la « Charte Editeur » (docs/maquettes) :
//   5 type obligatoire ; 6 énoncé obligatoire ; 7 QCM : 2 propositions et 1 bonne réponse au moins, relier : 2 paires
//   au moins ; 8 durée en secondes, bornes à fixer (par exemple 10 s à 10 min).
// Le contenu (éléments 5, 6, 7, 13 et 18) est celui de l'UC4 : `contenuQuestion.ts`, branché sur le back. Le barème, la
// durée (éléments 8 et 12, UC5 et UC13) et le déroulé (éléments 14 à 17, UC14) sont encore locaux.
// TODO(UC13): l'enregistrement du barème (PUT /api/questions/{idQuestion}/bareme) n'est pas branché.

import { completude, contenuVide, reduireContenu } from './contenuQuestion.ts'
import type { ActionContenu, ContenuEdite, TypeQuestion } from './contenuQuestion.ts'

export type { ModeMotif, PaireEditee, PropositionEditee, TypeQuestion } from './contenuQuestion.ts'
export { PAIRES_MIN, PROPOSITIONS_MAX, PROPOSITIONS_MIN } from './contenuQuestion.ts'
export { imageAcceptee, TAILLE_IMAGE_MAX, TYPES_IMAGE } from './imageQuestion.ts'

/** Barème et durée d'une question (éléments 12 et 8). */
export interface BaremeEdite {
  dureeSec: number
  /** Barème (élément 12) : 1000 par défaut (docs/DESIGN.md, E3). */
  pointsMax: number
  decroissance: boolean
  pointsPartiels: boolean
}

export type QuestionEditee = ContenuEdite & BaremeEdite

export type TypeEcranIntermediaire = 'BONNE_REPONSE' | 'REPARTITION' | 'CLASSEMENT'

export interface EcranIntermediaireEdite {
  type: TypeEcranIntermediaire
  actif: boolean
  /** Délai après la clôture, en secondes (0 : à la clôture). */
  delaiSec: number
}

/** Déroulé du quiz (éléments 14 à 17). */
export interface DerouleQuiz {
  note: boolean
  /** Élément 17, mode d'affichage du cours en séance (à valider avec le client). */
  coursSurTelephones: boolean
  passage: 'MANUEL' | 'AUTO'
  ecrans: EcranIntermediaireEdite[]
}

/** Durées proposées (élément 8), d'après la maquette. TODO(UC5): bornes à fixer avec le client. */
export const DUREES_PROPOSEES = [10, 20, 30, 45, 60] as const

export const DEROULE_PAR_DEFAUT: DerouleQuiz = {
  note: false,
  coursSurTelephones: false,
  passage: 'MANUEL',
  ecrans: [
    { type: 'BONNE_REPONSE', actif: true, delaiSec: 0 },
    { type: 'REPARTITION', actif: true, delaiSec: 3 },
    { type: 'CLASSEMENT', actif: false, delaiSec: 0 },
  ],
}

export const BAREME_PAR_DEFAUT: BaremeEdite = { dureeSec: 30, pointsMax: 1000, decroissance: true, pointsPartiels: false }

export function questionVide(type: TypeQuestion = 'QCM'): QuestionEditee {
  return { ...contenuVide(type), ...BAREME_PAR_DEFAUT }
}

/** Vrai si la question peut être lancée (pré-condition de l'UC7 : aucune question incomplète). */
export function questionComplete(q: QuestionEditee): boolean {
  return q.dureeSec > 0 && completude(q).complete
}

export type ActionBareme =
  | { type: 'DUREE', valeur: number }
  | { type: 'POINTS_MAX', valeur: number }
  | { type: 'BASCULER_DECROISSANCE' }
  | { type: 'BASCULER_POINTS_PARTIELS' }

export type ActionQuestion = ActionContenu | ActionBareme

export function reduireQuestion(q: QuestionEditee, action: ActionQuestion): QuestionEditee {
  switch (action.type) {
    case 'DUREE':
      return action.valeur > 0 ? { ...q, dureeSec: action.valeur } : q
    case 'POINTS_MAX':
      return Number.isInteger(action.valeur) && action.valeur >= 0 ? { ...q, pointsMax: action.valeur } : q
    case 'BASCULER_DECROISSANCE':
      return { ...q, decroissance: !q.decroissance }
    case 'BASCULER_POINTS_PARTIELS':
      return { ...q, pointsPartiels: !q.pointsPartiels }
    default:
      return reduireContenu(q, action)
  }
}

/** Active ou désactive un écran intermédiaire (élément 16). */
export function basculerEcran(deroule: DerouleQuiz, type: TypeEcranIntermediaire): DerouleQuiz {
  return { ...deroule, ecrans: deroule.ecrans.map((e) => e.type === type ? { ...e, actif: !e.actif } : e) }
}
