import { Link } from 'react-router'
import { formaterDateCourte, formaterTaux, formaterTemps } from '../domain/formats.ts'
import type { ResultatsParSeance, SeanceDuClassement } from '../domain/resultatsClassement.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/** Barre du taux de réussite moyen, dessinée comme la répartition d'une question ; jamais la couleur seule (légende). */
function BarreReussite({ taux }: { taux: number | null }) {
  if (taux === null) return <span className="repartition-vide">{L.aucuneReponse}</span>
  const reussite = Math.round(taux * 100)
  const segments = [
    { cle: 'accepte', texte: `${formaterTaux(taux)} ${L.reussi}`, largeur: reussite },
    { cle: 'refuse', texte: `${formaterTaux(1 - reussite / 100)} ${L.nonReussi}`, largeur: 100 - reussite },
  ].filter((s) => s.largeur > 0)
  return (
    <div className="repartition">
      <div className="repartition-barre" role="img" aria-label={segments.map((s) => s.texte).join(', ')}>
        {segments.map((s) => <span key={s.cle} className={`repartition-segment segment-${s.cle}`} style={{ width: `${s.largeur}%` }} />)}
      </div>
      <ul className="repartition-legende" aria-hidden="true">
        {segments.map((s) => <li key={s.cle}><span className={`repartition-pastille segment-${s.cle}`} />{s.texte}</li>)}
      </ul>
    </div>
  )
}

/**
 * E10Bis : une ligne par séance, à la place des lignes par question de E10 (mêmes styles) : quiz (ouvre la séance dans
 * E10), cours et date, réussite moyenne et temps moyen donnés par le serveur. Valeur absente ou pas encore lue : tiret.
 */
export function TableauSeances({ seances, resultats }: {
  seances: readonly SeanceDuClassement[]
  resultats: ResultatsParSeance
}) {
  return (
    <div className="resultats-tableau-questions">
      <table>
        <caption className="visuellement-cache">{L.parSeance}</caption>
        <colgroup>
          <col className="col-question" />
          <col className="col-repartition" />
          <col className="col-taux" />
          <col className="col-temps" />
        </colgroup>
        <thead className="visuellement-cache">
          <tr>
            <th scope="col">{L.filtreSeance}</th>
            <th scope="col">{L.reussiteMoyenne}</th>
            <th scope="col">{L.colReussite}</th>
            <th scope="col">{L.colTemps}</th>
          </tr>
        </thead>
        <tbody>
          {seances.map((s, i) => {
            const synthese = resultats[s.idSession]?.synthese
            return (
              <tr key={s.idSession}>
                <th scope="row" className="question-cellule">
                  <div className="question-bloc">
                    <span className="question-numero" aria-hidden="true">{i + 1}</span>
                    <span className="question-texte">
                      <Link className="question-enonce seance-lien" title={s.titreQuiz} to={`/cours/${s.idCours}/resultats?seance=${s.idSession}`}>
                        {s.titreQuiz}
                      </Link>
                      <span className="question-type">
                        {s.titreCours} · {formaterDateCourte(s.dateCloture, true)} · {s.estNote ? L.quizNote : L.quizNonNote} · {L.nbParticipants(s.nbParticipants)}
                      </span>
                    </span>
                  </div>
                </th>
                <td className="question-repartition">{synthese !== undefined && <BarreReussite taux={synthese.reussiteMoyenne} />}</td>
                <td className="question-taux">{formaterTaux(synthese?.reussiteMoyenne ?? null)}</td>
                <td className="question-temps">{formaterTemps(synthese?.tempsMoyenMs ?? null)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
