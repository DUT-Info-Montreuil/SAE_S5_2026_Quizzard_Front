// Contenu et barème des questions d'un cours dans E3, UC4 « Choisir le type de question » (plan UC4, B3 ; D4, D5, D8,
// D9, D10, D12, D14) et UC13 « Paramétrer le barème d'une question » (plan UC13, D1, D2, D5, D8).
// - Lecture : le contenu ET le barème de TOUTES les questions des pages de quiz sont lus une fois, en parallèle (au plus
//   une vingtaine de pages) pour connaître la complétude de chaque quiz et le détail de la bande des pages sans visiter
//   chaque page (D12). Lecture annulable ; une lecture qui échoue garde son erreur (« Réessayer »), sans bloquer le reste.
// - Brouillons (D5) : le contenu et le barème édités de chaque question sont gardés tant que l'éditeur est actif ; quand
//   `actif` passe à faux (rechargement, lecture seule), tout est oublié et les requêtes en cours sont annulées.
// - Enregistrement (D4, UC13 D2) : un seul bouton ; le contenu (`PUT .../contenu`) puis, s'il a changé, le barème
//   (`PUT .../bareme`), chacun tout ou rien, au premier refus on s'arrête ; verrou synchrone contre le double clic, jamais
//   de renvoi automatique. Question remplacée (verrouillée, D10) : le barème part sur la copie, puis
//   `onQuestionRemplacee` fait relire le cours par l'éditeur.
// - Image (D8) : téléversée aussitôt, aperçu par URL d'objet (libérée à l'oubli et au démontage). Test d'un motif (D9).
// Les réponses tardives d'une époque précédente sont ignorées. Aucune donnée saisie dans la console.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { enregistrerBareme, lireBareme } from '../api/baremeApi.ts'
import { enregistrerContenu, lireContenu, lireImage, televerserImage, testerMotif } from '../api/contenuApi.ts'
import { controlerBareme, corpsBareme, dureeAffichee, erreursBaremeDuServeur } from '../domain/bareme.ts'
import type { BaremeEnregistre, ErreursBareme } from '../domain/bareme.ts'
import { imagesDesReponses, preparerEnvoi } from '../domain/contenuQuestion.ts'
import type { CibleImageReponse, Completude, ModeMotif } from '../domain/contenuQuestion.ts'
import { lireErreurContenu, MESSAGES_CONTENU, repartirChamps } from '../domain/erreursContenu.ts'
import type { ErreurContenu } from '../domain/erreursContenu.ts'
import { refusImage, typeImageDepuisOctets } from '../domain/imageQuestion.ts'
import type { ActionQuestion, QuestionEditee } from '../domain/questionEditee.ts'
import type { DureeQuiz } from '../domain/dureeQuiz.ts'
import {
  baremeEnvoyable, baremeEstModifie, brouillonModifie, completudeAffichee, contenuEstModifie, estModifiee,
  ETAT_CONTENUS_INITIAL, quizPret, reduireContenus,
} from './etatContenus.ts'
import type { ApercuImage, ErreurEnregistrement } from './etatContenus.ts'

/** Routes utilisées ; injectables pour les tests et la démo. */
export interface ApiContenus {
  lireContenu: typeof lireContenu
  enregistrerContenu: typeof enregistrerContenu
  lireBareme: typeof lireBareme
  enregistrerBareme: typeof enregistrerBareme
  televerserImage: typeof televerserImage
  lireImage: typeof lireImage
  testerMotif: typeof testerMotif
}

/** URL d'objet des images (aperçu) ; injectable : jsdom ne les connaît pas. */
export interface UrlsObjet {
  creer(blob: Blob): string
  liberer(url: string): void
}

const API_CONTENUS: ApiContenus = {
  lireContenu, enregistrerContenu, lireBareme, enregistrerBareme, televerserImage, lireImage, testerMotif,
}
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
    courant: QuestionEditee
    verrouillee: boolean
    completude: Completude
    /** Barème et durée du serveur : `modifiable`, `dureeEffectiveSec`, `pointsMinimumJuste` (UC13, D6). */
    bareme: BaremeEnregistre
    /** Le barème en cours d'édition diffère de celui du serveur : la phrase de l'aperçu serait périmée. */
    baremeModifie: boolean
    /** Messages sous les champs du barème : contrôle du navigateur, puis refus du serveur (UC13, D5). */
    erreursBareme: ErreursBareme
    /** Durée de la saisie en cours, ou celle du quiz si elle est connue (UC13, D4) ; `null` sinon. */
    dureeAffichee: number | null
    /** Le contenu ou le barème a changé. */
    modifie: boolean
    /** « Enregistrer » est possible : modifié, barème dans les bornes, quiz hors séance, aucun envoi en cours. */
    peutEnregistrer: boolean
    envoi: boolean
    televersement: boolean
    enregistree: boolean
    erreur: ErreurEnregistrement | null
    erreurImage: string | null
    /** Fichier refusé ou envoi échoué pour l'image d'une réponse (QUIZZARD-147). */
    erreurImageReponse: { cible: CibleImageReponse, message: string } | null
    /** Aperçu de l'image de la question ; `null` tant qu'il n'est pas lu ou sans image. */
    apercu: ApercuImage | null
    /** Aperçus des images connues, par `idImage` (images des réponses, QUIZZARD-147). */
    apercus: Readonly<Record<number, ApercuImage>>
  }

export type ResultatTestMotif = { ok: true, correspond: boolean } | { ok: false, message: string }

export interface ContenusQuestions {
  vue(idQuestion: number): VueQuestion
  /** Faux si une question des `idsQuestions` est connue incomplète côté serveur (D12). */
  quizPret(idsQuestions: readonly number[]): boolean
  /** Vrai si un brouillon n'est pas enregistré : l'alerte du navigateur à la fermeture de l'onglet (D5). */
  brouillonModifie: boolean
  modifier(idQuestion: number, action: ActionQuestion): void
  enregistrer(idQuestion: number): void
  /** `cible` : la réponse dont c'est l'image (QUIZZARD-147) ; absente : l'image de la question. */
  choisirImage(idQuestion: number, fichier: File, cible?: CibleImageReponse): void
  testerMotif(motif: string, modeMotif: ModeMotif, exemple: string): Promise<ResultatTestMotif>
  /** Relit une question dont la lecture a échoué. */
  relire(idQuestion: number): void
  /** Durée du quiz enregistrée (UC5) : reportée sur ses questions sans durée propre (QUIZZARD-171). Stable. */
  appliquerDureeQuiz(duree: DureeQuiz): void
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

  // Questions qui ne sont plus dans le cours (page retirée, question supprimée) : lecture annulée, entrée oubliée.
  const cle = idsQuestions.join(',')
  useEffect(() => {
    if (!actif) return
    const ids = cle === '' ? [] : cle.split(',').map(Number)
    for (const [idQuestion, controleur] of lecturesEnCours.current) {
      if (ids.includes(idQuestion)) continue
      controleur.abort()
      lecturesEnCours.current.delete(idQuestion)
    }
    envoyer({ type: 'GARDER', idsQuestions: ids })
  }, [actif, cle])

  // Lecture du contenu de chaque question pas encore lue.
  useEffect(() => {
    if (!actif || cle === '') return
    for (const idQuestion of cle.split(',').map(Number)) {
      if (idQuestion in etat.entrees || lecturesEnCours.current.has(idQuestion)) continue
      const controleur = new AbortController()
      lecturesEnCours.current.set(idQuestion, controleur)
      const { signal } = controleur
      const epoqueDemande = epoque
      // Contenu (UC4) et barème (UC13) en parallèle : la question n'est prête que quand les deux sont lus.
      Promise.all([api.lireContenu(idQuestion, signal), api.lireBareme(idQuestion, signal)]).then(
        ([enregistre, bareme]) => {
          if (signal.aborted) return
          lecturesEnCours.current.delete(idQuestion)
          envoyer({ type: 'CHARGEE', epoque: epoqueDemande, enregistre, bareme })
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

  // Aperçus des images de la question affichée (la sienne et celles de ses réponses, QUIZZARD-147), quand elles sont
  // déjà enregistrées sur le serveur : un fichier téléversé a déjà son aperçu.
  const entreeAffichee = idQuestionAffichee === null ? undefined : etat.entrees[idQuestionAffichee]
  const imagesAffichees = entreeAffichee?.statut === 'PRET'
    ? [entreeAffichee.courant.image, ...imagesDesReponses(entreeAffichee.courant)].flatMap((image) => image === null ? [] : [image.idImage])
    : []
  const cleImages = imagesAffichees.join(',')
  useEffect(() => {
    if (!actif || cleImages === '') return
    for (const idImage of cleImages.split(',').map(Number)) {
      if (idImage in etat.apercus || apercusEnCours.current.has(idImage)) continue
      const controleur = new AbortController()
      apercusEnCours.current.set(idImage, controleur)
      const { signal } = controleur
      api.lireImage(idImage, signal).then(
        (octets) => {
          if (signal.aborted) return
          apercusEnCours.current.delete(idImage)
          const type = typeImageDepuisOctets(new Uint8Array(octets))
          if (type === null) {
            envoyer({ type: 'APERCU', idImage, apercu: { erreur: MESSAGES_CONTENU.lectureImageEchouee } })
            return
          }
          const url = urls.creer(new Blob([octets], { type }))
          urlsCreees.current.push(url)
          envoyer({ type: 'APERCU', idImage, apercu: { url } })
        },
        (erreur: unknown) => {
          if (signal.aborted) return
          apercusEnCours.current.delete(idImage)
          const decision = lireErreurContenu(erreur, 'LIRE_IMAGE')
          if (decision.decision === 'CONNEXION') rappels.current.onNonConnecte()
          else envoyer({ type: 'APERCU', idImage, apercu: { erreur: decision.erreur.message } })
        },
      )
    }
  }, [actif, cleImages, etat.apercus, api, urls])

  async function enregistrer(idQuestion: number) {
    const entree = etat.entrees[idQuestion]
    if (entree?.statut !== 'PRET' || entree.envoi || entree.televersement || envoisEnCours.current.has(idQuestion)) return
    const contenuChange = contenuEstModifie(entree)
    const baremeChange = baremeEstModifie(entree)
    if (!contenuChange && !baremeChange) return
    // Un barème hors bornes ne part pas : son message est affiché sous le champ (le serveur ferait foi).
    if (baremeChange && !baremeEnvoyable(entree)) return
    envoisEnCours.current.add(idQuestion)
    const controleur = new AbortController()
    operations.current.add(controleur)
    const { signal } = controleur
    const { corps, lignes } = preparerEnvoi(entree.courant)
    envoyer({ type: 'ENVOI_DEBUT', idQuestion })
    // Le contenu d'abord : une question jouée est copiée (le barème part sur la copie), et un changement de type
    // règle déjà les points partiels. Étape en cours, pour savoir où placer un message d'erreur.
    let etape: 'CONTENU' | 'BAREME' = 'CONTENU'
    let idCible = idQuestion
    let remplacee = false
    try {
      if (contenuChange) {
        const enregistre = await api.enregistrerContenu(idQuestion, corps, signal)
        if (signal.aborted) return
        envoyer({ type: 'CONTENU_ENREGISTRE', idQuestion, enregistre })
        if (enregistre.idQuestionRemplacee !== null) {
          remplacee = true
          idCible = enregistre.idQuestion
        }
      }
      if (baremeChange) {
        etape = 'BAREME'
        const bareme = await api.enregistrerBareme(idCible, corpsBareme(entree.courant, entree.courant.type), signal)
        if (signal.aborted) return
        // Question remplacée : le barème de la copie n'est pas gardé ici, l'éditeur relit tout.
        if (!remplacee) envoyer({ type: 'BAREME_ENREGISTRE', idQuestion, bareme })
      }
      envoyer({ type: 'ENREGISTREMENT_TERMINE', idQuestion })
      if (remplacee) rappels.current.onQuestionRemplacee()
    } catch (erreur) {
      if (signal.aborted) return
      const decision = lireErreurContenu(erreur, 'ENREGISTRER')
      if (decision.decision === 'CONNEXION') {
        rappels.current.onNonConnecte()
        return
      }
      const { message, requestId, action, champs } = decision.erreur
      const placement = etape === 'CONTENU'
        ? { ...repartirChamps(champs, lignes), champsBareme: {} }
        : { parLigne: {}, generales: [], champsBareme: erreursBaremeDuServeur(champs) }
      envoyer({ type: 'ENREGISTREMENT_REFUSE', idQuestion, erreur: { ...placement, message, requestId, action } })
      // Le contenu a créé une copie mais le barème est refusé : les pages portent déjà la copie, l'éditeur relit (plan UC13, Q3).
      if (remplacee) rappels.current.onQuestionRemplacee()
    } finally {
      operations.current.delete(controleur)
      envoisEnCours.current.delete(idQuestion)
    }
  }

  /** Image de la question, ou d'une réponse si `cible` est donnée (QUIZZARD-147) : même envoi (`POST /api/images`). */
  async function choisirImage(idQuestion: number, fichier: File, cible?: CibleImageReponse) {
    const entree = etat.entrees[idQuestion]
    if (entree?.statut !== 'PRET' || entree.envoi || entree.televersement) return
    const refus = refusImage(fichier)
    if (refus !== null) {
      const message = refus === 'TYPE' ? MESSAGES_CONTENU.imageTypeInvalide : MESSAGES_CONTENU.imageTropVolumineuse
      envoyer({ type: 'IMAGE_REFUSEE', idQuestion, message, cible })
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
      envoyer({ type: 'IMAGE_TELEVERSEE', idQuestion, image: { idImage, largeur, hauteur }, url, cible })
    } catch (erreur) {
      if (signal.aborted) return
      const decision = lireErreurContenu(erreur, 'TELEVERSER')
      if (decision.decision === 'CONNEXION') rappels.current.onNonConnecte()
      else envoyer({ type: 'IMAGE_REFUSEE', idQuestion, message: decision.erreur.message, cible })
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

  const appliquerDureeQuiz = useCallback(({ dureeParDefautSec, questions }: DureeQuiz) =>
    envoyer({ type: 'DUREE_QUIZ', dureeParDefautSec, idsQuestions: questions.map((q) => q.idQuestion) }), [])

  return {
    vue(idQuestion) {
      const entree = etat.entrees[idQuestion]
      if (entree === undefined) return { statut: 'CHARGEMENT' }
      if (entree.statut === 'ERREUR') return { statut: 'ERREUR', erreur: entree.erreur }
      const idImage = entree.courant.image?.idImage
      const modifie = estModifiee(entree)
      return {
        statut: 'PRET',
        courant: entree.courant,
        verrouillee: entree.enregistre.verrouillee,
        completude: completudeAffichee(entree),
        bareme: entree.bareme,
        baremeModifie: baremeEstModifie(entree),
        // Les messages du serveur (422) priment sur ceux du navigateur : ils disent ce que le serveur a refusé.
        erreursBareme: { ...controlerBareme(entree.courant), ...entree.erreur?.champsBareme },
        dureeAffichee: dureeAffichee(entree.courant, entree.bareme),
        modifie,
        peutEnregistrer: modifie && baremeEnvoyable(entree) && !entree.envoi && !entree.televersement
          && (entree.bareme.modifiable || !baremeEstModifie(entree)),
        envoi: entree.envoi,
        televersement: entree.televersement,
        enregistree: entree.enregistree,
        erreur: entree.erreur,
        erreurImage: entree.erreurImage,
        erreurImageReponse: entree.erreurImageReponse,
        apercu: idImage === undefined ? null : (etat.apercus[idImage] ?? null),
        apercus: etat.apercus,
      }
    },
    quizPret: (ids) => quizPret(etat, ids),
    brouillonModifie: brouillonModifie(etat),
    modifier: (idQuestion, action) => envoyer({ type: 'MODIFIER', idQuestion, action }),
    enregistrer: (idQuestion) => void enregistrer(idQuestion),
    choisirImage: (idQuestion, fichier, cible) => void choisirImage(idQuestion, fichier, cible),
    testerMotif: tester,
    relire: (idQuestion) => envoyer({ type: 'RELIRE', idQuestion }),
    appliquerDureeQuiz,
  }
}
