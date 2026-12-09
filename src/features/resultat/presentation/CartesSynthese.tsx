import { formaterScore, formaterTaux, formaterTemps } from '../domain/formats.ts'
import type { ResultatsSeance } from '../domain/resultat.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/**
 * Cartes de synthèse de la séance (maquette E10) : seulement les valeurs données par le back. Une carte sans valeur est
 * masquée : le front n'invente aucune règle de calcul (CLAUDE.md, plan UC17, D7). « Participants » vient de
 * `nbParticipants`.
 */
export function CartesSynthese({ resultats }: { resultats: Pick<ResultatsSeance, 'synthese' | 'nbParticipants'> }) {
  const { synthese, nbParticipants } = resultats
  const cartes: { titre: string, valeur: string }[] = []
  if (synthese.reussiteMoyenne !== null) cartes.push({ titre: L.reussiteMoyenne, valeur: formaterTaux(synthese.reussiteMoyenne) })
  cartes.push({ titre: L.participants, valeur: formaterScore(nbParticipants) })
  if (synthese.scoreMoyen !== null) cartes.push({ titre: L.scoreMoyen, valeur: formaterScore(synthese.scoreMoyen) })
  if (synthese.tempsMoyenMs !== null) cartes.push({ titre: L.tempsMoyen, valeur: formaterTemps(synthese.tempsMoyenMs) })

  return (
    <dl className="cartes-synthese" aria-label={L.syntheseTitre}>
      {cartes.map((c) => (
        <div key={c.titre} className="carte-synthese">
          <dt>{c.titre}</dt>
          <dd>{c.valeur}</dd>
        </div>
      ))}
    </dl>
  )
}
