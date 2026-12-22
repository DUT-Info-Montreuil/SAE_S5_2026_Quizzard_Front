import { Link } from 'react-router'
import type { ErreurResultat } from '../domain/erreursResultat.ts'
import { LIBELLES_RESULTATS as L } from './libellesResultats.ts'

/** Erreur d'une lecture des résultats, avec l'action proposée (« Réessayer » ou retour aux cours). */
export function BlocErreur({ erreur, onReessayer }: { erreur: ErreurResultat, onReessayer: () => void }) {
  return (
    <div className="resultats-erreur" role="alert">
      <p>{erreur.message}</p>
      {erreur.requestId !== null && <p className="resultats-reference">{L.reference} {erreur.requestId}</p>}
      {erreur.action === 'REESSAYER' && <button type="button" onClick={onReessayer}>{L.reessayer}</button>}
      {erreur.action === 'RETOUR_COURS' && <Link to="/cours">{L.retourMesCours}</Link>}
    </div>
  )
}
