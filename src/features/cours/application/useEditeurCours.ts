// Assemblage de l'éditeur E3, UC3 « Insérer une page de quiz » (plan UC3, B5 ; D5, D6, D8, D12, D14, D15) et UC11
// « Intégrer le classement au cours » (plan UC11, B3 : même insertion, contenu différent).
// Relie le reducer du domaine (B2), l'API et le PDF (B3) ; l'écran EditeurCours (B4) reste un composant de
// présentation qui reçoit ce que renvoie ce hook.
//
// - Chargement (état CHARGEMENT) : cours (dernière version), puis en parallèle pages insérées, quiz et PDF (téléchargé
//   et ouvert). CHARGE part une fois le document ouvert ; le nombre de pages est le `nbPages` de la version, celui que
//   le back valide (D8), pas `numPages` ; les miniatures se rendent ensuite, à la demande. Un seul document ouvert : l'ancien est fermé au rechargement et au démontage.
// - Insertion d'un quiz ou d'un classement (D12) : verrou synchrone contre le double clic, extraction du repère (échec →
//   sans repère), POST. Panne réseau : les pages sont relues (la page a peut-être été créée), jamais de renvoi
//   automatique. Le même verrou et le même parcours servent aux deux contenus.
// - Retrait et déplacement d'une page insérée (de quiz ou de classement) : même verrou que l'insertion ; après le 204 du retrait, les pages
//   sont relues (le front ne renumérote pas, D9). Panne réseau : pages relues, jamais de renvoi automatique.
// - Suppression de la question d'une page de quiz (QUIZZARD-143) : même verrou ; après le 204, et après un 404
//   QUESTION_INTROUVABLE (question déjà supprimée), les pages sont relues.
// - Quitter l'écran annule les requêtes en cours (AbortController) et libère le document PDF.

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { DocumentPdf } from '../../../shared/pdf/documentPdf.ts'
import {
  archiverQuestion,
  deplacerPage,
  insererPageClassement,
  insererPageQuiz,
  lireCours,
  lireFichierPdf,
  lirePagesInserees,
  lireQuizDuCours,
  retirerPage,
} from '../api/coursApi.ts'
import type { ResultatModification } from '../api/coursApi.ts'
import { extraireRepere } from '../api/extraireRepere.ts'
import type { Emplacement } from '../domain/cours.ts'
import { ETAT_INITIAL, insertionPossible, reduireEditeur } from '../domain/machineEditeur.ts'
import type { ActionEditeur, EtatEditeur, Selection } from '../domain/machineEditeur.ts'
import { emplacementDeplacement } from '../domain/numerotation.ts'

/** Routes utilisées par l'éditeur ; injectables pour les tests et la démo. */
export interface ApiEditeurCours {
  lireCours: typeof lireCours
  lirePagesInserees: typeof lirePagesInserees
  lireQuizDuCours: typeof lireQuizDuCours
  lireFichierPdf: typeof lireFichierPdf
  insererPageQuiz: typeof insererPageQuiz
  insererPageClassement: typeof insererPageClassement
  retirerPage: typeof retirerPage
  deplacerPage: typeof deplacerPage
  archiverQuestion: typeof archiverQuestion
}

export interface OptionsEditeurCours {
  api?: ApiEditeurCours
  /** Ouverture du PDF ; par défaut PDF.js (`shared/pdf`), qui ne tourne pas sous jsdom. */
  ouvrirPdf?: (donnees: ArrayBuffer) => Promise<DocumentPdf>
}

const API_COURS: ApiEditeurCours = {
  lireCours,
  lirePagesInserees,
  lireQuizDuCours,
  lireFichierPdf,
  insererPageQuiz,
  insererPageClassement,
  retirerPage,
  deplacerPage,
  archiverQuestion,
}

// Import dynamique : PDF.js reste dans un chunk à part, chargé seulement à l'ouverture d'un document.
const ouvrirAvecPdfJs = async (donnees: ArrayBuffer) =>
  (await import('../../../shared/pdf/documentPdf.ts')).ouvrirDocumentPdf(donnees)

/** Ce que la requête d'insertion (quiz ou classement) reçoit du hook. */
interface ContexteInsertion {
  idVersion: number
  repereTexte: string | undefined
  signal: AbortSignal
}

export interface EditeurCoursConnecte {
  etat: EtatEditeur
  rendrePage: DocumentPdf['rendrePage']
  onSelectionner(selection: Selection): void
  /** « Question » du menu d'ajout (QUIZZARD-228) : insérée tout de suite ; `idQuiz` null : nouveau quiz. */
  onInsererQuestion(emplacement: Emplacement, idQuiz: number | null): void
  /** « Classement » du menu d'ajout : ouvre le dialogue de choix du classement. */
  onOuvrirChoix(emplacement: Emplacement): void
  onAnnulerChoix(): void
  /** UC11 : insérer le classement choisi dans le dialogue. */
  onConfirmerClassement(idClassement: number): void
  /** 401 sur la liste des classements du dialogue : retour à l'écran de connexion. */
  onSessionExpiree(): void
  onRecharger(): void
  onDemanderRetrait(): void
  onConfirmerRetrait(): void
  onDemanderDeplacement(): void
  /** `emplacement` : bouton « Insérer une page » choisi pendant le déplacement. */
  onDeplacerVers(emplacement: Emplacement): void
  /** Page glissée vers un espace de la bande des pages (QUIZZARD-185) : même route que « Déplacer ». */
  onGlisserVers(idPage: number, emplacement: Emplacement): void
  /** « Supprimer la question » de la page de quiz sélectionnée (QUIZZARD-143) : ouvre la confirmation. */
  onDemanderSuppression(): void
  onConfirmerSuppression(): void
}

export function useEditeurCours(idCours: number, options: OptionsEditeurCours = {}): EditeurCoursConnecte {
  // Lues au premier rendu seulement : changer d'API en cours de route relancerait le chargement.
  const [{ api, ouvrirPdf }] = useState(() => ({ api: options.api ?? API_COURS, ouvrirPdf: options.ouvrirPdf ?? ouvrirAvecPdfJs }))
  const [etat, envoyer] = useReducer(reduireEditeur, ETAT_INITIAL)
  const documentPdf = useRef<DocumentPdf | null>(null)
  // Verrou synchrone (D12) : un second clic avant le rendu suivant voit déjà l'opération en cours (insertion,
  // retrait ou déplacement).
  const insertionEnCours = useRef(false)
  const annulationInsertion = useRef<AbortController | null>(null)

  const enChargement = etat.nom === 'CHARGEMENT'
  useEffect(() => {
    if (!enChargement) return
    const controleur = new AbortController()
    const { signal } = controleur
    // Rechargement : l'ancien document est fermé (ses miniatures sont déjà démontées).
    void documentPdf.current?.fermer()
    documentPdf.current = null

    void (async () => {
      let promessePdf: Promise<DocumentPdf> | null = null
      try {
        const cours = await api.lireCours(idCours, signal)
        const { idVersion } = cours.version
        promessePdf = api.lireFichierPdf(idCours, idVersion, signal).then(ouvrirPdf)
        const [pages, quiz, pdf] = await Promise.all([
          api.lirePagesInserees(idCours, idVersion, signal),
          api.lireQuizDuCours(idCours, idVersion, signal),
          promessePdf,
        ])
        if (signal.aborted) {
          void pdf.fermer()
          return
        }
        documentPdf.current = pdf
        envoyer({ type: 'CHARGE', cours, nbPages: cours.version.nbPages, pages, quiz })
      } catch (erreur) {
        // Échec d'une autre lecture : le document, s'il s'ouvre quand même, est libéré.
        void promessePdf?.then((pdf) => pdf.fermer(), () => undefined)
        if (signal.aborted) return
        // Réponse mal formée (Error) ou pas de réponse HTTP : `null`, texte provisoire (plan UC3, U4).
        envoyer({ type: 'ECHEC_CHARGEMENT', erreur: erreur instanceof ErreurHttp ? erreur : null })
      }
    })()

    return () => controleur.abort()
  }, [enChargement, idCours, api, ouvrirPdf])

  // Démontage : insertion annulée, document libéré.
  useEffect(() => () => {
    annulationInsertion.current?.abort()
    void documentPdf.current?.fermer()
    documentPdf.current = null
  }, [])

  const rendrePage = useCallback<DocumentPdf['rendrePage']>((numeroPage, canvas, largeur) => {
    const pdf = documentPdf.current
    // Hors PRET et LECTURE_SEULE aucune page n'est affichée : cas de garde seulement.
    if (pdf === null) return { fin: Promise.reject(new Error('Document PDF fermé')), annuler: () => undefined }
    return pdf.rendrePage(numeroPage, canvas, largeur)
  }, [])

  /**
   * Insertion d'un quiz ou d'un classement (`debut` : INSERER_QUESTION ou CONFIRMER_CLASSEMENT). `envoyerRequete` renvoie
   * l'action du reducer (201 ou refus), ou `null` quand le serveur n'a pas répondu : les pages sont alors relues (la page
   * a peut-être été créée), jamais de renvoi.
   */
  async function inserer(
    debut: ActionEditeur,
    emplacement: Emplacement,
    envoyerRequete: (contexte: ContexteInsertion) => Promise<ActionEditeur | null>,
  ) {
    const pdf = documentPdf.current
    if (insertionEnCours.current || pdf === null || etat.nom !== 'PRET') return
    insertionEnCours.current = true
    const { idVersion } = etat.cours.version
    const controleur = new AbortController()
    annulationInsertion.current = controleur
    const { signal } = controleur
    envoyer(debut)

    try {
      const repereTexte = await extraireRepere(pdf, emplacement.numeroPage)
      if (signal.aborted) return
      const action = await envoyerRequete({ idVersion, repereTexte, signal })
      if (action !== null) {
        envoyer(action)
      } else {
        // La page a peut-être été créée : relire les pages (boutons toujours désactivés), jamais renvoyer le POST.
        const pages = await api.lirePagesInserees(idCours, idVersion, signal).catch(() => null)
        if (signal.aborted) return
        envoyer({ type: 'ECHEC_RESEAU_INSERTION', pages })
      }
    } catch {
      // Annulation au démontage : rien à afficher. Toute autre exception libère les boutons.
      if (!signal.aborted) envoyer({ type: 'ECHEC_RESEAU_INSERTION', pages: null })
    } finally {
      insertionEnCours.current = false
      annulationInsertion.current = null
    }
  }

  function insererQuestion(emplacement: Emplacement, idQuiz: number | null) {
    if (!insertionPossible(etat)) return
    void inserer({ type: 'INSERER_QUESTION', emplacement, idQuiz }, emplacement, async ({ idVersion, repereTexte, signal }) => {
      const resultat = await api.insererPageQuiz(idCours, { idVersion, emplacement, idQuiz, repereTexte }, signal)
      if (resultat.resultat === 'REUSSIE') return { type: 'INSERTION_REUSSIE', reponse: resultat.reponse }
      return resultat.resultat === 'REFUSEE' ? { type: 'INSERTION_REFUSEE', erreur: resultat.erreur } : null
    })
  }

  function confirmerClassement(idClassement: number) {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CHOIX_CLASSEMENT') return
    const { emplacement } = etat.insertion
    void inserer({ type: 'CONFIRMER_CLASSEMENT', idClassement }, emplacement, async ({ idVersion, repereTexte, signal }) => {
      const resultat = await api.insererPageClassement(idCours, { idVersion, emplacement, idClassement, repereTexte }, signal)
      if (resultat.resultat === 'REUSSIE') return { type: 'INSERTION_CLASSEMENT_REUSSIE', reponse: resultat.reponse }
      return resultat.resultat === 'REFUSEE' ? { type: 'INSERTION_REFUSEE', erreur: resultat.erreur } : null
    })
  }

  /**
   * Retrait, déplacement ou suppression de la question (`debut` : CONFIRMER_RETRAIT, DEPLACER ou
   * CONFIRMER_SUPPRESSION). Retrait ou suppression réussi : pages relues ; refus : message, et pages relues si la
   * question n'existe plus (404 QUESTION_INTROUVABLE) ; panne réseau : pages relues (la page a peut-être bougé),
   * jamais de renvoi.
   */
  async function modifier(debut: ActionEditeur, envoyerRequete: (signal: AbortSignal) => Promise<ResultatModification>) {
    if (insertionEnCours.current || etat.nom !== 'PRET') return
    insertionEnCours.current = true
    const { idVersion } = etat.cours.version
    const controleur = new AbortController()
    annulationInsertion.current = controleur
    const { signal } = controleur
    const relire = () => api.lirePagesInserees(idCours, idVersion, signal).catch(() => null)
    envoyer(debut)

    try {
      const resultat = await envoyerRequete(signal)
      if (resultat.resultat === 'REFUSEE') {
        const { erreur } = resultat
        if (erreur.statut === 404 && erreur.code === 'QUESTION_INTROUVABLE') {
          const pages = await relire()
          if (signal.aborted) return
          envoyer({ type: 'MODIFICATION_REFUSEE', erreur, pages })
        } else {
          envoyer({ type: 'MODIFICATION_REFUSEE', erreur })
        }
      } else if (resultat.resultat === 'REUSSIE' && resultat.pages !== null) {
        envoyer({ type: 'DEPLACEMENT_REUSSI', pages: resultat.pages })
      } else {
        const pages = await relire()
        if (signal.aborted) return
        if (resultat.resultat === 'ECHEC_RESEAU') envoyer({ type: 'ECHEC_RESEAU_MODIFICATION', pages })
        else if (debut.type === 'CONFIRMER_SUPPRESSION') envoyer({ type: 'SUPPRESSION_REUSSIE', pages })
        else envoyer({ type: 'RETRAIT_REUSSI', pages })
      }
    } catch {
      if (!signal.aborted) envoyer({ type: 'ECHEC_RESEAU_MODIFICATION', pages: null })
    } finally {
      insertionEnCours.current = false
      annulationInsertion.current = null
    }
  }

  function confirmerRetrait() {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CONFIRMATION_RETRAIT') return
    const { idPage } = etat.insertion.page
    void modifier({ type: 'CONFIRMER_RETRAIT' }, (signal) => api.retirerPage(idPage, signal))
  }

  function confirmerSuppression() {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CONFIRMATION_SUPPRESSION') return
    const { idQuestion } = etat.insertion.page
    if (idQuestion === undefined) return
    void modifier({ type: 'CONFIRMER_SUPPRESSION' }, (signal) => api.archiverQuestion(idQuestion, signal))
  }

  function deplacerVers(emplacementChoisi: Emplacement) {
    if (etat.nom !== 'PRET' || etat.insertion.nom !== 'CHOIX_DEPLACEMENT') return
    const { page } = etat.insertion
    const emplacement = emplacementDeplacement(page, emplacementChoisi, etat.pages)
    // Un des deux espaces autour de la page : elle ne bouge pas, rien à envoyer.
    if (emplacement === null) {
      envoyer({ type: 'ANNULER_CHOIX' })
      return
    }
    void modifier({ type: 'DEPLACER', emplacement }, (signal) => api.deplacerPage(page.idPage, emplacement, signal))
  }

  function glisserVers(idPage: number, emplacementChoisi: Emplacement) {
    if (etat.nom !== 'PRET' || !insertionPossible(etat)) return
    const page = etat.pages.find((p) => p.idPage === idPage)
    const emplacement = page === undefined ? null : emplacementDeplacement(page, emplacementChoisi, etat.pages)
    if (page === undefined || emplacement === null) return
    void modifier({ type: 'GLISSER', page, emplacement }, (signal) => api.deplacerPage(idPage, emplacement, signal))
  }

  return {
    etat,
    rendrePage,
    onSelectionner: (selection) => envoyer({ type: 'SELECTIONNER', selection }),
    onInsererQuestion: insererQuestion,
    onOuvrirChoix: (emplacement) => envoyer({ type: 'OUVRIR_CHOIX', emplacement }),
    onAnnulerChoix: () => envoyer({ type: 'ANNULER_CHOIX' }),
    onConfirmerClassement: confirmerClassement,
    onSessionExpiree: () => envoyer({ type: 'SESSION_EXPIREE' }),
    // Ignoré par le reducer pendant l'envoi (D12) ; sinon l'effet de chargement relit tout (D14).
    onRecharger: () => envoyer({ type: 'RECHARGER' }),
    onDemanderRetrait: () => envoyer({ type: 'DEMANDER_RETRAIT' }),
    onConfirmerRetrait: confirmerRetrait,
    onDemanderDeplacement: () => envoyer({ type: 'DEMANDER_DEPLACEMENT' }),
    onDeplacerVers: deplacerVers,
    onGlisserVers: glisserVers,
    onDemanderSuppression: () => envoyer({ type: 'DEMANDER_SUPPRESSION' }),
    onConfirmerSuppression: confirmerSuppression,
  }
}
