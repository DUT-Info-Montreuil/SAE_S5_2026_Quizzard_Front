import { useEffect, useState } from 'react'
import { tempsRestantMs } from '../../../shared/lib/heureServeur.ts'
import type { FinDeQuestion } from '../domain/seanceAnimee.ts'

interface DecompteProjeteProps {
  /** Fin de la question ouverte ; `null` une fois la question close : anneau vide, à 0. */
  fin: FinDeQuestion | null
  dureeSec: number
}

const RAYON = 46
const PERIMETRE = 2 * Math.PI * RAYON

/** « 19 » sous une minute, « 1:05 » au-delà : une question peut durer jusqu'à 10 minutes. */
function ecrireTemps(secondes: number): string {
  if (secondes < 60) return String(secondes)
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`
}

/**
 * E5-5 : anneau et nombre de secondes (maquette, figures 33 et 34), rafraîchis toutes les 200 ms sur l'heure du serveur
 * (CLAUDE.md, règle 5). Le nombre porte le sens, pas la couleur. À 0, le serveur clôt seul la question ; l'écran attend
 * le message de clôture.
 */
export function DecompteProjete({ fin, dureeSec }: DecompteProjeteProps) {
  const [maintenant, setMaintenant] = useState(() => Date.now())
  const ouverte = fin !== null

  useEffect(() => {
    if (!ouverte) return
    const minuteur = setInterval(() => setMaintenant(Date.now()), 200)
    return () => clearInterval(minuteur)
  }, [ouverte])

  const restantMs = fin === null ? 0 : tempsRestantMs(fin.echeanceMs, fin.ecartMs, maintenant)
  const secondes = Math.max(0, Math.ceil(restantMs / 1000))
  const part = dureeSec > 0 ? Math.min(1, Math.max(0, restantMs / (dureeSec * 1000))) : 0

  return (
    <div className="anneau">
      <svg className="anneau-trace" viewBox="0 0 104 104" aria-hidden="true" focusable="false">
        <circle className="anneau-piste" cx="52" cy="52" r={RAYON} />
        {part > 0 && (
          <circle
            className="anneau-reste"
            cx="52"
            cy="52"
            r={RAYON}
            strokeDasharray={PERIMETRE}
            strokeDashoffset={PERIMETRE * (1 - part)}
          />
        )}
      </svg>
      {ouverte
        ? <p className="anneau-chiffre" role="timer" aria-label={`${secondes} secondes restantes`}>{ecrireTemps(secondes)}</p>
        : <p className="anneau-chiffre anneau-chiffre-clos" aria-hidden="true">0</p>}
    </div>
  )
}
