// Liste des classements proposés par le dialogue d'insertion de E3 (UC11, plan D7) : lue à l'OUVERTURE du dialogue, pas
// au chargement de l'éditeur. États chargement, prête (vide ou non) et erreur (avec « Réessayer »). Un 401 est signalé à
// l'éditeur, qui renvoie vers l'écran de connexion (comme toute autre route de l'éditeur).

import { useEffect, useRef, useState } from 'react'
import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { ClassementResume } from '../domain/cours.ts'
import { lireErreurListeClassements } from '../domain/erreursEditeur.ts'

/** Lecture des classements de l'enseignant, fournie par l'assemblage (`app`) : `cours` ne connaît pas `classement`. */
export type ChargeurClassements = (signal: AbortSignal) => Promise<ClassementResume[]>

export type EtatListeClassements =
  | { nom: 'CHARGEMENT' }
  | { nom: 'PRETE', classements: ClassementResume[] }
  | { nom: 'ERREUR', message: string, requestId: string | null }

export function useListeClassements(charger: ChargeurClassements, onSessionExpiree: () => void) {
  const [etat, setEtat] = useState<EtatListeClassements>({ nom: 'CHARGEMENT' })
  // Relance : chaque « Réessayer » relit la liste.
  const [tentative, setTentative] = useState(0)
  // Lu à l'ouverture seulement : changer de fonction en cours de route ne relance pas la lecture.
  const [chargeur] = useState(() => charger)
  const surSessionExpiree = useRef(onSessionExpiree)
  useEffect(() => {
    surSessionExpiree.current = onSessionExpiree
  })

  useEffect(() => {
    const controleur = new AbortController()
    void chargeur(controleur.signal).then(
      (classements) => {
        if (!controleur.signal.aborted) setEtat({ nom: 'PRETE', classements })
      },
      (erreur: unknown) => {
        if (controleur.signal.aborted) return
        // Réponse mal formée (Error) ou pas de réponse HTTP : `null`, texte provisoire.
        const lue = lireErreurListeClassements(erreur instanceof ErreurHttp ? erreur : null)
        if (lue.sessionExpiree) surSessionExpiree.current()
        else setEtat({ nom: 'ERREUR', message: lue.message, requestId: lue.requestId })
      },
    )
    return () => controleur.abort()
  }, [chargeur, tentative])

  return {
    etat,
    reessayer() {
      setEtat({ nom: 'CHARGEMENT' })
      setTentative((n) => n + 1)
    },
  }
}
