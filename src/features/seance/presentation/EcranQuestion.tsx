import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import type { CibleImageSeance } from '../api/imagesSeance.ts'
import { reponseComplete } from '../domain/question.ts'
import type { Question, RangConnu, ReponseSaisie } from '../domain/question.ts'
import { BoutonAgrandir } from './BoutonAgrandir.tsx'
import { Decompte } from './Decompte.tsx'
import { formaterNombre } from './formaterNombre.ts'
import { ImageSeance } from './ImageSeance.tsx'
import { LIBELLES_IMAGES } from './libellesImagesSeance.ts'
import { ZoneQcm } from './ZoneQcm.tsx'
import { ZoneRelier } from './ZoneRelier.tsx'
import { ZoneReponseLibre } from './ZoneReponseLibre.tsx'
import './ecranEtudiant.css'
import './EcranQuestion.css'

interface EcranQuestionProps {
  question: Question
  saisie: ReponseSaisie
  onChangerSaisie: (saisie: ReponseSaisie) => void
  /** Temps restant calculé par l'appelant sur l'heure du serveur (D9). */
  tempsRestantMs: number
  envoiEnCours: boolean
  /** Message d'erreur corrigeable (tableau des erreurs, écran E8), ou `null`. */
  erreur: string | null
  /** L'étudiant arrive alors que la question est déjà ouverte. */
  arriveeEnCours: boolean
  onValider: () => void
  /**
   * Réponse enregistrée (QUIZZARD-188) : la question, la réponse et le décompte restent affichés, plus rien n'est
   * modifiable, un bandeau confirme l'envoi.
   */
  confirmee?: boolean
  /** Dernier rang connu : son score total est rappelé avec la confirmation (QUIZZARD-84). */
  rang?: RangConnu | null
  /** Adresse d'une image de la question (QUIZZARD-148) ; absente : les images ne sont pas affichées. */
  adresseImage?: (cible: CibleImageSeance) => string
}

/**
 * Écran E8 « Question » : présentation seule, toutes les données et actions arrivent par props. Une fois la réponse
 * enregistrée, le même écran reste en lecture seule jusqu'à la clôture (QUIZZARD-188).
 */
export function EcranQuestion({
  question,
  saisie,
  onChangerSaisie,
  tempsRestantMs,
  envoiEnCours,
  erreur,
  arriveeEnCours,
  onValider,
  confirmee = false,
  rang = null,
  adresseImage,
}: EcranQuestionProps) {
  const verrouille = confirmee || envoiEnCours || tempsRestantMs <= 0
  const validerDesactive = verrouille || !reponseComplete(question, saisie)
  const imageAffichee = question.image !== undefined && adresseImage !== undefined

  return (
    <main className="ecran-etudiant">
      <header className="ecran-etudiant-entete ecran-question-entete">
        <LogoIut />
      </header>

      <Decompte position={question.position} tempsRestantMs={tempsRestantMs} dureeSec={question.dureeSec} />

      {confirmee && (
        <div className="bandeau-confirmation" role="status">
          <span aria-hidden="true">✓</span>
          <p>Réponse enregistrée</p>
          {/* Points des questions closes seulement : ceux de la question ouverte diraient si la réponse est juste. */}
          {rang?.rang != null && <p className="bandeau-confirmation-score">Score total : {formaterNombre(rang.scoreTotal)} pts</p>}
        </div>
      )}

      {arriveeEnCours && !confirmee && (
        // TODO(UC9): texte et durée d'affichage du bandeau absents de la spec (charte §9, E8-?). Texte repris de la
        // maquette E8 : à valider.
        <p className="bandeau-arrivee" role="status">
          Tu arrives en cours de route : les points comptent dès maintenant.
        </p>
      )}

      {/* Énoncé et réponses : côte à côte sur ordinateur quand la question a une image (QUIZZARD-166) ; conteneurs
          neutres sur téléphone (display: contents). */}
      <div className={imageAffichee ? 'ecran-question-corps ecran-question-corps-image' : 'ecran-question-corps'}>
        <div className="ecran-question-sujet">
          <h1 className="ecran-question-enonce">{question.enonce}</h1>

          {question.image && adresseImage && (
            <figure className="ecran-question-image">
              <ImageSeance
                adresse={adresseImage({ genre: 'QUESTION' })}
                dimensions={question.image}
                alt={LIBELLES_IMAGES.question}
              />
              <BoutonAgrandir
                key={question.idQuestion}
                adresse={adresseImage({ genre: 'QUESTION' })}
                alt={LIBELLES_IMAGES.question}
                surImage
              />
            </figure>
          )}
        </div>

        <div className="ecran-question-reponses">
          {question.type === 'QCM' && saisie.type === 'QCM' && (
            <ZoneQcm
              propositions={question.propositions}
              choixMultiple={question.choixMultiple === true}
              choix={saisie.propositions}
              onChanger={(propositions) => onChangerSaisie({ type: 'QCM', propositions })}
              desactive={verrouille}
              adresseImage={adresseImage}
            />
          )}
          {question.type === 'POINTS_A_RELIER' && saisie.type === 'POINTS_A_RELIER' && (
            <ZoneRelier
              key={question.idQuestion}
              elementsGauche={question.elementsGauche}
              elementsDroite={question.elementsDroite}
              liens={saisie.liens}
              onChanger={(liens) => onChangerSaisie({ type: 'POINTS_A_RELIER', liens })}
              desactive={verrouille}
              adresseImage={adresseImage}
            />
          )}
          {question.type === 'REPONSE_LIBRE' && saisie.type === 'REPONSE_LIBRE' && (
            <ZoneReponseLibre
              texte={saisie.texte}
              onChanger={(texte) => onChangerSaisie({ type: 'REPONSE_LIBRE', texte })}
              desactive={verrouille}
            />
          )}
        </div>
      </div>

      <div className="ecran-etudiant-pied">
        {erreur && <p className="message-erreur" role="alert">{erreur}</p>}
        <button
          type="button"
          className="bouton-principal"
          disabled={validerDesactive}
          aria-busy={envoiEnCours}
          onClick={onValider}
        >
          Valider ma réponse
        </button>
      </div>
    </main>
  )
}
