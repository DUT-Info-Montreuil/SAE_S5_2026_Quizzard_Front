// UC11, écran E6 : classement projeté d'une séance (plan UC11, D12 et D13).
// - le classement est lu par REST à l'ouverture, à chaque (re)connexion STOMP et à chaque message `etat` (la clôture
//   d'une question change l'état de la séance), et après l'entrée ou le départ d'un participant (`…/connectes`), pour
//   que le nombre de participants soit juste avant la première clôture (QUIZZARD-153) ;
// - les changements arrivent par STOMP sur `…/classement` (le back ne le diffuse pas encore : voir
//   destinationsClassement.ts) ; tant que STOMP n'est pas connecté (coupure, refus), le classement est relu par REST ;
// - le front n'envoie rien par STOMP (CLAUDE.md, règle 4) ;
// - le réducteur ignore un classement plus ancien que celui affiché : l'ordre entre REST et STOMP est sans effet.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { creerClientStomp } from '../../../shared/tempsReel/clientStomp.ts'
import type { ClientTempsReel } from '../../../shared/tempsReel/ClientTempsReel.ts'
import { lireClassementSeance, lireCodeAcces } from '../api/classementApi.ts'
import { convertirMessageClassement } from '../api/convertirClassement.ts'
import { destinationsClassement } from '../api/destinationsClassement.ts'
import { reduireClassement } from '../domain/classement.ts'
import type { ClassementAffiche } from '../domain/classement.ts'
import { lireErreurClassement } from '../domain/erreursClassement.ts'

/** Relecture par REST tant que le temps réel n'est pas connecté (même règle que E5, plan UC7 D2). */
const INTERVALLE_RELECTURE_MS = 2000

/**
 * Regroupement des messages `…/connectes` avant de relire le classement : bien en dessous du délai de 2 secondes
 * (plan UC11, D13), sans une lecture par étudiant qui entre.
 */
export const DELAI_RELECTURE_PARTICIPANTS_MS = 500

/** Séance inaccessible (403, 404) : message du back, rien à relire. */
export interface RefusClassement {
  message: string
  /** À transmettre à l'équipe, pour un incident. */
  requestId: string | null
}

/** Routes lues par E6 ; injectables pour les tests et la démo (`/demo/classement`). */
export interface ApiClassementEnDirect {
  lireClassementSeance: typeof lireClassementSeance
  lireCodeAcces: typeof lireCodeAcces
}

const API_CLASSEMENT: ApiClassementEnDirect = { lireClassementSeance, lireCodeAcces }

export interface OptionsClassementEnDirect {
  idSession: number
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  /** `creerClientStomp` par défaut ; un faux client dans les tests et la démo. */
  creerClient?: () => ClientTempsReel
  /** Routes du back ; lues au premier rendu seulement. */
  api?: ApiClassementEnDirect
}

export function useClassementEnDirect({
  idSession, onNonConnecte, creerClient = creerClientStomp, api: apiOptionnelle,
}: OptionsClassementEnDirect) {
  const [api] = useState(() => apiOptionnelle ?? API_CLASSEMENT)
  const [classement, setClassement] = useState<ClassementAffiche | null>(null)
  const [refus, setRefus] = useState<RefusClassement | null>(null)
  const [connexionPerdue, setConnexionPerdue] = useState(false)
  const [tempsReelConnecte, setTempsReelConnecte] = useState(false)
  const [codeAcces, setCodeAcces] = useState<string | null>(null)

  const surNonConnecte = useRef(onNonConnecte)
  useEffect(() => {
    surNonConnecte.current = onNonConnecte
  })

  const arret = refus !== null

  // Titre affiché, repris par un message STOMP qui n'en porte pas.
  const titreAffiche = useRef<string | undefined>(undefined)
  useEffect(() => {
    titreAffiche.current = classement?.titre
  })

  const recevoir = useCallback((recu: ClassementAffiche) => {
    setConnexionPerdue(false)
    setClassement((actuel) => reduireClassement(actuel, recu))
  }, [])

  const relire = useCallback(async (signal?: AbortSignal) => {
    try {
      const recu = await api.lireClassementSeance(idSession, signal)
      if (!signal?.aborted) recevoir(recu)
    } catch (erreur) {
      if (signal?.aborted) return
      const suite = lireErreurClassement(erreur instanceof ErreurHttp ? erreur : null)
      if (suite.decision === 'CONNEXION') surNonConnecte.current()
      else if (suite.decision === 'REFUS') setRefus({ message: suite.message, requestId: suite.requestId })
      else setConnexionPerdue(true)
    }
  }, [api, idSession, recevoir])

  // Lecture à l'ouverture, puis relecture régulière sans temps réel ou après une lecture manquée.
  const aRelire = !arret && (!tempsReelConnecte || connexionPerdue)
  useEffect(() => {
    if (!aRelire) return
    const controleur = new AbortController()
    let minuteur: ReturnType<typeof setTimeout>
    const boucle = async () => {
      await relire(controleur.signal)
      if (!controleur.signal.aborted) minuteur = setTimeout(boucle, INTERVALLE_RELECTURE_MS)
    }
    void boucle()
    return () => {
      controleur.abort()
      clearTimeout(minuteur)
    }
  }, [aRelire, relire])

  // Code d'accès (destinations STOMP) : relu tant qu'il manque, sauf refus du back (la lecture du classement, elle,
  // décide alors de la suite : connexion ou refus).
  useEffect(() => {
    if (arret || codeAcces !== null) return
    const controleur = new AbortController()
    let minuteur: ReturnType<typeof setTimeout>
    const essayer = async () => {
      try {
        const code = await api.lireCodeAcces(idSession, controleur.signal)
        if (!controleur.signal.aborted) setCodeAcces(code)
      } catch (erreur) {
        if (controleur.signal.aborted || (erreur instanceof ErreurHttp && erreur.statut < 500)) return
        minuteur = setTimeout(essayer, INTERVALLE_RELECTURE_MS)
      }
    }
    void essayer()
    return () => {
      controleur.abort()
      clearTimeout(minuteur)
    }
  }, [api, idSession, arret, codeAcces])

  // Temps réel, dès que le code d'accès est connu et jusqu'au refus.
  useEffect(() => {
    if (codeAcces === null || arret) return
    const controleur = new AbortController()
    const client = creerClient()
    const destinations = destinationsClassement(codeAcces)
    client.sAbonner(destinations.classement, (corps) => {
      const recu = convertirMessageClassement(corps, titreAffiche.current)
      if (recu !== null) recevoir(recu)
    })
    // Le classement n'est pas encore diffusé par le back : un changement d'état (clôture d'une question) le fait relire.
    client.sAbonner(destinations.etat, () => void relire(controleur.signal))
    // Entrée ou départ d'un participant : le nombre de participants affiché est relu, même avant la première clôture
    // (QUIZZARD-153). Les entrées rapprochées (toute une salle qui scanne le QR code) ne font qu'une relecture.
    let relectureParticipants: ReturnType<typeof setTimeout> | undefined
    client.sAbonner(destinations.connectes, () => {
      clearTimeout(relectureParticipants)
      relectureParticipants = setTimeout(() => void relire(controleur.signal), DELAI_RELECTURE_PARTICIPANTS_MS)
    })
    // L'enseignant est reconnu par son cookie de session : aucun en-tête.
    client.connecter({}, {
      connecte() {
        setTempsReelConnecte(true)
        // Le broker ne rejoue pas les messages émis avant l'abonnement.
        void relire(controleur.signal)
      },
      coupe: () => setTempsReelConnecte(false),
      refuse() {
        // Connexion refusée : insister ne sert à rien, la relecture par REST prend le relais.
        client.deconnecter()
        setTempsReelConnecte(false)
      },
    })
    return () => {
      controleur.abort()
      clearTimeout(relectureParticipants)
      client.deconnecter()
      setTempsReelConnecte(false)
    }
  }, [codeAcces, arret, creerClient, relire, recevoir])

  return { classement, refus, connexionPerdue }
}
