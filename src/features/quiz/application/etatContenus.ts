// État des questions ouvertes dans E3 (plan UC4, D4, D5, D8 ; plan UC13, D1 et D2). Reducer pur : le hook
// `useContenusQuestions` fait les appels et envoie les actions. Une entrée par question : le contenu et le barème du
// serveur, le brouillon de l'enseignant (gardé quand il change de page) et l'état des opérations en cours.

import { baremeModifie, baremeValide } from '../domain/bareme.ts'
import type { BaremeEnregistre, ErreursBareme } from '../domain/bareme.ts'
import { completude, contenuModifie } from '../domain/contenuQuestion.ts'
import type { CibleImageReponse, Completude, ContenuEnregistre, ImageQuestion } from '../domain/contenuQuestion.ts'
import type { ActionErreurContenu, ErreurContenu, ErreursParLigne } from '../domain/erreursContenu.ts'
import { reduireQuestion } from '../domain/questionEditee.ts'
import type { ActionQuestion, QuestionEditee } from '../domain/questionEditee.ts'

/** Erreur d'un enregistrement : message du dossier, avec les messages à placer sous les champs fautifs. */
export interface ErreurEnregistrement extends ErreursParLigne {
  message: string
  requestId: string | null
  action: ActionErreurContenu
  /** Messages d'un `422` du barème, sous les champs « points maximum », « points partiels » et « durée ». */
  champsBareme: ErreursBareme
}

export type EntreeContenu =
  | { statut: 'ERREUR', erreur: ErreurContenu }
  | {
    statut: 'PRET'
    /** Dernier contenu connu du serveur : `verrouillee`, `complete` et `manques` font foi pour lui. */
    enregistre: ContenuEnregistre
    /** Dernier barème connu du serveur : `modifiable`, `dureeEffectiveSec` et `pointsMinimumJuste` en viennent. */
    bareme: BaremeEnregistre
    /** Ce que l'enseignant édite : le contenu (UC4) et le barème (UC13). */
    courant: QuestionEditee
    envoi: boolean
    televersement: boolean
    /** Question enregistrée depuis la dernière modification (annonce « Question enregistrée. »). */
    enregistree: boolean
    erreur: ErreurEnregistrement | null
    erreurImage: string | null
    /** Fichier refusé ou envoi échoué pour l'image d'une réponse (QUIZZARD-147), sous cette réponse. */
    erreurImageReponse: { cible: CibleImageReponse, message: string } | null
  }

/** Aperçu d'une image enregistrée : URL d'objet, ou message si le fichier n'a pas pu être lu. */
export type ApercuImage = { url: string } | { erreur: string }

export interface EtatContenus {
  /** Entrée absente = lecture à faire ou en cours. */
  entrees: Readonly<Record<number, EntreeContenu>>
  apercus: Readonly<Record<number, ApercuImage>>
  /**
   * Durée par défaut du quiz enregistrée dans l'éditeur, par question (QUIZZARD-171) : une question sans durée propre la
   * reprend, même si la réponse de son barème, partie avant, porte encore l'ancienne.
   */
  dureesQuiz: Readonly<Record<number, number>>
  /** Change à chaque oubli : une réponse d'une époque précédente est ignorée. */
  epoque: number
}

export const ETAT_CONTENUS_INITIAL: EtatContenus = { entrees: {}, apercus: {}, dureesQuiz: {}, epoque: 0 }

export type ActionContenus =
  | { type: 'OUBLIER' }
  /**
   * Seules ces questions restent dans le cours : les autres sont oubliées (page retirée, question supprimée,
   * QUIZZARD-143), avec leur brouillon. Une question supprimée n'est plus lisible (`404`).
   */
  | { type: 'GARDER', idsQuestions: readonly number[] }
  | { type: 'CHARGEE', epoque: number, enregistre: ContenuEnregistre, bareme: BaremeEnregistre }
  | { type: 'LECTURE_ECHOUEE', epoque: number, idQuestion: number, erreur: ErreurContenu }
  | { type: 'RELIRE', idQuestion: number }
  | { type: 'MODIFIER', idQuestion: number, action: ActionQuestion }
  | { type: 'ENVOI_DEBUT', idQuestion: number }
  | { type: 'CONTENU_ENREGISTRE', idQuestion: number, enregistre: ContenuEnregistre }
  | { type: 'BAREME_ENREGISTRE', idQuestion: number, bareme: BaremeEnregistre }
  | { type: 'ENREGISTREMENT_TERMINE', idQuestion: number }
  | { type: 'ENREGISTREMENT_REFUSE', idQuestion: number, erreur: ErreurEnregistrement }
  | { type: 'TELEVERSEMENT_DEBUT', idQuestion: number }
  /** `cible` : la réponse dont c'est l'image (QUIZZARD-147) ; absente : l'image de la question. */
  | { type: 'IMAGE_TELEVERSEE', idQuestion: number, image: ImageQuestion, url: string, cible?: CibleImageReponse }
  | { type: 'IMAGE_REFUSEE', idQuestion: number, message: string, cible?: CibleImageReponse }
  | { type: 'APERCU', idImage: number, apercu: ApercuImage }
  /** Durée du quiz enregistrée (UC5) : `idsQuestions`, ses questions. */
  | { type: 'DUREE_QUIZ', dureeParDefautSec: number, idsQuestions: readonly number[] }

type EntreePrete = Extract<EntreeContenu, { statut: 'PRET' }>

function entreePrete(etat: EtatContenus, idQuestion: number): EntreePrete | null {
  const entree = etat.entrees[idQuestion]
  return entree?.statut === 'PRET' ? entree : null
}

function avecEntree(etat: EtatContenus, idQuestion: number, entree: EntreeContenu): EtatContenus {
  return { ...etat, entrees: { ...etat.entrees, [idQuestion]: entree } }
}

/** Les actions qui changent le barème : sans effet quand le quiz est en séance (`modifiable` faux). */
const ACTIONS_BAREME: readonly ActionQuestion['type'][] = ['POINTS_MAX', 'BASCULER_DECROISSANCE', 'BASCULER_POINTS_PARTIELS', 'DUREE']

/** Brouillon d'une question à la lecture : le contenu et le barème du serveur. */
function brouillonDepuis(enregistre: ContenuEnregistre, bareme: BaremeEnregistre): QuestionEditee {
  return { ...enregistre.contenu, ...bareme.bareme }
}

/** Barème du serveur, avec la durée du quiz connue de l'éditeur si la question n'a pas de durée propre. */
function avecDureeQuiz(bareme: BaremeEnregistre, dureeQuizSec: number | undefined): BaremeEnregistre {
  return dureeQuizSec === undefined || bareme.bareme.dureeSec !== null ? bareme : { ...bareme, dureeEffectiveSec: dureeQuizSec }
}

export function reduireContenus(etat: EtatContenus, action: ActionContenus): EtatContenus {
  switch (action.type) {
    case 'OUBLIER':
      return { ...ETAT_CONTENUS_INITIAL, epoque: etat.epoque + 1 }

    case 'GARDER': {
      const gardees = new Set(action.idsQuestions)
      const ids = Object.keys(etat.entrees).map(Number)
      if (ids.every((id) => gardees.has(id))) return etat
      return { ...etat, entrees: Object.fromEntries(ids.filter((id) => gardees.has(id)).map((id) => [id, etat.entrees[id]])) }
    }

    case 'CHARGEE': {
      if (action.epoque !== etat.epoque) return etat
      const { idQuestion } = action.enregistre
      return avecEntree(etat, idQuestion, {
        statut: 'PRET',
        enregistre: action.enregistre,
        bareme: avecDureeQuiz(action.bareme, etat.dureesQuiz[idQuestion]),
        courant: brouillonDepuis(action.enregistre, action.bareme),
        envoi: false,
        televersement: false,
        enregistree: false,
        erreur: null,
        erreurImage: null,
        erreurImageReponse: null,
      })
    }

    case 'LECTURE_ECHOUEE':
      return action.epoque === etat.epoque ? avecEntree(etat, action.idQuestion, { statut: 'ERREUR', erreur: action.erreur }) : etat

    case 'RELIRE': {
      if (etat.entrees[action.idQuestion]?.statut !== 'ERREUR') return etat
      const entrees = Object.fromEntries(Object.entries(etat.entrees).filter(([id]) => Number(id) !== action.idQuestion))
      return { ...etat, entrees }
    }

    case 'MODIFIER': {
      const entree = entreePrete(etat, action.idQuestion)
      // Rien ne change pendant un envoi : le contenu envoyé et celui affiché restent les mêmes.
      if (entree === null || entree.envoi || entree.televersement) return etat
      if (!entree.bareme.modifiable && ACTIONS_BAREME.includes(action.action.type)) return etat
      return avecEntree(etat, action.idQuestion, {
        ...entree,
        courant: reduireQuestion(entree.courant, action.action),
        enregistree: false,
        erreur: null,
        erreurImage: null,
        erreurImageReponse: null,
      })
    }

    case 'ENVOI_DEBUT': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, envoi: true, enregistree: false, erreur: null })
    }

    case 'CONTENU_ENREGISTRE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      // Le contenu du serveur remplace celui du brouillon ; le barème en cours d'édition n'est pas touché.
      const { pointsMax, decroissance, pointsPartiels, dureeSec } = entree.courant
      return avecEntree(etat, action.idQuestion, {
        ...entree,
        enregistre: action.enregistre,
        courant: { ...action.enregistre.contenu, pointsMax, decroissance, pointsPartiels, dureeSec },
        televersement: false,
        erreurImage: null,
        erreurImageReponse: null,
      })
    }

    case 'BAREME_ENREGISTRE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      return avecEntree(etat, action.idQuestion, {
        ...entree,
        bareme: avecDureeQuiz(action.bareme, etat.dureesQuiz[action.idQuestion]),
        courant: { ...entree.courant, ...action.bareme.bareme },
      })
    }

    case 'ENREGISTREMENT_TERMINE': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, envoi: false, enregistree: true, erreur: null })
    }

    case 'ENREGISTREMENT_REFUSE': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, envoi: false, erreur: action.erreur })
    }

    case 'TELEVERSEMENT_DEBUT': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null
        ? etat
        : avecEntree(etat, action.idQuestion, { ...entree, televersement: true, erreurImage: null, erreurImageReponse: null })
    }

    case 'IMAGE_TELEVERSEE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      return {
        ...avecEntree(etat, action.idQuestion, {
          ...entree,
          courant: reduireQuestion(entree.courant, action.cible === undefined
            ? { type: 'IMAGE', valeur: action.image }
            : { type: 'IMAGE_REPONSE', cible: action.cible, valeur: action.image }),
          televersement: false,
          enregistree: false,
          erreur: null,
          erreurImage: null,
        erreurImageReponse: null,
        }),
        apercus: { ...etat.apercus, [action.image.idImage]: { url: action.url } },
      }
    }

    case 'IMAGE_REFUSEE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      return avecEntree(etat, action.idQuestion, action.cible === undefined
        ? { ...entree, televersement: false, erreurImage: action.message }
        : { ...entree, televersement: false, erreurImageReponse: { cible: action.cible, message: action.message } })
    }

    case 'DUREE_QUIZ': {
      const { dureeParDefautSec, idsQuestions } = action
      const entrees = { ...etat.entrees }
      for (const id of idsQuestions) {
        const entree = entrees[id]
        if (entree?.statut === 'PRET') entrees[id] = { ...entree, bareme: avecDureeQuiz(entree.bareme, dureeParDefautSec) }
      }
      return {
        ...etat,
        entrees,
        dureesQuiz: { ...etat.dureesQuiz, ...Object.fromEntries(idsQuestions.map((id) => [id, dureeParDefautSec])) },
      }
    }

    case 'APERCU':
      return { ...etat, apercus: { ...etat.apercus, [action.idImage]: action.apercu } }
  }
}

// ---- Lectures dérivées

export const contenuEstModifie = (entree: EntreePrete) => contenuModifie(entree.courant, entree.enregistre.contenu)

export const baremeEstModifie = (entree: EntreePrete) =>
  baremeModifie(entree.courant, entree.bareme.bareme, entree.courant.type)

/** Une saisie à enregistrer : le contenu ou le barème diffère de celui du serveur. */
export function estModifiee(entree: EntreeContenu): boolean {
  return entree.statut === 'PRET' && (contenuEstModifie(entree) || baremeEstModifie(entree))
}

/** On n'enregistre pas un barème hors bornes : le message s'affiche sous le champ (le serveur ferait foi). */
export const baremeEnvoyable = (entree: EntreePrete) => baremeValide(entree.courant)

/** Complétude affichée : celle du back pour le contenu enregistré, celle du front pour une saisie non enregistrée. */
export function completudeAffichee(entree: EntreePrete): Completude {
  return contenuEstModifie(entree)
    ? completude(entree.courant)
    : { complete: entree.enregistre.complete, manques: entree.enregistre.manques }
}

/** Faux si une question est **connue** incomplète côté serveur : une question non lue ne bloque pas (le back fait foi). */
export function quizPret(etat: EtatContenus, idsQuestions: readonly number[]): boolean {
  return idsQuestions.every((id) => {
    const entree = etat.entrees[id]
    return entree?.statut !== 'PRET' || entree.enregistre.complete
  })
}

export function brouillonModifie(etat: EtatContenus): boolean {
  return Object.values(etat.entrees).some(estModifiee)
}
