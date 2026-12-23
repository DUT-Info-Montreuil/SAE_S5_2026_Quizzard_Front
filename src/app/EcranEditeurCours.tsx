import { useState } from 'react'
import { Navigate, useBlocker, useNavigate } from 'react-router'
import { listerClassements } from '../features/classement/api/classementApi.ts'
import { useEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { OptionsEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { ChargeurClassements } from '../features/cours/application/useListeClassements.ts'
import type { EtatEditeur } from '../features/cours/domain/machineEditeur.ts'
import { EditeurCours } from '../features/cours/presentation/EditeurCours.tsx'
import { lireDeroule } from '../features/quiz/api/derouleApi.ts'
import { useDeroule } from '../features/quiz/application/useDeroule.ts'
import { useDureeQuiz } from '../features/quiz/application/useDureeQuiz.ts'
import type { ApiDureeQuiz, DureeQuizConnectee } from '../features/quiz/application/useDureeQuiz.ts'
import type { ApiDeroule, DerouleConnecte } from '../features/quiz/application/useDeroule.ts'
import { avecDerouleDeQuestion, CHAMP_DELAI_PASSAGE, champEcrans, derouleDeQuestion } from '../features/quiz/domain/deroule.ts'
import { BarreQuiz } from '../features/quiz/presentation/BarreQuiz.tsx'
import { ChampDureeQuiz } from '../features/quiz/presentation/ChampDureeQuiz.tsx'
import { PanneauDeroule } from '../features/quiz/presentation/PanneauDeroule.tsx'
import type { SeanceLancee } from '../features/seance/domain/seanceAnimee.ts'
import { BoutonLancerPresentation } from '../features/seance/presentation/BoutonLancerPresentation.tsx'
import { estEcranProjete, routeEditeur, routePresentation, routeSeance } from './adressesSeance.ts'
import { DialogueModificationsNonEnregistrees } from './DialogueModificationsNonEnregistrees.tsx'
import { LienRetourMesCours } from './LienRetourMesCours.tsx'
import { routeConnexion } from './retourConnexion.ts'
import { useQuestionsEditeur } from './useQuestionsEditeur.tsx'
import type { OptionsContenusEditeur } from './useQuestionsEditeur.tsx'

/** Page de quiz sélectionnée (avec son quiz) ; `null` sinon. */
function pageQuizDeLaSelection(etat: EtatEditeur) {
  if ((etat.nom !== 'PRET' && etat.nom !== 'LECTURE_SEULE') || etat.selection.genre !== 'PAGE_INSEREE') return null
  const { idPage } = etat.selection
  const page = etat.pages.find((p) => p.idPage === idPage)
  return page?.type === 'QUIZ' && page.idQuiz !== undefined ? { ...page, idQuiz: page.idQuiz } : null
}

/** Quiz de la page de quiz sélectionnée, proposé en premier au lancement ; `null` sinon. */
function quizDeLaSelection(etat: EtatEditeur): number | null {
  return pageQuizDeLaSelection(etat)?.idQuiz ?? null
}

// TODO(UC14): textes absents de la spec (provisoires).
const LIBELLES_DEROULE = {
  chargement: 'Lecture du déroulé…',
}

/**
 * Éléments 14 à 17 de E3 (UC14) pour la page de quiz sélectionnée : barre au-dessus de l'aperçu (mode, cours en
 * séance) et carte « Après la question » (passage, écrans de la question de la page), placée sous le contenu et le
 * barème de la question, avec la durée par défaut (UC5) dans la barre. « Enregistrer » (élément 10, en-tête)
 * enregistre aussi le déroulé et la durée. Branchés ici : la feature
 * `cours` ne connaît pas la feature `quiz`.
 */
function zonesDeroule(
  d: DerouleConnecte, duree: DureeQuizConnectee, idQuestion: number | null, avant: number | null, apres: number | null,
  coursArchive: boolean,
) {
  const desactive = coursArchive || d.lectureSeule || d.enregistrement || d.statut !== 'PRET'
  const vue = derouleDeQuestion(d.deroule, idQuestion)
  const modifierVue = (modifie: typeof vue) => d.modifier(avecDerouleDeQuestion(d.deroule, idQuestion, modifie))
  // « Enregistrer » (élément 10, en-tête) : déroulé (UC14) et durée par défaut (UC5), chacun s'il a changé.
  const derouleModifie = !coursArchive && d.statut === 'PRET' && !d.lectureSeule && d.modifie
  const dureeModifiee = !coursArchive && duree.statut === 'PRET' && !duree.lectureSeule && duree.modifie
  const enregistrer = () => {
    if (derouleModifie) d.enregistrer()
    if (dureeModifiee) duree.enregistrer()
  }
  const barre = d.statut === 'PRET' && (
    <BarreQuiz avant={avant} apres={apres} deroule={vue} desactive={desactive} onChange={modifierVue}>
      {duree.statut === 'PRET' && (
        <ChampDureeQuiz
          valeur={duree.valeur}
          desactive={coursArchive || duree.lectureSeule || duree.enregistrement}
          erreur={duree.erreurChamp}
          onChange={duree.modifier}
        />
      )}
    </BarreQuiz>
  )
  const panneau = (
    <>
      {d.statut === 'CHARGEMENT' && <p role="status">{LIBELLES_DEROULE.chargement}</p>}
      {d.statut === 'PRET' && (
        <PanneauDeroule
          deroule={vue}
          lectureSeule={desactive}
          erreurPassage={d.champs[CHAMP_DELAI_PASSAGE]}
          erreurEcrans={idQuestion === null ? undefined : d.champs[champEcrans(idQuestion)]}
          onDeroule={modifierVue}
        />
      )}
      <p role={d.statut === 'ERREUR' || d.lectureSeule ? 'alert' : 'status'}>{d.message ?? ''}</p>
      {duree.message !== null && <p role="alert">{duree.message}</p>}
    </>
  )
  return {
    barre: barre || undefined,
    panneau,
    modifie: derouleModifie || dureeModifiee,
    enCours: d.enregistrement || duree.enregistrement,
    enregistrer,
  }
}

/**
 * Éditeur E3 branché sur le back ; un 401 (état CONNEXION) mène à l'écran de connexion avec le retour (D5).
 * Élément 11 (UC7) : branché ici, la feature `cours` ne connaît pas la feature `seance`. Lancement ou reprise → E13, ou E5
 * pour un quiz noté ou en passage automatique (QUIZZARD-181).
 * Éléments 4, 5, 6, 7, 10, 13 et 18 (UC4) : le contenu des questions, de la feature `quiz`, est branché de la même façon
 * (`useQuestionsEditeur`), avec le barème et la durée des questions (éléments 8 et 12, UC13) et le déroulé du quiz
 * (éléments 14 à 17, UC14).
 * Quitter E3 avec des modifications non enregistrées (QUIZZARD-149) : confirmation, pour « ← Mes cours », le bouton
 * précédent du navigateur et « Lancer ».
 * Classements (UC11) : la liste du dialogue d'insertion vient de la feature `classement`, fournie ici pour la même raison.
 */
export function EcranEditeurCours({
  idCours, options, contenus, apiDeroule, apiDuree, chargerClassements = listerClassements,
}: {
  idCours: number
  options?: OptionsEditeurCours
  /** API du contenu des questions : injectables pour les tests et la démo. */
  contenus?: OptionsContenusEditeur
  /** Faux back du déroulé (tests) ; le vrai par défaut. */
  apiDeroule?: ApiDeroule
  /** Faux back de la durée du quiz (tests) ; le vrai par défaut. */
  apiDuree?: ApiDureeQuiz
  /** `GET /api/classements` par défaut ; une fausse lecture dans les tests. */
  chargerClassements?: ChargeurClassements
}) {
  const editeur = useEditeurCours(idCours, options)
  const pageQuiz = pageQuizDeLaSelection(editeur.etat)
  const deroule = useDeroule(pageQuiz?.idQuiz ?? null, apiDeroule)
  const duree = useDureeQuiz(pageQuiz?.idQuiz ?? null, apiDuree)
  const navigate = useNavigate()
  const retour = routeEditeur(idCours)
  const { etat } = editeur

  // Emplacement de la page de quiz : entre la page du PDF qui la précède et la suivante (absentes au bord).
  const zones = pageQuiz === null || (etat.nom !== 'PRET' && etat.nom !== 'LECTURE_SEULE')
    ? null
    : zonesDeroule(
      deroule,
      duree,
      pageQuiz.idQuestion ?? null,
      pageQuiz.numeroPage >= 1 ? pageQuiz.numeroPage : null,
      pageQuiz.numeroPage < etat.nbPages ? pageQuiz.numeroPage + 1 : null,
      etat.nom === 'LECTURE_SEULE',
    )
  const questions = useQuestionsEditeur(
    editeur, () => navigate(routeConnexion(retour)), contenus, zones, duree.enregistree,
  )

  // Départ retenu tant que l'enseignant n'a pas confirmé. Session expirée : rien ne peut plus être enregistré, on laisse
  // aller à la connexion. Séance lancée ou reprise : la confirmation a déjà eu lieu avant le lancement.
  const { modificationsNonEnregistrees } = questions
  const depart = useBlocker(({ currentLocation, nextLocation }) => modificationsNonEnregistrees
    && nextLocation.pathname !== currentLocation.pathname
    && nextLocation.pathname !== '/connexion'
    && !estEcranProjete(nextLocation.pathname))
  const [lancementRetenu, setLancementRetenu] = useState<(() => void) | null>(null)

  if (etat.nom === 'CONNEXION') return <Navigate to={routeConnexion(retour)} replace />

  /**
   * Écran projeté d'une séance lancée ou reprise (QUIZZARD-181) : la présentation du cours (E13) pour un quiz de ce cours,
   * non noté et en passage manuel ; sinon E5. En passage automatique, le back enchaîne seul les questions. Déroulé
   * illisible : E5, qui sait animer tous les quiz.
   */
  const ouvrirSeance = async ({ idSession, idQuiz, modeNote }: SeanceLancee, idsQuiz: readonly number[]) => {
    let avecCours = false
    if (idQuiz !== undefined && modeNote === false && idsQuiz.includes(idQuiz)) {
      try {
        avecCours = (await (apiDeroule?.lireDeroule ?? lireDeroule)(idQuiz)).deroule.passage === 'MANUEL'
      } catch {
        // E5 relit la séance et affiche lui-même une panne ou une session expirée.
      }
    }
    if (avecCours) void navigate(routePresentation(idCours, idSession))
    else void navigate(routeSeance(idSession), { state: { retour } })
  }

  // Cours archivé (lecture seule) : le back refuse le lancement (404), le bouton n'est pas proposé.
  const lancement = etat.nom === 'PRET' && (
    <BoutonLancerPresentation
      quiz={etat.quiz}
      idQuizPropose={quizDeLaSelection(etat)}
      // Quiz (proposé ou choisi dans la liste) avec une question connue incomplète : bouton désactivé ; sinon le 422
      // QUIZ_INCOMPLET du back fait foi (plan UC7, Q2 ; QUIZZARD-61).
      quizPret={questions.quizPret}
      avantLancement={modificationsNonEnregistrees ? (continuer) => setLancementRetenu(() => continuer) : undefined}
      onSeance={(seance) => void ouvrirSeance(seance, etat.quiz.map((q) => q.idQuiz))}
      onNonConnecte={() => navigate(routeConnexion(retour))}
    />
  )

  return (
    <EditeurCours
      {...editeur}
      chargerClassements={chargerClassements}
      retour={<LienRetourMesCours />}
      actionsEntete={lancement ? <>{questions.enregistrer}{lancement}</> : undefined}
      barreQuiz={zones?.barre}
      apercuQuiz={questions.apercuQuiz}
      // Cours archivé : le contenu des questions n'est pas lu (état PRET seulement), le déroulé reste consultable.
      panneau={questions.panneau ?? (zones && <div className="panneau-question">{zones.panneau}</div>)}
      detailsPages={questions.detailsPages}
      suppressionBloquee={questions.suppressionBloquee}
      dialogueDepart={(depart.state === 'blocked' || lancementRetenu !== null) && (
        <DialogueModificationsNonEnregistrees
          onRester={() => {
            setLancementRetenu(null)
            depart.reset?.()
          }}
          onQuitter={() => {
            setLancementRetenu(null)
            if (depart.state === 'blocked') depart.proceed()
            else lancementRetenu?.()
          }}
        />
      )}
    />
  )
}
