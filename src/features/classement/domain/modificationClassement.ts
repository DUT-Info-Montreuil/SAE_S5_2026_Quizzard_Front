// Modifier et supprimer un classement de E4 (QUIZZARD-165, UC10) : `PUT` et `DELETE /api/classements/{idClassement}`
// (docs/API.md du back, §3.6). `PUT` remplace le nom et **toute** la liste des quiz reliés : un quiz décoché est délié.
// Domaine pur : formulaire pré-rempli, quiz reliés absents des cours lus (archivés), lecture des erreurs.

import { quizParCours } from './detailClassement.ts'
import type { DetailClassement, QuizRelie } from './detailClassement.ts'
import { creationPossible, lireErreurCreation, MESSAGES_CREATION, nomNettoye } from './nouveauClassement.ts'
import type { ClassementListe, CoursAvecQuiz, ErreurCreation } from './nouveauClassement.ts'

/** Nom et quiz cochés d'un classement existant : le formulaire de E4 part de là. */
export function valeursDe(detail: DetailClassement): { nom: string, coches: number[] } {
  return { nom: detail.nom, coches: detail.quiz.map((q) => q.idQuiz) }
}

/** Le nom (espaces retirés) ou l'ensemble des quiz cochés diffèrent du classement enregistré. */
export function aDesModifications(detail: DetailClassement, nom: string, coches: readonly number[]): boolean {
  const relies = new Set(detail.quiz.map((q) => q.idQuiz))
  const cochesUniques = new Set(coches)
  return nomNettoye(nom) !== detail.nom
    || cochesUniques.size !== relies.size
    || [...cochesUniques].some((id) => !relies.has(id))
}

/** « Enregistrer » est actif quand le formulaire est valide (comme à la création) et qu'il change quelque chose. */
export function modificationPossible(detail: DetailClassement, nom: string, coches: readonly number[]): boolean {
  return creationPossible(nom, coches) && aDesModifications(detail, nom, coches)
}

/**
 * Cours et quiz à cocher, complétés par les quiz reliés que la liste des quiz reliables n'a pas rendus (lue avant que le
 * quiz soit relié, par exemple). Sans eux, ils ne seraient pas cochés à l'écran et `PUT` les délierait.
 */
export function coursAvecQuizRelies(cours: readonly CoursAvecQuiz[], relies: readonly QuizRelie[]): CoursAvecQuiz[] {
  const connus = new Set(cours.flatMap((c) => c.quiz.map((q) => q.idQuiz)))
  const resultat = cours.map((c) => ({ ...c, quiz: [...c.quiz] }))
  for (const groupe of quizParCours(relies.filter((q) => !connus.has(q.idQuiz)))) {
    const manquants = groupe.quiz.map((q) => ({ idQuiz: q.idQuiz, titre: q.titre, archive: q.archive }))
    const existant = resultat.find((c) => c.idCours === groupe.idCours)
    if (existant) existant.quiz.push(...manquants)
    else resultat.push({ idCours: groupe.idCours, titre: groupe.titreCours, archive: false, quiz: manquants })
  }
  return resultat
}

/** Remplace un classement modifié dans la liste, triée par nom comme celle du back. */
export function remplacerDansLaListe(liste: readonly ClassementListe[], modifie: ClassementListe): ClassementListe[] {
  return [...liste.filter((c) => c.idClassement !== modifie.idClassement), modifie]
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

export function retirerDeLaListe(liste: readonly ClassementListe[], idClassement: number): ClassementListe[] {
  return liste.filter((c) => c.idClassement !== idClassement)
}

// `Classement introuvable.` : texte du back (docs/API.md du back, §3.6). Les autres sont absents du dossier UC10, qui
// ne couvre ni la modification ni la suppression.
export const MESSAGES_MODIFICATION = {
  classementIntrouvable: 'Classement introuvable.',
  echecModification: 'La modification a échoué, réessayez.', // provisoire
  echecSuppression: 'La suppression a échoué, réessayez.', // provisoire
}

type ErreurLue = { statut: number, code?: string, champs?: Record<string, string>, request_id: string | null } | null

/** Erreur de `PUT` : mêmes cas que la création, plus le classement introuvable (supprimé ailleurs, autre enseignant). */
export function lireErreurModification(erreur: ErreurLue): ErreurCreation {
  const lue = lireErreurCreation(erreur)
  if (erreur === null) return lue
  if (erreur.statut === 404 && erreur.code === 'CLASSEMENT_INTROUVABLE') {
    return { ...lue, message: MESSAGES_MODIFICATION.classementIntrouvable }
  }
  if (lue.message === MESSAGES_CREATION.echec) return { ...lue, message: MESSAGES_MODIFICATION.echecModification }
  return lue
}

/** Erreur de `DELETE` → message affiché dans la confirmation. */
export function lireErreurSuppression(erreur: ErreurLue): ErreurCreation {
  const base = { sessionExpiree: false, champs: {}, requestId: erreur?.request_id ?? null }
  if (erreur === null) return { ...base, message: MESSAGES_CREATION.pasDeReponse }
  switch (erreur.statut) {
    case 401:
      return { ...base, sessionExpiree: true, message: '' }
    case 403:
      return { ...base, message: MESSAGES_CREATION.nonAutorise }
    case 404:
      return { ...base, message: MESSAGES_MODIFICATION.classementIntrouvable }
    default:
      return { ...base, message: MESSAGES_MODIFICATION.echecSuppression }
  }
}
