// Séances terminées d'un cours (`GET /api/cours/{idCours}/sessions`), de la plus récente à la plus ancienne : lues par la
// liste des séances (QUIZZARD-191) et par E10 (UC17). Une réponse est rattachée à la requête qui l'a demandée (clé) :
// celle d'une requête périmée est ignorée.

import { useEffect, useEffectEvent, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { listerSeances } from '../api/resultatApi.ts'
import { lireErreurResultat } from '../domain/erreursResultat.ts'
import type { ErreurResultat } from '../domain/erreursResultat.ts'
import { trierSeances } from '../domain/resultat.ts'
import type { SeanceResumee } from '../domain/resultat.ts'

export type EtatListe =
  | { phase: 'CHARGEMENT' }
  | { phase: 'ERREUR', erreur: ErreurResultat }
  | { phase: 'PRETE', seances: SeanceResumee[] }

/** `lister` doit être stable. `onNonConnecte` : 401, retour à l'écran de connexion. */
export function useListeSeances(idCours: number, lister: typeof listerSeances, onNonConnecte: () => void) {
  const nonConnecte = useEffectEvent(onNonConnecte)
  const [essai, setEssai] = useState(0)
  const [reponse, setReponse] = useState<{ cle: string, etat: EtatListe } | null>(null)
  const cle = `${idCours}#${essai}`

  useEffect(() => {
    const annulation = new AbortController()
    lister(idCours, annulation.signal).then(
      (seances) => {
        if (!annulation.signal.aborted) setReponse({ cle, etat: { phase: 'PRETE', seances: trierSeances(seances) } })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const suite = lireErreurResultat(erreur instanceof ErreurHttp ? erreur : null)
        if (suite.decision === 'CONNEXION') nonConnecte()
        else setReponse({ cle, etat: { phase: 'ERREUR', erreur: suite.erreur } })
      },
    )
    return () => annulation.abort()
  }, [lister, idCours, cle])

  const liste: EtatListe = reponse?.cle === cle ? reponse.etat : { phase: 'CHARGEMENT' }
  return { liste, recharger: () => setEssai((n) => n + 1) }
}
