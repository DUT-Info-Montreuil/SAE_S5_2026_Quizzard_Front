import { useId } from 'react'
import type { LigneCumulee } from '../domain/detailClassement.ts'
import { LIBELLES_MES_CLASSEMENTS as L } from './libellesMesClassements.ts'

/**
 * Classement total d'un classement de E4 (QUIZZARD-164), tel que le back le calcule à la lecture : scores additionnés
 * sur les séances closes des quiz reliés, ex aequo au même rang. Pseudonymes seulement : aucune identité d'étudiant.
 */
export function ClassementTotal({ lignes }: { lignes: readonly LigneCumulee[] }) {
  const idTotal = useId()
  return (
    <section className="classements-section" aria-labelledby={idTotal}>
      <h2 id={idTotal}>{L.total}</h2>
      {lignes.length === 0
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
                {lignes.map((l, i) => (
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
  )
}
