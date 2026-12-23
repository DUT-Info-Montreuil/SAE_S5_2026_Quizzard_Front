import { Fragment, useState } from 'react'
import { Link } from 'react-router'
import { Icone } from '../../../shared/ui/Icone.tsx'
import { formaterDateCourte, formaterScore } from '../domain/formats.ts'
import { pointsALaQuestion } from '../domain/resultat.ts'
import { participationsDeLaLigne } from '../domain/resultatsClassement.ts'
import type { LigneClassement, ResultatsParSeance, SeanceDuClassement } from '../domain/resultatsClassement.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

interface Props {
  /** Lignes à afficher (déjà filtrées par « Étudiant… »). */
  lignes: readonly LigneClassement[]
  /** Nombre de participants avant filtre. */
  total: number
  /** `null` : séances pas encore lues, ou illisibles (l'erreur est affichée par l'écran). */
  seances: readonly SeanceDuClassement[] | null
  enChargement: boolean
  resultats: ResultatsParSeance
}

/** Points d'un étudiant : une ligne par séance, avec ses points à chaque question, comme dans E10. */
function DetailEtudiant({ ligne, seances, enChargement, resultats }: { ligne: LigneClassement } & Omit<Props, 'lignes' | 'total'>) {
  if (enChargement || seances?.some((s) => resultats[s.idSession] === undefined)) return <p role="status">{L.chargementDetail}</p>
  const participations = seances === null ? null : participationsDeLaLigne(ligne, seances, resultats)
  if (participations === null) return <p role="status">{L.detailIndisponible}</p>
  return (
    <ul className="etudiant-seances" aria-label={L.detailEtudiant(ligne.pseudonyme)}>
      {participations.map(({ seance, numero, questions, participant }) => (
        <li key={seance.idSession}>
          <Link className="seance-lien" to={`/cours/${seance.idCours}/resultats?seance=${seance.idSession}`}>
            {numero}. {seance.titreQuiz} · {formaterDateCourte(seance.dateCloture, true)}
          </Link>
          {questions.map((q) => (
            <span key={q.idQuestion} title={q.enonce}>Q{q.position} : {formaterScore(pointsALaQuestion(participant, q.idQuestion))}</span>
          ))}
          <span className="etudiant-total">{L.colTotal} : {formaterScore(participant.total)}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * E10Bis : participants du classement, une ligne par personne. Un clic sur le pseudo ouvre ses points par séance et par
 * question (QUIZZARD-225), une personne à la fois. Les réponses choisies ne sont pas affichées : le back ne les donne pas.
 */
export function TableauParticipantsClassement({ lignes, total, seances, enChargement, resultats }: Props) {
  const [ouverte, setOuverte] = useState<LigneClassement | null>(null)
  return (
    <div className="resultats-participants">
      {lignes.length !== total && <p className="resultats-participants-compte" role="status">{L.etudiantsAffiches(lignes.length, total)}</p>}
      <div className="resultats-participants-zone" tabIndex={0} role="region" aria-label={L.parParticipant}>
        <table>
          <caption className="visuellement-cache">{L.parParticipant}</caption>
          <thead>
            <tr>
              <th scope="col" className="col-rang">{L.colRang}</th>
              <th scope="col" className="col-pseudo">{L.colPseudo}</th>
              <th scope="col" className="col-points">{L.colSeances}</th>
              <th scope="col" className="col-total">{L.colTotal}</th>
            </tr>
          </thead>
          <tbody>
            {/* Deux personnes peuvent porter le même pseudonyme : clé par position. */}
            {lignes.map((l, i) => (
              <Fragment key={i}>
                <tr>
                  <th scope="row" className="col-rang">{l.rang}</th>
                  <td className="col-pseudo">
                    <button
                      type="button"
                      className="etudiant-bouton"
                      aria-expanded={l === ouverte}
                      onClick={() => setOuverte(l === ouverte ? null : l)}
                    >
                      {l.pseudonyme}
                      <Icone nom={l === ouverte ? 'hausse' : 'baisse'} taille={12} />
                    </button>
                  </td>
                  <td className="col-points">{l.nombreSeances}</td>
                  <td className="col-total">{formaterScore(l.scoreTotal)}</td>
                </tr>
                {l === ouverte && (
                  <tr>
                    <td colSpan={4} className="etudiant-detail">
                      <DetailEtudiant ligne={l} seances={seances} enChargement={enChargement} resultats={resultats} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {lignes.length === 0 && <p className="resultats-vide">{total === 0 ? L.aucunParticipantClassement : L.aucunEtudiant}</p>}
      </div>
    </div>
  )
}
