import { LIBELLE_IMAGE_SEULE, segmentsAffiches, texteSegment } from '../domain/resultat.ts'
import type { QuestionResultat, SegmentRepartition } from '../domain/resultat.ts'
import { ImageProposition } from './ImageProposition.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/** Légende courte d'un segment : la lettre et le nombre pour un QCM (le libellé est dans le `title`), sinon le texte. */
function legende(type: QuestionResultat['type'], segment: SegmentRepartition): string {
  return type === 'QCM' ? `${segment.cle} : ${segment.nombre}` : texteSegment(type, segment)
}

/**
 * Barre segmentée de la répartition des réponses d'une question (élément 2, plan UC17, D8). Jamais la couleur seule :
 * la barre porte un texte pour les lecteurs d'écran (`role="img"`) et la légende écrit chaque catégorie avec son nombre.
 * Une catégorie sans réponse n'a pas de segment. Aucune réponse du tout : « Aucune réponse ».
 */
export function BarreRepartition({ question }: { question: Pick<QuestionResultat, 'type' | 'repartition'> }) {
  const segments = segmentsAffiches(question)
  if (segments.length === 0) return <span className="repartition-vide">{L.aucuneReponse}</span>
  const description = question.repartition.map((s) => texteSegment(question.type, s)).join(', ')

  return (
    <div className="repartition">
      <div className="repartition-barre" role="img" aria-label={description}>
        {segments.map((s) => (
          <span key={s.cle} className={`repartition-segment segment-${s.ton}`} style={{ width: `${s.largeur}%` }} />
        ))}
      </div>
      <ul className="repartition-legende" aria-hidden="true">
        {segments.map((s) => (
          <li key={s.cle} title={`${s.libelle === '' && s.image ? LIBELLE_IMAGE_SEULE : s.libelle} : ${s.nombre}`}>
            <span className={`repartition-pastille segment-${s.ton}`} />
            {/* Image de la proposition (QUIZZARD-147) : à la place du libellé vide d'une image seule. */}
            {s.image && <ImageProposition image={s.image} alt={L.imageProposition(s.cle)} />}
            {legende(question.type, s)}
          </li>
        ))}
      </ul>
    </div>
  )
}
