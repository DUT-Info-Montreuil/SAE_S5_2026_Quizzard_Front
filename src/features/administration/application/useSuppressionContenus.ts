// E12 « Administration » (UC20) : listes des contenus et des fichiers orphelins, suppression avec confirmation.
//   chargement            → GET des deux listes (indépendantes : l'une peut échouer sans l'autre) ;
//   demander(cible)       → fenêtre de confirmation avec l'impact (rien n'est envoyé) ;
//   confirmer()           → DELETE de la cible, une seule fois (verrou synchrone contre le double clic) ;
//                           succès : listes mises à jour tout de suite, puis relues ; espace libéré annoncé ;
//                           404 : la fenêtre se ferme, message, listes relues ;
//                           panne réseau : message dans la fenêtre, listes relues (la suppression a pu avoir lieu) ;
//   annuler()             → ferme la fenêtre (sauf pendant l'envoi).

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import * as apiReelle from '../api/administrationApi.ts'
import { appliquerSuppression, nomCible } from '../domain/contenus.ts'
import type { Action, Cible, Contenu, FichierOrphelin, ResultatSuppression } from '../domain/contenus.ts'
import { lireErreurSuppression, MESSAGES_ADMINISTRATION } from '../domain/erreursAdministration.ts'
import type { ErreurSuppression } from '../domain/erreursAdministration.ts'

export interface ApiAdministration {
  listerContenus(signal?: AbortSignal): Promise<Contenu[]>
  listerFichiersOrphelins(signal?: AbortSignal): Promise<FichierOrphelin[]>
  supprimerContenu(cible: Cible, signal?: AbortSignal): Promise<ResultatSuppression>
}

const API: ApiAdministration = {
  listerContenus: apiReelle.listerContenus,
  listerFichiersOrphelins: apiReelle.listerFichiersOrphelins,
  supprimerContenu: apiReelle.supprimerContenu,
}

export type EtatLecture<T> =
  | { phase: 'CHARGEMENT' }
  | { phase: 'PRETE', donnees: T }
  | { phase: 'ECHEC', message: string, requestId: string | null }

/** Fenêtre de confirmation ouverte sur une cible. */
export interface Suppression {
  cible: Cible
  envoi: boolean
  erreur: ErreurSuppression | null
}

/** Dernière suppression réussie, annoncée sous les listes (E12-5 : « Affiche l'espace libéré »). */
export interface SuppressionReussie {
  nom: string
  resultat: Action
  espaceLibere: number
  nombreSeancesConservees: number
}

function echecLecture(erreur: unknown, message: string, onNonConnecte: () => void): EtatLecture<never> | null {
  const http = erreur instanceof ErreurHttp ? erreur : null
  if (http?.statut === 401) {
    onNonConnecte()
    return null
  }
  return { phase: 'ECHEC', message: (http !== null && http.statut < 500 && http.error) || message, requestId: http?.request_id ?? null }
}

/** Lecture annulable d'une liste ; relue à chaque changement de `essai`. */
function useListe<T>(lire: (signal: AbortSignal) => Promise<T>, message: string, essai: number, onNonConnecte: () => void) {
  const [etat, setEtat] = useState<EtatLecture<T>>({ phase: 'CHARGEMENT' })
  const nonConnecte = useEffectEvent(onNonConnecte)
  const lecture = useEffectEvent(lire)
  useEffect(() => {
    const annulation = new AbortController()
    lecture(annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setEtat({ phase: 'PRETE', donnees })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const echec = echecLecture(erreur, message, nonConnecte)
        if (echec !== null) setEtat(echec)
      },
    )
    return () => annulation.abort()
  }, [essai, message])
  return [etat, setEtat] as const
}

export function useSuppressionContenus(onNonConnecte: () => void, api: ApiAdministration = API) {
  const [essaiContenus, setEssaiContenus] = useState(0)
  const [essaiOrphelins, setEssaiOrphelins] = useState(0)
  const [contenus, setContenus] = useListe(
    (signal) => api.listerContenus(signal), MESSAGES_ADMINISTRATION.contenus, essaiContenus, onNonConnecte,
  )
  const [orphelins, setOrphelins] = useListe(
    (signal) => api.listerFichiersOrphelins(signal), MESSAGES_ADMINISTRATION.orphelins, essaiOrphelins, onNonConnecte,
  )
  const [suppression, setSuppression] = useState<Suppression | null>(null)
  const [reussie, setReussie] = useState<SuppressionReussie | null>(null)
  /** Message hors de la fenêtre (contenu disparu entre la lecture et la suppression). */
  const [avertissement, setAvertissement] = useState<string | null>(null)
  const envoiEnCours = useRef<AbortController | null>(null)

  useEffect(() => () => envoiEnCours.current?.abort(), [])

  /** Relecture des deux listes, sans repasser par « Chargement… » : les lignes restent affichées. */
  const relire = useCallback(() => {
    setEssaiContenus((n) => n + 1)
    setEssaiOrphelins((n) => n + 1)
  }, [])

  const demander = useCallback((cible: Cible) => {
    if (envoiEnCours.current !== null) return
    setAvertissement(null)
    setSuppression({ cible, envoi: false, erreur: null })
  }, [])

  const annuler = useCallback(() => {
    if (envoiEnCours.current !== null) return
    setSuppression(null)
  }, [])

  const confirmer = useCallback(() => {
    if (suppression === null || envoiEnCours.current !== null) return
    const { cible } = suppression
    const controleur = new AbortController()
    envoiEnCours.current = controleur
    setSuppression({ cible, envoi: true, erreur: null })
    setReussie(null)
    api.supprimerContenu(cible, controleur.signal).then(
      (resultat) => {
        if (controleur.signal.aborted) return
        envoiEnCours.current = null
        if (cible.genre === 'CONTENU') {
          setContenus((e) => e.phase === 'PRETE'
            ? { phase: 'PRETE', donnees: appliquerSuppression(e.donnees, cible.contenu, resultat) }
            : e)
        } else {
          setOrphelins((e) => e.phase === 'PRETE'
            ? { phase: 'PRETE', donnees: e.donnees.filter((f) => f.idFichier !== cible.fichier.idFichier) }
            : e)
        }
        setSuppression(null)
        setReussie({ nom: nomCible(cible), ...resultat })
        relire()
      },
      (erreur: unknown) => {
        if (controleur.signal.aborted) return
        envoiEnCours.current = null
        const lue = lireErreurSuppression(erreur instanceof ErreurHttp ? erreur : null)
        if (lue.sessionExpiree) {
          setSuppression(null)
          onNonConnecte()
          return
        }
        if (lue.introuvable) {
          setSuppression(null)
          setAvertissement(lue.message)
          relire()
          return
        }
        setSuppression({ cible, envoi: false, erreur: lue })
        // Sans réponse lisible, rien ne dit si la suppression a eu lieu : les listes sont relues.
        if (!(erreur instanceof ErreurHttp)) relire()
      },
    )
  }, [api, onNonConnecte, relire, setContenus, setOrphelins, suppression])

  return {
    contenus,
    orphelins,
    suppression,
    reussie,
    avertissement,
    demander,
    annuler,
    confirmer,
    rechargerContenus: () => {
      setContenus({ phase: 'CHARGEMENT' })
      setEssaiContenus((n) => n + 1)
    },
    rechargerOrphelins: () => {
      setOrphelins({ phase: 'CHARGEMENT' })
      setEssaiOrphelins((n) => n + 1)
    },
  }
}
