import { useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { useSeanceEnDirect } from '../application/useSeanceEnDirect.ts'
import type { OptionsSeanceEnDirect } from '../application/useSeanceEnDirect.ts'
import { estTerminee, etapeSuivante } from '../domain/seanceAnimee.ts'
import type { EtapeSuivante } from '../domain/seanceAnimee.ts'
import { ConfirmationFin } from './ConfirmationFin.tsx'
import { DecompteProjete } from './DecompteProjete.tsx'
import { EcranIntermediaire, PassageAutomatique } from './EcranIntermediaire.tsx'
import './ecranEnseignant.css'
import { EcranMessageSeance } from './EcranMessageSeance.tsx'
import { ErreurCommande } from './ErreurCommande.tsx'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'
import { NombreConnectes } from './NombreConnectes.tsx'
import { QuestionProjetee } from './QuestionProjetee.tsx'
import { ZoneAcces } from './ZoneAcces.tsx'

interface EcranQuizEnCoursProps extends OptionsSeanceEnDirect {
  onQuitter: () => void
  /**
   * UC11 : ouvre l'écran projeté E6 « Classement », fourni par l'assemblage (`app`) : `seance` ne connaît pas
   * `classement`. Absent : pas de bouton. Proposé dès qu'une question a été posée.
   */
  onAfficherClassement?: () => void
  /**
   * QUIZZARD-181 : question lancée depuis la présentation du cours (E13). « Retour au cours » remplace « Question
   * suivante » : les autres questions se lancent depuis leur page. Absent : le quiz s'enchaîne ici.
   */
  onRetourCours?: () => void
}

const LIBELLE_SUIVANT: Record<EtapeSuivante, string> = {
  DEMARRER: L.demarrer,
  SUIVANT: L.suivant,
  TERMINER: L.terminer,
}

/**
 * E5 « Quiz en cours », projeté en salle (UC7). Avant la première question : QR code et lien en grand. Pendant une
 * question (maquette, figure 33) : anneau du décompte, énoncé et image, propositions avec leur histogramme en direct, et
 * l'accès en bas à droite. Question close (figure 34) : seulement les écrans choisis par l'enseignant (UC14,
 * QUIZZARD-178) ; l'accès se réduit au lien, faute de place (on peut rejoindre à tout moment).
 * Aucune identité d'étudiant (CLAUDE.md, règle 6) : seulement des nombres.
 */
export function EcranQuizEnCours({ onQuitter, onAfficherClassement, onRetourCours, ...options }: EcranQuizEnCoursProps) {
  const {
    direct, affichage, refus, erreur, fermerErreur, connexionPerdue, commandeEnCours, questionSuivante, cloreQuestion, terminer, adresseImage,
  } = useSeanceEnDirect(options)
  const [confirmeFin, setConfirmeFin] = useState(false)

  if (refus !== null || direct === null || estTerminee(direct.seance)) {
    return (
      <EcranMessageSeance refus={refus} seance={direct?.seance ?? null} connexionPerdue={connexionPerdue} onQuitter={onQuitter} />
    )
  }

  const { seance, fin } = direct
  // Écrans intermédiaires et passage automatique (UC14) : seulement une fois la question close.
  const close = seance.question !== null && !seance.questionOuverte
  const ecran = affichage.courant
  const prochainPassage = close ? direct.prochainPassage ?? null : null
  const classement = direct.classement ?? null

  const attente = seance.question === null
  const acces = seance.lienAcces === null
    ? null
    : <ZoneAcces lienAcces={seance.lienAcces} qrCode={seance.qrCode} modeNote={seance.modeNote} reduite={close} />

  return (
    <main className="ecran-projete" data-attente={attente}>
      {connexionPerdue && <p className="bandeau-projete" role="alert">{L.connexionPerdue}</p>}
      <header className="ecran-projete-entete">
        <LogoIut />
        <h1 className="ecran-projete-quiz">
          <span>{seance.titre}</span>
          {seance.question !== null && (
            <>
              <span aria-hidden="true"> · </span>
              <span>{L.question(seance.question.position, seance.nbQuestions)}</span>
            </>
          )}
        </h1>
        <NombreConnectes nombre={seance.connectes} />
        {seance.question !== null && prochainPassage === null && (
          <p className="ecran-projete-recues">
            {L.reponsesRecues} : {seance.repartition?.total ?? 0} / {seance.connectes}
          </p>
        )}
        {close && <p className="visuellement-cache" role="status">{L.questionClose}</p>}
        {prochainPassage !== null && <PassageAutomatique prochainPassage={prochainPassage} />}
        {seance.question !== null && <DecompteProjete fin={fin} dureeSec={seance.question.dureeSec} />}
      </header>

      <div className="ecran-projete-corps">
        {seance.question !== null && (
          <div className="ecran-projete-question">
            {ecran?.typeEcran === 'CLASSEMENT'
              ? <EcranIntermediaire ecran={ecran} classement={classement} />
              : (
                <>
                  {ecran && <EcranIntermediaire ecran={ecran} />}
                  <QuestionProjetee seance={seance} affichage={affichage} adresseImage={adresseImage} />
                </>
              )}
          </div>
        )}
        {attente && acces !== null && (
          <div className="ecran-projete-acces">
            {acces}
            <p className="ecran-projete-attente">{L.enAttente}</p>
          </div>
        )}
      </div>

      <ErreurCommande erreur={erreur} onFermer={fermerErreur} />

      {confirmeFin ? (
        <ConfirmationFin
          desactive={commandeEnCours}
          onConfirmer={() => {
            setConfirmeFin(false)
            void terminer()
          }}
          onAnnuler={() => setConfirmeFin(false)}
        />
      ) : (
        <footer className="ecran-projete-pied">
          <div className="boutons-projetes">
            <button
              type="button"
              className="bouton-projete bouton-projete-discret"
              disabled={commandeEnCours || !seance.questionOuverte}
              onClick={cloreQuestion}
            >
              <Icone nom="cadenas" /> {L.clore}
            </button>
            {onAfficherClassement !== undefined && seance.position > 0 && (
              <button type="button" className="bouton-projete bouton-projete-discret" onClick={onAfficherClassement}>
                <Icone nom="trophee" /> {L.afficherClassement}
              </button>
            )}
            <button
              type="button"
              className="bouton-projete bouton-projete-action"
              disabled={commandeEnCours || seance.questionOuverte}
              onClick={onRetourCours ?? questionSuivante}
            >
              {onRetourCours === undefined ? LIBELLE_SUIVANT[etapeSuivante(seance)] : L.retourCours} <Icone nom="ouvrir" />
            </button>
            <button
              type="button"
              className="bouton-projete bouton-projete-discret"
              disabled={commandeEnCours}
              onClick={() => setConfirmeFin(true)}
            >
              {L.cloreQuiz}
            </button>
          </div>
          {!attente && acces}
        </footer>
      )}
    </main>
  )
}
