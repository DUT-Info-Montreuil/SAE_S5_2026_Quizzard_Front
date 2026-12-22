// Assemblage de E3 pour l'UC4 « Choisir le type de question » (plan UC4, B5) : relie l'éditeur de la feature `cours` et le
// contenu des questions de la feature `quiz`, qui ne s'importent pas l'une l'autre (CLAUDE.md, règle 1). Rend à
// `EcranEditeurCours` les éléments à placer dans E3 : aperçu de la question (4 et 18), panneau (5, 6, 7 et 13), bouton
// « Enregistrer » (10), l'état « quiz prêt » du bouton « Lancer » (11) et, pour l'UC13, le barème et la durée de chaque
// question (éléments 12 et 8, aperçu, détail « QCM · 30 s » de la bande des pages). Le déroulé du quiz (UC14, éléments
// 15 et 16) se place sous la question et s'enregistre avec elle.

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import type { EditeurCoursConnecte } from '../features/cours/application/useEditeurCours.ts'
import type { PageInseree } from '../features/cours/domain/cours.ts'
import type { EtatEditeur } from '../features/cours/domain/machineEditeur.ts'
import { useContenusQuestions } from '../features/quiz/application/useContenusQuestions.ts'
import type { ApiContenus, UrlsObjet } from '../features/quiz/application/useContenusQuestions.ts'
import type { DureeQuiz } from '../features/quiz/domain/dureeQuiz.ts'
import { ApercuContenu } from '../features/quiz/presentation/ApercuContenu.tsx'
import { BoutonEnregistrer } from '../features/quiz/presentation/BoutonEnregistrer.tsx'
import { LIBELLES_QUIZ } from '../features/quiz/presentation/libellesQuiz.ts'
import { PanneauContenu } from '../features/quiz/presentation/PanneauContenu.tsx'

/** Options du contenu des questions ; injectables pour les tests et la démo. */
export interface OptionsContenusEditeur {
  api?: ApiContenus
  urls?: UrlsObjet
}

export interface QuestionsEditeur {
  /**
   * Faux pour un quiz du cours dont une question est connue incomplète côté serveur (UC4, plan D12) ; vaut pour
   * chaque quiz, y compris celui choisi dans la liste de « Lancer » (QUIZZARD-61).
   */
  quizPret: (idQuiz: number) => boolean
  /** Élément 10 « Enregistrer » ; `null` hors de l'état PRET. */
  enregistrer: ReactNode
  /** Éléments 4 et 18 pour la page de quiz sélectionnée ; `undefined` : l'encadré de l'UC3 reste. */
  apercuQuiz: ReactNode
  /** Éléments 5, 6, 7, 8, 12 et 13 pour la page de quiz sélectionnée ; `undefined` : l'emplacement de l'UC3 reste. */
  panneau: ReactNode
  /** « QCM · 30 s » de chaque page de quiz dont la question est lue (bande des pages) ; `undefined` hors de l'état PRET. */
  detailsPages: ReadonlyMap<number, string> | undefined
  /**
   * « Supprimer la question » grisé (QUIZZARD-143) : `modifiable` faux dans le barème de la question sélectionnée, le quiz
   * a une séance préparée ou en cours. Tant que le barème n'est pas lu, le bouton reste actif (le 409 du back fait foi).
   */
  suppressionBloquee: boolean
  /** Une question ou le déroulé a des modifications non enregistrées : confirmation avant de quitter E3 (QUIZZARD-149). */
  modificationsNonEnregistrees: boolean
}

/**
 * Déroulé du quiz de la page sélectionnée (UC14), assemblé par `EcranEditeurCours` : sa carte se place sous le contenu
 * et le barème de la question, et le même « Enregistrer » l'enregistre.
 */
export interface DerouleEditeur {
  panneau: ReactNode
  /** Modifications du déroulé non enregistrées. */
  modifie: boolean
  enCours: boolean
  enregistrer(): void
}

type PageQuestion = PageInseree & { idQuestion: number }

/** Page de quiz dont le back donne la question : son contenu s'édite dans E3. */
const estPageQuestion = (page: PageInseree): page is PageQuestion => page.type === 'QUIZ' && page.idQuestion !== undefined

/** Page de quiz sélectionnée, avec sa question ; `null` pour une page du PDF, un classement ou une page sans question. */
function pageQuestionDeLaSelection(etat: EtatEditeur): PageQuestion | null {
  if (etat.nom !== 'PRET' || etat.selection.genre !== 'PAGE_INSEREE') return null
  const { idPage } = etat.selection
  const page = etat.pages.find((p) => p.idPage === idPage)
  return page !== undefined && estPageQuestion(page) ? page : null
}

/**
 * Contenu des questions des pages de quiz dans E3. Les questions de **toutes** les pages sont lues pour connaître la
 * complétude de chaque quiz ; seul l'état PRET les lit (cours archivé : le back répond `404`, rien n'est lu).
 * `onNonConnecte` : un `401` mène à l'écran de connexion.
 */
export function useQuestionsEditeur(
  editeur: EditeurCoursConnecte,
  onNonConnecte: () => void,
  options?: OptionsContenusEditeur,
  /** Déroulé du quiz de la page sélectionnée (UC14) ; `null` hors d'une page de quiz. */
  deroule: DerouleEditeur | null = null,
  /** Durée du quiz qui vient d'être enregistrée (UC5) : reportée sur ses questions (QUIZZARD-171). */
  dureeEnregistree: DureeQuiz | null = null,
): QuestionsEditeur {
  const { etat } = editeur
  const pagesQuestions = etat.nom === 'PRET' ? etat.pages.filter(estPageQuestion) : []
  const pageAffichee = pageQuestionDeLaSelection(etat)
  const idAffichee = pageAffichee?.idQuestion ?? null

  const questions = useContenusQuestions({
    idsQuestions: pagesQuestions.map((p) => p.idQuestion),
    actif: etat.nom === 'PRET',
    idQuestionAffichee: idAffichee,
    api: options?.api,
    urls: options?.urls,
    onNonConnecte,
    // Question verrouillée : le serveur a créé une copie, les pages portent un nouvel `idQuestion`.
    onQuestionRemplacee: editeur.onRecharger,
  })

  const { appliquerDureeQuiz } = questions
  useEffect(() => {
    if (dureeEnregistree !== null) appliquerDureeQuiz(dureeEnregistree)
  }, [dureeEnregistree, appliquerDureeQuiz])

  if (etat.nom !== 'PRET') {
    return {
      quizPret: () => true, enregistrer: null, apercuQuiz: undefined, panneau: undefined, detailsPages: undefined,
      suppressionBloquee: false, modificationsNonEnregistrees: false,
    }
  }

  // Chaque quiz du cours, y compris celui choisi dans la liste de « Lancer » quand aucune page n'est sélectionnée
  // (QUIZZARD-61) : une question connue incomplète désactive le bouton ; une question pas encore lue ne bloque pas
  // (le 422 du back fait foi, UC7).
  const quizPret = (idQuiz: number) =>
    questions.quizPret(pagesQuestions.filter((p) => p.idQuiz === idQuiz).map((p) => p.idQuestion))

  // Détail de la bande des pages : type et durée de la saisie en cours, pour les questions lues (UC13, D7).
  const detailsPages = new Map<number, string>()
  for (const page of pagesQuestions) {
    const v = questions.vue(page.idQuestion)
    if (v.statut === 'PRET') detailsPages.set(page.idPage, LIBELLES_QUIZ.detailPage(v.courant.type, v.dureeAffichee))
  }

  const vue = idAffichee === null ? null : questions.vue(idAffichee)
  // Élément 10 : enregistre la question de la page et le déroulé du quiz, chacun s'il est modifié (UC4, UC13, UC14).
  const contenuModifie = vue?.statut === 'PRET' && vue.modifie
  const derouleModifie = deroule?.modifie ?? false
  const modificationsNonEnregistrees = questions.brouillonModifie || derouleModifie
  const enregistrer = (
    <BoutonEnregistrer
      modifie={contenuModifie || derouleModifie}
      enCours={(vue?.statut === 'PRET' && vue.envoi) || (deroule?.enCours ?? false)}
      // Seule une question modifiée et invalide bloque : le déroulé est vérifié par son propre hook.
      bloque={contenuModifie && !(vue?.statut === 'PRET' && vue.peutEnregistrer)}
      alerterAvantDepart={modificationsNonEnregistrees}
      onEnregistrer={() => {
        if (contenuModifie && idAffichee !== null) questions.enregistrer(idAffichee)
        if (derouleModifie) deroule?.enregistrer()
      }}
    />
  )
  const suppressionBloquee = vue?.statut === 'PRET' && !vue.bareme.modifiable
  if (pageAffichee === null || idAffichee === null || vue === null) {
    const panneau = deroule === null ? undefined : <div className="panneau-question">{deroule.panneau}</div>
    return { quizPret, enregistrer, apercuQuiz: undefined, panneau, detailsPages, suppressionBloquee, modificationsNonEnregistrees }
  }

  const memeQuiz = pagesQuestions.filter((p) => p.idQuiz === pageAffichee.idQuiz)
  return {
    quizPret,
    enregistrer,
    detailsPages,
    suppressionBloquee,
    modificationsNonEnregistrees,
    apercuQuiz: (
      <ApercuContenu
        vue={vue}
        titreQuiz={pageAffichee.titreQuiz ?? ''}
        numero={memeQuiz.findIndex((p) => p.idPage === pageAffichee.idPage) + 1}
        total={memeQuiz.length}
        onChoisirImage={(fichier) => questions.choisirImage(idAffichee, fichier)}
        onRetirerImage={() => questions.modifier(idAffichee, { type: 'IMAGE', valeur: null })}
        onRelire={() => questions.relire(idAffichee)}
      />
    ),
    panneau: (
      <div className="panneau-question">
        <PanneauContenu
          vue={vue}
          onAction={(action) => questions.modifier(idAffichee, action)}
          onTesterMotif={questions.testerMotif}
          onRecharger={editeur.onRecharger}
          onChoisirImageReponse={(cible, fichier) => questions.choisirImage(idAffichee, fichier, cible)}
        />
        {deroule?.panneau}
      </div>
    ),
  }
}
