import { useState } from 'react'
import { LogoIut } from '../../../shared/ui/LogoIut.tsx'
import { lireInscription } from '../application/memoireParticipant.ts'
import { useRepondreQuestion } from '../application/useRepondreQuestion.ts'
import type { OptionsRepondreQuestion } from '../application/useRepondreQuestion.ts'
import { elementsBonneReponse } from '../domain/bonneReponse.ts'
import { connexionInterrompue, quizCommence } from '../domain/machineReponse.ts'
import { reponseComplete } from '../domain/question.ts'
import { BandeauConnexion } from './BandeauConnexion.tsx'
import { CarteAttente } from './CarteAttente.tsx'
import { EcranQuestion } from './EcranQuestion.tsx'
import { EcranResultat } from './EcranResultat.tsx'
import './ecranEtudiant.css'

interface PageQuestionProps extends Omit<OptionsRepondreQuestion, 'onSessionExpiree'> {
  /** Retour vers E7 « Rejoindre » : automatique quand la session expire (QUIZZARD-226). */
  onRejoindre: () => void
}

/** Route de l'étudiant pendant une séance : E8 « Question » ou E9 « Résultat », selon l'état de `useRepondreQuestion`. */
export function PageQuestion({ onRejoindre, ...options }: PageQuestionProps) {
  const { etat, saisie, changerSaisie, tempsRestantMs, arriveeEnCours, valider, adresseImage } = useRepondreQuestion({
    ...options, onSessionExpiree: onRejoindre,
  })
  const { ecran } = etat
  // Question close gardée après la clôture : sa bonne réponse et ses images sur E9 (QUIZZARD-157).
  const questionClose = etat.question ?? null
  // Lue une fois : elle est effacée du stockage à la fin de la séance.
  const [inscription] = useState(() => lireInscription(options.codeAcces))
  // Réponse enregistrée à la question encore affichée : E8 reste, en lecture seule, jusqu'à la clôture (QUIZZARD-188).
  // Réponse inconnue de l'appareil (envoyée depuis un autre appareil) : E9 confirme, sans montrer une réponse vide.
  const questionConfirmee = ecran.nom === 'CONFIRMEE' && questionClose?.idQuestion === ecran.idQuestion
    && saisie !== null && reponseComplete(questionClose, saisie)
    ? questionClose
    : null
  const questionAffichee = ecran.nom === 'SAISIE' || ecran.nom === 'ENVOI' ? ecran.question : questionConfirmee

  return (
    <>
      {connexionInterrompue(etat) && <BandeauConnexion />}
      {ecran.nom === 'CHARGEMENT' && (
        <main className="ecran-etudiant">
          <header className="ecran-etudiant-entete"><LogoIut /></header>
          <CarteAttente attente="chargement" inscription={inscription} />
        </main>
      )}
      {questionAffichee !== null && saisie !== null && (
        <EcranQuestion
          question={questionAffichee}
          saisie={saisie}
          onChangerSaisie={changerSaisie}
          tempsRestantMs={tempsRestantMs}
          envoiEnCours={ecran.nom === 'ENVOI'}
          erreur={ecran.nom === 'SAISIE' ? ecran.erreur?.message ?? null : null}
          arriveeEnCours={arriveeEnCours}
          onValider={valider}
          confirmee={questionConfirmee !== null}
          rang={etat.rang}
          adresseImage={(cible) => adresseImage(questionAffichee.idQuestion, cible)}
        />
      )}
      {ecran.nom !== 'CHARGEMENT' && ecran.nom !== 'SAISIE' && ecran.nom !== 'ENVOI' && questionConfirmee === null && (
        <EcranResultat
          ecran={ecran}
          rang={etat.rang}
          inscription={inscription}
          commence={quizCommence(etat)}
          bonneReponse={ecran.nom === 'RESULTAT'
            ? elementsBonneReponse(
              ecran.resultat.bonneReponse, ecran.resultat.idQuestion, questionClose, etat.correction ?? null,
            )
            : undefined}
          adresseImage={questionClose ? (cible) => adresseImage(questionClose.idQuestion, cible) : undefined}
          onRejoindre={onRejoindre}
          onRecharger={() => location.reload()}
        />
      )}
    </>
  )
}
