// Évolution d'un rang d'un classement à l'autre (E6-3 et E9-3). Partagée entre `seance` (E9) et `classement` (E6) :
// une feature n'importe pas l'autre (CLAUDE.md, règle 1), le code commun va dans `shared`.
//
// `evolution` est un nombre de places : positif = places gagnées, négatif = places perdues, 0 = rang inchangé (même sens
// que `ClassementDeSeance.Rang` côté back). Le sens n'est jamais porté par la couleur seule (docs/DESIGN.md §3) : un
// symbole, le nombre de places et un texte pour les lecteurs d'écran l'accompagnent.

export type SensEvolution = 'hausse' | 'baisse' | 'egalite'

export interface EvolutionDecrite {
  sens: SensEvolution
  /** ▲, ▼ ou =. */
  symbole: string
  /** Nombre de places, `null` si le rang est inchangé. */
  nombre: number | null
  /** Texte lu par les lecteurs d'écran. */
  texte: string
}

// TODO(UC9): type et sens de `evolution` inconnus côté UC9 (plan UC9, question B10) ; le back le fixe : nombre de places
// gagnées depuis la question précédente (docs/API.md du back, §3.6).
export function decrireEvolution(evolution: number): EvolutionDecrite {
  const places = Math.abs(evolution)
  const pluriel = places > 1 ? 's' : ''
  if (evolution > 0) return { sens: 'hausse', symbole: '▲', nombre: places, texte: `${places} place${pluriel} gagnée${pluriel}` }
  if (evolution < 0) return { sens: 'baisse', symbole: '▼', nombre: places, texte: `${places} place${pluriel} perdue${pluriel}` }
  return { sens: 'egalite', symbole: '=', nombre: null, texte: 'Rang inchangé' }
}
