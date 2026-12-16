// Classement projeté en séance (UC11, écran E6) : types, règles d'affichage et réducteur. Domaine pur : ni React, ni
// réseau, ni STOMP (plan UC11, §5).
//
// Le rang, l'ordre et l'évolution viennent du back (`ClassementDeSeance`) : le front trie par `rang` reçu et ne
// départage rien lui-même (plan UC11, D14). Une ligne ne porte jamais d'identité d'étudiant : pseudonyme et score
// seulement (CLAUDE.md, règle 6).

export interface LigneClassement {
  /** Clé stable d'un classement à l'autre : le pseudonyme (unique dans la séance), pour animer la ligne vers sa place. */
  cle: string
  rang: number
  pseudonyme: string
  score: number
  /** Places gagnées (positif) ou perdues (négatif) depuis la question précédente ; 0 sans changement. */
  evolution: number
}

export interface ClassementAffiche {
  /** Titre du quiz (ou de l'ensemble de quiz) classé. */
  titre: string
  /** Vrai pour un classement cumulé de plusieurs quiz. */
  cumule: boolean
  nombreParticipants: number
  /** Position de la dernière question close (0 avant la première clôture) : sert à ignorer un message en retard. */
  position: number
  /** Triées par rang ; vide tant qu'aucune question n'est close (pas une erreur). */
  lignes: LigneClassement[]
}

/**
 * Classement de l'enseignant proposé dans E3 (`GET /api/classements`, UC10). L'UC11 n'utilise que l'identifiant et le
 * nom ; `nbQuiz` et `nbCours` de la réponse relèvent de l'écran E4 (UC10).
 */
export interface ClassementListe {
  idClassement: number
  nom: string
}

/** Nombre de places du podium (E6-2). */
export const PLACES_PODIUM = 3

/** Place sur le podium : 1, 2 ou 3. */
export type Place = 1 | 2 | 3

export interface PlacePodium {
  place: Place
  ligne: LigneClassement
}

/** Titre de l'écran : « Classement simple » ou « Classement cumulé » (E6-1). */
export function titreClassement(cumule: boolean): string {
  return cumule ? 'Classement cumulé' : 'Classement simple'
}

/** Lignes triées par rang reçu ; à rang égal, l'ordre reçu est gardé (aucun départage inventé). */
export function trierParRang(lignes: readonly LigneClassement[]): LigneClassement[] {
  return lignes
    .map((ligne, indice) => ({ ligne, indice }))
    .sort((a, b) => a.ligne.rang - b.ligne.rang || a.indice - b.indice)
    .map(({ ligne }) => ligne)
}

/**
 * Les trois premières lignes sur le podium, dans l'ordre des rangs (place 1, 2, 3), et la suite (E6-4). Moins de trois
 * participants : les places vides n'existent pas, il n'y a pas de trou.
 */
export function separerPodium(lignes: readonly LigneClassement[]): { podium: PlacePodium[], suite: LigneClassement[] } {
  const triees = trierParRang(lignes)
  return {
    podium: triees.slice(0, PLACES_PODIUM).map((ligne, i) => ({ place: (i + 1) as Place, ligne })),
    suite: triees.slice(PLACES_PODIUM),
  }
}

/**
 * Classement à afficher après réception d'un classement `recu` (REST ou STOMP) : le dernier reçu gagne, sauf s'il
 * porte une `position` plus ancienne que celle déjà affichée (message en retard). L'ordre entre REST et STOMP est donc
 * sans effet (plan UC11, D13).
 */
export function reduireClassement(actuel: ClassementAffiche | null, recu: ClassementAffiche): ClassementAffiche {
  if (actuel !== null && recu.position < actuel.position) return actuel
  return recu
}

const NOMS_PLACES: Readonly<Record<Place, string>> = { 1: 'Premier', 2: 'Deuxième', 3: 'Troisième' }

/**
 * Texte lu par les lecteurs d'écran (zone `aria-live` polie) : le trio de tête et le nombre de participants, jamais
 * chaque ligne (docs/DESIGN.md §3). Le texte ne change que si le trio ou le nombre change.
 */
export function annoncerClassement(classement: ClassementAffiche): string {
  const { podium } = separerPodium(classement.lignes)
  const trio = podium.map(({ place, ligne }) => `${NOMS_PLACES[place]} : ${ligne.pseudonyme}`)
  const n = classement.nombreParticipants
  const participants = `${n} participant${n > 1 ? 's' : ''}`
  return [...trio, participants].join('. ') + '.'
}
