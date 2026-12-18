// Domaine de l'UC20 « Supprimer des contenus volumineux ou orphelins » (écran E12, éléments 3 à 5) : contenus et
// fichiers orphelins, impact d'une suppression, formats d'affichage. Règles pures, sans React ni réseau.
// Le serveur décide et calcule (espace libéré, archivage ou suppression) ; le front ne fait qu'annoncer l'impact avec
// les valeurs de la liste, avant la confirmation (cahier, figure 26 : « Confirmer après lecture de l'impact »).

export type TypeContenu = 'COURS' | 'QUIZ'

/** Ligne du tableau « Contenus » (E12-3) : jamais de réponse, de score ni d'identité d'étudiant (cahier §3.5.1.4). */
export interface Contenu {
  type: TypeContenu
  /** `idCours` ou `idQuiz`, selon `type`. */
  id: number
  titre: string
  /** Numéro de la dernière version (cours) ; `null` pour un quiz. */
  numeroVersion: number | null
  /** Nom de l'enseignant propriétaire, tel que le serveur l'affiche (« J. Martin »). */
  enseignant: string
  /** Taille sur le disque, en octets. */
  taille: number
  /** Séances conservées dans l'historique. */
  nombreSeances: number
  /** Date de la dernière séance (ISO 8601) ; `null` sans séance. */
  dateDerniereSeance: string | null
  archive: boolean
}

/** Ligne de la liste « Fichiers orphelins » (E12-4) : fichier sans cours ni quiz associé. */
export interface FichierOrphelin {
  /** Identifiant opaque donné par le serveur (un fichier du disque n'a pas toujours de ligne en base). */
  idFichier: string
  nom: string
  /** Taille en octets. */
  taille: number
  /** Date de dépôt du fichier (ISO 8601). */
  date: string
}

/** Contenu choisi dans E12, avant la confirmation. */
export type Cible =
  | { genre: 'CONTENU', contenu: Contenu }
  | { genre: 'ORPHELIN', fichier: FichierOrphelin }

/** Ce que le serveur a fait : contenu archivé (il a des séances) ou supprimé. */
export type Action = 'ARCHIVE' | 'SUPPRIME'

/** Réponse du serveur à une suppression. */
export interface ResultatSuppression {
  resultat: Action
  /** Espace libéré, en octets. */
  espaceLibere: number
  /** Séances conservées dans l'historique (0 pour un fichier orphelin). */
  nombreSeancesConservees: number
}

/** Impact annoncé dans la fenêtre de confirmation. */
export interface Impact {
  /** `ARCHIVE` si le contenu a des séances (il n'est jamais supprimé de la base), sinon `SUPPRIME`. */
  action: Action
  /** Taille actuelle du contenu : l'espace que la suppression doit libérer. */
  taille: number
  nombreSeances: number
}

/**
 * Impact annoncé avant la confirmation (cahier, figure 26) : un cours ou un quiz qui a des séances est archivé et
 * perd ses fichiers volumineux, sinon il est supprimé entièrement ; un fichier orphelin est supprimé. La décision
 * finale revient au serveur.
 */
export function impactPrevu(cible: Cible): Impact {
  if (cible.genre === 'ORPHELIN') return { action: 'SUPPRIME', taille: cible.fichier.taille, nombreSeances: 0 }
  const { taille, nombreSeances } = cible.contenu
  return { action: nombreSeances > 0 ? 'ARCHIVE' : 'SUPPRIME', taille, nombreSeances }
}

/** Nom d'une cible : titre (et version d'un cours) ou nom du fichier. */
export function nomCible(cible: Cible): string {
  if (cible.genre === 'ORPHELIN') return cible.fichier.nom
  const { titre, numeroVersion } = cible.contenu
  return numeroVersion === null ? titre : `${titre} (v${numeroVersion})`
}

/** Clé unique d'une cible (un cours et un quiz peuvent avoir le même identifiant numérique). */
export function cleCible(cible: Cible): string {
  return cible.genre === 'ORPHELIN' ? `ORPHELIN-${cible.fichier.idFichier}` : `${cible.contenu.type}-${cible.contenu.id}`
}

/** Tableau « Contenus, du plus volumineux au plus léger » (maquette E12-3) ; à taille égale, par titre. */
export function trierParTaille<T extends { taille: number }>(liste: readonly T[], nom: (e: T) => string): T[] {
  return [...liste].sort((a, b) => b.taille - a.taille || nom(a).localeCompare(nom(b), 'fr'))
}

/**
 * Liste après une suppression réussie, sans attendre la relecture : un contenu supprimé disparaît ; un contenu archivé
 * reste (son historique est conservé), marqué archivé, avec sa taille diminuée de l'espace libéré.
 */
export function appliquerSuppression(contenus: readonly Contenu[], cible: Contenu, resultat: ResultatSuppression): Contenu[] {
  const meme = (c: Contenu) => c.type === cible.type && c.id === cible.id
  if (resultat.resultat === 'SUPPRIME') return contenus.filter((c) => !meme(c))
  return contenus.map((c) => meme(c) ? { ...c, archive: true, taille: Math.max(0, c.taille - resultat.espaceLibere) } : c)
}

const UNITES = ['o', 'ko', 'Mo', 'Go', 'To'] as const

// TODO(UC20): base des unités à confirmer avec le back (Q5 du plan). Valeur provisoire : 1 ko = 1 024 octets.
const BASE = 1024

/**
 * Taille lisible, comme la maquette : « 1,8 Go », « 640 Mo », « 3,4 Mo ». Une décimale sous 10, aucune au-delà.
 * Affichage seulement : le serveur donne les tailles en octets.
 */
export function formaterTaille(octets: number): string {
  let valeur = Math.max(0, octets)
  let unite = 0
  while (valeur >= BASE && unite < UNITES.length - 1) {
    valeur /= BASE
    unite += 1
  }
  // Arrondi d'abord : 9,96 Mo s'écrit « 10 Mo », pas « 10,0 Mo ».
  const decimales = unite > 0 && Math.round(valeur * 10) / 10 < 10 ? 1 : 0
  const texte = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales }).format(valeur)
  return `${texte} ${UNITES[unite]}`
}

/**
 * Date courte de la maquette (« 12 sept. ») ; l'année s'ajoute si elle diffère de celle de `maintenant`. `null` si la
 * date est illisible.
 */
export function formaterDateCourte(iso: string, maintenant: Date = new Date()): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const autreAnnee = date.getFullYear() !== maintenant.getFullYear()
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    ...(autreAnnee ? { year: 'numeric' } : {}),
  }).format(date)
}
