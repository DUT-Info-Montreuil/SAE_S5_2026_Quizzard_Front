// Résultats d'un classement sur plusieurs séances (E10Bis, QUIZZARD-223) : domaine pur. Le classement vient de la feature
// `classement`, par l'assemblage (`app`). Rangs, totaux, taux et temps sont calculés par le serveur, jamais ici.

import type { ParticipantResultat, QuestionResultat, ResultatsSeance, SeanceResumee } from './resultat.ts'

export interface QuizDuClassement {
  idQuiz: number
  titre: string
  archive: boolean
  idCours: number
  titreCours: string
}

/** Ligne du classement : pseudonyme seulement, la route ne donne aucune identité. */
export interface LigneClassement {
  rang: number
  pseudonyme: string
  scoreTotal: number
  nombreSeances: number
}

export interface ClassementResultats {
  idClassement: number
  nom: string
  type: 'SIMPLE' | 'CUMULE'
  nbQuiz: number
  nbCours: number
  nombreParticipants: number
  quiz: readonly QuizDuClassement[]
  /** Triées par rang par le serveur. */
  lignes: readonly LigneClassement[]
}

/** Classement proposé dans le sélecteur de l'en-tête. */
export interface ClassementChoisissable {
  idClassement: number
  nom: string
}

/** Séance terminée d'un quiz du classement, avec son cours. */
export interface SeanceDuClassement extends SeanceResumee {
  idCours: number
  titreCours: string
}

/** Résultats de chaque séance ; absents tant qu'ils ne sont pas lus, `null` s'ils sont illisibles. */
export type ResultatsParSeance = Readonly<Record<number, ResultatsSeance | null>>

/**
 * Séances des quiz du classement, de la plus ancienne à la plus récente : elles se lisent dans l'ordre du semestre, comme
 * les questions d'une séance. Les séances d'autres quiz des mêmes cours sont écartées, et celles sans participant aussi :
 * le back ne les compte pas dans le classement (`nombreSeances`).
 */
export function seancesDuClassement(quiz: readonly QuizDuClassement[], seances: readonly SeanceResumee[]): SeanceDuClassement[] {
  return seances
    .flatMap((s) => {
      const q = quiz.find((x) => x.idQuiz === s.idQuiz)
      return q === undefined || s.nbParticipants === 0 ? [] : [{ ...s, idCours: q.idCours, titreCours: q.titreCours }]
    })
    .sort((a, b) => Date.parse(a.dateCloture) - Date.parse(b.dateCloture) || a.idSession - b.idSession)
}

export function quizSansSeance(quiz: readonly QuizDuClassement[], seances: readonly SeanceDuClassement[]): QuizDuClassement[] {
  return quiz.filter((q) => !seances.some((s) => s.idQuiz === q.idQuiz))
}

/** Participation d'une personne à une séance du classement : ses points à chaque question. */
export interface ParticipationSeance {
  seance: SeanceDuClassement
  /** Numéro de la séance dans le tableau des séances. */
  numero: number
  questions: readonly QuestionResultat[]
  participant: ParticipantResultat
}

/**
 * Clé d'une personne d'une séance à l'autre, même règle que le back (`Participation.clePersonne`) : identifiant LDAP en
 * quiz noté, sinon pseudonyme sans tenir compte des majuscules ni des espaces autour. `identite` vaut
 * « Prénom Nom (identifiant) », l'identifiant seul, ou le nom seul si l'identifiant est inconnu. Jamais affichée.
 */
function clePersonne({ identite, pseudonyme }: ParticipantResultat): string {
  const identifiant = identite === null ? undefined : /\(([^()]+)\)$/.exec(identite)?.[1] ?? /^\S+$/.exec(identite)?.[0]
  return identifiant === undefined ? `P:${pseudonyme.trim().toLowerCase()}` : `L:${identifiant.trim().toLowerCase()}`
}

/**
 * Séances d'une ligne du classement, dans l'ordre du tableau. La route du classement ne dit pas qui est la personne : on la
 * retrouve par sa clé, et seulement si pseudonyme, total et nombre de séances donnent une seule personne. Sinon `null`
 * (séance illisible, score corrigé entre deux lectures, homonymes) : mieux vaut aucun détail que celui d'un autre.
 */
export function participationsDeLaLigne(
  ligne: LigneClassement, seances: readonly SeanceDuClassement[], resultats: ResultatsParSeance,
): ParticipationSeance[] | null {
  const parPersonne = new Map<string, ParticipationSeance[]>()
  seances.forEach((seance, i) => {
    const lus = resultats[seance.idSession]
    if (!lus) return
    for (const participant of lus.participants) {
      const cle = clePersonne(participant)
      const participation = { seance, numero: i + 1, questions: lus.questions, participant }
      parPersonne.set(cle, [...parPersonne.get(cle) ?? [], participation])
    }
  })
  const possibles = [...parPersonne.values()].filter((p) =>
    p.length === ligne.nombreSeances
    && p.some(({ participant }) => participant.pseudonyme === ligne.pseudonyme)
    && p.reduce((somme, { participant }) => somme + participant.total, 0) === ligne.scoreTotal)
  return possibles.length === 1 ? possibles[0] : null
}
