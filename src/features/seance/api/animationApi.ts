// Routes REST de l'UC7 : lancer et dérouler une séance (docs/API.md du back).

import { requete } from '../../../shared/http/clientHttp.ts'
import type { OptionsRequete } from '../../../shared/http/clientHttp.ts'
import { ecartAvecServeur } from '../../../shared/lib/heureServeur.ts'
import type { EcransPrevus } from '../domain/affichageCloture.ts'
import type { ClassementSeance, EtatSeance, SeanceLancee } from '../domain/seanceAnimee.ts'
import { lireClassementSeance, lireEcransPrevus, lireEtatSeance, lireSeanceLancee } from './lecturesAnimation.ts'

/** État de la séance, avec l'écart d'horloge et l'heure de réception qui calent le décompte. */
export interface LectureSeance {
  seance: EtatSeance
  ecartMs: number | null
  recuA: number
}

async function lireSeance(chemin: string, options?: OptionsRequete): Promise<LectureSeance> {
  const { donnees, enTeteDate } = await requete<unknown>(chemin, options)
  const recuA = Date.now()
  const seance = lireEtatSeance(donnees)
  if (seance === null) throw new Error('État de la séance illisible')
  return { seance, ecartMs: ecartAvecServeur(enTeteDate, recuA), recuA }
}

export async function lancerQuiz(idQuiz: number, autoriserIdentiteNonVerifiee: boolean): Promise<SeanceLancee> {
  const { donnees } = await requete<unknown>(`/api/quiz/${idQuiz}/sessions`, {
    methode: 'POST',
    corps: { autoriserIdentiteNonVerifiee },
  })
  const seance = lireSeanceLancee(donnees)
  if (seance === null) throw new Error('Réponse du lancement illisible')
  return seance
}

/** Séance non terminée de l'enseignant, à reprendre ou à terminer ; `404` s'il n'y en a pas. */
export const lireSeanceOuverte = () => lireSeance('/api/sessions/ouverte')

export const consulterSeance = (idSession: number, signal?: AbortSignal) =>
  lireSeance(`/api/sessions/${idSession}`, { signal })

export const demarrerQuestionSuivante = (idSession: number) =>
  lireSeance(`/api/sessions/${idSession}/questions/suivante`, { methode: 'POST' })

export const cloreQuestionCourante = (idSession: number) =>
  lireSeance(`/api/sessions/${idSession}/questions/courante/cloture`, { methode: 'POST' })

export const cloturerSeance = (idSession: number) =>
  lireSeance(`/api/sessions/${idSession}/cloture`, { methode: 'POST' })

/**
 * Écrans intermédiaires prévus (UC14), lus dans le déroulé du quiz : il ne change pas pendant une séance
 * (`409 QUIZ_EN_SEANCE`), une lecture suffit.
 */
export async function consulterEcransPrevus(idQuiz: number, signal?: AbortSignal): Promise<EcransPrevus> {
  const { donnees } = await requete<unknown>(`/api/quiz/${idQuiz}/deroule`, { signal })
  const ecrans = lireEcransPrevus(donnees)
  if (ecrans === null) throw new Error('Déroulé du quiz illisible')
  return ecrans
}

/** Classement de la séance à la dernière question close (UC12), relu quand `…/classement` n'est pas arrivé. */
export async function consulterClassement(idSession: number, signal?: AbortSignal): Promise<ClassementSeance> {
  const { donnees } = await requete<unknown>(`/api/sessions/${idSession}/classement`, { signal })
  const classement = lireClassementSeance(donnees)
  if (classement === null) throw new Error('Classement de la séance illisible')
  return classement
}
