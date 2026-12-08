// Contenu des questions d'un cours dans E3, UC4 « Choisir le type de question » (plan UC4, B3 ; D4, D5, D8, D9, D10, D12,
// D14).
// - Lecture : le contenu de TOUTES les questions des pages de quiz est lu une fois (au plus une vingtaine de `GET`) pour
//   connaître la complétude de chaque quiz sans visiter chaque page (D12). Lecture annulable ; une lecture qui échoue
//   garde son erreur (« Réessayer »), sans bloquer le reste.
// - Brouillons (D5) : le contenu édité de chaque question est gardé tant que l'éditeur est actif ; quand `actif` passe
//   à faux (rechargement, lecture seule), tout est oublié et les requêtes en cours sont annulées.
// - Enregistrement (D4) : un `PUT` tout ou rien, verrou synchrone contre le double clic, jamais de renvoi automatique.
//   Question remplacée (verrouillée, D10) : `onQuestionRemplacee` fait relire le cours par l'éditeur.
// - Image (D8) : téléversée aussitôt, aperçu par URL d'objet (libérée à l'oubli et au démontage). Test d'un motif (D9).
// Les réponses tardives d'une époque précédente sont ignorées. Aucune donnée saisie dans la console.

import { useEffect, useReducer, useRef, useState } from 'react'
import { enregistrerContenu, lireContenu, lireImage, televerserImage, testerMotif } from '../api/contenuApi.ts'
import { contenuModifie, preparerEnvoi } from '../domain/contenuQuestion.ts'
import type { ActionContenu, Completude, ContenuEdite, ModeMotif } from '../domain/contenuQuestion.ts'
import { lireErreurContenu, MESSAGES_CONTENU, repartirChamps } from '../domain/erreursContenu.ts'
import type { ErreurContenu } from '../domain/erreursContenu.ts'
import { refusImage, typeImageDepuisOctets } from '../domain/imageQuestion.ts'
import {
  brouillonModifie, completudeAffichee, estModifiee, ETAT_CONTENUS_INITIAL, quizPret, reduireContenus,
} from './etatContenus.ts'
import type { ApercuImage, ErreurEnregistrement } from './etatContenus.ts'

/** Routes utilisées ; injectables pour les tests et la démo. */
export interface ApiContenus {
  lireContenu: typeof lireContenu
  enregistrerContenu: typeof enregistrerContenu
  televerserImage: typeof televerserImage
  lireImage: typeof lireImage
  testerMotif: typeof testerMotif
}

/** URL d'objet des images (aperçu) ; injectable : jsdom ne les connaît pas. */
export interface UrlsObjet {
  creer(blob: Blob): string
  liberer(url: string): void
}

const API_CONTENUS: ApiContenus = { lireContenu, enregistrerContenu, televerserImage, lireImage, testerMotif }
const URLS_NAVIGATEUR: UrlsObjet = {
  creer: (blob) => URL.createObjectURL(blob),
  liberer: (url) => URL.revokeObjectURL(url),
}

export interface OptionsContenusQuestions {
  /** Questions des pages de quiz du cours, dans l'ordre de la bande des pages. */
  idsQuestions: readonly number[]
  /** Faux (éditeur en chargement, en erreur ou en lecture seule) : rien n'est lu et tout est oublié. */
  actif: boolean
  /** Question dont l'aperçu d'image est lu ; `null` si aucune page de quiz n'est sélectionnée. */
  idQuestionAffichee: number | null
  api?: ApiContenus
  urls?: UrlsObjet
  /** Un 401 : l'écran mène à la connexion. */
  onNonConnecte(): void
  /** Le contenu d'une question verrouillée a créé une copie : l'éditeur relit le cours (D10). */
  onQuestionRemplacee(): void
}

/** Ce que l'écran sait d'une question. */
export type VueQuestion =
  | { statut: 'CHARGEMENT' }
  | { statut: 'ERREUR', erreur: ErreurContenu }
  | {
    statut: 'PRET'
    courant: ContenuEdite
    verrouillee: boolean
    completude: Completude
    modifie: boolean
    envoi: boolean
    televersement: boolean
    enregistree: boolean
    erreur: ErreurEnregistrement | null
    erreurImage: string | null
    /** Aperçu de l'image de la question ; `null` tant qu'il n'est pas lu ou sans image. */
    apercu: ApercuImage | null
  }

export type ResultatTestMotif = { ok: true, correspond: boolean } | { ok: false, message: string }

export interface ContenusQuestions {
  vue(idQuestion: number): VueQuestion
  /** Faux si une question des `idsQuestions` est connue incomplète côté serveur (D12). */
  quizPret(idsQuestions: readonly number[]): boolean
  /** Vrai si un brouillon n'est pas enregistré : l'alerte du navigateur à la fermeture de l'onglet (D5). */
  brouillonModifie: boolean
  modifier(idQuestion: number, action: ActionContenu): void
  enregistrer(idQuestion: number): void
  choisirImage(idQuestion: number, fichier: File): void
  testerMotif(motif: string, modeMotif: ModeMotif, exemple: string): Promise<ResultatTestMotif>
  /** Relit une question dont la lecture a échoué. */
  relire(idQuestion: number): void
}

export function useContenusQuestions(options: OptionsContenusQuestions): ContenusQuestions {
  const { idsQuestions, actif, idQuestionAffichee } = options
  // Lues au premier rendu seulement : changer d'API en cours de route relancerait les lectures.
  const [{ api, urls }] = useState(() => ({ api: options.api ?? API_CONTENUS, urls: options.urls ?? URLS_NAVIGATEUR }))
  const [etat, envoyer] = useReducer(reduireContenus, ETAT_CONTENUS_INITIAL)

  // Dernières fonctions de rappel, lisibles par les réponses asynchrones sans relancer d'effet.
  const rappels = useRef({ onNonConnecte: options.onNonConnecte, onQuestionRemplacee: options.onQuestionRemplacee })
  useEffect(() => {
    rappels.current = { onNonConnecte: options.onNonConnecte, onQuestionRemplacee: options.onQuestionRemplacee }
  })

  // Passage à « inactif » : tout est oublié (rechargement de l'éditeur, D5). Ajustement pendant le rendu, comme le
  // prévoit React pour un état qui dépend d'une propriété.
  const [actifPrecedent, setActifPrecedent] = useState(actif)
  if (actif !== actifPrecedent) {
    setActifPrecedent(actif)
    if (!actif) envoyer({ type: 'OUBLIER' })
  }

  const lecturesEnCours = useRef(new Map<number, AbortController>())
  const apercusEnCours = useRef(new Map<number, AbortController>())
  const operations = useRef(new Set<AbortController>())
  const envoisEnCours = useRef(new Set<number>())
  const urlsCreees = useRef<string[]>([])

  // Changement d'époque et démontage : requêtes annulées, URL d'objet libérées.
  const { epoque } = etat
  useEffect(() => {
    const lectures = lecturesEnCours.current
    const apercus = apercusEnCours.current
    const autres = operations.current
    const envois = envoisEnCours.current
    const adresses = urlsCreees.current
    return () => {
      for (const controleur of [...lectures.values(), ...apercus.values(), ...autres]) controleur.abort()
      lectures.clear()
      apercus.clear()
      autres.clear()
      envois.clear()
      for (const adresse of adresses.splice(0)) urls.liberer(adresse)
    }
  }, [epoque, urls])

  // Lecture du contenu de chaque question pas encore lue.
  const cle = idsQuestions.join(',')
  useEffect(() => {
    if (!actif || cle === '') return
    for (const idQuestion of cle.split(',').map(Number)) {
      if (idQuestion in etat.entrees || lecturesEnCours.current.has(idQuestion)) continue
      const controleur = new AbortController()
      lecturesEnCours.current.set(idQuestion, controleur)
      const { signal } = controleur
      const epoqueDemande = epoque
      api.lireContenu(idQuestion, signal).then(
        (enregistre) => {
          if (signal.aborted) return
          lecturesEnCours.current.delete(idQuestion)
          envoyer({ type: 'CHARGEE', epoque: epoqueDemande, enregistre })
        },
        (erreur: unknown) => {
          if (signal.aborted) return
          lecturesEnCours.current.delete(idQuestion)
          const decision = lireErreurContenu(erreur, 'LIRE')
          if (decision.decision === 'CONNEXION') rappels.current.onNonConnecte()
          else envoyer({ type: 'LECTURE_ECHOUEE', epoque: epoqueDemande, idQuestion, erreur: decision.erreur })
        },
      )
    }
  }, [actif, cle, etat.entrees, epoque, api])

  // Aperçu de l'image de la question affichée, quand elle est déjà enregistrée sur le serveur.
  const entreeAffichee = idQuestionAffichee === null ? undefined : etat.entrees[idQuestionAffichee]
  const idImageAffichee = entreeAffichee?.statut === 'PRET' ? (entreeAffichee.courant.image?.idImage ?? null) : null
  useEffect(() => {
    if (!actif || idImageAffichee === null) return
    if (idImageAffichee in etat.apercus || apercusEnCours.current.has(idImageAffichee)) return
    const controleur = new AbortController()
    apercusEnCours.current.set(idImageAffichee, controleur)
    const { signal } = controleur
    api.lireImage(idImageAffichee, signal).then(
      (octets) => {
        if (signal.aborted) return
        apercusEnCours.current.delete(idImageAffichee)
        const type = typeImageDepuisOctets(new Uint8Array(octets))
        if (type === null) {
          envoyer({ type: 'APERCU', idImage: idImageAffichee, apercu: { erreur: MESSAGES_CONTENU.lectureImageEchouee } })
          return
        }
        const url = urls.creer(new Blob([octets], { type }))
        urlsCreees.current.push(url)
        envoyer({ type: 'APERCU', idImage: idImageAffichee, apercu: { url } })
      },
      (erreur: unknown) => {
        if (signal.aborted) return
        apercusEnCours.current.delete(idImageAffichee)
        const decision = lireErreurContenu(erreur, 'LIRE_IMAGE')
        if (decision.decision === 'CONNEXION') rappels.current.onNonConnecte()
        else envoyer({ type: 'APERCU', idImage: idImageAffichee, apercu: { erreur: decision.erreur.message } })
      },
    )
  }, [actif, idImageAffichee, etat.apercus, api, urls])

  async function enregistrer(idQuestion: number) {
    const entree = etat.entrees[idQuestion]
    if (entree?.statut !== 'PRET' || entree.envoi || entree.televersement || envoisEnCours.current.has(idQuestion)) return
    if (!contenuModifie(entree.courant, entree.enregistre.contenu)) return
    envoisEnCours.current.add(idQuestion)
    const controleur = new AbortController()
    operations.current.add(controleur)
    const { signal } = controleur
    const { corps, lignes } = preparerEnvoi(entree.courant)
    envoyer({ type: 'ENVOI_DEBUT', idQuestion })
    try {
      const enregistre = await api.enregistrerContenu(idQuestion, corps, signal)
      if (signal.aborted) return
      envoyer({ type: 'ENREGISTREE', idQuestion, enregistre })
      if (enregistre.idQuestionRemplacee !== null) rappels.current.onQuestionRemplacee()
    } catch (erreur) {
      if (signal.aborted) return
      const decision = lireErreurContenu(erreur, 'ENREGISTRER')
      if (decision.decision === 'CONNEXION') {
        rappels.current.onNonConnecte()
        return
      }
      const { message, requestId, action, champs } = decision.erreur
      envoyer({
        type: 'ENREGISTREMENT_REFUSE',
        idQuestion,
        erreur: { ...repartirChamps(champs, lignes), message, requestId, action },
      })
    } finally {
      operations.current.delete(controleur)
      envoisEnCours.current.delete(idQuestion)
    }
  }

  async function choisirImage(idQuestion: number, fichier: File) {
    const entree = etat.entrees[idQuestion]
    if (entree?.statut !== 'PRET' || entree.envoi || entree.televersement) return
    const refus = refusImage(fichier)
    if (refus !== null) {
      const message = refus === 'TYPE' ? MESSAGES_CONTENU.imageTypeInvalide : MESSAGES_CONTENU.imageTropVolumineuse
      envoyer({ type: 'IMAGE_REFUSEE', idQuestion, message })
      return
    }
    const controleur = new AbortController()
    operations.current.add(controleur)
    const { signal } = controleur
    envoyer({ type: 'TELEVERSEMENT_DEBUT', idQuestion })
    try {
      const { idImage, largeur, hauteur } = await api.televerserImage(fichier, signal)
      if (signal.aborted) return
      // Aperçu immédiat depuis le fichier choisi : pas de second téléchargement.
      const url = urls.creer(fichier)
      urlsCreees.current.push(url)
      envoyer({ type: 'IMAGE_TELEVERSEE', idQuestion, image: { idImage, largeur, hauteur }, url })
    } catch (erreur) {
      if (signal.aborted) return
      const decision = lireErreurContenu(erreur, 'TELEVERSER')
      if (decision.decision === 'CONNEXION') rappels.current.onNonConnecte()
      else envoyer({ type: 'IMAGE_REFUSEE', idQuestion, message: decision.erreur.message })
    } finally {
      operations.current.delete(controleur)
    }
  }

  async function tester(motif: string, modeMotif: ModeMotif, exemple: string): Promise<ResultatTestMotif> {
    const controleur = new AbortController()
    operations.current.add(controleur)
    try {
      const correspond = await api.testerMotif({ motif: motif.trim(), modeMotif, exemple }, controleur.signal)
      return { ok: true, correspond }
    } catch (erreur) {
      const decision = lireErreurContenu(erreur, 'TESTER')
      if (decision.decision === 'CONNEXION') {
        rappels.current.onNonConnecte()
        return { ok: false, message: '' }
      }
      return { ok: false, message: decision.erreur.message }
    } finally {
      operations.current.delete(controleur)
    }
  }

  return {
    vue(idQuestion) {
      const entree = etat.entrees[idQuestion]
      if (entree === undefined) return { statut: 'CHARGEMENT' }
      if (entree.statut === 'ERREUR') return { statut: 'ERREUR', erreur: entree.erreur }
      const idImage = entree.courant.image?.idImage
      return {
        statut: 'PRET',
        courant: entree.courant,
        verrouillee: entree.enregistre.verrouillee,
        completude: completudeAffichee(entree),
        modifie: estModifiee(entree),
        envoi: entree.envoi,
        televersement: entree.televersement,
        enregistree: entree.enregistree,
        erreur: entree.erreur,
        erreurImage: entree.erreurImage,
        apercu: idImage === undefined ? null : (etat.apercus[idImage] ?? null),
      }
    },
    quizPret: (ids) => quizPret(etat, ids),
    brouillonModifie: brouillonModifie(etat),
    modifier: (idQuestion, action) => envoyer({ type: 'MODIFIER', idQuestion, action }),
    enregistrer: (idQuestion) => void enregistrer(idQuestion),
    choisirImage: (idQuestion, fichier) => void choisirImage(idQuestion, fichier),
    testerMotif: tester,
    relire: (idQuestion) => envoyer({ type: 'RELIRE', idQuestion }),
  }
}
