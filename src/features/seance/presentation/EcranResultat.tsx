import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import type { Inscription } from '../application/memoireParticipant.ts'
import type { CibleImageSeance } from '../api/imagesSeance.ts'
import { elementsBonneReponse } from '../domain/bonneReponse.ts'
import type { ElementBonneReponse } from '../domain/bonneReponse.ts'
import type { Ecran } from '../domain/machineReponse.ts'
import type { RangConnu } from '../domain/question.ts'
import { CarteAttente } from './CarteAttente.tsx'
import { CarteRang } from './CarteRang.tsx'
import { CarteScore } from './CarteScore.tsx'
import { CarteScoreTotal } from './CarteScoreTotal.tsx'
import { IndicateurActivite } from './IndicateurActivite.tsx'
import './ecranEtudiant.css'
import './EcranResultat.css'

/** États de la machine (plan UC9, §5) affichés sur E9. */
export type EcranE9 = Extract<
  Ecran,
  { nom: 'ATTENTE' | 'CONFIRMEE' | 'TEMPS_ECOULE' | 'REFUSEE' | 'SESSION_EXPIREE' | 'RESULTAT' | 'SEANCE_CLOSE' }
>

// TODO(UC9): libellés absents de la spec (plan UC9, question U3). Valeurs provisoires, à valider. Seul
// « Réponse enregistrée » vient de l'UC9 (diagramme d'activité, étape 17).
const LIBELLES_E9 = {
  reponseEnregistree: 'Réponse enregistrée',
  tempsEcoule: 'Temps écoulé : tu n\'as pas répondu.',
  // Maquette E9 (cahier des charges, figure 37), élément E9-4.
  attente: 'Prochaine question bientôt…',
  // Dossier UC12, cas d'erreur « Séance close » : E9 garde le dernier rang reçu.
  seanceClose: 'Le quiz est terminé.',
  // Dossier UC12, cas « Aucune question close ».
  rangAVenir: 'Ton rang s\'affichera après la première question.',
  // Erreur sans message de l'UC9 ni message `error` du back (409 sans `code`, D3).
  erreurInconnue: 'Une erreur est survenue.',
  rejoindre: 'Rejoindre',
  recharger: 'Recharger',
} as const

interface EcranResultatProps {
  ecran: EcranE9
  /** Dernier rang connu (UC12), affiché en dehors du résultat d'une question ; `null` si rien n'est encore connu. */
  rang?: RangConnu | null
  /**
   * Bonne réponse de la question close (QUIZZARD-157), avec ses images ; absente : le texte du résultat, sans les
   * libellés vides.
   */
  bonneReponse?: readonly ElementBonneReponse[]
  /** Adresse d'une image de la question close (miniatures de la bonne réponse). */
  adresseImage?: (cible: CibleImageSeance) => string
  /** Pseudonyme et quiz, rappelés sur l'écran d'attente (QUIZZARD-179) ; `null` si l'appareil ne les connaît pas. */
  inscription?: Inscription | null
  /** Une question a déjà été posée : on attend la suivante, et non le lancement du quiz. */
  commence?: boolean
  /** Retour vers E7 « Rejoindre » (session expirée). */
  onRejoindre: () => void
  /** Rechargement de la page (requête invalide). */
  onRecharger: () => void
}

/** Écran E9 « Résultat et classement » : présentation seule, toutes les données et actions arrivent par props. */
export function EcranResultat({
  ecran, rang = null, bonneReponse, adresseImage, inscription = null, commence = false, onRejoindre, onRecharger,
}: EcranResultatProps) {
  const erreur = ecran.nom === 'REFUSEE' || ecran.nom === 'SESSION_EXPIREE' ? ecran.erreur : null
  // Message d'attente (E9-4) tant que la séance peut encore envoyer une question.
  const attendQuestion = ecran.nom !== 'SESSION_EXPIREE' && ecran.nom !== 'SEANCE_CLOSE'

  return (
    <main className="ecran-etudiant ecran-resultat">
      <header className="ecran-etudiant-entete">
        <LogoIut />
      </header>

      {ecran.nom === 'ATTENTE' && <CarteAttente attente={commence ? 'question' : 'lancement'} inscription={inscription} />}
      {ecran.nom === 'CONFIRMEE' && (
        <p className="message-e9 message-e9-succes" role="status">
          <span aria-hidden="true">✓ </span>{LIBELLES_E9.reponseEnregistree}
        </p>
      )}
      {ecran.nom === 'TEMPS_ECOULE' && (
        <p className="message-e9" role="status">
          <span aria-hidden="true">⏱ </span>{LIBELLES_E9.tempsEcoule}
        </p>
      )}
      {ecran.nom === 'SEANCE_CLOSE' && <p className="message-e9" role="status">{LIBELLES_E9.seanceClose}</p>}
      {erreur && <p className="message-erreur" role="alert">{erreur.message ?? LIBELLES_E9.erreurInconnue}</p>}

      {ecran.nom === 'RESULTAT' && (
        <div className="ecran-resultat-cartes">
          <CarteScore
            resultat={ecran.resultat}
            bonneReponse={bonneReponse ?? elementsBonneReponse(ecran.resultat.bonneReponse, undefined, null, null)}
            adresseImage={adresseImage}
          />
          <CarteRang resultat={ecran.resultat} />
        </div>
      )}

      {/* E9-2 et E9-3 en dehors du résultat d'une question : score total et rang à la dernière question close, dès la
          validation d'une réponse (QUIZZARD-84) et après la fin du quiz (UC12). */}
      {ecran.nom !== 'RESULTAT' && ecran.nom !== 'SESSION_EXPIREE' && (
        rang?.rang != null
          ? (
            <div className="ecran-resultat-cartes">
              <CarteScoreTotal scoreTotal={rang.scoreTotal} />
              <CarteRang resultat={{ ...rang, rang: rang.rang }} />
            </div>
          )
          : attendQuestion && <p className="ecran-resultat-rang-a-venir">{LIBELLES_E9.rangAVenir}</p>
      )}

      {attendQuestion && ecran.nom !== 'ATTENTE' && (
        <p className="ecran-resultat-attente" role="status">{LIBELLES_E9.attente} <IndicateurActivite /></p>
      )}

      {erreur?.action && (
        <div className="ecran-etudiant-pied">
          <button
            type="button"
            className="bouton-principal"
            onClick={erreur.action === 'REJOINDRE' ? onRejoindre : onRecharger}
          >
            {erreur.action === 'REJOINDRE' ? LIBELLES_E9.rejoindre : LIBELLES_E9.recharger}
          </button>
        </div>
      )}
    </main>
  )
}
