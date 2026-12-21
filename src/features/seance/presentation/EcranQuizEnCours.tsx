import { useState } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { PopIn, ZonePopIns } from '../../../shared/ui/PopIn.tsx'
import { useSeanceEnDirect } from '../application/useSeanceEnDirect.ts'
import type { OptionsSeanceEnDirect } from '../application/useSeanceEnDirect.ts'
import { estTerminee, etapeSuivante } from '../domain/seanceAnimee.ts'
import type { EtapeSuivante } from '../domain/seanceAnimee.ts'
import { DecompteProjete } from './DecompteProjete.tsx'
import { EcranIntermediaire, PassageAutomatique } from './EcranIntermediaire.tsx'
import './ecranEnseignant.css'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'
import { QuestionProjetee } from './QuestionProjetee.tsx'
import { ZoneAcces } from './ZoneAcces.tsx'

interface EcranQuizEnCoursProps extends OptionsSeanceEnDirect {
  onQuitter: () => void
  /**
   * UC11 : ouvre l'écran projeté E6 « Classement », fourni par l'assemblage (`app`) : `seance` ne connaît pas
   * `classement`. Absent : pas de bouton. Proposé dès qu'une question a été posée.
   */
  onAfficherClassement?: () => void
}

const LIBELLE_SUIVANT: Record<EtapeSuivante, string> = {
  DEMARRER: L.demarrer,
  SUIVANT: L.suivant,
  TERMINER: L.terminer,
}

/**
 * E5 « Quiz en cours », projeté en salle (UC7). Avant la première question : QR code et lien en grand. Pendant une
 * question (maquette, figure 33) : anneau du décompte, énoncé et image, propositions avec leur histogramme en direct, et
 * l'accès en bas à droite. Question close (figure 34) : bonne réponse et nombres ; l'accès se réduit au lien, faute de
 * place (on peut rejoindre à tout moment).
 * Aucune identité d'étudiant (CLAUDE.md, règle 6) : seulement des nombres.
 */
export function EcranQuizEnCours({ onQuitter, onAfficherClassement, ...options }: EcranQuizEnCoursProps) {
  const {
    direct, refus, erreur, fermerErreur, connexionPerdue, commandeEnCours, questionSuivante, cloreQuestion, terminer, adresseImage,
  } = useSeanceEnDirect(options)
  const [confirmeFin, setConfirmeFin] = useState(false)

  const bandeau = connexionPerdue && <p className="bandeau-projete" role="alert">{L.connexionPerdue}</p>

  if (refus !== null) {
    return (
      <main className="ecran-projete ecran-projete-message">
        <div className="alerte-projetee" role="alert"><p>{refus.message}</p></div>
        <button type="button" className="bouton-projete" onClick={onQuitter}>{L.retourEditeur}</button>
      </main>
    )
  }
  if (direct === null) {
    return (
      <main className="ecran-projete ecran-projete-message">
        {bandeau}
        <p role="status">{L.chargement}</p>
      </main>
    )
  }

  const { seance, fin } = direct
  // Écrans intermédiaires et passage automatique (UC14) : seulement une fois la question close.
  const close = seance.question !== null && !seance.questionOuverte
  const ecran = close && direct.ecran?.idQuestion === seance.question?.idQuestion ? direct.ecran : null
  const prochainPassage = close ? direct.prochainPassage ?? null : null
  const classement = direct.classement ?? null

  if (estTerminee(seance)) {
    return (
      <main className="ecran-projete ecran-projete-message">
        <h1 className="ecran-projete-titre">{seance.titre}</h1>
        <p role="status">{L.seanceTerminee}</p>
        <button type="button" className="bouton-projete" onClick={onQuitter}>{L.retourEditeur}</button>
      </main>
    )
  }

  const attente = seance.question === null
  const acces = seance.lienAcces === null
    ? null
    : <ZoneAcces lienAcces={seance.lienAcces} qrCode={seance.qrCode} modeNote={seance.modeNote} reduite={close} />

  return (
    <main className="ecran-projete" data-attente={attente}>
      {bandeau}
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
        <p className="ecran-projete-connectes" role="status">
          <Icone nom="personnes" taille={20} />
          <span><strong>{seance.connectes}</strong> {L.connectes(seance.connectes)}</span>
        </p>
        {seance.question !== null && prochainPassage === null && (
          <p className="ecran-projete-recues">
            {L.reponsesRecues} : <strong>{seance.repartition?.total ?? 0}</strong> / {seance.connectes}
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
                  <QuestionProjetee seance={seance} adresseImage={adresseImage} />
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

      {/* Pop-in hors du flux : l'erreur d'une commande ne décale plus l'écran projeté (QUIZZARD-64). Avec une
          référence (erreur 5xx), elle reste affichée le temps de la noter. */}
      {erreur !== null && (
        <ZonePopIns>
          <PopIn ton="erreur" onFermer={fermerErreur} dureeMs={erreur.requestId === null ? undefined : null}>
            <p>{erreur.message}</p>
            {erreur.requestId !== null && <p className="alerte-reference">{L.reference} {erreur.requestId}</p>}
          </PopIn>
        </ZonePopIns>
      )}

      {confirmeFin ? (
        <div className="alerte-projetee" role="alertdialog" aria-labelledby="titre-fin-seance">
          <p id="titre-fin-seance">{L.confirmerFin}</p>
          <div className="boutons-projetes">
            <button
              type="button"
              className="bouton-projete bouton-projete-action"
              disabled={commandeEnCours}
              onClick={() => {
                setConfirmeFin(false)
                void terminer()
              }}
            >
              {L.confirmerFinBouton}
            </button>
            <button type="button" className="bouton-projete bouton-projete-discret" autoFocus onClick={() => setConfirmeFin(false)}>
              {L.annuler}
            </button>
          </div>
        </div>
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
              onClick={questionSuivante}
            >
              {LIBELLE_SUIVANT[etapeSuivante(seance)]} <Icone nom="ouvrir" />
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
