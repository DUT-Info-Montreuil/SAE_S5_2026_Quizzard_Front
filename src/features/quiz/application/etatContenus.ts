// État des contenus de question ouverts dans E3 (plan UC4, D4, D5, D8). Reducer pur : le hook `useContenusQuestions` fait
// les appels et envoie les actions. Une entrée par question : le contenu du serveur, le brouillon de l'enseignant (gardé
// quand il change de page) et l'état des opérations en cours.

import { completude, contenuModifie, reduireContenu } from '../domain/contenuQuestion.ts'
import type { ActionContenu, Completude, ContenuEdite, ContenuEnregistre, ImageQuestion } from '../domain/contenuQuestion.ts'
import type { ActionErreurContenu, ErreurContenu, ErreursParLigne } from '../domain/erreursContenu.ts'

/** Erreur d'un enregistrement : message du dossier, avec les messages à placer sous les lignes fautives. */
export interface ErreurEnregistrement extends ErreursParLigne {
  message: string
  requestId: string | null
  action: ActionErreurContenu
}

export type EntreeContenu =
  | { statut: 'ERREUR', erreur: ErreurContenu }
  | {
    statut: 'PRET'
    /** Dernier contenu connu du serveur : `verrouillee`, `complete` et `manques` font foi pour lui. */
    enregistre: ContenuEnregistre
    courant: ContenuEdite
    envoi: boolean
    televersement: boolean
    /** Question enregistrée depuis la dernière modification (annonce « Question enregistrée. »). */
    enregistree: boolean
    erreur: ErreurEnregistrement | null
    erreurImage: string | null
  }

/** Aperçu d'une image enregistrée : URL d'objet, ou message si le fichier n'a pas pu être lu. */
export type ApercuImage = { url: string } | { erreur: string }

export interface EtatContenus {
  /** Entrée absente = lecture à faire ou en cours. */
  entrees: Readonly<Record<number, EntreeContenu>>
  apercus: Readonly<Record<number, ApercuImage>>
  /** Change à chaque oubli : une réponse d'une époque précédente est ignorée. */
  epoque: number
}

export const ETAT_CONTENUS_INITIAL: EtatContenus = { entrees: {}, apercus: {}, epoque: 0 }

export type ActionContenus =
  | { type: 'OUBLIER' }
  | { type: 'CHARGEE', epoque: number, enregistre: ContenuEnregistre }
  | { type: 'LECTURE_ECHOUEE', epoque: number, idQuestion: number, erreur: ErreurContenu }
  | { type: 'RELIRE', idQuestion: number }
  | { type: 'MODIFIER', idQuestion: number, action: ActionContenu }
  | { type: 'ENVOI_DEBUT', idQuestion: number }
  | { type: 'ENREGISTREE', idQuestion: number, enregistre: ContenuEnregistre }
  | { type: 'ENREGISTREMENT_REFUSE', idQuestion: number, erreur: ErreurEnregistrement }
  | { type: 'TELEVERSEMENT_DEBUT', idQuestion: number }
  | { type: 'IMAGE_TELEVERSEE', idQuestion: number, image: ImageQuestion, url: string }
  | { type: 'IMAGE_REFUSEE', idQuestion: number, message: string }
  | { type: 'APERCU', idImage: number, apercu: ApercuImage }

type EntreePrete = Extract<EntreeContenu, { statut: 'PRET' }>

function entreePrete(etat: EtatContenus, idQuestion: number): EntreePrete | null {
  const entree = etat.entrees[idQuestion]
  return entree?.statut === 'PRET' ? entree : null
}

function avecEntree(etat: EtatContenus, idQuestion: number, entree: EntreeContenu): EtatContenus {
  return { ...etat, entrees: { ...etat.entrees, [idQuestion]: entree } }
}

export function reduireContenus(etat: EtatContenus, action: ActionContenus): EtatContenus {
  switch (action.type) {
    case 'OUBLIER':
      return { entrees: {}, apercus: {}, epoque: etat.epoque + 1 }

    case 'CHARGEE': {
      if (action.epoque !== etat.epoque) return etat
      const { idQuestion } = action.enregistre
      return avecEntree(etat, idQuestion, {
        statut: 'PRET',
        enregistre: action.enregistre,
        courant: action.enregistre.contenu,
        envoi: false,
        televersement: false,
        enregistree: false,
        erreur: null,
        erreurImage: null,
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
      return avecEntree(etat, action.idQuestion, {
        ...entree,
        courant: reduireContenu(entree.courant, action.action),
        enregistree: false,
        erreur: null,
        erreurImage: null,
      })
    }

    case 'ENVOI_DEBUT': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, envoi: true, enregistree: false, erreur: null })
    }

    case 'ENREGISTREE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      return avecEntree(etat, action.idQuestion, {
        statut: 'PRET',
        enregistre: action.enregistre,
        courant: action.enregistre.contenu,
        envoi: false,
        televersement: false,
        enregistree: true,
        erreur: null,
        erreurImage: null,
      })
    }

    case 'ENREGISTREMENT_REFUSE': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, envoi: false, erreur: action.erreur })
    }

    case 'TELEVERSEMENT_DEBUT': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, televersement: true, erreurImage: null })
    }

    case 'IMAGE_TELEVERSEE': {
      const entree = entreePrete(etat, action.idQuestion)
      if (entree === null) return etat
      return {
        ...avecEntree(etat, action.idQuestion, {
          ...entree,
          courant: reduireContenu(entree.courant, { type: 'IMAGE', valeur: action.image }),
          televersement: false,
          enregistree: false,
          erreur: null,
          erreurImage: null,
        }),
        apercus: { ...etat.apercus, [action.image.idImage]: { url: action.url } },
      }
    }

    case 'IMAGE_REFUSEE': {
      const entree = entreePrete(etat, action.idQuestion)
      return entree === null ? etat : avecEntree(etat, action.idQuestion, { ...entree, televersement: false, erreurImage: action.message })
    }

    case 'APERCU':
      return { ...etat, apercus: { ...etat.apercus, [action.idImage]: action.apercu } }
  }
}

// ---- Lectures dérivées

export function estModifiee(entree: EntreeContenu): boolean {
  return entree.statut === 'PRET' && contenuModifie(entree.courant, entree.enregistre.contenu)
}

/** Complétude affichée : celle du back pour le contenu enregistré, celle du front pour une saisie non enregistrée. */
export function completudeAffichee(entree: EntreePrete): Completude {
  return estModifiee(entree)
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
