import { formaterTaux, formaterTemps } from '../domain/formats.ts'
import type { QuestionResultat, TypeQuestion } from '../domain/resultat.ts'
import { BarreRepartition } from './BarreRepartition.tsx'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

const LIBELLE_TYPE: Record<TypeQuestion, string> = {
  QCM: L.typeQcm,
  REPONSE_LIBRE: L.typeLibre,
  POINTS_A_RELIER: L.typeRelier,
}

/**
 * Résultats par question (élément 2, lecture seule) : une ligne par question avec son numéro, son énoncé (une ligne, le
 * texte complet en `title`), son type, la barre de répartition, le taux de réussite et le temps moyen. Un tableau, pour
 * que les lecteurs d'écran annoncent les colonnes ; la mise en page en lignes arrondies est faite en CSS. Taux ou temps
 * absents (aucun participant, aucune réponse) : un tiret. Une question à réponse libre porte « Corriger » quand E11 est branchée
 * (UC16, plan UC16, D2).
 */
export function TableauQuestions({ questions, onCorriger }: {
  questions: readonly QuestionResultat[]
  /** Ouvre E11 sur cette question (UC16) ; absent : aucun lien. */
  onCorriger?: (idQuestion: number) => void
}) {
  return (
    <div className="resultats-tableau-questions">
      <table>
        <caption className="visuellement-cache">{L.parQuestion}</caption>
        {/* Largeurs des colonnes : l'en-tête est caché (la maquette n'en montre pas), il ne doit pas les fixer. */}
        <colgroup>
          <col className="col-question" />
          <col className="col-repartition" />
          <col className="col-taux" />
          <col className="col-temps" />
        </colgroup>
        <thead className="visuellement-cache">
          <tr>
            <th scope="col">{L.colQuestion}</th>
            <th scope="col">{L.colRepartition}</th>
            <th scope="col">{L.colReussite}</th>
            <th scope="col">{L.colTemps}</th>
          </tr>
        </thead>
        <tbody>
          {questions.map((q) => (
            <tr key={q.idQuestion}>
              <th scope="row" className="question-cellule">
                <div className="question-bloc">
                  <span className="question-numero" aria-hidden="true">{q.position}</span>
                  <span className="question-texte">
                    <span className="visuellement-cache">{L.question(q.position)} : </span>
                    <span className="question-enonce" title={q.enonce}>{q.enonce}</span>
                    <span className="question-type">{LIBELLE_TYPE[q.type]}</span>
                    {onCorriger !== undefined && q.type === 'REPONSE_LIBRE' && (
                      <button type="button" className="question-corriger" aria-label={L.corrigerQuestion(q.position)} onClick={() => onCorriger(q.idQuestion)}>
                        {L.corriger}
                      </button>
                    )}
                  </span>
                </div>
              </th>
              <td className="question-repartition"><BarreRepartition question={q} /></td>
              <td className="question-taux">{formaterTaux(q.tauxReussite)}</td>
              <td className="question-temps">{formaterTemps(q.tempsMoyenMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
