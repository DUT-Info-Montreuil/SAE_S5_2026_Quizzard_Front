import type { VueQuestion } from '../application/useContenusQuestions.ts'
import type { CibleImageReponse } from '../domain/contenuQuestion.ts'
import type { ActionQuestion } from '../domain/questionEditee.ts'
import { CarteBareme } from './CarteBareme.tsx'
import { CarteContenuQuestion } from './CarteContenuQuestion.tsx'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'
import type { TestMotif } from './LigneMotif.tsx'

interface PanneauContenuProps {
  vue: VueQuestion
  /** Action sur le contenu (UC4) ou sur le barème (UC13). */
  onAction(action: ActionQuestion): void
  onTesterMotif: TestMotif
  /** « Question introuvable : rechargez l'éditeur. » : relit le cours. */
  onRecharger(): void
  /** Image d'une réponse choisie (QUIZZARD-147) ; absent : pas d'image sur les réponses. */
  onChoisirImageReponse?(cible: CibleImageReponse, fichier: File): void
}

/**
 * Panneau de droite de E3 pour une page de quiz : la carte « contenu » (éléments 5, 6, 7 et 13, UC4), la carte « Barème »
 * (éléments 12 et 8, UC13) et, après un enregistrement refusé, le message du dossier. Rien tant que la question n'est pas lue : l'aperçu (élément 4) porte
 * le chargement et l'erreur de lecture. Fragment : l'assemblage le place dans la colonne `.panneau-question`.
 */
export function PanneauContenu({ vue, onAction, onTesterMotif, onRecharger, onChoisirImageReponse }: PanneauContenuProps) {
  if (vue.statut !== 'PRET') return null
  const { erreur } = vue
  return (
    <>
      {erreur !== null && (
        <div className="bandeau-contenu" role="alert">
          <p>{erreur.message}</p>
          {erreur.generales.filter((m) => m !== erreur.message).map((m) => <p key={m}>{m}</p>)}
          {erreur.requestId !== null && <p className="bandeau-contenu-reference">{L.reference} {erreur.requestId}</p>}
          {erreur.action === 'RECHARGER' && (
            <button type="button" className="bouton-secondaire bouton-petit" onClick={onRecharger}>{L.recharger}</button>
          )}
        </div>
      )}
      <CarteContenuQuestion
        contenu={vue.courant}
        desactive={vue.envoi || vue.televersement}
        erreursLignes={erreur?.parLigne}
        onAction={onAction}
        onTesterMotif={onTesterMotif}
        onChoisirImage={onChoisirImageReponse}
        apercus={vue.apercus}
        erreurImageReponse={vue.erreurImageReponse}
      />
      <CarteBareme
        question={vue.courant}
        bareme={vue.bareme}
        desactive={vue.envoi}
        erreurs={vue.erreursBareme}
        onAction={onAction}
      />
    </>
  )
}
