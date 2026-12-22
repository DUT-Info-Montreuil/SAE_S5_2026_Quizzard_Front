// Classements de l'enseignant (UC10, E4) : GET /api/classements (liste), POST /api/classements (création, CSRF),
// GET /api/classements/quiz (quiz à relier, QUIZZARD-168), GET /api/classements/{idClassement} (détail, QUIZZARD-164), PUT et DELETE du même chemin (CSRF, QUIZZARD-165).
// Contrat du back (docs/API.md du back, §3.6) :
//   GET  → [{idClassement, nom, nombreQuiz, nombreCours}], triés par nom (pas de type dans la liste).
//   GET  …/quiz → [{idCours, titre, archive, quiz: [{idQuiz, titre, archive, nombreParticipants}]}], triés par titre.
//   POST {nom, idQuiz: [1..200]} → 201 {idClassement, nom, cumule, nombreQuiz, nombreCours, nombreParticipants, quiz, lignes}.
//   PUT  même corps → 200 détail recalculé ; DELETE → 204 (pages de classement des cours retirées par le back).
// Le type se déduit de `cumule` (vrai dès que plusieurs quiz sont reliés). Seuls les champs utiles à E4 sont lus.
// Les réponses sont vérifiées ici : le domaine ne voit jamais de DTO brut.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { DetailClassement, LigneCumulee, QuizRelie } from '../domain/detailClassement.ts'
import type { ClassementCree, ClassementListe, CoursAvecQuiz, QuizChoisissable, TypeClassement } from '../domain/nouveauClassement.ts'

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estEntier = (v: unknown): v is number => Number.isInteger(v)

function lireClassement(v: unknown): ClassementListe | null {
  if (!estObjet(v)) return null
  const { idClassement, nom, nombreQuiz, nombreCours } = v
  if (!estEntier(idClassement) || typeof nom !== 'string' || !estEntier(nombreQuiz) || !estEntier(nombreCours)) return null
  return { idClassement, nom, nbQuiz: nombreQuiz, nbCours: nombreCours }
}

export function lireListeClassements(v: unknown): ClassementListe[] | null {
  if (!Array.isArray(v)) return null
  const liste = v.map(lireClassement)
  return liste.every((c) => c !== null) ? (liste as ClassementListe[]) : null
}

export function lireClassementCree(v: unknown): ClassementCree | null {
  const classement = lireClassement(v)
  if (classement === null || !estObjet(v)) return null
  if (typeof v.cumule !== 'boolean') return null
  const type: TypeClassement = v.cumule ? 'CUMULE' : 'SIMPLE'
  return { ...classement, type }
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

function lireListe<T>(v: unknown, lire: (e: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const liste = v.map(lire)
  return liste.every((e) => e !== null) ? (liste as T[]) : null
}

function lireQuizReliable(v: unknown): QuizChoisissable | null {
  if (!estObjet(v) || !estEntier(v.idQuiz) || typeof v.titre !== 'string' || typeof v.archive !== 'boolean') return null
  const { idQuiz, titre, archive, nombreParticipants } = v
  return { idQuiz, titre, archive, ...(estEntier(nombreParticipants) ? { nombreParticipants } : {}) }
}

function lireCoursReliable(v: unknown): CoursAvecQuiz | null {
  if (!estObjet(v) || !estEntier(v.idCours) || typeof v.titre !== 'string' || typeof v.archive !== 'boolean') return null
  const quiz = lireListe(v.quiz, lireQuizReliable)
  return quiz && { idCours: v.idCours, titre: v.titre, archive: v.archive, quiz }
}

/**
 * `GET /api/classements/quiz` : tous les quiz de l'enseignant groupés par cours, archivés compris (cours sans quiz
 * exclus : rien à cocher).
 */
export async function listerQuizReliables(signal?: AbortSignal): Promise<CoursAvecQuiz[]> {
  const { donnees } = await requete<unknown>('/api/classements/quiz', { signal })
  const cours = lireListe(donnees, lireCoursReliable)
  if (cours === null) throw new Error('Liste des quiz à relier illisible.')
  return cours.filter((c) => c.quiz.length > 0)
}

function lireQuizRelie(v: unknown): QuizRelie | null {
  if (!estObjet(v)) return null
  const { idQuiz, titre, archive, idCours, titreCours, nombreSeances } = v
  if (!estEntier(idQuiz) || typeof titre !== 'string' || typeof archive !== 'boolean' || !estEntier(idCours)) return null
  if (typeof titreCours !== 'string' || !estEntier(nombreSeances)) return null
  return { idQuiz, titre, archive, idCours, titreCours, nombreSeances }
}

function lireLigne(v: unknown): LigneCumulee | null {
  if (!estObjet(v)) return null
  const { rang, pseudonyme, scoreTotal, nombreSeances } = v
  if (!estEntier(rang) || typeof pseudonyme !== 'string' || typeof scoreTotal !== 'number' || !estEntier(nombreSeances)) return null
  return { rang, pseudonyme, scoreTotal, nombreSeances }
}

/**
 * Détail d'un classement (`GET`, et réponse de `POST` et `PUT`) : `{idClassement, nom, cumule, nombreQuiz,
 * nombreCours, nombreParticipants, quiz, lignes}` ; `null` si mal formé. Aucun champ d'identité n'est lu.
 */
export function lireDetailClassement(v: unknown): DetailClassement | null {
  const cree = lireClassementCree(v)
  if (cree === null || !estObjet(v) || !estEntier(v.nombreParticipants)) return null
  const quiz = lireListe(v.quiz, lireQuizRelie)
  const lignes = lireListe(v.lignes, lireLigne)
  if (quiz === null || lignes === null) return null
  return { ...cree, nombreParticipants: v.nombreParticipants, quiz, lignes }
}

/** `GET /api/classements/{idClassement}` : quiz reliés et classement total, calculé par le back à la lecture. */
export async function consulterClassement(idClassement: number, signal?: AbortSignal): Promise<DetailClassement> {
  const { donnees } = await requete<unknown>(`/api/classements/${idClassement}`, { signal })
  const detail = lireDetailClassement(donnees)
  if (detail === null) throw new Error('Détail du classement illisible.')
  return detail
}

/**
 * `PUT /api/classements/{idClassement}` : remplace le nom et **toute** la liste des quiz reliés (un quiz absent est
 * délié) ; doublons retirés avant l'envoi. Renvoie le détail recalculé.
 */
export async function modifierClassement(
  idClassement: number,
  nom: string,
  idQuiz: readonly number[],
  signal?: AbortSignal,
): Promise<DetailClassement> {
  const { donnees } = await requete<unknown>(`/api/classements/${idClassement}`, {
    methode: 'PUT',
    corps: { nom, idQuiz: [...new Set(idQuiz)] },
    signal,
  })
  const detail = lireDetailClassement(donnees)
  if (detail === null) throw new Error('Classement modifié illisible.')
  return detail
}

/** `DELETE /api/classements/{idClassement}` → `204` ; ses pages insérées dans les cours (UC11) sont retirées aussi. */
export async function supprimerClassement(idClassement: number, signal?: AbortSignal): Promise<void> {
  await requete<unknown>(`/api/classements/${idClassement}`, { methode: 'DELETE', signal })
}
