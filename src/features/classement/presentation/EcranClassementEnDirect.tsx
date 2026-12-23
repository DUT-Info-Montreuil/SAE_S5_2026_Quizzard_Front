import { useClassementEnDirect } from '../application/useClassementEnDirect.ts'
import type { OptionsClassementEnDirect } from '../application/useClassementEnDirect.ts'
import './classement.css'
import { EcranClassement } from './EcranClassement.tsx'
import { LIBELLES_CLASSEMENT as L } from './libellesClassement.ts'

interface Props extends OptionsClassementEnDirect {
  /** Reprend la présentation : « Retour au quiz » (E5), ou « Page suivante du cours » (E13) avec `versCours`. */
  onPageSuivante: () => void
  /** Classement ouvert depuis une page du cours (E13, QUIZZARD-181). */
  versCours?: boolean
  /** Séance inaccessible : retour d'où l'on vient. */
  onQuitter: () => void
}

/**
 * E6 branché sur le back : lecture par REST, mises à jour par STOMP (plan UC11, D11 et D12). Séance inaccessible (403,
 * 404) : message du back et retour, comme E5.
 */
export function EcranClassementEnDirect({ onPageSuivante, versCours, onQuitter, ...options }: Props) {
  const { classement, refus, connexionPerdue } = useClassementEnDirect(options)

  if (refus !== null) {
    return (
      <main className="ecran-classement ecran-classement-message">
        <div className="classement-alerte" role="alert">
          <p>{refus.message}</p>
          {refus.requestId !== null && <p>{L.reference} {refus.requestId}</p>}
        </div>
        <button type="button" className="classement-bouton" onClick={onQuitter}>{L.retourEditeur}</button>
      </main>
    )
  }
  if (classement === null) {
    return (
      <main className="ecran-classement ecran-classement-message">
        {connexionPerdue && <p className="classement-bandeau" role="alert">{L.connexionPerdue}</p>}
        <p role="status">{L.chargement}</p>
      </main>
    )
  }
  return (
    <EcranClassement
      classement={classement} connexionPerdue={connexionPerdue} versCours={versCours} onPageSuivante={onPageSuivante}
    />
  )
}
