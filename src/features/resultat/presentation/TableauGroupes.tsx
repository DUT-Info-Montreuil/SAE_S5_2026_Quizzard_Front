import { Icone } from '../../../shared/ui/Icone.tsx'
import type { Decision, DecisionsLocales, GroupeReponses } from '../domain/correction.ts'
import { LIBELLES_CORRECTION as L } from './libellesCorrection.ts'

interface Props {
  groupes: readonly GroupeReponses[]
  /** Choix de l'enseignant pas encore enregistrés : leur groupe porte « À enregistrer ». */
  decisions: DecisionsLocales
  decisionAffichee(groupe: GroupeReponses): Decision | null
  /** Saisie figée pendant l'enregistrement. */
  desactive: boolean
  onDecider(groupe: GroupeReponses, decision: Decision): void
}

/**
 * Groupes de réponses (éléments 2 et 3 de E11) : réponse, nombre d'étudiants, statut écrit et « Valider » / « Refuser »
 * en bascule. La réponse est celle d'un étudiant, affichée comme texte seulement (jamais de HTML interprété, CLAUDE.md
 * règle 8) et coupée en CSS, le texte complet en infobulle. Le statut et le choix sont écrits : jamais la couleur seule.
 */
export function TableauGroupes({ groupes, decisions, decisionAffichee, desactive, onDecider }: Props) {
  return (
    // Zone défilante au clavier : sur un petit écran le tableau garde sa largeur utile et défile dans sa zone, pas la page.
    <div className="correction-groupes-zone" tabIndex={0} role="region" aria-label={L.groupesZone}>
      <table className="correction-groupes">
        <caption className="visuellement-cache">{L.groupes}</caption>
        <thead className="visuellement-cache">
          <tr>
            <th scope="col">{L.colReponse}</th>
            <th scope="col">{L.colEtudiants}</th>
            <th scope="col">{L.colStatut}</th>
            <th scope="col">{L.colDecision}</th>
          </tr>
        </thead>
        <tbody>
          {groupes.map((g) => {
            const choix = decisionAffichee(g)
            return (
              <tr key={g.texteNormalise}>
                <th scope="row" className="correction-reponse" title={g.exemple}>{g.exemple}</th>
                <td className="correction-effectif">
                  <strong>{g.nbReponses}</strong>
                  <span>{L.etudiants(g.nbReponses)}</span>
                </td>
                <td>
                  <span className={`correction-statut correction-statut-${g.statut.toLowerCase()}`}>{L.statuts[g.statut]}</span>
                </td>
                <td className="correction-decision">
                  <button
                    type="button"
                    className="correction-bouton correction-valider"
                    aria-pressed={choix === 'VALIDEE'}
                    aria-label={L.validerGroupe(g.exemple)}
                    disabled={desactive}
                    onClick={() => onDecider(g, 'VALIDEE')}
                  >
                    <Icone nom="coche" taille={14} />
                    {L.valider}
                  </button>
                  <button
                    type="button"
                    className="correction-bouton correction-refuser"
                    aria-pressed={choix === 'REFUSEE'}
                    aria-label={L.refuserGroupe(g.exemple)}
                    disabled={desactive}
                    onClick={() => onDecider(g, 'REFUSEE')}
                  >
                    <Icone nom="croix" taille={14} />
                    {L.refuser}
                  </button>
                  {decisions[g.texteNormalise] !== undefined && <span className="correction-a-enregistrer">{L.aEnregistrer}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
