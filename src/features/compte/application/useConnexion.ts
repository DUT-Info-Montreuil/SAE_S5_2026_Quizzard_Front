import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { connecter, lireProfil, ProfilIllisible } from '../api/compteApi.ts'
import { champsRemplis, identifiantNettoye, messageEchecConnexion } from '../domain/connexion.ts'
import type { RefusConnexion } from '../domain/connexion.ts'
import type { Profil } from '../domain/profil.ts'

/** Ce que le domaine lit d'un échec : `null` si le serveur n'a pas répondu. */
function refusDe(erreur: unknown): RefusConnexion | null {
  if (erreur instanceof ErreurHttp) return { statut: erreur.statut, error: erreur.error }
  // Réponse 200 hors format : le serveur a répondu, ce n'est pas une panne réseau.
  if (erreur instanceof ProfilIllisible) return { statut: 500, error: null }
  return null
}

/**
 * Formulaire de E1 (UC1). `onConnecte` reçoit le profil après une connexion réussie, ou dès l'ouverture si une
 * session est déjà ouverte (plan UC1, D6).
 */
export function useConnexion(onConnecte: (profil: Profil) => void) {
  const [identifiant, setIdentifiant] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  // Garde synchrone contre un double envoi (deux appuis sur Entrée avant le rendu suivant).
  const enCours = useRef(false)
  const connecte = useEffectEvent(onConnecte)

  // Session déjà ouverte : pas besoin du formulaire. Échec (401, route absente, panne) : le formulaire reste.
  useEffect(() => {
    const annulation = new AbortController()
    lireProfil(annulation.signal).then(
      (profil) => {
        if (!annulation.signal.aborted && !enCours.current) connecte(profil)
      },
      () => {},
    )
    return () => annulation.abort()
  }, [])

  const saisir = (modifier: (texte: string) => void) => (texte: string) => {
    modifier(texte)
    // Le message d'un échec ne reste pas affiché sous des valeurs qu'il ne concerne plus.
    setMessage(null)
  }

  return {
    identifiant,
    motDePasse,
    envoi,
    message,
    peutSeConnecter: champsRemplis(identifiant, motDePasse) && !envoi,
    saisirIdentifiant: saisir(setIdentifiant),
    saisirMotDePasse: saisir(setMotDePasse),
    seConnecter: async () => {
      if (enCours.current || !champsRemplis(identifiant, motDePasse)) return
      enCours.current = true
      setEnvoi(true)
      setMessage(null)
      try {
        const profil = await connecter(identifiantNettoye(identifiant), motDePasse)
        onConnecte(profil)
      } catch (erreur) {
        setMessage(messageEchecConnexion(refusDe(erreur)))
      } finally {
        enCours.current = false
        setEnvoi(false)
      }
    },
  }
}
