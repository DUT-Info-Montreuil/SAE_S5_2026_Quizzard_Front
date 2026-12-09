// UC16, écran E11 « Correction des réponses libres » : les groupes de réponses d'une question de la séance, les décisions
// de l'enseignant, le test d'un motif et l'enregistrement (plan UC16, D3 à D10).
// - Lecture : `GET .../reponses-libres` à l'ouverture, annulable, sans cache. Une réponse est rattachée à la question qui
//   l'a demandée (clé) : aucun état n'est modifié de façon synchrone dans un effet, l'état affiché se déduit de la clé.
// - Décisions locales (D4) : rien n'est envoyé avant « Enregistrer et recalculer ». Elles sont gardées par question.
// - Test d'un motif (D5) : propose « Valider » pour les groupes acceptés, sans jamais écraser un choix de l'enseignant.
// - Enregistrement (D6) : un seul `PUT` avec toutes les décisions, verrou synchrone contre le double clic, jamais de renvoi
//   automatique ; l'effet du serveur est gardé (D7), les groupes sont relus.
// Les textes des réponses ne sont ni écrits dans la console ni cités dans un message d'erreur.

import { useEffect, useReducer, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import { enregistrerCorrections, lireReponsesLibres, testerMotifCorrection } from '../api/correctionApi.ts'
import {
  AUCUNE_DECISION, decider as deciderGroupe, decisionAffichee, decisionsAEnvoyer, proposerValidations,
} from '../domain/correction.ts'
import type { Decision, DecisionsLocales, EffetCorrection, GroupeReponses, ModeMotif, ReponsesLibres } from '../domain/correction.ts'
import { lireErreurCorrection } from '../domain/erreursCorrection.ts'
import type { ErreurCorrection, OperationCorrection } from '../domain/erreursCorrection.ts'

/** Routes utilisées par E11 ; injectables pour les tests et la démo (`/demo/correction`). */
export interface ApiCorrection {
  lireReponsesLibres: typeof lireReponsesLibres
  testerMotifCorrection: typeof testerMotifCorrection
  enregistrerCorrections: typeof enregistrerCorrections
}

const API_CORRECTION: ApiCorrection = { lireReponsesLibres, testerMotifCorrection, enregistrerCorrections }

export type EtatLecture =
  | { phase: 'CHARGEMENT' }
  | { phase: 'ERREUR', erreur: ErreurCorrection }
  | { phase: 'PRETE', donnees: ReponsesLibres }

export type EtatTest =
  | { phase: 'AUCUN' }
  | { phase: 'EN_COURS' }
  /** `nbAcceptes` : groupes à examiner acceptés par le motif ; `nbProposes` : ceux à qui « Valider » est proposé. */
  | { phase: 'FAIT', nbAcceptes: number, nbProposes: number }
  | { phase: 'ERREUR', erreur: ErreurCorrection }

export interface OptionsCorrection {
  idSession: number
  idQuestion: number
  /** 401 : retour à l'écran de connexion. */
  onNonConnecte: () => void
  api?: ApiCorrection
}

/** Réponse reçue, rattachée à la question qui l'a demandée : une réponse d'une autre question est ignorée. */
interface Reponse<Etat> {
  cle: string
  etat: Etat
}

// ---- Décisions locales d'une question

interface EtatLocales {
  cle: string
  decisions: DecisionsLocales
  /** Groupes à qui le dernier test d'un motif a proposé « Valider » (D5). */
  nbProposes: number
}

type ActionLocales =
  | { type: 'DECIDER', cle: string, groupe: GroupeReponses, decision: Decision }
  | { type: 'PROPOSER', cle: string, groupes: readonly GroupeReponses[], acceptes: readonly string[] }
  | { type: 'VIDER', cle: string }

function reduireLocales(etat: EtatLocales, action: ActionLocales): EtatLocales {
  const memeQuestion = etat.cle === action.cle
  const base = memeQuestion ? etat.decisions : AUCUNE_DECISION
  const nbProposes = memeQuestion ? etat.nbProposes : 0
  switch (action.type) {
    case 'DECIDER':
      return { cle: action.cle, decisions: deciderGroupe(base, action.groupe, action.decision), nbProposes }
    case 'PROPOSER': {
      // Calcul sur les décisions les plus récentes : un choix fait pendant le test n'est jamais écrasé.
      const proposition = proposerValidations(action.groupes, base, action.acceptes)
      return { cle: action.cle, decisions: proposition.locales, nbProposes: proposition.nbProposes }
    }
    case 'VIDER':
      return { cle: action.cle, decisions: AUCUNE_DECISION, nbProposes: 0 }
  }
}

function erreurDe(erreur: unknown, operation: OperationCorrection) {
  return lireErreurCorrection(erreur instanceof ErreurHttp ? erreur : null, operation)
}

export function useCorrection({ idSession, idQuestion, onNonConnecte, api: apiOptionnelle }: OptionsCorrection) {
  // Lue au premier rendu seulement : changer d'API en cours de route relancerait la lecture.
  const [api] = useState(() => apiOptionnelle ?? API_CORRECTION)
  // Dernière fonction de rappel, lisible par les réponses asynchrones sans relancer d'effet.
  const rappel = useRef(onNonConnecte)
  useEffect(() => {
    rappel.current = onNonConnecte
  })

  const [essai, setEssai] = useState(0)
  const cleQuestion = `${idSession}:${idQuestion}`
  const cleLecture = `${cleQuestion}#${essai}`

  const [reponse, setReponse] = useState<Reponse<EtatLecture> | null>(null)
  const [etatLocales, envoyerLocales] = useReducer(reduireLocales, { cle: cleQuestion, decisions: AUCUNE_DECISION, nbProposes: 0 })
  const [test, setTest] = useState<Reponse<EtatTest> | null>(null)
  const [effet, setEffet] = useState<Reponse<EffetCorrection> | null>(null)
  const [erreurAction, setErreurAction] = useState<Reponse<ErreurCorrection> | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const envoiEnCours = useRef(false)
  const operations = useRef(new Set<AbortController>())

  // ---- Lecture des groupes
  useEffect(() => {
    const annulation = new AbortController()
    api.lireReponsesLibres(idSession, idQuestion, annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setReponse({ cle: cleLecture, etat: { phase: 'PRETE', donnees } })
      },
      (erreur: unknown) => {
        if (annulation.signal.aborted) return
        const suite = erreurDe(erreur, 'LIRE')
        if (suite.decision === 'CONNEXION') rappel.current()
        else setReponse({ cle: cleLecture, etat: { phase: 'ERREUR', erreur: suite.erreur } })
      },
    )
    return () => annulation.abort()
  }, [api, idSession, idQuestion, cleLecture])

  // Quitter l'écran ou changer de question annule le test et l'enregistrement en cours.
  useEffect(() => {
    const encours = operations.current
    return () => {
      for (const controleur of encours) controleur.abort()
      encours.clear()
    }
  }, [cleQuestion])

  const lecture: EtatLecture = reponse?.cle === cleLecture ? reponse.etat : { phase: 'CHARGEMENT' }
  const donnees = lecture.phase === 'PRETE' ? lecture.donnees : null
  const decisions = etatLocales.cle === cleQuestion ? etatLocales.decisions : AUCUNE_DECISION
  const nbAEnregistrer = donnees === null ? 0 : decisionsAEnvoyer(donnees.groupes, decisions).length

  /** Lance une opération annulable : annulée si on quitte l'écran ou si on change de question. */
  function demarrer(): AbortController {
    const controleur = new AbortController()
    operations.current.add(controleur)
    return controleur
  }

  async function tester(motif: string, mode: ModeMotif) {
    const texte = motif.trim()
    if (donnees === null || texte === '' || test?.cle === cleQuestion && test.etat.phase === 'EN_COURS') return
    const controleur = demarrer()
    const { signal } = controleur
    const { groupes } = donnees
    setTest({ cle: cleQuestion, etat: { phase: 'EN_COURS' } })
    try {
      const acceptes = await api.testerMotifCorrection(idSession, idQuestion, { motif: texte, mode }, signal)
      if (signal.aborted) return
      // Groupes à examiner acceptés par le motif ; les propositions « Valider » sont calculées par le reducer.
      const nbAcceptes = groupes.filter((g) => g.statut === 'A_EXAMINER' && acceptes.includes(g.texteNormalise)).length
      envoyerLocales({ type: 'PROPOSER', cle: cleQuestion, groupes, acceptes })
      setTest({ cle: cleQuestion, etat: { phase: 'FAIT', nbAcceptes, nbProposes: 0 } })
    } catch (erreur) {
      if (signal.aborted) return
      const suite = erreurDe(erreur, 'TESTER')
      if (suite.decision === 'CONNEXION') rappel.current()
      else setTest({ cle: cleQuestion, etat: { phase: 'ERREUR', erreur: suite.erreur } })
    } finally {
      operations.current.delete(controleur)
    }
  }

  async function enregistrerEtRelire() {
    if (donnees === null || envoiEnCours.current) return
    const aEnvoyer = decisionsAEnvoyer(donnees.groupes, decisions)
    if (aEnvoyer.length === 0) return
    envoiEnCours.current = true
    setEnvoi(true)
    setErreurAction(null)
    const controleur = demarrer()
    const { signal } = controleur
    try {
      const resultat = await api.enregistrerCorrections(idSession, idQuestion, aEnvoyer, signal)
      if (signal.aborted) return
      setEffet({ cle: cleQuestion, etat: resultat })
      envoyerLocales({ type: 'VIDER', cle: cleQuestion })
      // Statuts et nombres à jour : les groupes sont relus. La relecture qui échoue ne remet pas en cause l'enregistrement.
      try {
        const nouvelles = await api.lireReponsesLibres(idSession, idQuestion, signal)
        if (!signal.aborted) setReponse({ cle: cleLecture, etat: { phase: 'PRETE', donnees: nouvelles } })
      } catch (erreur) {
        if (signal.aborted) return
        const suite = erreurDe(erreur, 'LIRE')
        if (suite.decision === 'CONNEXION') rappel.current()
        else setErreurAction({ cle: cleQuestion, etat: { ...suite.erreur, action: 'RECHARGER' } })
      }
    } catch (erreur) {
      if (signal.aborted) return
      const suite = erreurDe(erreur, 'ENREGISTRER')
      if (suite.decision === 'CONNEXION') rappel.current()
      else setErreurAction({ cle: cleQuestion, etat: suite.erreur })
    } finally {
      operations.current.delete(controleur)
      envoiEnCours.current = false
      setEnvoi(false)
    }
  }

  let etatTest: EtatTest = test?.cle === cleQuestion ? test.etat : { phase: 'AUCUN' }
  // Le nombre de propositions vient du reducer, mis à jour dans le même rendu que la fin du test.
  if (etatTest.phase === 'FAIT' && etatLocales.cle === cleQuestion) etatTest = { ...etatTest, nbProposes: etatLocales.nbProposes }

  return {
    lecture,
    /** Choix de l'enseignant pas encore enregistrés. */
    decisions,
    decisionAffichee: (groupe: GroupeReponses) => decisionAffichee(groupe, decisions),
    nbAEnregistrer,
    /** Vrai tant qu'une décision n'est pas enregistrée : l'alerte du navigateur à la fermeture de l'onglet (D13). */
    decisionsNonEnregistrees: nbAEnregistrer > 0,
    peutEnregistrer: nbAEnregistrer > 0 && !envoi,
    envoi,
    test: etatTest,
    /** Effet sur les scores du dernier enregistrement de cette question. */
    effet: effet?.cle === cleQuestion ? effet.etat : null,
    /** Échec d'un enregistrement ou d'une relecture, avec son message du dossier. */
    erreur: erreurAction?.cle === cleQuestion ? erreurAction.etat : null,
    decider(groupe: GroupeReponses, decision: Decision) {
      envoyerLocales({ type: 'DECIDER', cle: cleQuestion, groupe, decision })
    },
    /** Lance le test d'un motif ; la promesse se résout à la fin du test (les tests l'attendent). */
    tester,
    enregistrer: () => void enregistrerEtRelire(),
    recharger: () => {
      setErreurAction(null)
      setEssai((n) => n + 1)
    },
  }
}
