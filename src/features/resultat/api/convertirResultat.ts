// Lecture des réponses du back pour l'historique et les résultats d'une séance (UC17, plan UC17, §3) : seul fichier de
// `resultat` qui connaît leur forme (docs/API.md du back, §3.7). Chaque donnée est vérifiée champ par champ ; mal formée,
// elle est refusée (`null`), jamais affichée à moitié. L'identité d'un étudiant n'est lue que pour un quiz noté
// (CLAUDE.md, règle 6) ; aucun autre champ n'est lu.

import type {
  ImageSegment, ParticipantResultat, PointsQuestion, QuestionResultat, ResultatsSeance, SegmentRepartition, SeanceResumee, Synthese,
  TypeQuestion,
} from '../domain/resultat.ts'

type Objet = Record<string, unknown>

function estObjet(v: unknown): v is Objet {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

const estEntier = (v: unknown): v is number => Number.isInteger(v)
const estEntierPositifOuNul = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0
const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Date ISO 8601 avec heure : le jour et l'heure sont lus dans la chaîne (domain/resultat.ts). */
function estDateIso(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && !Number.isNaN(Date.parse(v))
}

/** Nombre ou `null` (absent ou nul) ; `undefined` si la valeur est d'un autre type. */
function nombreOuNul(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null
  return estNombre(v) ? v : undefined
}

function lireListe<T>(valeur: unknown, lire: (element: unknown) => T | null): T[] | null {
  if (!Array.isArray(valeur)) return null
  const elements = valeur.map(lire)
  return elements.every((e) => e !== null) ? (elements as T[]) : null
}

function lireSeance(v: unknown): SeanceResumee | null {
  if (!estObjet(v)) return null
  const { idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants } = v
  if (!estEntier(idSession) || !estDateIso(dateCloture) || !estEntier(idQuiz) || typeof titreQuiz !== 'string') return null
  if (typeof estNote !== 'boolean' || !estEntierPositifOuNul(nbParticipants)) return null
  return { idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants }
}

/** `GET /api/cours/{idCours}/sessions` : `[{idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants}]`. */
export function convertirSeances(valeur: unknown): SeanceResumee[] | null {
  return lireListe(valeur, lireSeance)
}

const TYPES: readonly TypeQuestion[] = ['QCM', 'REPONSE_LIBRE', 'POINTS_A_RELIER']

/** Image d'une proposition (QUIZZARD-147) : `{idImage, url, largeur, hauteur}` ; `url` non lue (lecture en binaire). */
function lireImageSegment(v: unknown): ImageSegment | null {
  if (!estObjet(v)) return null
  const { idImage, largeur, hauteur } = v
  return estEntier(idImage) && estEntier(largeur) && estEntier(hauteur) ? { idImage, largeur, hauteur } : null
}

function lireSegment(v: unknown): SegmentRepartition | null {
  if (!estObjet(v)) return null
  const { cle, libelle, nombre } = v
  if (typeof cle !== 'string' || typeof libelle !== 'string' || !estEntierPositifOuNul(nombre)) return null
  // Champ absent sans image (QUIZZARD-147) ; présent mais mal formé, la réponse entière est mal formée.
  if (v.image === undefined || v.image === null) return { cle, libelle, nombre }
  const image = lireImageSegment(v.image)
  return image === null ? null : { cle, libelle, nombre, image }
}

function lireQuestion(v: unknown): QuestionResultat | null {
  if (!estObjet(v)) return null
  const { idQuestion, position, enonce, type } = v
  if (!estEntier(idQuestion) || !estEntier(position) || typeof enonce !== 'string') return null
  if (!TYPES.includes(type as TypeQuestion)) return null
  const tauxReussite = nombreOuNul(v.tauxReussite)
  const tempsMoyenMs = nombreOuNul(v.tempsMoyenMs)
  if (tauxReussite === undefined || tempsMoyenMs === undefined) return null
  const repartition = lireListe(v.repartition, lireSegment)
  if (repartition === null) return null
  return { idQuestion, position, enonce, type: type as TypeQuestion, tauxReussite, tempsMoyenMs, repartition }
}

function lirePoints(v: unknown): PointsQuestion | null {
  if (!estObjet(v) || !estEntier(v.idQuestion) || !estEntier(v.points)) return null
  return { idQuestion: v.idQuestion, points: v.points }
}

function lireParticipant(estNote: boolean): (v: unknown) => ParticipantResultat | null {
  return (v) => {
    if (!estObjet(v)) return null
    const { rang, idParticipant, pseudonyme, identite, identiteVerifiee, total } = v
    if (!estEntier(rang) || rang < 1 || !estEntier(idParticipant) || typeof pseudonyme !== 'string') return null
    if (typeof identiteVerifiee !== 'boolean' || !estEntier(total)) return null
    if (identite !== undefined && identite !== null && typeof identite !== 'string') return null
    const points = lireListe(v.points, lirePoints)
    if (points === null) return null
    // L'identité n'est lue que pour un quiz noté, même si le back en envoyait une autrement.
    return { rang, idParticipant, pseudonyme, identite: estNote && typeof identite === 'string' ? identite : null, identiteVerifiee, points, total }
  }
}

/** `synthese` absente ou nulle : aucune carte ; chaque valeur nulle masque sa carte. `null` si une valeur est d'un autre type. */
function lireSynthese(v: unknown): Synthese | null {
  if (v === null || v === undefined) return { reussiteMoyenne: null, scoreMoyen: null, tempsMoyenMs: null }
  if (!estObjet(v)) return null
  const reussiteMoyenne = nombreOuNul(v.reussiteMoyenne)
  const scoreMoyen = nombreOuNul(v.scoreMoyen)
  const tempsMoyenMs = nombreOuNul(v.tempsMoyenMs)
  if (reussiteMoyenne === undefined || scoreMoyen === undefined || tempsMoyenMs === undefined) return null
  return { reussiteMoyenne, scoreMoyen, tempsMoyenMs }
}

/** `GET /api/sessions/{idSession}/resultats` (plan UC17, §3) ; `null` si mal formé. */
export function convertirResultats(valeur: unknown): ResultatsSeance | null {
  if (!estObjet(valeur)) return null
  const { idSession, titreQuiz, dateCloture, estNote, nbQuestions, nbParticipants, nbReponsesAExaminer } = valeur
  if (!estEntier(idSession) || typeof titreQuiz !== 'string' || !estDateIso(dateCloture) || typeof estNote !== 'boolean') return null
  if (!estEntierPositifOuNul(nbQuestions) || !estEntierPositifOuNul(nbParticipants) || !estEntierPositifOuNul(nbReponsesAExaminer)) {
    return null
  }
  const synthese = lireSynthese(valeur.synthese)
  const questions = lireListe(valeur.questions, lireQuestion)
  const participants = lireListe(valeur.participants, lireParticipant(estNote))
  if (synthese === null || questions === null || participants === null) return null
  return { idSession, titreQuiz, dateCloture, estNote, nbQuestions, nbParticipants, nbReponsesAExaminer, synthese, questions, participants }
}
