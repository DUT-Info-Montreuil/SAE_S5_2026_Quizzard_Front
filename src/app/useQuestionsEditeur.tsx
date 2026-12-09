// Assemblage de E3 pour l'UC4 « Choisir le type de question » (plan UC4, B5) : relie l'éditeur de la feature `cours` et le
// contenu des questions de la feature `quiz`, qui ne s'importent pas l'une l'autre (CLAUDE.md, règle 1). Rend à
// `EcranEditeurCours` les éléments à placer dans E3 : aperçu de la question (4 et 18), panneau (5, 6, 7 et 13), bouton
// « Enregistrer » (10) et l'état « quiz prêt » du bouton « Lancer » (11).

import type { ReactNode } from 'react'
import type { EditeurCoursConnecte } from '../features/cours/application/useEditeurCours.ts'
import type { PageInseree } from '../features/cours/domain/cours.ts'
import type { EtatEditeur } from '../features/cours/domain/machineEditeur.ts'
import { useContenusQuestions } from '../features/quiz/application/useContenusQuestions.ts'
import type { ApiContenus, UrlsObjet } from '../features/quiz/application/useContenusQuestions.ts'
import { ApercuContenu } from '../features/quiz/presentation/ApercuContenu.tsx'
import { BoutonEnregistrer } from '../features/quiz/presentation/BoutonEnregistrer.tsx'
import { PanneauContenu } from '../features/quiz/presentation/PanneauContenu.tsx'

/** Options du contenu des questions ; injectables pour les tests et la démo. */
export interface OptionsContenusEditeur {
  api?: ApiContenus
  urls?: UrlsObjet
}

export interface QuestionsEditeur {
  /** Faux si une question du quiz que « Lancer » lance est connue incomplète côté serveur (UC4, plan D12). */
  quizPret: boolean
  /** Élément 10 « Enregistrer » ; `null` hors de l'état PRET. */
  enregistrer: ReactNode
  /** Éléments 4 et 18 pour la page de quiz sélectionnée ; `undefined` : l'encadré de l'UC3 reste. */
  apercuQuiz: ReactNode
  /** Éléments 5, 6, 7 et 13 pour la page de quiz sélectionnée ; `undefined` : l'emplacement de l'UC3 reste. */
  panneau: ReactNode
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

  if (etat.nom !== 'PRET') return { quizPret: true, enregistrer: null, apercuQuiz: undefined, panneau: undefined }

  // Quiz que « Lancer » lance : celui de la page sélectionnée, sinon l'unique quiz du cours. Une question connue
  // incomplète désactive le bouton ; une question pas encore lue ne bloque pas (le 422 du back fait foi, UC7).
  const idQuizALancer = pageAffichee?.idQuiz ?? (etat.quiz.length === 1 ? etat.quiz[0].idQuiz : null)
  const quizPret = idQuizALancer === null
    || questions.quizPret(pagesQuestions.filter((p) => p.idQuiz === idQuizALancer).map((p) => p.idQuestion))

  const vue = idAffichee === null ? null : questions.vue(idAffichee)
  const enregistrer = (
    <BoutonEnregistrer
      modifie={vue?.statut === 'PRET' && vue.modifie}
      enCours={vue?.statut === 'PRET' && vue.envoi}
      alerterAvantDepart={questions.brouillonModifie}
      onEnregistrer={() => idAffichee !== null && questions.enregistrer(idAffichee)}
    />
  )
  if (pageAffichee === null || idAffichee === null || vue === null) {
    return { quizPret, enregistrer, apercuQuiz: undefined, panneau: undefined }
  }

  const memeQuiz = pagesQuestions.filter((p) => p.idQuiz === pageAffichee.idQuiz)
  return {
    quizPret,
    enregistrer,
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
        />
        <p className="hors-perimetre">Éléments 8, 12 et 14 à 17 : hors périmètre UC4</p>
      </div>
    ),
  }
}
