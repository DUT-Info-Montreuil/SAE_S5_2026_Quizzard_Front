// Question et déroulé d'un quiz en cours d'édition dans E3 (éléments 5 à 8 et 12 à 18 ; UC4, UC5, UC13, UC14).
// Domaine pur : aucun import de React ni du réseau. Règles reprises de la « Charte Editeur » (docs/maquettes) :
//   5 type obligatoire ; 6 énoncé obligatoire ; 7 QCM : 2 propositions et 1 bonne réponse au moins, relier : 2 paires
//   au moins ; 8 durée en secondes, de 10 s à 10 min.
// Le contenu (éléments 5, 6, 7, 13 et 18) est celui de l'UC4 : `contenuQuestion.ts`. Le barème et la durée de la
// question (éléments 12 et 8) sont ceux de l'UC13 : `bareme.ts`. Le déroulé (éléments 14 à 17, UC14) est encore local.

import { BAREME_PAR_DEFAUT, reduireBareme } from './bareme.ts'
import type { ActionBareme, BaremeEdite } from './bareme.ts'
import { completude, contenuVide, reduireContenu } from './contenuQuestion.ts'
import type { ActionContenu, ContenuEdite, TypeQuestion } from './contenuQuestion.ts'

export type { ModeMotif, PaireEditee, PropositionEditee, TypeQuestion } from './contenuQuestion.ts'
export { PAIRES_MIN, PROPOSITIONS_MAX, PROPOSITIONS_MIN } from './contenuQuestion.ts'
export type { ActionBareme, BaremeEdite } from './bareme.ts'
export { BAREME_PAR_DEFAUT } from './bareme.ts'
export { imageAcceptee, TAILLE_IMAGE_MAX, TYPES_IMAGE } from './imageQuestion.ts'

/** Ce que l'enseignant édite pour une question : son contenu (UC4) et son barème (UC13). */
export type QuestionEditee = ContenuEdite & BaremeEdite

export type TypeEcranIntermediaire = 'BONNE_REPONSE' | 'REPARTITION' | 'CLASSEMENT'

export interface EcranIntermediaireEdite {
  type: TypeEcranIntermediaire
  actif: boolean
  /** Délai après la clôture, en secondes (0 : à la clôture). */
  delaiSec: number
  /** Paramètres de l'écran (UC14) : `nbLignes` pour CLASSEMENT, `afficherPourcentages` pour REPARTITION. */
  parametres?: ParametresEcran
}

export interface ParametresEcran {
  nbLignes?: number
  afficherPourcentages?: boolean
}

/**
 * Déroulé du quiz (éléments 14 à 17) vu depuis une question : réglages du quiz et écrans de cette question.
 * L'ordre de `ecrans` est l'ordre d'affichage (rang 1, 2, 3 des écrans actifs).
 */
export interface DerouleQuiz {
  note: boolean
  /** Élément 17, mode d'affichage du cours en séance (à valider avec le client). */
  coursSurTelephones: boolean
  passage: 'MANUEL' | 'AUTO'
  /** Délai de passage automatique après la clôture (3 à 60 s, UC14) ; ignoré en manuel. */
  delaiPassageAutoSec: number
  ecrans: EcranIntermediaireEdite[]
}

/** Durées proposées en un clic (élément 8), d'après la maquette ; toute durée de 10 à 600 s se saisit. */
export const DUREES_PROPOSEES = [10, 20, 30, 45, 60] as const

export const DEROULE_PAR_DEFAUT: DerouleQuiz = {
  note: false,
  coursSurTelephones: false,
  passage: 'MANUEL',
  // TODO(UC14): délai proposé à l'activation du passage automatique, non fixé par la spec (provisoire).
  delaiPassageAutoSec: 10,
  // Défauts UC14 : bonne réponse à 0 s, répartition à +3 s (pourcentages affichés), classement de 5 lignes.
  ecrans: [
    { type: 'BONNE_REPONSE', actif: true, delaiSec: 0 },
    { type: 'REPARTITION', actif: true, delaiSec: 3, parametres: { afficherPourcentages: true } },
    { type: 'CLASSEMENT', actif: false, delaiSec: 0, parametres: { nbLignes: 5 } },
  ],
}

export function questionVide(type: TypeQuestion = 'QCM'): QuestionEditee {
  return { ...contenuVide(type), ...BAREME_PAR_DEFAUT }
}

/** Vrai si la question peut être lancée (pré-condition de l'UC7 : aucune question incomplète). */
export function questionComplete(q: QuestionEditee): boolean {
  return (q.dureeSec === null || q.dureeSec > 0) && completude(q).complete
}

export type ActionQuestion = ActionContenu | ActionBareme

export function reduireQuestion(q: QuestionEditee, action: ActionQuestion): QuestionEditee {
  switch (action.type) {
    case 'TYPE': {
      // Une réponse libre est toujours « tout ou rien » : passer à ce type remet les points partiels à faux.
      const suivante = reduireContenu(q, action)
      return suivante.type === 'REPONSE_LIBRE' && suivante.pointsPartiels ? { ...suivante, pointsPartiels: false } : suivante
    }
    case 'POINTS_MAX':
    case 'BASCULER_DECROISSANCE':
    case 'DUREE':
      return reduireBareme(q, action)
    case 'BASCULER_POINTS_PARTIELS':
      return q.type === 'REPONSE_LIBRE' ? q : reduireBareme(q, action)
    default:
      return reduireContenu(q, action)
  }
}

/** Écart proposé entre deux écrans, et délai maximal d'un écran après la clôture (UC14). */
export const ECART_ECRANS_SEC = 3
export const DELAI_ECRAN_MAX_SEC = 30

/**
 * Active ou désactive un écran intermédiaire (élément 16). Un écran activé passe après les écrans actifs, avec un
 * délai de 3 s de plus que le dernier (30 s au plus), pour garder des délais croissants avec le rang (UC14).
 */
export function basculerEcran(deroule: DerouleQuiz, type: TypeEcranIntermediaire): DerouleQuiz {
  const ecran = deroule.ecrans.find((e) => e.type === type)
  if (!ecran) return deroule
  if (ecran.actif) {
    return { ...deroule, ecrans: deroule.ecrans.map((e) => e.type === type ? { ...e, actif: false } : e) }
  }
  const actifs = deroule.ecrans.filter((e) => e.actif)
  const inactifs = deroule.ecrans.filter((e) => !e.actif && e.type !== type)
  const dernier = actifs.at(-1)
  const delaiSec = dernier === undefined ? 0 : Math.min(dernier.delaiSec + ECART_ECRANS_SEC, DELAI_ECRAN_MAX_SEC)
  return { ...deroule, ecrans: [...actifs, { ...ecran, actif: true, delaiSec }, ...inactifs] }
}

/**
 * Déplace un écran actif à la position `index` parmi les écrans actifs (poignée de l'élément 16, QUIZZARD-160).
 * Les délais restent attachés aux positions (rang 1, 2, 3) : ils sont redistribués dans l'ordre croissant, ce qui garde
 * la règle du back (délai croissant avec le rang). Un écran inactif ne se déplace pas ; l'index est borné.
 */
export function deplacerEcran(deroule: DerouleQuiz, type: TypeEcranIntermediaire, index: number): DerouleQuiz {
  const actifs = deroule.ecrans.filter((e) => e.actif)
  const depart = actifs.findIndex((e) => e.type === type)
  if (depart === -1) return deroule
  const arrivee = Math.max(0, Math.min(index, actifs.length - 1))
  if (arrivee === depart) return deroule
  const delais = actifs.map((e) => e.delaiSec).sort((a, b) => a - b)
  const ordre = [...actifs]
  const [deplace] = ordre.splice(depart, 1)
  ordre.splice(arrivee, 0, deplace)
  const inactifs = deroule.ecrans.filter((e) => !e.actif)
  return { ...deroule, ecrans: [...ordre.map((e, i) => ({ ...e, delaiSec: delais[i] })), ...inactifs] }
}

/** Change le délai d'un écran (élément 16) ; une valeur non entière est ignorée. */
export function changerDelaiEcran(deroule: DerouleQuiz, type: TypeEcranIntermediaire, delaiSec: number): DerouleQuiz {
  if (!Number.isInteger(delaiSec)) return deroule
  return { ...deroule, ecrans: deroule.ecrans.map((e) => e.type === type ? { ...e, delaiSec } : e) }
}
