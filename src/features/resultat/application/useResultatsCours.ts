// UC17, écran E10 : historique des séances d'un cours et résultats de la séance choisie (plan UC17, D3, D4, D5 et §6).
// - la liste est lue à l'ouverture (`GET /api/cours/{idCours}/sessions`), les filtres « Noté » et « Date » sont appliqués
//   ici, côté front (le back ne filtre pas) ;
// - les résultats de la séance choisie sont lus à chaque choix (`GET /api/sessions/{idSession}/resultats`), sans cache
//   (un score peut changer avec la correction, UC16) ; changer vite de séance annule la requête précédente et ignore
//   toute réponse tardive ;
// - lecture seule, pas de temps réel : l'historique est REST seul ;
// - une réponse est rattachée à la requête qui l'a demandée (clé) : aucun état n'est modifié de façon synchrone dans un
//   effet, l'état affiché se déduit de la clé courante.

import { useEffect, useEffectEvent, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { lireResultats, listerSeances } from '../api/resultatApi.ts'
import { lireErreurResultat } from '../domain/erreursResultat.ts'
import type { ErreurResultat } from '../domain/erreursResultat.ts'
import {
  FILTRES_VIDES, filtrerSeances, joursDesSeances, trierSeances,
} from '../domain/resultat.ts'
import type { FiltreNote, FiltresSeances, ResultatsSeance, SeanceResumee } from '../domain/resultat.ts'

/** Routes lues par E10 ; injectables pour les tests et la démo (`/demo/resultats`). */
export interface ApiResultats {
  listerSeances: typeof listerSeances
  lireResultats: typeof lireResultats
}

const API_RESULTATS: ApiResultats = { listerSeances, lireResultats }

export type EtatListe =
  | { phase: 'CHARGEMENT' }
  | { phase: 'ERREUR', erreur: ErreurResultat }
  | { phase: 'PRETE', seances: SeanceResumee[] }

export type EtatDetail =
  /** Aucune séance à afficher (liste vide, en chargement, en erreur ou filtres sans résultat). */
  | { phase: 'AUCUNE' }
  | { phase: 'CHARGEMENT' }
  | { phase: 'ERREUR', erreur: ErreurResultat }
  | { phase: 'PRET', resultats: ResultatsSeance }

export interface OptionsResultatsCours {
  idCours: number
  /** Séance ouverte par `?seance={idSession}` ; sinon la plus récente. Ignorée si elle n'est pas dans la liste. */
  idSeanceInitiale?: number | null
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  api?: ApiResultats
}

/** Réponse reçue, rattachée à la requête qui l'a demandée : une réponse d'une requête périmée est ignorée. */
interface Reponse<Etat> {
  cle: string
  etat: Etat
}

export function useResultatsCours({ idCours, idSeanceInitiale = null, onNonConnecte, api: apiOptionnelle }: OptionsResultatsCours) {
  // Lue au premier rendu seulement : changer d'API en cours de route relancerait les lectures.
  const [api] = useState(() => apiOptionnelle ?? API_RESULTATS)
  const nonConnecte = useEffectEvent(onNonConnecte)

  // ---- Historique des séances
  const [essaiListe, setEssaiListe] = useState(0)
  const [reponseListe, setReponseListe] = useState<Reponse<EtatListe> | null>(null)
  const cleListe = `${idCours}#${essaiListe}`

  useEffect(() => {
    const annulation = new AbortController()
    const repondre = (etat: EtatListe) => {
      if (!annulation.signal.aborted) setReponseListe({ cle: cleListe, etat })
    }
    api.listerSeances(idCours, annulation.signal).then(
      (seances) => repondre({ phase: 'PRETE', seances: trierSeances(seances) }),
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const suite = lireErreurResultat(erreur instanceof ErreurHttp ? erreur : null)
        if (suite.decision === 'CONNEXION') nonConnecte()
        else repondre({ phase: 'ERREUR', erreur: suite.erreur })
      },
    )
    return () => annulation.abort()
  }, [api, idCours, cleListe])

  const liste: EtatListe = reponseListe?.cle === cleListe ? reponseListe.etat : { phase: 'CHARGEMENT' }

  // Séances que le back a dites supprimées (404 `SEANCE_INTROUVABLE`) : retirées de la liste affichée.
  const [retirees, setRetirees] = useState<number[]>([])
  const [avertissement, setAvertissement] = useState<ErreurResultat | null>(null)
  const seances = liste.phase === 'PRETE' ? liste.seances.filter((s) => !retirees.includes(s.idSession)) : []

  // ---- Filtres (élément 1)
  const [note, setNote] = useState<FiltreNote>(FILTRES_VIDES.note)
  const [jourChoisi, setJourChoisi] = useState<string | null>(FILTRES_VIDES.jour)
  const [etudiant, setEtudiant] = useState('')
  // Jours proposés : ceux des séances qui passent le filtre « Noté ». Un jour qui n'est plus proposé est abandonné.
  const jours = joursDesSeances(filtrerSeances(seances, { note, jour: null }))
  const jour = jourChoisi !== null && jours.includes(jourChoisi) ? jourChoisi : null
  const filtres: FiltresSeances = { note, jour }
  const seancesFiltrees = filtrerSeances(seances, filtres)

  // ---- Séance choisie : celle de l'enseignant si elle est encore listée, sinon la première de la liste filtrée
  const [choix, setChoix] = useState<number | null>(idSeanceInitiale)
  const idSelectionne = choix !== null && seancesFiltrees.some((s) => s.idSession === choix)
    ? choix
    : seancesFiltrees[0]?.idSession ?? null

  // ---- Résultats de la séance choisie
  const [essaiDetail, setEssaiDetail] = useState(0)
  const [reponseDetail, setReponseDetail] = useState<Reponse<EtatDetail> | null>(null)
  const cleDetail = `${idSelectionne}#${essaiDetail}`

  useEffect(() => {
    if (idSelectionne === null) return
    const annulation = new AbortController()
    const repondre = (etat: EtatDetail) => {
      if (!annulation.signal.aborted) setReponseDetail({ cle: cleDetail, etat })
    }
    api.lireResultats(idSelectionne, annulation.signal).then(
      (resultats) => repondre({ phase: 'PRET', resultats }),
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const suite = lireErreurResultat(erreur instanceof ErreurHttp ? erreur : null)
        if (suite.decision === 'CONNEXION') {
          nonConnecte()
        } else if (suite.erreur.seanceIntrouvable) {
          // La séance a été purgée : retirée de la liste, la suivante est sélectionnée, le message est conservé.
          setRetirees((deja) => [...deja, idSelectionne])
          setAvertissement(suite.erreur)
        } else {
          repondre({ phase: 'ERREUR', erreur: suite.erreur })
        }
      },
    )
    return () => annulation.abort()
  }, [api, idSelectionne, cleDetail])

  let detail: EtatDetail = { phase: 'AUCUNE' }
  if (idSelectionne !== null) detail = reponseDetail?.cle === cleDetail ? reponseDetail.etat : { phase: 'CHARGEMENT' }

  return {
    liste,
    seances,
    seancesFiltrees,
    jours,
    filtres,
    etudiant,
    idSelectionne,
    detail,
    /** Séance supprimée constatée au choix : message à afficher au-dessus du détail. */
    avertissement,
    changerNote(valeur: FiltreNote) {
      setNote(valeur)
      setAvertissement(null)
    },
    changerJour(valeur: string | null) {
      setJourChoisi(valeur)
      setAvertissement(null)
    },
    changerEtudiant: setEtudiant,
    choisirSeance(idSession: number) {
      setChoix(idSession)
      setAvertissement(null)
    },
    rechargerListe: () => setEssaiListe((n) => n + 1),
    rechargerDetail: () => setEssaiDetail((n) => n + 1),
  }
}
