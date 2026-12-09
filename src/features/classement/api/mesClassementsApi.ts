// Classements de l'enseignant (UC10, E4) : GET /api/classements (liste) et POST /api/classements (création, CSRF).
// Contrat du dossier UC10 :
//   POST {nom, idQuiz: [1..50]} → 201 {idClassement, nom, type, nbQuiz, nbCours, quiz: [...]}
//   GET  → [{idClassement, nom, type, nbQuiz, nbCours}], triés par nom.
// Les réponses sont vérifiées ici : le domaine ne voit jamais de DTO brut.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { ClassementCree, ClassementListe, TypeClassement } from '../domain/nouveauClassement.ts'

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estEntier = (v: unknown): v is number => Number.isInteger(v)

function lireClassement(v: unknown): ClassementListe | null {
  if (!estObjet(v)) return null
  const { idClassement, nom, nbQuiz, nbCours } = v
  if (!estEntier(idClassement) || typeof nom !== 'string' || !estEntier(nbQuiz) || !estEntier(nbCours)) return null
  return { idClassement, nom, nbQuiz, nbCours }
}

export function lireListeClassements(v: unknown): ClassementListe[] | null {
  if (!Array.isArray(v)) return null
  const liste = v.map(lireClassement)
  return liste.every((c) => c !== null) ? (liste as ClassementListe[]) : null
}

export function lireClassementCree(v: unknown): ClassementCree | null {
  const classement = lireClassement(v)
  if (classement === null || !estObjet(v)) return null
  const type = v.type
  if (type !== 'SIMPLE' && type !== 'CUMULE') return null
  return { ...classement, type: type as TypeClassement }
}

/** `GET /api/classements` : classements de l'enseignant connecté. */
export async function listerMesClassements(signal?: AbortSignal): Promise<ClassementListe[]> {
  const { donnees } = await requete<unknown>('/api/classements', { signal })
  const liste = lireListeClassements(donnees)
  if (liste === null) throw new Error('Liste des classements illisible.')
  return liste
}

/** `POST /api/classements` : crée un classement relié aux quiz donnés (doublons retirés avant l'envoi). */
export async function creerClassement(nom: string, idQuiz: readonly number[], signal?: AbortSignal): Promise<ClassementCree> {
  const { donnees } = await requete<unknown>('/api/classements', {
    methode: 'POST',
    corps: { nom, idQuiz: [...new Set(idQuiz)] },
    signal,
  })
  const cree = lireClassementCree(donnees)
  if (cree === null) throw new Error('Classement créé illisible.')
  return cree
}
