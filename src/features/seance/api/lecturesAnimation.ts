// Lecture des données reçues du back pour l'animation d'une séance (UC7) : seul fichier qui connaît leur forme.
// Chaque donnée est vérifiée champ par champ ; mal formée, elle est refusée (`null`).

import type {
  ActionSeance, ClassementSeance, Correction, EcranProjete, EtatSeance, LigneClassementProjete, NombreParProposition, QuestionProjetee,
  Repartition, SeanceLancee, TypeEcranProjete,
} from '../domain/seanceAnimee.ts'
import { NB_LIGNES_CLASSEMENT_PAR_DEFAUT } from '../domain/seanceAnimee.ts'
import type { ElementARelier, Proposition } from '../domain/question.ts'
import type { EcranPrevu, EcransPrevus } from '../domain/affichageCloture.ts'
import type { CanalAnimation } from './destinationsAnimation.ts'
import { avecImage, lireDimensionsImage } from './imagesSeance.ts'

type Objet = Record<string, unknown>

function estObjet(v: unknown): v is Objet {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function estNombre(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

function estTexte(v: unknown): v is string {
  return typeof v === 'string'
}

const lireNombre = (v: unknown) => (estNombre(v) ? v : null)
const lireTexte = (v: unknown) => (estTexte(v) ? v : null)

function lireListe<T>(v: unknown, lire: (element: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const elements = v.map(lire)
  return elements.every((e) => e !== null) ? (elements as T[]) : null
}

// Images (QUIZZARD-148) : `{largeur, hauteur}`, champ absent sans image ; mal formées, l'élément l'est aussi.
function lireProposition(v: unknown): Proposition | null {
  if (!estObjet(v) || !estNombre(v.idProposition) || !estTexte(v.libelle)) return null
  const image = lireDimensionsImage(v.image)
  return image === undefined ? null : { idProposition: v.idProposition, libelle: v.libelle, ...avecImage(image) }
}

function lireElement(v: unknown): ElementARelier | null {
  if (!estObjet(v) || !estNombre(v.id) || !estTexte(v.libelle)) return null
  const image = lireDimensionsImage(v.image)
  return image === undefined ? null : { id: v.id, libelle: v.libelle, ...avecImage(image) }
}

function lireCompte(v: unknown): NombreParProposition | null {
  return estObjet(v) && estNombre(v.idProposition) && estNombre(v.nombre)
    ? { idProposition: v.idProposition, nombre: v.nombre }
    : null
}

function lireQuestion(v: unknown): QuestionProjetee | null {
  if (!estObjet(v)) return null
  const { idQuestion, position, enonce, dureeSec, echeance = null } = v
  const image = lireDimensionsImage(v.image)
  if (
    !estNombre(idQuestion) || !estNombre(position) || !estTexte(enonce) || !estNombre(dureeSec) ||
    (echeance !== null && !estTexte(echeance) && !estNombre(echeance)) || image === undefined
  ) {
    return null
  }
  const commun = { idQuestion, position, enonce, dureeSec, echeance, ...avecImage(image) }
  switch (v.type) {
    case 'QCM': {
      const propositions = lireListe(v.propositions, lireProposition)
      return propositions && { ...commun, type: 'QCM', propositions }
    }
    case 'POINTS_A_RELIER': {
      const elementsGauche = lireListe(v.elementsGauche, lireElement)
      const elementsDroite = lireListe(v.elementsDroite, lireElement)
      return elementsGauche && elementsDroite && { ...commun, type: 'POINTS_A_RELIER', elementsGauche, elementsDroite }
    }
    case 'REPONSE_LIBRE':
      return { ...commun, type: 'REPONSE_LIBRE' }
    default:
      return null
  }
}

function lireRepartition(v: unknown): Repartition | null {
  if (!estObjet(v) || !estNombre(v.idQuestion) || !estNombre(v.total)) return null
  // Question sans propositions : la liste peut manquer.
  const propositions = v.propositions == null ? [] : lireListe(v.propositions, lireCompte)
  return propositions && { idQuestion: v.idQuestion, total: v.total, propositions }
}

function lireCorrection(v: unknown): Correction | null {
  if (!estObjet(v) || !estNombre(v.idQuestion) || !estNombre(v.position) || !estNombre(v.total)) return null
  const bonnesPropositions = lireListe(v.bonnesPropositions, lireNombre)
  // `gauche` et `droite` : `id` des éléments envoyés avec la question (QUIZZARD-148), facultatifs.
  const paires = lireListe(v.paires, (p) =>
    estObjet(p) && estTexte(p.libelleGauche) && estTexte(p.libelleDroite)
      && (p.gauche === undefined || estNombre(p.gauche)) && (p.droite === undefined || estNombre(p.droite))
      ? {
        libelleGauche: p.libelleGauche,
        libelleDroite: p.libelleDroite,
        ...(p.gauche === undefined ? {} : { gauche: p.gauche as number }),
        ...(p.droite === undefined ? {} : { droite: p.droite as number }),
      }
      : null)
  const reponsesAcceptees = lireListe(v.reponsesAcceptees, lireTexte)
  const repartition = lireListe(v.repartition, lireCompte)
  if (!bonnesPropositions || !paires || !reponsesAcceptees || !repartition) return null
  return {
    idQuestion: v.idQuestion, position: v.position, total: v.total,
    bonnesPropositions, paires, reponsesAcceptees, repartition,
  }
}

const PREFIXE_PNG = 'data:image/png;base64,'
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/**
 * QR code du lien (PNG en base64, généré par le back). Le back le décrit en base64 brut ou en adresse `data:`
 * (docs/API.md du back, §3.4) : les deux sont acceptés et rendus en adresse `data:image/png`. Toute autre valeur est
 * refusée, pour qu'aucune adresse reçue ne parte telle quelle dans `src`.
 */
function lireQrCode(v: unknown): string | null {
  if (!estTexte(v)) return null
  const base64 = v.startsWith(PREFIXE_PNG) ? v.slice(PREFIXE_PNG.length) : v
  return BASE64.test(base64) ? PREFIXE_PNG + base64 : null
}

export function lireSeanceLancee(v: unknown): SeanceLancee | null {
  if (!estObjet(v) || !estNombre(v.idSession)) return null
  return {
    idSession: v.idSession,
    ...(estNombre(v.idQuiz) ? { idQuiz: v.idQuiz } : {}),
    ...(typeof v.modeNote === 'boolean' ? { modeNote: v.modeNote } : {}),
  }
}

/** Corps de `GET /api/sessions/{idSession}` et des commandes ; les champs sans valeur sont absents. */
export function lireEtatSeance(v: unknown): EtatSeance | null {
  if (!estObjet(v)) return null
  const { idSession, titre, statut, modeNote, nbQuestions, position, codeAcces, connectes, questionOuverte } = v
  if (
    !estNombre(idSession) || !estTexte(titre) ||
    (statut !== 'PREPAREE' && statut !== 'EN_COURS' && statut !== 'CLOTUREE') ||
    typeof modeNote !== 'boolean' || !estNombre(nbQuestions) || !estNombre(position) || !estTexte(codeAcces) ||
    !estNombre(connectes) || typeof questionOuverte !== 'boolean'
  ) {
    return null
  }
  const question = v.question == null ? null : lireQuestion(v.question)
  if (v.question != null && question === null) return null
  return {
    ...(estNombre(v.idQuiz) ? { idQuiz: v.idQuiz } : {}),
    idSession, titre, statut, modeNote, nbQuestions, position, codeAcces, connectes, questionOuverte, question,
    lienAcces: lireTexte(v.lienAcces),
    qrCode: lireQrCode(v.qrCode),
    tempsRestantMs: lireNombre(v.tempsRestantMs),
    repartition: lireRepartition(v.repartition),
    correction: lireCorrection(v.correction),
  }
}

const TYPES_ECRAN: readonly TypeEcranProjete[] = ['BONNE_REPONSE', 'REPARTITION', 'CLASSEMENT']

function lireLigneClassement(v: unknown): LigneClassementProjete | null {
  if (!estObjet(v)) return null
  const { rang, pseudonyme, scoreTotal, evolution } = v
  if (!estNombre(rang) || !estTexte(pseudonyme) || !estNombre(scoreTotal)) return null
  return { rang, pseudonyme, scoreTotal, evolution: estNombre(evolution) ? evolution : 0 }
}

/**
 * EcranMessage (UC14, docs/API.md du back §4) : `{idQuestion, position, type, rang, delaiApresClotureSec,
 * parametres}`, avec `parametres.nbLignes` (classement) et `parametres.afficherPourcentages` (répartition, vrai par
 * défaut).
 */
export function lireEcran(v: unknown): EcranProjete | null {
  if (!estObjet(v)) return null
  const { idQuestion, position, type, rang, parametres } = v
  if (!estNombre(idQuestion) || !estNombre(position)) return null
  const ecran = lireReglagesEcran(type, rang, parametres)
  return ecran && { idQuestion, position, ...ecran }
}

function lireReglagesEcran(type: unknown, rang: unknown, parametres: unknown): EcranPrevu | null {
  if (!estNombre(rang) || !TYPES_ECRAN.includes(type as TypeEcranProjete)) return null
  const reglages = estObjet(parametres) ? parametres : {}
  return {
    typeEcran: type as TypeEcranProjete,
    rang,
    nbLignes: estNombre(reglages.nbLignes) && reglages.nbLignes > 0 ? reglages.nbLignes : NB_LIGNES_CLASSEMENT_PAR_DEFAUT,
    afficherPourcentages: reglages.afficherPourcentages !== false,
  }
}

/**
 * Écrans prévus de chaque question, lus dans `GET /api/quiz/{idQuiz}/deroule` (UC14) :
 * `{ecransParQuestion: [{idQuestion, ecrans: [{typeEcran, rang, delaiApresClotureSec, parametres}]}]}` ; `null` si mal
 * formé. Une question sans écran garde sa liste vide.
 */
export function lireEcransPrevus(v: unknown): EcransPrevus | null {
  if (!estObjet(v)) return null
  const questions = lireListe(v.ecransParQuestion, (q) => {
    if (!estObjet(q) || !estNombre(q.idQuestion)) return null
    const ecrans = lireListe(q.ecrans, (e) => (estObjet(e) ? lireReglagesEcran(e.typeEcran, e.rang, e.parametres) : null))
    return ecrans && { idQuestion: q.idQuestion, ecrans: ecrans.sort((a, b) => a.rang - b.rang) }
  })
  return questions && Object.fromEntries(questions.map((q) => [q.idQuestion, q.ecrans]))
}

/**
 * Classement de la séance (UC12) : corps de `GET /api/sessions/{idSession}/classement` et de `…/classement`,
 * `{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}`.
 */
export function lireClassementSeance(v: unknown): ClassementSeance | null {
  if (!estObjet(v)) return null
  const { position, nombreParticipants } = v
  if (!estNombre(position) || !estNombre(nombreParticipants)) return null
  const lignes = lireListe(v.lignes, lireLigneClassement)
  return lignes && { position, nombreParticipants, lignes }
}

/** Convertit un message STOMP en action du réducteur ; `null` s'il est sans effet ou mal formé. */
export function convertirMessageAnimation(canal: CanalAnimation, corps: string, recuA: number): ActionSeance | null {
  let v: unknown
  try {
    v = JSON.parse(corps)
  } catch {
    return null
  }
  if (!estObjet(v)) return null
  switch (canal) {
    case 'etat':
      // Les autres changements d'état arrivent, complets, par `question` et `correction`. `prochainPassage` (UC14) :
      // échéance du passage automatique, ou `null` ; absent des messages d'un back sans UC14 (sans effet).
      if (v.etat === 'CLOTUREE') return { type: 'SEANCE_TERMINEE' }
      if (v.prochainPassage === null || estTexte(v.prochainPassage)) {
        return { type: 'PASSAGE_PREVU', prochainPassage: v.prochainPassage }
      }
      return null
    case 'question': {
      const question = lireQuestion(v)
      return question && { type: 'QUESTION_DEMARREE', question, recuA }
    }
    case 'correction': {
      const correction = lireCorrection(v)
      return correction && { type: 'QUESTION_CLOSE', correction }
    }
    case 'repartition': {
      const repartition = lireRepartition(v)
      return repartition && { type: 'REPARTITION_RECUE', repartition }
    }
    case 'connectes':
      return estNombre(v.nombre) ? { type: 'CONNECTES_RECUS', nombre: v.nombre } : null
    case 'ecran': {
      const ecran = lireEcran(v)
      return ecran && { type: 'ECRAN_RECU', ecran }
    }
    case 'classement': {
      const classement = lireClassementSeance(v)
      return classement && { type: 'CLASSEMENT_RECU', classement }
    }
  }
}
