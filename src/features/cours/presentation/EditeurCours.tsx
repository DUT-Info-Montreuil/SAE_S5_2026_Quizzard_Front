import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { ChargeurClassements } from '../application/useListeClassements.ts'
import type { Emplacement } from '../domain/cours.ts'
import type { ErreurEditeur } from '../domain/erreursEditeur.ts'
import { ERREURS_INSERTION } from '../domain/erreursEditeur.ts'
import { emplacementsActifs, insertionPossible, pageQuestionSelectionnee } from '../domain/machineEditeur.ts'
import type { EtatEditeur, Selection } from '../domain/machineEditeur.ts'
import { DUREE_POP_IN_MS, PopIn, ZonePopIns } from '../../../shared/ui/PopIn.tsx'
import { ApercuPage } from './ApercuPage.tsx'
import { BandeauErreur } from './BandeauErreur.tsx'
import { DialogueChoixContenu } from './DialogueChoixContenu.tsx'
import { DialogueConfirmationRetrait } from './DialogueConfirmationRetrait.tsx'
import { DialogueSuppressionQuestion } from './DialogueSuppressionQuestion.tsx'
import './EditeurCours.css'
import { EnteteEditeur } from './EnteteEditeur.tsx'
import { LIBELLES } from './libelles.ts'
import { ListePages } from './ListePages.tsx'
import type { RendrePage } from './RenduPdf.tsx'

interface Props {
  etat: EtatEditeur
  rendrePage: RendrePage
  onSelectionner(selection: Selection): void
  onOuvrirChoix(emplacement: Emplacement): void
  onAnnulerChoix(): void
  /** `idQuiz` null : « Nouveau quiz ». */
  onConfirmer(idQuiz: number | null): void
  /** UC11 : insérer le classement choisi dans le dialogue. Inutile sans `chargerClassements`. */
  onConfirmerClassement?(idClassement: number): void
  /** 401 sur la liste des classements du dialogue : retour à l'écran de connexion. */
  onSessionExpiree?(): void
  onRecharger(): void
  onDemanderRetrait(): void
  onConfirmerRetrait(): void
  onDemanderDeplacement(): void
  /** Bouton « Insérer une page » choisi pendant un déplacement. */
  onDeplacerVers(emplacement: Emplacement): void
  /** Page insérée déposée dans un espace (QUIZZARD-185) ; absent : pas de glisser-déposer. */
  onGlisserVers?(idPage: number, emplacement: Emplacement): void
  /**
   * « Supprimer la question » de la page de quiz sélectionnée (QUIZZARD-143) ; sans eux (démo de l'UC3), pas de bouton.
   */
  onDemanderSuppression?(): void
  onConfirmerSuppression?(): void
  /**
   * Suppression refusée d'avance : le quiz a une séance préparée ou en cours (`modifiable` faux dans le barème lu par
   * `app`) ; le back répondrait `409 QUIZ_EN_SEANCE`.
   */
  suppressionBloquee?: boolean
  /**
   * Éléments fournis par l'assemblage (`app`), une feature n'importe pas l'autre (CLAUDE.md, règle 1) :
   * - `retour` : lien de retour vers l'écran d'origine (« ← Mes cours », QUIZZARD-142), aussi quand le cours ne se
   *   charge pas ;
   * - `actionsEntete` : éléments 9 à 11 de l'en-tête ;
   * - `dialogueDepart` : confirmation avant de quitter E3 (QUIZZARD-149) ;
   * - `barreQuiz`, `apercuQuiz`, `panneau` : page de quiz sélectionnée (éléments 4 à 8 et 12 à 18).
   * Absents : emplacements vides « hors périmètre », comme pour l'UC3.
   */
  retour?: ReactNode
  actionsEntete?: ReactNode
  dialogueDepart?: ReactNode
  /**
   * Lecture des classements de l'enseignant (UC11) : le dialogue propose alors aussi une page de classement. Fournie par
   * l'assemblage (`app`), `cours` ne connaît pas `classement` (CLAUDE.md, règle 1). Absente : quiz seulement (UC3).
   */
  chargerClassements?: ChargeurClassements
  barreQuiz?: ReactNode
  apercuQuiz?: ReactNode
  panneau?: ReactNode
  /** Détail des pages insérées dans la bande des pages, par `idPage` (« QCM · 30 s »). */
  detailsPages?: ReadonlyMap<number, string>
}

const aucuneAction = () => undefined

/**
 * Écran E3 « Éditeur cours + quiz », périmètre UC3 (éléments 1 à 4) et UC11 (pages de classement) : composant de
 * présentation, l'état vient du reducer du domaine (`reduireEditeur`) et chaque action remonte par une prop. Éléments 5
 * à 18 : emplacement vide.
 */
export function EditeurCours(props: Props) {
  const { etat, rendrePage } = props
  // Bouton « Insérer une page », « Retirer » ou « Déplacer » cliqué : il reprend le focus quand l'opération se
  // termine (annulée, réussie ou refusée), une fois les boutons réactivés ; pendant l'envoi il est désactivé et ne
  // peut pas le recevoir. Disparu (page retirée) : le focus n'est pas déplacé.
  const [boutonOuvrant, setBoutonOuvrant] = useState<HTMLElement | null>(null)
  // Erreur fermée (× ou délai) : masquée jusqu'à la suivante, qui est un nouvel objet.
  const [erreurFermee, setErreurFermee] = useState<ErreurEditeur | null>(null)
  const nomInsertion = etat.nom === 'PRET' ? etat.insertion.nom : null
  useEffect(() => {
    if (nomInsertion === 'AUCUNE' && boutonOuvrant?.isConnected) boutonOuvrant.focus()
  }, [nomInsertion, boutonOuvrant])

  if (etat.nom === 'CONNEXION') return null // le hook redirige vers l'écran de connexion (plan UC3, D5)
  if (etat.nom === 'CHARGEMENT') {
    return <main className="editeur-cours editeur-cours-attente"><p role="status">{LIBELLES.chargement}</p></main>
  }
  if (etat.nom === 'ERREUR_CHARGEMENT') {
    return (
      <main className="editeur-cours editeur-cours-attente">
        {props.retour}
        <BandeauErreur erreur={etat.erreur} requestId={etat.erreur.requestId} onRecharger={props.onRecharger} />
      </main>
    )
  }

  const pret = etat.nom === 'PRET' ? etat : null
  const envoi = pret?.insertion.nom === 'ENVOI'
  const erreurAffichee = pret?.erreur && pret.erreur !== erreurFermee ? pret.erreur : null
  const deplacementEnCours = pret?.insertion.nom === 'CHOIX_DEPLACEMENT'

  return (
    <div className="editeur-cours">
      <EnteteEditeur cours={etat.cours} retour={props.retour} actions={props.actionsEntete} />
      {etat.nom === 'LECTURE_SEULE' && (
        // TODO(UC3): texte du mode lecture seule absent de la spec. Valeur provisoire : message de COURS_ARCHIVE.
        <p className="bandeau-lecture-seule">{ERREURS_INSERTION.COURS_ARCHIVE.message}</p>
      )}
      <ZonePopIns>
        {erreurAffichee && (
          <PopIn
            ton="erreur"
            dureeMs={erreurAffichee.action === 'RECHARGER' ? null : DUREE_POP_IN_MS}
            onFermer={() => setErreurFermee(erreurAffichee)}
          >
            <p>{erreurAffichee.message}</p>
            {erreurAffichee.action === 'RECHARGER' && (
              <button type="button" className="bouton-secondaire" onClick={props.onRecharger}>{LIBELLES.recharger}</button>
            )}
          </PopIn>
        )}
        {envoi && <PopIn ton="info" dureeMs={null}><p>{LIBELLES.insertionEnCours}</p></PopIn>}
      </ZonePopIns>
      <main className="editeur-cours-corps">
        <div className="editeur-cours-centre">
          {props.barreQuiz}
          <ApercuPage
            nbPages={etat.nbPages}
            pages={etat.pages}
            selection={etat.selection}
            rendrePage={rendrePage}
            apercuQuiz={props.apercuQuiz}
            actions={pret === null ? undefined : {
              desactivees: !insertionPossible(etat),
              deplacementEnCours,
              onRetirer: (bouton) => {
                setBoutonOuvrant(bouton)
                props.onDemanderRetrait()
              },
              onDeplacer: (bouton) => {
                setBoutonOuvrant(bouton)
                props.onDemanderDeplacement()
              },
              onAnnulerDeplacement: props.onAnnulerChoix,
              suppressionQuestion: props.onDemanderSuppression && pageQuestionSelectionnee(pret) !== null
                ? {
                  desactivee: props.suppressionBloquee === true,
                  motif: props.suppressionBloquee ? ERREURS_INSERTION.QUIZ_EN_SEANCE.message : null,
                  onSupprimer: (bouton) => {
                    setBoutonOuvrant(bouton)
                    props.onDemanderSuppression?.()
                  },
                }
                : undefined,
            }}
          />
        </div>
        {props.panneau === undefined
          ? <aside className="hors-perimetre editeur-cours-question">{LIBELLES.horsPerimetre('5 à 8 et 12 à 18')}</aside>
          : <aside className="editeur-cours-panneau">{props.panneau}</aside>}
      </main>
      <ListePages
        nbPages={etat.nbPages}
        pages={etat.pages}
        selection={etat.selection}
        detailsPages={props.detailsPages}
        rendrePage={rendrePage}
        insertionAffichee={pret !== null}
        insertionDesactivee={!emplacementsActifs(etat)}
        onSelectionner={props.onSelectionner}
        onGlisser={props.onGlisserVers === undefined || !insertionPossible(etat) ? undefined : (idPage, emplacement) => {
          setBoutonOuvrant(null)
          props.onGlisserVers?.(idPage, emplacement)
        }}
        onInserer={(emplacement, bouton) => {
          // Déplacement : le focus reviendra au bouton « Déplacer », toujours affiché.
          if (deplacementEnCours) return props.onDeplacerVers(emplacement)
          setBoutonOuvrant(bouton)
          props.onOuvrirChoix(emplacement)
        }}
      />
      {pret?.insertion.nom === 'CHOIX_CONTENU' && (
        <DialogueChoixContenu
          quiz={pret.quiz}
          idClassementPropose={pret.insertion.idClassementPropose}
          chargerClassements={props.onConfirmerClassement === undefined ? undefined : props.chargerClassements}
          onSessionExpiree={props.onSessionExpiree ?? aucuneAction}
          onConfirmer={props.onConfirmer}
          onConfirmerClassement={props.onConfirmerClassement ?? aucuneAction}
          onAnnuler={props.onAnnulerChoix}
        />
      )}
      {props.dialogueDepart}
      {pret?.insertion.nom === 'CONFIRMATION_SUPPRESSION' && props.onConfirmerSuppression && (
        <DialogueSuppressionQuestion
          titreQuiz={pret.insertion.page.titreQuiz ?? ''}
          onConfirmer={props.onConfirmerSuppression}
          onAnnuler={props.onAnnulerChoix}
        />
      )}
      {pret?.insertion.nom === 'CONFIRMATION_RETRAIT' && (
        <DialogueConfirmationRetrait
          page={pret.insertion.page}
          onConfirmer={props.onConfirmerRetrait}
          onAnnuler={props.onAnnulerChoix}
        />
      )}
    </div>
  )
}
