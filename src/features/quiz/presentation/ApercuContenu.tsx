import type { VueQuestion } from '../application/useContenusQuestions.ts'
import { ApercuQuestion } from './ApercuQuestion.tsx'
import './EditeurQuiz.css'
import { LIBELLES_QUIZ as L } from './libellesQuiz.ts'

interface ApercuContenuProps {
  vue: VueQuestion
  titreQuiz: string
  /** Rang de la page parmi les pages de son quiz, à partir de 1, et nombre de pages de ce quiz. */
  numero: number
  total: number
  onChoisirImage(fichier: File): void
  onRetirerImage(): void
  /** Relit la question dont la lecture a échoué. */
  onRelire(): void
}

/**
 * Élément 4 de E3 pour une page de quiz (UC4) : chargement, erreur de lecture avec « Réessayer », ou l'aperçu de la
 * question avec son image, ce qui lui manque et le bandeau d'une question déjà jouée. Le contenu vient de
 * `useContenusQuestions`.
 */
export function ApercuContenu({ vue, titreQuiz, numero, total, onChoisirImage, onRetirerImage, onRelire }: ApercuContenuProps) {
  if (vue.statut === 'CHARGEMENT') return <p role="status" className="question-attente">{L.chargementQuestion}</p>
  if (vue.statut === 'ERREUR') {
    return (
      <div className="bandeau-contenu" role="alert">
        <p>{vue.erreur.message}</p>
        {vue.erreur.requestId !== null && <p className="bandeau-contenu-reference">{L.reference} {vue.erreur.requestId}</p>}
        <button type="button" className="bouton-secondaire bouton-petit" onClick={onRelire}>{L.reessayer}</button>
      </div>
    )
  }
  const { apercu } = vue
  return (
    <ApercuQuestion
      titreQuiz={titreQuiz}
      numero={numero}
      total={total}
      question={vue.courant}
      dureeSec={vue.dureeAffichee ?? undefined}
      // La phrase vient du serveur : masquée dès que le barème est modifié, elle montrerait des valeurs périmées (UC13, D6).
      reponseJuste={vue.baremeModifie ? null : L.reponseJuste(vue.bareme.bareme.pointsMax, vue.bareme.pointsMinimumJuste, vue.bareme.dureeEffectiveSec)}
      urlImage={apercu !== null && 'url' in apercu ? apercu.url : null}
      // Une erreur d'envoi ou de refus prime sur celle de la lecture de l'aperçu.
      erreurImage={vue.erreurImage ?? (apercu !== null && 'erreur' in apercu ? apercu.erreur : null)}
      televersement={vue.televersement}
      lectureSeule={vue.envoi}
      apercusReponses={vue.apercus}
      manques={vue.completude.manques}
      verrouillee={vue.verrouillee}
      enregistree={vue.enregistree}
      onChoisirImage={onChoisirImage}
      onRetirerImage={onRetirerImage}
    />
  )
}
