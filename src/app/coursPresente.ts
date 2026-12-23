import { createContext, useContext, useEffect, useEffectEvent } from 'react'
import { CHARGEMENT } from '../features/cours/application/usePresentationCours.ts'
import type { PresentationCours } from '../features/cours/application/usePresentationCours.ts'

/** Cours ouvert par E13, gardé pendant E5 et E6 (`PresentationEnSeance`, QUIZZARD-181). Sans fournisseur : sans effet. */
export const ContexteCoursPresente = createContext<PresentationCours>({
  etat: CHARGEMENT, ouvrir: () => undefined, reessayer: () => undefined, liberer: () => undefined,
})

/** E13 : ouvre le cours, ou reprend celui qui est resté ouvert. */
export function useCoursPresente(idCours: number): PresentationCours {
  const cours = useContext(ContexteCoursPresente)
  const ouvrir = useEffectEvent(cours.ouvrir)
  useEffect(() => ouvrir(idCours), [idCours])
  return cours
}
