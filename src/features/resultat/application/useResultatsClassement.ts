// E10Bis « Résultats d'un classement » (QUIZZARD-223) :
// - le classement (résumé, participants) est lu d'abord ; son échec remplace l'écran ;
// - puis les séances terminées de ses quiz, une lecture par cours ; leur échec laisse le tableau des participants ;
// - puis les résultats de chaque séance (`GET /api/sessions/{idSession}/resultats`) : moyennes, et points de chaque
//   participant par question (QUIZZARD-225) ; une séance illisible garde un tiret, sans bloquer le reste.
// Le classement et la liste des classements viennent de l'assemblage (`app`) : `resultat` ne connaît pas `classement`.

import { useEffect, useEffectEvent, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { lireResultats, listerSeances } from '../api/resultatApi.ts'
import { lireErreurResultat } from '../domain/erreursResultat.ts'
import type { ErreurResultat } from '../domain/erreursResultat.ts'
import { seancesDuClassement } from '../domain/resultatsClassement.ts'
import type {
  ClassementChoisissable, ClassementResultats, ResultatsParSeance, SeanceDuClassement,
} from '../domain/resultatsClassement.ts'

export interface ApiResultatsClassement {
  lireClassement(idClassement: number, signal?: AbortSignal): Promise<ClassementResultats>
  listerClassements(signal?: AbortSignal): Promise<ClassementChoisissable[]>
  listerSeances: typeof listerSeances
  lireResultats: typeof lireResultats
}

export type Lecture<T> =
  | { phase: 'CHARGEMENT' }
  | { phase: 'ERREUR', erreur: ErreurResultat }
  | { phase: 'PRETE', donnees: T }

/** `api` doit être stable (identité inchangée). */
export function useResultatsClassement(idClassement: number, api: ApiResultatsClassement, onNonConnecte: () => void) {
  const [classement, setClassement] = useState<Lecture<ClassementResultats>>({ phase: 'CHARGEMENT' })
  const [seances, setSeances] = useState<Lecture<SeanceDuClassement[]>>({ phase: 'CHARGEMENT' })
  const [resultats, setResultats] = useState<ResultatsParSeance>({})
  const [classements, setClassements] = useState<ClassementChoisissable[]>([])
  const [essaiClassement, setEssaiClassement] = useState(0)
  const [essaiSeances, setEssaiSeances] = useState(0)

  /** État d'erreur à afficher ; `null` pour un 401, qui mène à la connexion. */
  const lireEchec = useEffectEvent((erreur: unknown): { phase: 'ERREUR', erreur: ErreurResultat } | null => {
    const suite = lireErreurResultat(erreur instanceof ErreurHttp ? erreur : null)
    if (suite.decision === 'AFFICHER') return { phase: 'ERREUR', erreur: suite.erreur }
    onNonConnecte()
    return null
  })

  useEffect(() => {
    const annulation = new AbortController()
    api.lireClassement(idClassement, annulation.signal).then(
      (donnees) => {
        if (!annulation.signal.aborted) setClassement({ phase: 'PRETE', donnees })
      },
      (erreur: unknown) => {
        const etat = annulation.signal.aborted ? null : lireEchec(erreur)
        if (etat !== null) setClassement(etat)
      },
    )
    return () => annulation.abort()
  }, [api, idClassement, essaiClassement])

  // Sélecteur de l'en-tête : facultatif, un échec le laisse de côté.
  useEffect(() => {
    const annulation = new AbortController()
    api.listerClassements(annulation.signal).then(
      (liste) => {
        if (!annulation.signal.aborted) setClassements(liste)
      },
      () => undefined,
    )
    return () => annulation.abort()
  }, [api])

  const quiz = classement.phase === 'PRETE' ? classement.donnees.quiz : null
  useEffect(() => {
    if (quiz === null) return
    const annulation = new AbortController()
    const { signal } = annulation
    Promise.all([...new Set(quiz.map((q) => q.idCours))].map((idCours) => api.listerSeances(idCours, signal))).then(
      (listes) => {
        if (signal.aborted) return
        const donnees = seancesDuClassement(quiz, listes.flat())
        setSeances({ phase: 'PRETE', donnees })
        for (const { idSession } of donnees) {
          api.lireResultats(idSession, signal).then(
            (lus) => {
              if (!signal.aborted) setResultats((r) => ({ ...r, [idSession]: lus }))
            },
            () => {
              if (!signal.aborted) setResultats((r) => ({ ...r, [idSession]: null }))
            },
          )
        }
      },
      (erreur: unknown) => {
        const etat = signal.aborted ? null : lireEchec(erreur)
        if (etat !== null) setSeances(etat)
      },
    )
    return () => annulation.abort()
  }, [api, quiz, essaiSeances])

  return {
    classement,
    seances,
    resultats,
    classements,
    rechargerClassement: () => {
      setClassement({ phase: 'CHARGEMENT' })
      setEssaiClassement((n) => n + 1)
    },
    rechargerSeances: () => {
      setSeances({ phase: 'CHARGEMENT' })
      setEssaiSeances((n) => n + 1)
    },
  }
}
