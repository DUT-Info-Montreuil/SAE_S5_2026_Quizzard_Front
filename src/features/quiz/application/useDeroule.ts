// Déroulé du quiz de la page sélectionnée dans E3 (UC14) : lecture, modification locale, vérification, enregistrement.
//   idQuiz null        → INACTIF (aucune page de quiz sélectionnée) ;
//   changement de quiz → nouvelle lecture (la précédente est annulée) ;
//   modifiable faux    → lecture seule dès la lecture : une séance du quiz est lancée et pas terminée (QUIZZARD-172) ;
//   enregistrer()      → vérification locale, puis PUT ; le déroulé renvoyé par le back remplace le déroulé édité.
// Erreurs du PUT :
//   409 QUIZ_EN_SEANCE → lecture seule (éléments 14 à 17 désactivés) et message du back ;
//   422                → erreurs de champ (`champs` du back), message du back ;
//   autres             → message du back, ou message local si le serveur n'a pas répondu.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import * as apiReelle from '../api/derouleApi.ts'
import type { DerouleLu } from '../api/derouleApi.ts'
import { DEROULE_EDITE_PAR_DEFAUT, erreursDuBack, verifierDeroule } from '../domain/deroule.ts'
import type { DerouleEdite } from '../domain/deroule.ts'

export interface ApiDeroule {
  lireDeroule(idQuiz: number, signal?: AbortSignal): Promise<DerouleLu>
  enregistrerDeroule(idQuiz: number, deroule: DerouleEdite, signal?: AbortSignal): Promise<DerouleLu>
}

const API_DEROULE: ApiDeroule = { lireDeroule: apiReelle.lireDeroule, enregistrerDeroule: apiReelle.enregistrerDeroule }

export const MESSAGES_USE_DEROULE = {
  // TODO(UC14): textes absents du dossier (provisoires).
  pasDeReponse: 'Le serveur ne répond pas : réessayez.',
  lecture: 'Impossible de lire le déroulé du quiz.',
  enregistre: 'Déroulé enregistré.',
  enregistrementImpossible: 'Impossible d\'enregistrer le déroulé.',
}

export type StatutDeroule = 'INACTIF' | 'CHARGEMENT' | 'PRET' | 'ERREUR'

export interface EtatDeroule {
  statut: StatutDeroule
  deroule: DerouleEdite
  /** Modifications non enregistrées. */
  modifie: boolean
  enregistrement: boolean
  /** `modifiable` faux à la lecture, ou 409 QUIZ_EN_SEANCE : pas de modification pendant une séance. */
  lectureSeule: boolean
  /** Message d'erreur ou de confirmation ; `null` sans message. */
  message: string | null
  /** Erreurs de champ : `delaiPassageAutoSec`, `ecrans.<idQuestion>`. */
  champs: Record<string, string>
}

export interface DerouleConnecte extends EtatDeroule {
  modifier(deroule: DerouleEdite): void
  enregistrer(): void
}

const etatDe = (statut: StatutDeroule): EtatDeroule => ({
  statut, deroule: DEROULE_EDITE_PAR_DEFAUT, modifie: false, enregistrement: false, lectureSeule: false, message: null, champs: {},
})

function messageDErreur(erreur: unknown, parDefaut: string): string {
  if (!(erreur instanceof ErreurHttp)) return MESSAGES_USE_DEROULE.pasDeReponse
  return erreur.error ?? parDefaut
}

export function useDeroule(idQuiz: number | null, api: ApiDeroule = API_DEROULE): DerouleConnecte {
  const [etat, setEtat] = useState<EtatDeroule>(() => etatDe(idQuiz === null ? 'INACTIF' : 'CHARGEMENT'))
  const [quizCharge, setQuizCharge] = useState(idQuiz)
  const enCours = useRef<AbortController | null>(null)

  // Changement de quiz : on repart d'un état vide pendant le rendu (pas d'ancien déroulé affiché sur le nouveau quiz).
  if (quizCharge !== idQuiz) {
    setQuizCharge(idQuiz)
    setEtat(etatDe(idQuiz === null ? 'INACTIF' : 'CHARGEMENT'))
  }

  useEffect(() => {
    if (idQuiz === null) return
    const controleur = new AbortController()
    enCours.current = controleur
    api.lireDeroule(idQuiz, controleur.signal).then(
      ({ deroule, modifiable }) => setEtat({ ...etatDe('PRET'), deroule, lectureSeule: !modifiable }),
      (erreur: unknown) => {
        if (controleur.signal.aborted) return
        setEtat({ ...etatDe('ERREUR'), message: messageDErreur(erreur, MESSAGES_USE_DEROULE.lecture) })
      },
    )
    return () => controleur.abort()
  }, [idQuiz, api])

  const modifier = useCallback((deroule: DerouleEdite) => {
    setEtat((e) => e.lectureSeule || e.enregistrement
      ? e
      : { ...e, deroule, modifie: true, message: null, champs: verifierDeroule(deroule) })
  }, [])

  const enregistrer = useCallback(() => {
    if (idQuiz === null || etat.statut !== 'PRET' || etat.enregistrement || etat.lectureSeule) return
    const envoye = etat.deroule
    const champs = verifierDeroule(envoye)
    if (Object.keys(champs).length > 0) {
      setEtat((e) => ({ ...e, champs }))
      return
    }
    const signal = enCours.current?.signal
    setEtat((e) => ({ ...e, enregistrement: true, message: null }))
    api.enregistrerDeroule(idQuiz, envoye, signal).then(
      ({ deroule, modifiable }) => setEtat((e) => ({
        ...e,
        deroule,
        lectureSeule: !modifiable,
        // Modifié pendant l'envoi ? Impossible : modifier() est bloqué pendant l'enregistrement.
        modifie: false,
        enregistrement: false,
        message: MESSAGES_USE_DEROULE.enregistre,
        champs: {},
      })),
      (erreur: unknown) => {
        if (signal?.aborted) return
        const http = erreur instanceof ErreurHttp ? erreur : null
        setEtat((e) => ({
          ...e,
          enregistrement: false,
          lectureSeule: e.lectureSeule || (http?.statut === 409 && http.code === 'QUIZ_EN_SEANCE'),
          message: messageDErreur(erreur, MESSAGES_USE_DEROULE.enregistrementImpossible),
          champs: http?.statut === 422 ? erreursDuBack(envoye, http.champs) : e.champs,
        }))
      },
    )
  }, [api, etat, idQuiz])

  return { ...etat, modifier, enregistrer }
}
