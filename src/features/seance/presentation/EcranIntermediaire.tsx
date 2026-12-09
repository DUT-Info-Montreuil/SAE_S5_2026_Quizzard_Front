import { useEffect, useState } from 'react'
import { tempsRestantMs } from '../../../shared/lib/heureServeur.ts'
import type { ClassementSeance, EcranProjete, FinDeQuestion } from '../domain/seanceAnimee.ts'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

const FORMAT_SCORE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** Évolution du rang depuis la question précédente : places gagnées (positif) ou perdues (négatif). */
function Evolution({ valeur }: { valeur: number }) {
  if (valeur === 0) return <span className="classement-projete-evolution" aria-label={L.evolution(0)}>=</span>
  const sens = valeur > 0 ? 'hausse' : 'baisse'
  return (
    <span className={`classement-projete-evolution classement-projete-evolution-${sens}`} aria-label={L.evolution(valeur)}>
      {valeur > 0 ? '▲' : '▼'} {Math.abs(valeur)}
    </span>
  )
}

interface Props {
  ecran: EcranProjete
  /** Dernier classement connu ; ignoré s'il date d'une question précédente. */
  classement?: ClassementSeance | null
}

/**
 * Écran intermédiaire projeté après la clôture (E5, UC14). La bonne réponse et la répartition sont déjà affichées par
 * `QuestionProjetee` : seul le titre de l'écran est ajouté. Le classement montre ses `nbLignes` premières lignes
 * (rang, pseudonyme, score, évolution), reçues par `…/classement`.
 */
export function EcranIntermediaire({ ecran, classement = null }: Props) {
  const aJour = classement !== null && classement.position >= ecran.position ? classement : null
  return (
    <section className="ecran-intermediaire" aria-label={L.ecrans[ecran.typeEcran]}>
      <h2 className="ecran-intermediaire-titre">{L.ecrans[ecran.typeEcran]}</h2>
      {ecran.typeEcran === 'CLASSEMENT' && aJour === null && <p role="status">{L.classementEnChargement}</p>}
      {ecran.typeEcran === 'CLASSEMENT' && aJour !== null && (
        <>
          <ol className="classement-projete">
            {aJour.lignes.slice(0, ecran.nbLignes).map((ligne) => (
              <li key={`${ligne.rang}-${ligne.pseudonyme}`} className="classement-projete-ligne">
                <span className="classement-projete-rang">{ligne.rang}</span>
                <span className="classement-projete-nom">{ligne.pseudonyme}</span>
                <span className="classement-projete-score">{FORMAT_SCORE.format(ligne.scoreTotal)}</span>
                <Evolution valeur={ligne.evolution} />
              </li>
            ))}
          </ol>
          <p className="classement-projete-total">{L.participants(aJour.nombreParticipants)}</p>
        </>
      )}
    </section>
  )
}

/** Décompte du passage automatique à la question suivante (UC14), sur l'heure du serveur. */
export function PassageAutomatique({ prochainPassage }: { prochainPassage: FinDeQuestion }) {
  const [maintenant, setMaintenant] = useState(() => Date.now())

  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(Date.now()), 250)
    return () => clearInterval(minuteur)
  }, [])

  const secondes = Math.ceil(tempsRestantMs(prochainPassage.echeanceMs, prochainPassage.ecartMs, maintenant) / 1000)
  return <p className="passage-automatique" role="timer">{L.prochainPassage(Math.max(0, secondes))}</p>
}
