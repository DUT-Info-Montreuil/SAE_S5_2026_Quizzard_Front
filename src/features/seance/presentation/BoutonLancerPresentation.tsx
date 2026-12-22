import { useId, useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { PopIn, ZonePopIns } from '../../../shared/ui/PopIn.tsx'
import { useLancerQuiz } from '../application/useLancerQuiz.ts'
import type { OptionsLancerQuiz } from '../application/useLancerQuiz.ts'
import './ecranEnseignant.css'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

const TOUJOURS_PRET = () => true

/** Quiz du cours, tel que l'éditeur le connaît (l'assemblage se fait dans `app`). */
export interface QuizALancer {
  idQuiz: number
  titre: string
}

interface BoutonLancerPresentationProps extends Omit<OptionsLancerQuiz, 'idQuiz'> {
  /** Quiz du cours ; vide : bouton désactivé. */
  quiz: readonly QuizALancer[]
  /** Quiz proposé d'abord (celui de la page sélectionnée), sinon le premier. */
  idQuizPropose?: number | null
  /**
   * Faux pour un quiz du cours dont une question est connue incomplète, y compris celui choisi dans la liste : bouton
   * désactivé, avec l'alerte (E3, QUIZZARD-61). Le serveur fait foi (`422 QUIZ_INCOMPLET`).
   */
  quizPret?: (idQuiz: number) => boolean
  /**
   * Demande une confirmation avant de lancer (modifications non enregistrées, QUIZZARD-149) : appelle `continuer` pour
   * lancer ; absent : lancement direct.
   */
  avantLancement?: (continuer: () => void) => void
}

/**
 * E3, élément 11 « Lancer la présentation » (UC7). Une erreur s'affiche sans quitter l'éditeur ; les deux 409
 * demandent une décision : reprendre ou terminer la séance ouverte, autoriser l'identité non vérifiée.
 */
export function BoutonLancerPresentation({
  quiz, idQuizPropose = null, quizPret = TOUJOURS_PRET, avantLancement, ...options
}: BoutonLancerPresentationProps) {
  const [choix, setChoix] = useState<number | null>(null)
  const idQuiz = [choix, idQuizPropose].find((id) => id !== null && quiz.some((q) => q.idQuiz === id))
    ?? quiz[0]?.idQuiz ?? null
  const { etat, lancer, autoriserEtLancer, reprendre, terminerEtLancer, annuler } =
    useLancerQuiz({ ...options, idQuiz: idQuiz ?? 0 })
  const idTitre = useId()
  const idListe = useId()
  const echec = etat.phase === 'ECHEC' ? etat.echec : null
  const enCours = etat.phase === 'EN_COURS'
  // Alerte « question incomplète » fermée (croix ou délai) pour ce quiz ; elle revient si un autre quiz l'est aussi.
  const [incompletFerme, setIncompletFerme] = useState<number | null>(null)
  const incomplet = idQuiz !== null && !quizPret(idQuiz)

  return (
    <div className="lancement">
      <div className="lancement-ligne">
        {/* Page de quiz sélectionnée : c'est son quiz qui est lancé ; sinon, choix parmi les quiz du cours. */}
        {quiz.length > 1 && idQuizPropose === null && (
          <>
            <label className="lancement-etiquette" htmlFor={idListe}>{L.quizALancer}</label>
            <select
              id={idListe}
              className="lancement-liste"
              value={idQuiz ?? ''}
              disabled={enCours}
              onChange={(e) => {
                setChoix(Number(e.target.value))
                annuler()
              }}
            >
              {quiz.map((q) => <option key={q.idQuiz} value={q.idQuiz}>{q.titre}</option>)}
            </select>
          </>
        )}
        <button
          type="button"
          className="bouton-lancer"
          aria-label={enCours ? undefined : L.lancer}
          disabled={idQuiz === null || incomplet || enCours}
          title={incomplet ? L.quizIncomplet : undefined}
          onClick={() => (avantLancement === undefined ? lancer() : avantLancement(lancer))}
        >
          {enCours ? L.lancementEnCours : <><Icone nom="lecture" taille={14} />{L.lancerCourt}</>}
        </button>
      </div>

      {idQuiz === null && <p className="lancement-aide">{L.aucunQuiz}</p>}
      {/* Notifications en pop-in hors du flux : elles ne décalent plus l'en-tête de E3 (QUIZZARD-64). Les décisions
          (reprendre, autoriser) portent des actions : elles restent affichées jusqu'au choix. */}
      <ZonePopIns>
        {incomplet && incompletFerme !== idQuiz && (
          <PopIn ton="info" onFermer={() => setIncompletFerme(idQuiz)}><p>{L.quizIncomplet}</p></PopIn>
        )}

        {echec?.type === 'MESSAGE' && (
          <PopIn ton="erreur" onFermer={annuler} dureeMs={echec.requestId === null ? undefined : null}>
            <p>{echec.message}</p>
            {echec.requestId !== null && <p className="alerte-reference">{L.reference} {echec.requestId}</p>}
          </PopIn>
        )}

        {echec?.type === 'SESSION_DEJA_OUVERTE' && (
          <PopIn ton="erreur" dureeMs={null}>
            <div role="alertdialog" aria-labelledby={idTitre}>
              <p id={idTitre}>{echec.message}</p>
              <div className="lancement-ligne">
                <button type="button" className="bouton-lancer-secondaire" autoFocus onClick={reprendre}>
                  {L.reprendre}
                </button>
                <button type="button" className="bouton-lancer" onClick={terminerEtLancer}>{L.terminerEtLancer}</button>
                <button type="button" className="bouton-lancer-secondaire" onClick={annuler}>{L.annuler}</button>
              </div>
            </div>
          </PopIn>
        )}

        {echec?.type === 'ANNUAIRE_INDISPONIBLE' && (
          <PopIn ton="erreur" dureeMs={null}>
            <div role="alertdialog" aria-labelledby={idTitre}>
              <p id={idTitre}>{echec.message}</p>
              <div className="lancement-ligne">
                <button type="button" className="bouton-lancer" onClick={autoriserEtLancer}>{L.autoriser}</button>
                <button type="button" className="bouton-lancer-secondaire" autoFocus onClick={annuler}>{L.annuler}</button>
              </div>
            </div>
          </PopIn>
        )}
      </ZonePopIns>
    </div>
  )
}
