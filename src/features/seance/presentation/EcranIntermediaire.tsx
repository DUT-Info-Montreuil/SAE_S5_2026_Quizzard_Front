import { useEffect, useState } from 'react'
import { tempsRestantMs } from '../../../shared/lib/heureServeur.ts'
import type { EcranProjete, FinDeQuestion } from '../domain/seanceAnimee.ts'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

const FORMAT_SCORE = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/**
 * Écran intermédiaire projeté après la clôture (E5, UC14). La bonne réponse et la répartition sont déjà affichées par
 * `QuestionProjetee` : seul le titre de l'écran est ajouté. Le classement montre ses lignes (rang, pseudonyme, score),
 * comme prévu par le contrat de `…/ecran`.
 */
export function EcranIntermediaire({ ecran }: { ecran: EcranProjete }) {
  return (
    <section className="ecran-intermediaire" aria-label={L.ecrans[ecran.typeEcran]}>
      <h2 className="ecran-intermediaire-titre">{L.ecrans[ecran.typeEcran]}</h2>
      {ecran.classement !== null && (
        <>
          <ol className="classement-projete">
            {ecran.classement.lignes.map((ligne) => (
              <li key={`${ligne.rang}-${ligne.pseudonyme}`} className="classement-projete-ligne">
                <span className="classement-projete-rang">{ligne.rang}</span>
                <span className="classement-projete-nom">{ligne.pseudonyme}</span>
                <span className="classement-projete-score">{FORMAT_SCORE.format(ligne.scoreTotal)}</span>
              </li>
            ))}
          </ol>
          <p className="classement-projete-total">{L.participants(ecran.classement.nombreParticipants)}</p>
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
