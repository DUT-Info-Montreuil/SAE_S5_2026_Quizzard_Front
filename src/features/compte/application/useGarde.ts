import { useEffect, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { lireProfil } from '../api/compteApi.ts'
import type { Profil, Role } from '../domain/profil.ts'

export type EtatGarde =
  | { etat: 'VERIFICATION' }
  /** `profil` vaut `null` quand le back n'en donne pas (route absente, `SECURITE_OUVERTE`, panne) : l'écran s'ouvre
   *  quand même et traite lui-même le `401` de ses requêtes. */
  | { etat: 'AUTORISE', profil: Profil | null }
  /** `401` : retour à la connexion. */
  | { etat: 'NON_CONNECTE' }
  /** Connecté avec l'autre rôle : l'administrateur n'ouvre jamais l'espace enseignant, et inversement (UC1). */
  | { etat: 'AUTRE_ROLE', role: Role }

/** Garde d'un écran réservé à `roleAttendu` : `GET /api/auth/moi` à l'ouverture (plan UC1, D5). */
export function useGarde(roleAttendu: Role): EtatGarde {
  const [garde, setGarde] = useState<EtatGarde>({ etat: 'VERIFICATION' })

  useEffect(() => {
    const annulation = new AbortController()
    lireProfil(annulation.signal).then(
      (profil) => {
        if (annulation.signal.aborted) return
        setGarde(profil.role === roleAttendu ? { etat: 'AUTORISE', profil } : { etat: 'AUTRE_ROLE', role: profil.role })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        setGarde(
          erreur instanceof ErreurHttp && erreur.statut === 401
            ? { etat: 'NON_CONNECTE' }
            : { etat: 'AUTORISE', profil: null },
        )
      },
    )
    return () => annulation.abort()
  }, [roleAttendu])

  return garde
}
