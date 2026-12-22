// Durée par défaut du quiz de la page sélectionnée dans E3 (UC5) : lecture, modification locale, enregistrement.
//   idQuiz null        → INACTIF ; changement de quiz → nouvelle lecture ;
//   modifiable faux    → lecture seule (séance lancée et pas terminée) ;
//   enregistrer()      → vérification locale (10 à 600 s), puis PUT ; la réponse du back remplace la valeur.
// Erreurs du PUT : 409 QUIZ_EN_SEANCE → lecture seule ; 422 DUREE_INVALIDE / 400 → erreur sous le champ ;
// autres → message du back, ou message local si le serveur n'a pas répondu.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import * as apiReelle from '../api/dureeQuizApi.ts'
import { DUREE_QUIZ_PAR_DEFAUT_SEC, dureeValide, MESSAGES_DUREE } from '../domain/dureeQuiz.ts'
import type { DureeQuiz } from '../domain/dureeQuiz.ts'

export interface ApiDureeQuiz {
  lireDuree(idQuiz: number, signal?: AbortSignal): Promise<DureeQuiz>
  definirDuree(idQuiz: number, dureeParDefautSec: number, signal?: AbortSignal): Promise<DureeQuiz>
}

const API: ApiDureeQuiz = { lireDuree: apiReelle.lireDuree, definirDuree: apiReelle.definirDuree }

// TODO(UC5): textes absents du dossier (provisoires).
export const MESSAGES_USE_DUREE = {
  pasDeReponse: 'Le serveur ne répond pas : réessayez.',
  lecture: 'Impossible de lire la durée du quiz.',
}

export interface EtatDureeQuiz {
  statut: 'INACTIF' | 'CHARGEMENT' | 'PRET' | 'ERREUR'
  valeur: number
  modifie: boolean
  enregistrement: boolean
  lectureSeule: boolean
  /** Erreur sous le champ (durée hors bornes). */
  erreurChamp: string | null
  /** Autre erreur (lecture, séance en cours, serveur). */
  message: string | null
  /**
   * Dernière durée enregistrée, avec la durée effective de chaque question : l'assemblage la reporte sur les questions
   * ouvertes, sans recharger la page (QUIZZARD-171). `null` tant que rien n'a été enregistré.
   */
  enregistree: DureeQuiz | null
}

export interface DureeQuizConnectee extends EtatDureeQuiz {
  modifier(secondes: number): void
  enregistrer(): void
}

const etatDe = (statut: EtatDureeQuiz['statut']): EtatDureeQuiz => ({
  statut, valeur: DUREE_QUIZ_PAR_DEFAUT_SEC, modifie: false, enregistrement: false, lectureSeule: false,
  erreurChamp: null, message: null, enregistree: null,
})

const pret = (duree: DureeQuiz): EtatDureeQuiz =>
  ({ ...etatDe('PRET'), valeur: duree.dureeParDefautSec, lectureSeule: !duree.modifiable })

function messageDe(erreur: unknown, parDefaut: string): string {
  if (!(erreur instanceof ErreurHttp)) return MESSAGES_USE_DUREE.pasDeReponse
  return erreur.error ?? parDefaut
}

export function useDureeQuiz(idQuiz: number | null, api: ApiDureeQuiz = API): DureeQuizConnectee {
  const [etat, setEtat] = useState<EtatDureeQuiz>(() => etatDe(idQuiz === null ? 'INACTIF' : 'CHARGEMENT'))
  const [quizCharge, setQuizCharge] = useState(idQuiz)
  const enCours = useRef<AbortController | null>(null)

  if (quizCharge !== idQuiz) {
    setQuizCharge(idQuiz)
    setEtat(etatDe(idQuiz === null ? 'INACTIF' : 'CHARGEMENT'))
  }

  useEffect(() => {
    if (idQuiz === null) return
    const controleur = new AbortController()
    enCours.current = controleur
    api.lireDuree(idQuiz, controleur.signal).then(
      (duree) => setEtat(pret(duree)),
      (erreur: unknown) => {
        if (controleur.signal.aborted) return
        setEtat({ ...etatDe('ERREUR'), message: messageDe(erreur, MESSAGES_USE_DUREE.lecture) })
      },
    )
    return () => controleur.abort()
  }, [idQuiz, api])

  const modifier = useCallback((secondes: number) => {
    setEtat((e) => e.lectureSeule || e.enregistrement || e.statut !== 'PRET'
      ? e
      : { ...e, valeur: secondes, modifie: true, message: null, erreurChamp: dureeValide(secondes) ? null : MESSAGES_DUREE.invalide })
  }, [])

  const enregistrer = useCallback(() => {
    if (idQuiz === null || etat.statut !== 'PRET' || etat.enregistrement || etat.lectureSeule || !etat.modifie) return
    if (!dureeValide(etat.valeur)) {
      setEtat((e) => ({ ...e, erreurChamp: MESSAGES_DUREE.invalide }))
      return
    }
    const signal = enCours.current?.signal
    setEtat((e) => ({ ...e, enregistrement: true, message: null }))
    api.definirDuree(idQuiz, etat.valeur, signal).then(
      (duree) => setEtat({ ...pret(duree), enregistree: duree }),
      (erreur: unknown) => {
        if (signal?.aborted) return
        const http = erreur instanceof ErreurHttp ? erreur : null
        const surLeChamp = http?.statut === 422 || http?.statut === 400
        setEtat((e) => ({
          ...e,
          enregistrement: false,
          lectureSeule: e.lectureSeule || (http?.statut === 409 && http.code === 'QUIZ_EN_SEANCE'),
          erreurChamp: surLeChamp ? (http.champs?.dureeParDefautSec ?? http.error ?? MESSAGES_DUREE.invalide) : e.erreurChamp,
          message: surLeChamp ? null : messageDe(erreur, MESSAGES_DUREE.echec),
        }))
      },
    )
  }, [api, etat, idQuiz])

  return { ...etat, modifier, enregistrer }
}
