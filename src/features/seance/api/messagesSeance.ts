// Conversion des messages reçus du back en actions du reducer (plan UC9, B6). Seul fichier qui lit leur forme.
// Chaque message est validé champ par champ : un message mal formé est ignoré (`null`), avec un avertissement en
// développement seulement, sans son contenu (il peut contenir un pseudonyme).
// Aucune règle métier ici : les transitions sont dans le reducer (domain/machineReponse.ts).

import { estEnDeveloppement } from '../../../shared/config/config.ts'
import type { CorrectionRecue } from '../domain/bonneReponse.ts'
import type { ActionReponse } from '../domain/machineReponse.ts'
import type { ElementARelier, Proposition, Question, RangConnu, ResultatQuestion, ScoreEtat } from '../domain/question.ts'
import type { CanalSeance } from './destinationsSeance.ts'
import { avecImage, lireDimensionsImage } from './imagesSeance.ts'

type Objet = Record<string, unknown>

function estObjet(valeur: unknown): valeur is Objet {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

function estNombre(valeur: unknown): valeur is number {
  return typeof valeur === 'number' && Number.isFinite(valeur)
}

function estListe<T>(valeur: unknown, lireElement: (element: unknown) => T | null): T[] | null {
  if (!Array.isArray(valeur)) return null
  const elements = valeur.map(lireElement)
  return elements.every((e) => e !== null) ? (elements as T[]) : null
}

function avertir(origine: string) {
  if (estEnDeveloppement) console.warn(`[temps réel] message ignoré (mal formé) : ${origine}`)
}

function lireProposition(valeur: unknown): Proposition | null {
  if (!estObjet(valeur) || !estNombre(valeur.idProposition) || typeof valeur.libelle !== 'string') return null
  const image = lireDimensionsImage(valeur.image)
  if (image === undefined) return null
  return { idProposition: valeur.idProposition, libelle: valeur.libelle, ...avecImage(image) }
}

/** Élément à relier : `id` = place dans sa colonne (QUIZZARD-148), gardé tel quel pour les liens. */
function lireElement(valeur: unknown): ElementARelier | null {
  if (!estObjet(valeur) || !estNombre(valeur.id) || typeof valeur.libelle !== 'string') return null
  const image = lireDimensionsImage(valeur.image)
  if (image === undefined) return null
  return { id: valeur.id, libelle: valeur.libelle, ...avecImage(image) }
}

/** Question telle que décrite dans le plan UC9 §3 ; `null` si elle est mal formée. */
function lireQuestion(valeur: unknown): Question | null {
  if (!estObjet(valeur)) return null
  const { idQuestion, position, enonce, dureeSec, echeance } = valeur
  // Image de la question (QUIZZARD-148) : `{largeur, hauteur}`, champ absent sans image.
  const image = lireDimensionsImage(valeur.image)
  if (
    !estNombre(idQuestion) || !estNombre(position) || typeof enonce !== 'string' || !estNombre(dureeSec) ||
    dureeSec <= 0 || (typeof echeance !== 'string' && !estNombre(echeance)) || image === undefined
  ) {
    return null
  }
  const commun = { idQuestion, position, enonce, dureeSec, echeance, ...avecImage(image) }

  switch (valeur.type) {
    case 'QCM': {
      const propositions = estListe(valeur.propositions, lireProposition)
      const { choixMultiple } = valeur
      if (propositions === null || (choixMultiple !== undefined && typeof choixMultiple !== 'boolean')) return null
      return { ...commun, type: 'QCM', propositions, ...(choixMultiple === undefined ? {} : { choixMultiple }) }
    }
    case 'POINTS_A_RELIER': {
      const elementsGauche = estListe(valeur.elementsGauche, lireElement)
      const elementsDroite = estListe(valeur.elementsDroite, lireElement)
      if (elementsGauche === null || elementsDroite === null) return null
      return { ...commun, type: 'POINTS_A_RELIER', elementsGauche, elementsDroite }
    }
    case 'REPONSE_LIBRE':
      return { ...commun, type: 'REPONSE_LIBRE' }
    default:
      return null
  }
}

function lireResultat(valeur: unknown): ResultatQuestion | null {
  if (!estObjet(valeur)) return null
  const { idQuestion, position, points, scoreTotal, rang, nombreParticipants, evolution, bonneReponse } = valeur
  if (
    !estNombre(points) || !estNombre(scoreTotal) || !estNombre(rang) || !estNombre(nombreParticipants) ||
    !estNombre(evolution) || (position !== undefined && !estNombre(position)) ||
    (idQuestion !== undefined && !estNombre(idQuestion))
  ) {
    return null
  }
  const resultat: ResultatQuestion = { points, scoreTotal, rang, nombreParticipants, evolution }
  if (idQuestion !== undefined) resultat.idQuestion = idQuestion
  if (position !== undefined) resultat.position = position
  if (bonneReponse === undefined) return resultat
  const libelles = estListe(bonneReponse, (l) => (typeof l === 'string' ? l : null))
  return libelles === null ? null : { ...resultat, bonneReponse: libelles }
}

/**
 * Correction de `…/correction` (docs/API.md du back, §3.4) : `{idQuestion, position, type, bonnesPropositions, paires,
 * reponsesAcceptees, total, repartition}`, `paires` = `[{gauche, droite, libelleGauche, libelleDroite}]` avec les `id`
 * des éléments envoyés avec la question. Listes absentes lues comme vides ; `null` si mal formé.
 */
function lireCorrection(valeur: unknown): CorrectionRecue | null {
  if (!estObjet(valeur) || !estNombre(valeur.idQuestion)) return null
  const bonnesPropositions = valeur.bonnesPropositions === undefined
    ? []
    : estListe(valeur.bonnesPropositions, (id) => (estNombre(id) ? id : null))
  const paires = valeur.paires === undefined
    ? []
    : estListe(valeur.paires, (p) => (estObjet(p) && estNombre(p.gauche) && estNombre(p.droite)
      ? { gauche: p.gauche, droite: p.droite }
      : null))
  if (bonnesPropositions === null || paires === null) return null
  return { idQuestion: valeur.idQuestion, bonnesPropositions, paires }
}

/** Convertit l'objet déjà lu d'un canal en action ; `undefined` si mal formé, `null` si sans effet. */
function convertir(canal: CanalSeance, donnees: unknown): ActionReponse | null | undefined {
  switch (canal) {
    case 'question': {
      const question = lireQuestion(donnees)
      return question === null ? undefined : { type: 'QUESTION_RECUE', question }
    }
    case 'etat':
      // Forme `{etat, position, idQuestion, echeance}` (docs/API.md du back §4) : seul `etat` est lu.
      if (!estObjet(donnees) || typeof donnees.etat !== 'string') return undefined
      // TODO(UC9): valeurs possibles de `etat` et sens de `question_close` (plan UC9, question O1). Valeur
      // provisoire : seule CLOTUREE a un effet ; la question suivante arrive par /question, la fin du temps par le
      // décompte.
      return donnees.etat === 'CLOTUREE' ? { type: 'SEANCE_CLOTUREE' } : null
    case 'correction': {
      // Seuls `idQuestion`, `bonnesPropositions` et `paires` sont lus (QUIZZARD-157) : ils retrouvent sur E9 les
      // bonnes propositions et paires avec leur image. Le reste du message (répartition, total) sert à l'écran projeté.
      const correction = lireCorrection(donnees)
      return correction === null ? undefined : { type: 'CORRECTION_RECUE', correction }
    }
    case 'resultat': {
      const resultat = lireResultat(donnees)
      return resultat === null ? undefined : { type: 'RESULTAT_RECU', resultat }
    }
  }
}

/** Convertit le corps brut d'un message STOMP en action du reducer, ou `null` s'il est sans effet ou mal formé. */
export function convertirMessage(canal: CanalSeance, corps: string): ActionReponse | null {
  let donnees: unknown
  try {
    donnees = JSON.parse(corps)
  } catch {
    avertir(canal)
    return null
  }
  const action = convertir(canal, donnees)
  if (action === undefined) {
    avertir(canal)
    return null
  }
  return action
}

/** Convertit l'en-tête `message` d'une trame ERROR en action, ou `null` si la connexion peut être retentée. */
export function convertirRefus(message: string): ActionReponse | null {
  // TODO(UC9): forme de la trame ERROR du back pour un jeton refusé inconnue (plan UC9, question O1). Valeur
  // provisoire : l'en-tête `message` contient le code JETON_INVALIDE.
  return message.includes('JETON_INVALIDE') ? { type: 'JETON_REFUSE' } : null
}

export interface Resynchronisation {
  question: Question | null
  dejaRepondu: boolean
  /** Score et rang de la dernière question close (QUIZZARD-84) ; `null` si le back ne les donne pas. */
  score: ScoreEtat | null
}

/**
 * Score et rang de `GET …/etat` (docs/API.md du back §3.5, QUIZZARD-84) : `scoreTotal` et `nombreParticipants`
 * nombres, `rang` absent ou nul avant la première clôture. `null` s'ils manquent ou sont mal formés : l'état reste
 * lisible sans eux (la question en cours compte plus que le score).
 */
function lireScoreEtat(donnees: Objet): ScoreEtat | null {
  const { scoreTotal, rang, nombreParticipants } = donnees
  if (!estNombre(scoreTotal) || !estNombre(nombreParticipants)) return null
  if (rang !== undefined && rang !== null && !estNombre(rang)) return null
  return { scoreTotal, rang: rang ?? null, nombreParticipants }
}

/**
 * Lit le corps de `GET /api/public/sessions/{codeAcces}/etat` ; `null` s'il est mal formé.
 * Forme (docs/API.md du back §3.5) : `{question: Question | null, dejaRepondu, scoreTotal, rang?, nombreParticipants}` ;
 * `dejaRepondu` absent = faux ; score et rang lus par `lireScoreEtat`.
 */
export function convertirResynchronisation(donnees: unknown): Resynchronisation | null {
  if (!estObjet(donnees)) return null
  const { dejaRepondu } = donnees
  if (dejaRepondu !== undefined && typeof dejaRepondu !== 'boolean') return null
  const score = lireScoreEtat(donnees)
  if (donnees.question === null || donnees.question === undefined) {
    return { question: null, dejaRepondu: dejaRepondu === true, score }
  }
  const question = lireQuestion(donnees.question)
  return question === null ? null : { question, dejaRepondu: dejaRepondu === true, score }
}

/**
 * Lit le corps de `GET /api/public/sessions/{codeAcces}/classement/moi` (dossier UC12, MonRangResponse :
 * position, rang ou `null` avant la première clôture, nombreParticipants, evolution, points, scoreTotal) ;
 * `null` s'il est mal formé.
 */
export function convertirMonRang(donnees: unknown): RangConnu | null {
  if (!estObjet(donnees)) return null
  const { position, rang, nombreParticipants, evolution, points, scoreTotal } = donnees
  if (
    !estNombre(position) || (rang !== null && !estNombre(rang)) || !estNombre(nombreParticipants) ||
    !estNombre(evolution) || !estNombre(points) || !estNombre(scoreTotal)
  ) {
    return null
  }
  return { position, rang, nombreParticipants, evolution, points, scoreTotal }
}
