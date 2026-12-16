import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useResultatsCours } from '../application/useResultatsCours.ts'
import type { ApiResultats } from '../application/useResultatsCours.ts'
import type { ErreurResultat } from '../domain/erreursResultat.ts'
import { anneeDeLaDate, formaterDateLongue } from '../domain/formats.ts'
import { filtrerParticipants, premiereQuestionACorriger, utilisablePourEvaluation } from '../domain/resultat.ts'
import { ActionsSeance } from './ActionsSeance.tsx'
import { CartesSynthese } from './CartesSynthese.tsx'
import { EnteteResultats } from './EnteteResultats.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'
import './resultats.css'
import { TableauParticipants } from './TableauParticipants.tsx'
import { TableauQuestions } from './TableauQuestions.tsx'

interface Props {
  idCours: number
  /** Titre et état du cours, lus par `app` (`GET /api/cours/{idCours}`) : `resultat` n'importe rien de `cours` (plan D2). */
  titreCours?: string | null
  archive?: boolean
  /** Séance ouverte par `?seance={idSession}` ; sinon la plus récente. */
  idSeanceInitiale?: number | null
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  /** Ouvre E11 « Correction des réponses libres » sur une question de la séance (UC16) ; absent : emplacement désactivé. */
  onCorriger?: (idSession: number, idQuestion: number) => void
  /** Fausses routes pour les tests et la démo. */
  api?: ApiResultats
}

function BlocErreur({ erreur, onReessayer }: { erreur: ErreurResultat, onReessayer: () => void }) {
  return (
    <div className="resultats-erreur" role="alert">
      <p>{erreur.message}</p>
      {erreur.requestId !== null && <p className="resultats-reference">{L.reference} {erreur.requestId}</p>}
      {erreur.action === 'REESSAYER' && <button type="button" onClick={onReessayer}>{L.reessayer}</button>}
      {erreur.action === 'RETOUR_COURS' && <Link to="/cours">{L.retourMesCours}</Link>}
    </div>
  )
}

/**
 * E10 « Résultats de la séance » (UC17) : historique des séances d'un cours (élément 1), résultats par question
 * (élément 2) et par participant (élément 3), cartes de synthèse, emplacements des éléments 4 et 5 (désactivés). Lecture
 * seule. Une erreur de la liste remplace l'écran ; une erreur du détail laisse la liste et les filtres utilisables.
 * Le focus passe au titre de la séance après un choix, et une zone polie annonce le changement (plan UC17, D14).
 */
export function EcranResultats({
  idCours, titreCours = null, archive = false, idSeanceInitiale = null, onNonConnecte, onCorriger, api,
}: Props) {
  const r = useResultatsCours({ idCours, idSeanceInitiale, onNonConnecte, api })
  const titre = useRef<HTMLHeadingElement>(null)
  // Posé par le choix de l'enseignant, consommé quand les résultats de cette séance sont affichés.
  const focusApresChoix = useRef(false)
  const detailPret = r.detail.phase === 'PRET'

  useEffect(() => {
    if (detailPret && focusApresChoix.current) {
      titre.current?.focus()
      focusApresChoix.current = false
    }
  }, [detailPret, r.idSelectionne])

  // Bouton « Réponses libres à corriger » : actif seulement si E11 est branchée et que la séance a une question à réponse libre.
  const ouvrirCorrection = (idSession: number, idQuestion: number | undefined) =>
    onCorriger === undefined || idQuestion === undefined ? undefined : () => onCorriger(idSession, idQuestion)

  // Séance dont les résultats sont affichés (valeur utilisée seulement quand le détail est prêt).
  const idSeanceAffichee = r.detail.phase === 'PRET' ? r.detail.resultats.idSession : 0

  const historiqueLu = r.liste.phase === 'PRETE' && r.seances.length > 0
  const anneeReference = r.seances.length > 0 ? anneeDeLaDate(r.seances[0].dateCloture) : 0

  return (
    <div className="ecran-resultats">
      <EnteteResultats
        titreCours={titreCours}
        archive={archive}
        historique={historiqueLu
          ? {
            filtres: r.filtres,
            jours: r.jours,
            etudiant: r.etudiant,
            seances: r.seancesFiltrees,
            anneeReference,
            idSelectionne: r.idSelectionne,
            onNote: r.changerNote,
            onJour: r.changerJour,
            onEtudiant: r.changerEtudiant,
            onSeance: (idSession) => {
              focusApresChoix.current = true
              r.choisirSeance(idSession)
            },
          }
          : undefined}
      />

      <main className="resultats-corps">
        {r.liste.phase === 'CHARGEMENT' && <p role="status">{L.chargementSeances}</p>}
        {r.liste.phase === 'ERREUR' && <BlocErreur erreur={r.liste.erreur} onReessayer={r.rechargerListe} />}
        {r.liste.phase === 'PRETE' && r.seances.length === 0 && <p className="resultats-vide">{L.aucuneSeance}</p>}
        {historiqueLu && r.seancesFiltrees.length === 0 && <p className="resultats-vide" role="status">{L.aucuneSeanceFiltres}</p>}

        {r.avertissement !== null && <BlocErreur erreur={r.avertissement} onReessayer={r.rechargerDetail} />}

        {r.detail.phase === 'CHARGEMENT' && <p role="status">{L.chargementResultats}</p>}
        {r.detail.phase === 'ERREUR' && <BlocErreur erreur={r.detail.erreur} onReessayer={r.rechargerDetail} />}
        {r.detail.phase === 'PRET' && (
          <section aria-labelledby="titre-seance">
            <div className="resultats-titre-seance">
              <div>
                <h2 id="titre-seance" ref={titre} tabIndex={-1}>{L.titreSeance(formaterDateLongue(r.detail.resultats.dateCloture))}</h2>
                <p className="resultats-resume">
                  {L.resume(r.detail.resultats.nbQuestions, r.detail.resultats.nbParticipants, r.detail.resultats.estNote)}
                </p>
              </div>
              <ActionsSeance
                nbReponsesAExaminer={r.detail.resultats.nbReponsesAExaminer}
                onCorriger={ouvrirCorrection(r.detail.resultats.idSession, premiereQuestionACorriger(r.detail.resultats.questions)?.idQuestion)}
              />
            </div>
            {!utilisablePourEvaluation(r.detail.resultats) && (
              <p className="resultats-bandeau" role="status">{L.nonUtilisable(r.detail.resultats.nbReponsesAExaminer)}</p>
            )}
            <CartesSynthese resultats={r.detail.resultats} />
            <TableauQuestions
              questions={r.detail.resultats.questions}
              onCorriger={onCorriger === undefined ? undefined : (idQuestion) => onCorriger(idSeanceAffichee, idQuestion)}
            />
            <TableauParticipants
              estNote={r.detail.resultats.estNote}
              questions={r.detail.resultats.questions}
              participants={filtrerParticipants(r.detail.resultats.participants, r.etudiant)}
              total={r.detail.resultats.participants.length}
            />
          </section>
        )}
      </main>

      {/* Annonce discrète au changement de séance (docs/DESIGN.md §3). */}
      <p className="visuellement-cache" role="status" aria-live="polite">
        {r.detail.phase === 'PRET' ? L.annonceSeance(formaterDateLongue(r.detail.resultats.dateCloture)) : ''}
      </p>
    </div>
  )
}
