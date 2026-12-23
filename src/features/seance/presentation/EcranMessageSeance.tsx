import type { ErreurSeance } from '../application/useSeanceEnDirect.ts'
import type { EtatSeance } from '../domain/seanceAnimee.ts'
import { LIBELLES_ANIMATION as L } from './libellesAnimation.ts'

interface Props {
  /** Séance inaccessible (403, 404). */
  refus: ErreurSeance | null
  /** `null` : pas encore lue ; sinon, séance terminée. */
  seance: EtatSeance | null
  connexionPerdue: boolean
  onQuitter: () => void
}

/** Écran projeté sans séance à animer (E5 et E13) : séance inaccessible, en chargement ou terminée. */
export function EcranMessageSeance({ refus, seance, connexionPerdue, onQuitter }: Props) {
  const retour = <button type="button" className="bouton-projete" onClick={onQuitter}>{L.retourEditeur}</button>
  return (
    <main className="ecran-projete ecran-projete-message">
      {refus !== null && (
        <>
          <div className="alerte-projetee" role="alert"><p>{refus.message}</p></div>
          {retour}
        </>
      )}
      {refus === null && seance === null && (
        <>
          {connexionPerdue && <p className="bandeau-projete" role="alert">{L.connexionPerdue}</p>}
          <p role="status">{L.chargement}</p>
        </>
      )}
      {refus === null && seance !== null && (
        <>
          <h1 className="ecran-projete-titre">{seance.titre}</h1>
          <p role="status">{L.seanceTerminee}</p>
          {retour}
        </>
      )}
    </main>
  )
}
