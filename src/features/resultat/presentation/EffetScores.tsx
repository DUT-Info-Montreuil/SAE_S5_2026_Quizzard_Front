import { Icone } from '../../../shared/ui/Icone.tsx'
import { sensVariation, totalPointsGagnes } from '../domain/correction.ts'
import type { EffetCorrection } from '../domain/correction.ts'
import { formaterScore } from '../domain/formats.ts'
import { LIBELLES_CORRECTION as L } from './libellesCorrection.ts'

interface Props {
  /** Effet du dernier enregistrement, calculé par le serveur ; `null` avant le premier enregistrement. */
  effet: EffetCorrection | null
  /** Décisions pas encore enregistrées : le serveur ne calcule l'effet qu'à l'enregistrement (plan UC16, Q1). */
  nbAEnregistrer: number
  peutEnregistrer: boolean
  envoi: boolean
  onEnregistrer(): void
}

const SYMBOLES = { HAUSSE: 'hausse', BAISSE: 'baisse', STABLE: 'egalite' } as const

/** « +5 800 » : le signe est écrit, jamais la couleur seule. */
function ecrire(valeur: number): { signe: string, texte: string } {
  if (valeur === 0) return { signe: '', texte: formaterScore(0) }
  return { signe: valeur > 0 ? '+' : '−', texte: formaterScore(Math.abs(valeur)) }
}

/**
 * Effet sur les scores (élément 5 de E11) et « Enregistrer et recalculer » (élément 6). Le total et la liste viennent du
 * serveur (`participantsModifies`) : le front en additionne les écarts pour l'affichage, il ne calcule aucun score. Seuls
 * les pseudonymes sont affichés, jamais une identité. La zone annonce poliment le résultat de l'enregistrement.
 */
export function EffetScores({ effet, nbAEnregistrer, peutEnregistrer, envoi, onEnregistrer }: Props) {
  const total = effet === null ? null : ecrire(totalPointsGagnes(effet))
  return (
    <aside className="correction-effet" aria-labelledby="titre-effet">
      <h3 id="titre-effet" className="correction-effet-titre">{L.effetTitre}</h3>

      <div role="status">
        {effet === null
          ? <p className="correction-effet-attente">{nbAEnregistrer === 0 ? L.effetAucuneDecision : L.effetADecider(nbAEnregistrer)}</p>
          : (
            <>
              <p className="correction-effet-total">
                <span className="visuellement-cache">{L.effetPointsLu(total!.signe, total!.texte)}</span>
                <span aria-hidden="true">{total!.signe}{total!.texte}</span>
              </p>
              <p className="correction-effet-repartis">{L.effetRepartis(effet.participantsModifies.length)}</p>
              <p className="correction-effet-resume">{L.effetResume(effet.nbGroupesCorriges, effet.nbReponsesModifiees)}</p>
              {nbAEnregistrer > 0 && <p className="correction-effet-resume">{L.effetNonEnregistrees}</p>}
            </>
          )}
      </div>

      {effet !== null && effet.participantsModifies.length === 0 && <p className="correction-effet-resume">{L.effetAucunScore}</p>}
      {effet !== null && effet.participantsModifies.length > 0 && (
        // Jusqu'à 300 participants : la liste défile dans la colonne ; focalisable au clavier pour être lue.
        <ul className="correction-participants" aria-label={L.listeParticipants} tabIndex={0}>
          {effet.participantsModifies.map((p) => {
            const sens = sensVariation(p)
            const variation = ecrire(p.nouveauScore - p.ancienScore)
            return (
              <li key={p.idParticipant}>
                <span className="correction-pseudo">{p.pseudonyme}</span>
                <span className="correction-variation" data-sens={SYMBOLES[sens]}>
                  <Icone nom={SYMBOLES[sens]} taille={14} />
                  <span className="visuellement-cache">{sens === 'HAUSSE' ? L.hausse : sens === 'BAISSE' ? L.baisse : L.stable} : </span>
                  {formaterScore(p.ancienScore)} → {formaterScore(p.nouveauScore)} ({variation.signe}{variation.texte})
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <button type="button" className="correction-recalculer" disabled={!peutEnregistrer} onClick={onEnregistrer}>
        {envoi ? L.enregistrement : L.enregistrer}
      </button>
    </aside>
  )
}
