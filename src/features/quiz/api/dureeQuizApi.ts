// Durée par défaut d'un quiz (UC5) : GET et PUT /api/quiz/{idQuiz}/duree, avec CSRF pour le PUT (clientHttp).
// Contrat du dossier UC5 : corps {dureeParDefautSec} ; réponse {idQuiz, dureeParDefautSec, modifiable,
// questions: [{idQuestion, dureeSec | null, dureeEffectiveSec}]}. Les réponses sont vérifiées ici.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { DureeQuestion, DureeQuiz } from '../domain/dureeQuiz.ts'

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estEntier = (v: unknown): v is number => Number.isInteger(v)

function lireQuestion(v: unknown): DureeQuestion | null {
  if (!estObjet(v)) return null
  const { idQuestion, dureeSec, dureeEffectiveSec } = v
  if (!estEntier(idQuestion) || !estEntier(dureeEffectiveSec) || (dureeSec !== null && !estEntier(dureeSec))) return null
  return { idQuestion, dureeSec, dureeEffectiveSec }
}

export function lireDureeQuiz(v: unknown): DureeQuiz | null {
  if (!estObjet(v)) return null
  const { idQuiz, dureeParDefautSec, modifiable, questions } = v
  if (!estEntier(idQuiz) || !estEntier(dureeParDefautSec) || typeof modifiable !== 'boolean') return null
  const lues = Array.isArray(questions) ? questions.map(lireQuestion) : []
  if (!Array.isArray(questions) && questions !== undefined) return null
  if (lues.some((q) => q === null)) return null
  return { idQuiz, dureeParDefautSec, modifiable, questions: lues as DureeQuestion[] }
}

function lireOuEchouer(donnees: unknown): DureeQuiz {
  const duree = lireDureeQuiz(donnees)
  if (duree === null) throw new Error('Durée du quiz mal formée.')
  return duree
}

const chemin = (idQuiz: number) => `/api/quiz/${encodeURIComponent(idQuiz)}/duree`

export async function lireDuree(idQuiz: number, signal?: AbortSignal): Promise<DureeQuiz> {
  const { donnees } = await requete<unknown>(chemin(idQuiz), { signal })
  return lireOuEchouer(donnees)
}

export async function definirDuree(idQuiz: number, dureeParDefautSec: number, signal?: AbortSignal): Promise<DureeQuiz> {
  const { donnees } = await requete<unknown>(chemin(idQuiz), { methode: 'PUT', corps: { dureeParDefautSec }, signal })
  return lireOuEchouer(donnees)
}
