import { Icone } from '../../../shared/ui/Icone.tsx'
import { formaterScore } from '../domain/formats.ts'
import { participantNonVerifie, pointsALaQuestion } from '../domain/resultat.ts'
import type { ParticipantResultat, QuestionResultat } from '../domain/resultat.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

interface Props {
  estNote: boolean
  questions: readonly QuestionResultat[]
  /** Lignes à afficher (déjà filtrées par « Étudiant… »). */
  participants: readonly ParticipantResultat[]
  /** Nombre de participants avant filtre, pour annoncer « n sur N participants ». */
  total: number
}

/**
 * Résultats par participant (élément 3, lecture seule) : rang, identité (colonne présente seulement pour un quiz noté),
 * pseudonyme, points de chaque question, total. Un participant à identité non vérifiée est signalé par une icône ET un
 * texte (jamais la couleur seule), en quiz noté seulement. Défilement horizontal et vertical dans la carte, avec en-têtes
 * et colonnes d'identification collants, sans virtualisation (300 lignes sur 20 questions, plan UC17, D13). La clé d'une
 * ligne est `idParticipant` : jamais affiché.
 */
export function TableauParticipants({ estNote, questions, participants, total }: Props) {
  const filtre = participants.length !== total
  return (
    <div className="resultats-participants">
      {filtre && <p className="resultats-participants-compte" role="status">{L.etudiantsAffiches(participants.length, total)}</p>}
      <div className="resultats-participants-zone" tabIndex={0} role="region" aria-label={L.parParticipant} data-note={estNote}>
        <table>
          <caption className="visuellement-cache">{L.parParticipant}</caption>
          <thead>
            <tr>
              <th scope="col" className="col-rang">{L.colRang}</th>
              {estNote && <th scope="col" className="col-identite">{L.colIdentite}</th>}
              <th scope="col" className="col-pseudo">{L.colPseudo}</th>
              {questions.map((q) => (
                <th key={q.idQuestion} scope="col" className="col-points" title={q.enonce}>
                  <span aria-hidden="true">Q{q.position}</span>
                  <span className="visuellement-cache">{L.question(q.position)}</span>
                </th>
              ))}
              <th scope="col" className="col-total">{L.colTotal}</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((p) => (
              <tr key={p.idParticipant}>
                <th scope="row" className="col-rang">{p.rang}</th>
                {estNote && (
                  <td className="col-identite">
                    {p.identite ?? L.identiteAbsente}
                    {participantNonVerifie(estNote, p) && (
                      <span className="etiquette-non-verifiee">
                        <Icone nom="drapeau" taille={14} />
                        {L.identiteNonVerifiee}
                      </span>
                    )}
                  </td>
                )}
                <td className="col-pseudo">{p.pseudonyme}</td>
                {questions.map((q) => (
                  <td key={q.idQuestion} className="col-points">{formaterScore(pointsALaQuestion(p, q.idQuestion))}</td>
                ))}
                <td className="col-total">{formaterScore(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {participants.length === 0 && (
          <p className="resultats-vide">{total === 0 ? L.aucunParticipant : L.aucunEtudiant}</p>
        )}
      </div>
    </div>
  )
}
