// Mise en forme des résultats (UC17, plan D13) : nombres à la française, pourcentages entiers, temps en secondes, dates
// lues dans la chaîne du serveur (jour et heure de la séance, pas ceux de l'appareil). Valeur absente : tiret.

import { heureDeLaDate, jourDeLaDate } from './resultat.ts'
import type { SeanceResumee } from './resultat.ts'

/** Espace insécable : un nombre et son unité ne se séparent pas à la ligne. */
const ESPACE = '\u00a0'
/** Valeur absente (taux d'une question sans participant, temps sans réponse). */
export const TIRET = '—'

/** « 3 214 » (espace insécable entre les milliers). */
export function formaterScore(nombre: number): string {
  return String(Math.round(nombre)).replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE)
}

/** « 66 % » : pourcentage entier d'un taux entre 0 et 1. */
export function formaterTaux(taux: number | null): string {
  return taux === null ? TIRET : `${Math.round(taux * 100)}${ESPACE}%`
}

/** « 14 s » : secondes entières. */
export function formaterTemps(ms: number | null): string {
  return ms === null ? TIRET : `${Math.round(ms / 1000)}${ESPACE}s`
}

const COURT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const COURT_ANNEE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const LONG = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/** Date `AAAA-MM-JJ` d'un jour de séance, lue comme une date UTC pour que l'affichage ne dépende pas du fuseau. */
function dateDuJour(dateIso: string): Date {
  const [annee, mois, jour] = jourDeLaDate(dateIso).split('-').map(Number)
  return new Date(Date.UTC(annee, mois - 1, jour))
}

/** « 6 oct. » ou « 6 oct. 2026 ». */
export function formaterDateCourte(dateIso: string, avecAnnee = false): string {
  return (avecAnnee ? COURT_ANNEE : COURT).format(dateDuJour(dateIso))
}

/** « 6 octobre » (titre de la séance, maquette). */
export function formaterDateLongue(dateIso: string): string {
  return LONG.format(dateDuJour(dateIso))
}

/** « 10 h 15 ». */
export function formaterHeure(dateIso: string): string {
  const [heures, minutes] = heureDeLaDate(dateIso).split(':')
  return `${Number(heures)} h ${minutes}`
}

/** Année (`AAAA`) du jour de la séance. */
export function anneeDeLaDate(dateIso: string): number {
  return Number(jourDeLaDate(dateIso).slice(0, 4))
}

/**
 * Libellé d'une séance dans le sélecteur (élément 1 : date, quiz, noté ou non, nombre de participants). L'année n'est
 * écrite que pour une année différente de `anneeReference` (celle de la séance la plus récente).
 */
export function libelleSeance(seance: SeanceResumee, anneeReference: number): string {
  const date = formaterDateCourte(seance.dateCloture, anneeDeLaDate(seance.dateCloture) !== anneeReference)
  const participants = `${seance.nbParticipants} participant${seance.nbParticipants > 1 ? 's' : ''}`
  return `${date} · ${formaterHeure(seance.dateCloture)} · ${seance.titreQuiz} · ${seance.estNote ? 'noté' : 'non noté'} · ${participants}`
}
