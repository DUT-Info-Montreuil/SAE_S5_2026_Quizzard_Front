// Ce que l'appareil de l'étudiant garde pendant la séance, à côté du jeton (`jetonParticipant`), pour survivre à un
// rechargement : `sessionStorage`, propre à l'onglet, effacé avec le jeton à la fin de la séance.
//
// - Inscription (QUIZZARD-179) : pseudonyme et titre du quiz, rappelés sur l'écran d'attente.
// - Réponse envoyée (QUIZZARD-188) : le back dit seulement `dejaRepondu`, pas la réponse ; elle est relue ici pour être
//   affichée en lecture seule après un rechargement.
// Rien n'est écrit dans la console (CLAUDE.md, règle 6). Stockage indisponible : l'écran s'affiche sans ces rappels.

import { reponseComplete } from '../domain/question.ts'
import type { Lien, Question, ReponseSaisie } from '../domain/question.ts'

export interface Inscription {
  pseudonyme: string
  titreQuiz: string
}

const cleInscription = (codeAcces: string) => `quizzard.inscription.${codeAcces}`
const cleReponse = (codeAcces: string) => `quizzard.reponse.${codeAcces}`

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estNombre = (v: unknown): v is number => typeof v === 'number'

function ecrire(cle: string, valeur: unknown): void {
  try {
    sessionStorage.setItem(cle, JSON.stringify(valeur))
  } catch {
    // Stockage indisponible ou plein : le rappel manquera, rien d'autre.
  }
}

function lire(cle: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(cle) ?? 'null')
  } catch {
    return null
  }
}

export const enregistrerInscription = (codeAcces: string, inscription: Inscription) =>
  ecrire(cleInscription(codeAcces), inscription)

export function lireInscription(codeAcces: string): Inscription | null {
  const v = lire(cleInscription(codeAcces))
  return estObjet(v) && typeof v.pseudonyme === 'string' && typeof v.titreQuiz === 'string'
    ? { pseudonyme: v.pseudonyme, titreQuiz: v.titreQuiz }
    : null
}

/** Garde la dernière réponse envoyée : une seule par séance, la question suivante la remplace. */
export const enregistrerReponseEnvoyee = (codeAcces: string, idQuestion: number, saisie: ReponseSaisie) =>
  ecrire(cleReponse(codeAcces), { idQuestion, saisie })

function lireSaisie(v: unknown): ReponseSaisie | null {
  if (!estObjet(v)) return null
  switch (v.type) {
    case 'QCM':
      return Array.isArray(v.propositions) && v.propositions.every(estNombre)
        ? { type: 'QCM', propositions: v.propositions }
        : null
    case 'POINTS_A_RELIER':
      return Array.isArray(v.liens) && v.liens.every((l) => estObjet(l) && estNombre(l.gauche) && estNombre(l.droite))
        ? { type: 'POINTS_A_RELIER', liens: v.liens as Lien[] }
        : null
    case 'REPONSE_LIBRE':
      return typeof v.texte === 'string' ? { type: 'REPONSE_LIBRE', texte: v.texte } : null
    default:
      return null
  }
}

/** Réponse envoyée à cette question ; `null` si elle est inconnue ou ne lui correspond plus. */
export function lireReponseEnvoyee(codeAcces: string, question: Question): ReponseSaisie | null {
  const v = lire(cleReponse(codeAcces))
  if (!estObjet(v) || v.idQuestion !== question.idQuestion) return null
  const saisie = lireSaisie(v.saisie)
  return saisie !== null && reponseComplete(question, saisie) ? saisie : null
}

/** Fin de la séance ou session expirée : tout est oublié, comme le jeton. */
export function oublierParticipant(codeAcces: string): void {
  try {
    sessionStorage.removeItem(cleInscription(codeAcces))
    sessionStorage.removeItem(cleReponse(codeAcces))
  } catch {
    // Stockage indisponible : rien à supprimer.
  }
}
