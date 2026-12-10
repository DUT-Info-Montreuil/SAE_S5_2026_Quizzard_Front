// E4 « Mes classements » (UC10) : liste des classements, formulaire « Nouveau classement », création.
//   chargement        → GET /api/classements ;
//   selectionner(id)  → GET /api/classements/{id} : quiz reliés et classement total (QUIZZARD-164), relu à chaque
//                       sélection ; la lecture précédente est annulée ;
//   nouveau()         → formulaire vide ; les quiz par cours sont lus la première fois seulement ;
//   enregistrer()     → POST /api/classements ; le classement créé rejoint la liste et devient la sélection.
// Les quiz par cours viennent de l'assemblage (`app`) : la feature `classement` ne connaît pas la feature `cours`.

import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import * as apiReelle from '../api/mesClassementsApi.ts'
import { ajouterALaListe, creationPossible, lireErreurCreation, nomNettoye } from '../domain/nouveauClassement.ts'
import type { DetailClassement } from '../domain/detailClassement.ts'
import type { ClassementCree, ClassementListe, CoursAvecQuiz, ErreurCreation } from '../domain/nouveauClassement.ts'

export interface ApiMesClassements {
  listerMesClassements(signal?: AbortSignal): Promise<ClassementListe[]>
  creerClassement(nom: string, idQuiz: readonly number[], signal?: AbortSignal): Promise<ClassementCree>
  consulterClassement(idClassement: number, signal?: AbortSignal): Promise<DetailClassement>
}

/** Quiz de l'enseignant regroupés par cours (cours sans quiz exclus). */
export type ChargeurQuizParCours = (signal: AbortSignal) => Promise<CoursAvecQuiz[]>

const API: ApiMesClassements = {
  listerMesClassements: apiReelle.listerMesClassements,
  creerClassement: apiReelle.creerClassement,
  consulterClassement: apiReelle.consulterClassement,
}

// TODO(UC10): textes absents du dossier (provisoires).
export const MESSAGES_LISTE = {
  liste: 'Impossible de charger vos classements, réessayez.',
  quiz: 'Impossible de charger vos quiz, réessayez.',
  detail: 'Impossible de charger ce classement, réessayez.',
  cree: (nom: string) => `Classement « ${nom} » créé.`,
}

export type EtatLecture<T> =
  | { phase: 'CHARGEMENT' }
  | { phase: 'PRETE', donnees: T }
  | { phase: 'ECHEC', message: string, requestId: string | null }

export interface Formulaire {
  nom: string
  coches: number[]
  envoi: boolean
  erreur: ErreurCreation | null
}

export type Selection = { genre: 'CLASSEMENT', idClassement: number } | { genre: 'NOUVEAU' } | null

const FORMULAIRE_VIDE: Formulaire = { nom: '', coches: [], envoi: false, erreur: null }

function echec(erreur: unknown, message: string, onNonConnecte: () => void): EtatLecture<never> | null {
  const http = erreur instanceof ErreurHttp ? erreur : null
  if (http?.statut === 401) {
    onNonConnecte()
    return null
  }
  return { phase: 'ECHEC', message: (http !== null && http.statut < 500 && http.error) || message, requestId: http?.request_id ?? null }
}

export function useMesClassements(chargerQuiz: ChargeurQuizParCours, onNonConnecte: () => void, api: ApiMesClassements = API) {
  const [liste, setListe] = useState<EtatLecture<ClassementListe[]>>({ phase: 'CHARGEMENT' })
  const [essaiListe, setEssaiListe] = useState(0)
  const [quiz, setQuiz] = useState<EtatLecture<CoursAvecQuiz[]> | null>(null)
  const [essaiQuiz, setEssaiQuiz] = useState(0)
  const [selection, setSelection] = useState<Selection>(null)
  /** Détail du classement sélectionné (QUIZZARD-164) ; `null` sans classement sélectionné. */
  const [detail, setDetail] = useState<EtatLecture<DetailClassement> | null>(null)
  const [essaiDetail, setEssaiDetail] = useState(0)
  const [formulaire, setFormulaire] = useState<Formulaire>(FORMULAIRE_VIDE)
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const nonConnecte = useEffectEvent(onNonConnecte)
  const chargeur = useRef(chargerQuiz)
  const envoiEnCours = useRef<AbortController | null>(null)

  useEffect(() => {
    const annulation = new AbortController()
    api.listerMesClassements(annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setListe({ phase: 'PRETE', donnees })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const etat = echec(erreur, MESSAGES_LISTE.liste, nonConnecte)
        if (etat !== null) setListe(etat)
      },
    )
    return () => annulation.abort()
  }, [api, essaiListe])

  // Quiz par cours : lus à la première ouverture du formulaire (et à chaque « Réessayer »).
  const quizDemandes = quiz !== null
  useEffect(() => {
    if (!quizDemandes) return
    const annulation = new AbortController()
    chargeur.current(annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setQuiz({ phase: 'PRETE', donnees })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const etat = echec(erreur, MESSAGES_LISTE.quiz, nonConnecte)
        if (etat !== null) setQuiz(etat)
      },
    )
    return () => annulation.abort()
  }, [quizDemandes, essaiQuiz])

  // Détail du classement sélectionné : relu à chaque sélection (le back le calcule à la lecture).
  const idSelectionne = selection?.genre === 'CLASSEMENT' ? selection.idClassement : null
  useEffect(() => {
    if (idSelectionne === null) return
    const annulation = new AbortController()
    api.consulterClassement(idSelectionne, annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setDetail({ phase: 'PRETE', donnees })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const etat = echec(erreur, MESSAGES_LISTE.detail, nonConnecte)
        if (etat !== null) setDetail(etat)
      },
    )
    return () => annulation.abort()
  }, [api, idSelectionne, essaiDetail])

  useEffect(() => () => envoiEnCours.current?.abort(), [])

  const nouveau = useCallback(() => {
    if (formulaire.envoi) return
    setSelection({ genre: 'NOUVEAU' })
    setDetail(null)
    setFormulaire(FORMULAIRE_VIDE)
    setConfirmation(null)
    setQuiz((q) => q ?? { phase: 'CHARGEMENT' })
  }, [formulaire.envoi])

  const selectionner = useCallback((idClassement: number) => {
    if (formulaire.envoi) return
    setSelection({ genre: 'CLASSEMENT', idClassement })
    setDetail({ phase: 'CHARGEMENT' })
    setConfirmation(null)
  }, [formulaire.envoi])

  const changerNom = useCallback((nom: string) => {
    setFormulaire((f) => f.envoi ? f : { ...f, nom, erreur: f.erreur === null ? null : { ...f.erreur, champs: {} } })
  }, [])

  const basculerQuiz = useCallback((idQuiz: number) => {
    setFormulaire((f) => f.envoi ? f : {
      ...f,
      coches: f.coches.includes(idQuiz) ? f.coches.filter((id) => id !== idQuiz) : [...f.coches, idQuiz],
    })
  }, [])

  const enregistrer = useCallback(() => {
    if (formulaire.envoi || !creationPossible(formulaire.nom, formulaire.coches)) return
    const nom = nomNettoye(formulaire.nom)
    const controleur = new AbortController()
    envoiEnCours.current = controleur
    setFormulaire((f) => ({ ...f, envoi: true, erreur: null }))
    api.creerClassement(nom, formulaire.coches, controleur.signal).then(
      (cree) => {
        if (controleur.signal.aborted) return
        setListe((l) => ({ phase: 'PRETE', donnees: ajouterALaListe(l.phase === 'PRETE' ? l.donnees : [], cree) }))
        setSelection({ genre: 'CLASSEMENT', idClassement: cree.idClassement })
        setDetail({ phase: 'CHARGEMENT' })
        setFormulaire(FORMULAIRE_VIDE)
        setConfirmation(MESSAGES_LISTE.cree(cree.nom))
      },
      (erreur: unknown) => {
        if (controleur.signal.aborted) return
        const lue = lireErreurCreation(erreur instanceof ErreurHttp ? erreur : null)
        if (lue.sessionExpiree) onNonConnecte()
        setFormulaire((f) => ({ ...f, envoi: false, erreur: lue }))
      },
    )
  }, [api, formulaire, onNonConnecte])

  return {
    liste,
    quiz,
    selection,
    detail,
    formulaire,
    confirmation,
    nouveau,
    selectionner,
    changerNom,
    basculerQuiz,
    enregistrer,
    rechargerListe: () => {
      setListe({ phase: 'CHARGEMENT' })
      setEssaiListe((n) => n + 1)
    },
    rechargerDetail: () => {
      setDetail({ phase: 'CHARGEMENT' })
      setEssaiDetail((n) => n + 1)
    },
    rechargerQuiz: () => {
      setQuiz({ phase: 'CHARGEMENT' })
      setEssaiQuiz((n) => n + 1)
    },
  }
}
