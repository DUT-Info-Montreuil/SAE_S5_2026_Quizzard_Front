import { useId } from 'react'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { quizParCours } from '../domain/detailClassement.ts'
import type { DetailClassement } from '../domain/detailClassement.ts'
import { LIBELLES_MES_CLASSEMENTS as L } from './libellesMesClassements.ts'

/**
 * Détail d'un classement de E4 (QUIZZARD-164) : quiz reliés regroupés par cours (élément 4) et classement total, tel que
 * le back le calcule à la lecture (scores additionnés sur les séances closes, ex aequo au même rang). Pseudonymes
 * seulement : aucune identité d'étudiant.
 */
export function DetailDuClassement({ detail }: { detail: DetailClassement }) {
  const idQuiz = useId()
  const idTotal = useId()
  return (
    <>
      <p className="classements-bandeau">
        <Icone nom="personnes" />
        {detail.type === 'SIMPLE' ? L.simpleRelie : L.cumuleRelies(detail.nbQuiz, detail.nbCours)}
      </p>

      <section className="classements-section" aria-labelledby={idQuiz}>
        <h2 id={idQuiz}>{L.quizRelies}</h2>
        {quizParCours(detail.quiz).map((c) => (
          <div key={c.idCours} className="carte classements-cours">
            <h3 className="classements-cours-titre">{c.titreCours}</h3>
            <ul>
              {c.quiz.map((q) => (
                <li key={q.idQuiz} className="classements-quiz">
                  <span>{q.titre}</span>
                  {q.archive && <span className="classements-pastille">{L.archive}</span>}
                  <span className="classements-aide">{L.seances(q.nombreSeances)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="classements-section" aria-labelledby={idTotal}>
        <h2 id={idTotal}>{L.total}</h2>
        {detail.lignes.length === 0
          ? <p className="classements-aide">{L.aucuneSeance}</p>
          : (
              <table className="carte classements-total" aria-labelledby={idTotal}>
                <thead>
                  <tr>
                    <th scope="col">{L.colRang}</th>
                    <th scope="col">{L.colPseudonyme}</th>
                    <th scope="col">{L.colScore}</th>
                    <th scope="col">{L.colSeances}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Deux personnes peuvent porter le même pseudonyme (quiz noté) : clé par position, liste figée. */}
                  {detail.lignes.map((l, i) => (
                    <tr key={i}>
                      <th scope="row">{l.rang}</th>
                      <td>{l.pseudonyme}</td>
                      <td>{l.scoreTotal}</td>
                      <td>{l.nombreSeances}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
      </section>
    </>
  )
}
