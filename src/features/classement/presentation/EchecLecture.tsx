import type { EtatLecture } from '../application/useMesClassements.ts'
import { LIBELLES_MES_CLASSEMENTS as L } from './libellesMesClassements.ts'

/** Lecture en échec : message, référence pour un incident et « Réessayer ». */
export function EchecLecture({ etat, onReessayer }: {
  etat: Extract<EtatLecture<unknown>, { phase: 'ECHEC' }>
  onReessayer(): void
}) {
  return (
    <div className="alerte" role="alert">
      <p>{etat.message}</p>
      {etat.requestId !== null && <p className="reference">{L.reference} {etat.requestId}</p>}
      <button type="button" className="bouton bouton-secondaire" onClick={onReessayer}>{L.reessayer}</button>
    </div>
  )
}
