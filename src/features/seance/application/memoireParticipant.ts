// Ce que l'appareil de l'étudiant garde pendant la séance, à côté du jeton (`jetonParticipant`), pour survivre à un
// rechargement et à la fermeture de l'onglet (QUIZZARD-80) : effacé avec le jeton à la fin de la séance, 24 h au plus.
//
// - Inscription (QUIZZARD-179) : pseudonyme et titre du quiz, rappelés sur l'écran d'attente.
// - Réponse envoyée (QUIZZARD-188) : le back dit seulement `dejaRepondu`, pas la réponse ; elle est relue ici pour être
//   affichée en lecture seule après un rechargement.
// Rien n'est écrit dans la console (CLAUDE.md, règle 6). Stockage indisponible : l'écran s'affiche sans ces rappels.

import { reponseComplete } from '../domain/question.ts'
import type { Lien, Question, ReponseSaisie } from '../domain/question.ts'
import { ecrire, effacer, lire } from './stockageParticipant.ts'

export interface Inscription {
  pseudonyme: string
  titreQuiz: string
}

const cleInscription = (codeAcces: string) => `inscription.${codeAcces}`
const cleReponse = (codeAcces: string) => `reponse.${codeAcces}`

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estNombre = (v: unknown): v is number => typeof v === 'number'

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
  effacer(cleInscription(codeAcces))
  effacer(cleReponse(codeAcces))
}
