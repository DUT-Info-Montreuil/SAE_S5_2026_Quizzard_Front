import { Navigate, useNavigate } from 'react-router'
import { useEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { OptionsEditeurCours } from '../features/cours/application/useEditeurCours.ts'
import type { EtatEditeur } from '../features/cours/domain/machineEditeur.ts'
import { EditeurCours } from '../features/cours/presentation/EditeurCours.tsx'
import { useDeroule } from '../features/quiz/application/useDeroule.ts'
import { useDureeQuiz } from '../features/quiz/application/useDureeQuiz.ts'
import type { ApiDureeQuiz, DureeQuizConnectee } from '../features/quiz/application/useDureeQuiz.ts'
import type { ApiDeroule, DerouleConnecte } from '../features/quiz/application/useDeroule.ts'
import { avecDerouleDeQuestion, CHAMP_DELAI_PASSAGE, champEcrans, derouleDeQuestion } from '../features/quiz/domain/deroule.ts'
import { BarreQuiz } from '../features/quiz/presentation/BarreQuiz.tsx'
import { BoutonEnregistrer } from '../features/quiz/presentation/BoutonEnregistrer.tsx'
import { ChampDureeQuiz } from '../features/quiz/presentation/ChampDureeQuiz.tsx'
import { PanneauDeroule } from '../features/quiz/presentation/PanneauDeroule.tsx'
import { BoutonLancerPresentation } from '../features/seance/presentation/BoutonLancerPresentation.tsx'

const routeEditeur = (idCours: number) => `/cours/${idCours}/editeur`
const routeConnexion = (retour: string) => `/connexion?retour=${encodeURIComponent(retour)}`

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
  horsPerimetre: 'Éléments 5 à 8, 12 et 18 : à venir (UC4).',
}

/**
 * Éléments 14 à 17 de E3 (UC14) pour la page de quiz sélectionnée : barre au-dessus de l'aperçu (mode, cours en
 * séance) et panneau (passage, écrans de la question de la page, « Enregistrer »). Branchés ici : la feature `cours`
 * ne connaît pas la feature `quiz`.
 */
function zonesDeroule(
  d: DerouleConnecte, duree: DureeQuizConnectee, idQuestion: number | null, avant: number | null, apres: number | null,
  coursArchive: boolean,
) {
  const desactive = coursArchive || d.lectureSeule || d.enregistrement || d.statut !== 'PRET'
  const vue = derouleDeQuestion(d.deroule, idQuestion)
  const modifierVue = (modifie: typeof vue) => d.modifier(avecDerouleDeQuestion(d.deroule, idQuestion, modifie))
  // Un seul « Enregistrer » (élément 10) : déroulé (UC14) et durée par défaut (UC5), chacun s'il a changé.
  const modifie = d.modifie || duree.modifie
  const enregistrer = () => {
    if (d.modifie) d.enregistrer()
    if (duree.modifie) duree.enregistrer()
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
    <div className="panneau-question">
      {d.statut === 'CHARGEMENT' && <p role="status">{LIBELLES_DEROULE.chargement}</p>}
      {d.statut === 'PRET' && (
        <>
          <PanneauDeroule
            deroule={vue}
            lectureSeule={desactive}
            erreurPassage={d.champs[CHAMP_DELAI_PASSAGE]}
            erreurEcrans={idQuestion === null ? undefined : d.champs[champEcrans(idQuestion)]}
            onDeroule={modifierVue}
          />
          {!coursArchive && (!d.lectureSeule || (duree.statut === 'PRET' && !duree.lectureSeule)) && (
            <BoutonEnregistrer modifie={modifie} enCours={d.enregistrement || duree.enregistrement} onEnregistrer={enregistrer} />
          )}
        </>
      )}
      <p role={d.statut === 'ERREUR' || d.lectureSeule ? 'alert' : 'status'}>{d.message ?? ''}</p>
      {duree.message !== null && <p role="alert">{duree.message}</p>}
      <p className="hors-perimetre">{LIBELLES_DEROULE.horsPerimetre}</p>
    </div>
  )
  return { barre: barre || undefined, panneau }
}

/**
 * Éditeur E3 branché sur le back ; un 401 (état CONNEXION) mène à l'écran de connexion avec le retour (D5).
 * Élément 11 (UC7) : branché ici, la feature `cours` ne connaît pas la feature `seance`. Lancement ou reprise → E5.
 */
export function EcranEditeurCours({ idCours, options, apiDeroule, apiDuree }: {
  idCours: number
  options?: OptionsEditeurCours
  /** Faux back du déroulé (tests) ; le vrai par défaut. */
  apiDeroule?: ApiDeroule
  /** Faux back de la durée du quiz (tests) ; le vrai par défaut. */
  apiDuree?: ApiDureeQuiz
}) {
  const editeur = useEditeurCours(idCours, options)
  const pageQuiz = pageQuizDeLaSelection(editeur.etat)
  const deroule = useDeroule(pageQuiz?.idQuiz ?? null, apiDeroule)
  const duree = useDureeQuiz(pageQuiz?.idQuiz ?? null, apiDuree)
  const navigate = useNavigate()
  const retour = routeEditeur(idCours)

  if (editeur.etat.nom === 'CONNEXION') return <Navigate to={routeConnexion(retour)} replace />

  const { etat } = editeur
  // Cours archivé (lecture seule) : le back refuse le lancement (404), le bouton n'est pas proposé.
  const lancement = etat.nom === 'PRET' && (
    <BoutonLancerPresentation
      quiz={etat.quiz}
      idQuizPropose={quizDeLaSelection(etat)}
      // TODO(UC7): l'éditeur ne connaît pas encore les questions (UC4) : impossible de savoir si une question est
      // incomplète (plan UC7, question Q2). En attendant, le bouton reste actif et le 422 QUIZ_INCOMPLET fait foi.
      quizPret
      onSeance={(idSession) => navigate(`/seances/${idSession}`, { state: { retour } })}
      onNonConnecte={() => navigate(routeConnexion(retour))}
    />
  )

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

  return (
    <EditeurCours
      {...editeur}
      actionsEntete={lancement || undefined}
      barreQuiz={zones?.barre}
      panneau={zones?.panneau}
    />
  )
}
