import { useContext, useEffect, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { deconnecter, lireProfil } from '../api/compteApi.ts'
import type { Profil } from '../domain/profil.ts'
import { ContexteProfil } from './contexteProfil.ts'

/**
 * Profil affiché et déconnexion. Le profil vient de la garde de l'écran (`ContexteProfil`), sinon de
 * `GET /api/auth/moi`. Sans profil (route absente, SECURITE_OUVERTE=true), `profil` reste `null` : c'est le 401 des
 * données de l'écran qui renvoie à la connexion.
 */
export function useCompte(onDeconnecte: () => void) {
  const profilGarde = useContext(ContexteProfil)
  const [profilLu, setProfilLu] = useState<Profil | null>(null)
  const [echec, setEchec] = useState(false)

  useEffect(() => {
    if (profilGarde !== null) return
    const annulation = new AbortController()
    lireProfil(annulation.signal).then(
      (lu) => {
        if (!annulation.signal.aborted) setProfilLu(lu)
      },
      () => {},
    )
    return () => annulation.abort()
  }, [profilGarde])

  return {
    profil: profilGarde ?? profilLu,
    echec,
    fermerEchec: () => setEchec(false),
    seDeconnecter: async () => {
      setEchec(false)
      try {
        await deconnecter()
      } catch (erreur) {
        // 401 : la session est déjà fermée, c'est l'effet voulu.
        if (!(erreur instanceof ErreurHttp && erreur.statut === 401)) {
          setEchec(true)
          return
        }
      }
      onDeconnecte()
    },
  }
}
