// Résultats d'une séance terminée (UC17, écran E10) : types et règles d'affichage. Domaine pur : ni React, ni réseau.
//
// Le serveur fait tous les calculs (taux de réussite, répartition, rangs, moyennes) : le front les lit et ne les refait
// jamais (CLAUDE.md : pas de règle de calcul inventée). Il trie, filtre et met en forme. Les dates portent le décalage
// horaire du serveur (`2026-10-06T10:15:00+02:00`) : le jour et l'heure affichés sont ceux de la séance, lus dans la
// chaîne, donc les mêmes sur tous les appareils.

/** Types de question, comme dans `TypeQuestion` du back. */
export type TypeQuestion = 'QCM' | 'REPONSE_LIBRE' | 'POINTS_A_RELIER'

/** Séance terminée de l'historique d'un cours (élément 1 de E10). */
export interface SeanceResumee {
  idSession: number
  /** ISO 8601 avec décalage horaire. */
  dateCloture: string
  idQuiz: number
  titreQuiz: string
  estNote: boolean
  nbParticipants: number
}

/** Image d'une proposition de QCM dans les résultats (QUIZZARD-147) : lue par `GET /api/images/{idImage}`. */
export interface ImageSegment {
  idImage: number
  largeur: number
  hauteur: number
}

/** Une catégorie de réponses : une proposition (QCM) ou un état (réponse libre, points à relier). */
export interface SegmentRepartition {
  /** `A`, `B`… (QCM) ; `ACCEPTEES`, `A_EXAMINER`, `REFUSEES` ; `TOUTES`, `PARTIEL`, `AUCUNE`. */
  cle: string
  /** Vide pour une proposition de QCM qui n'a qu'une image (QUIZZARD-147) : l'image s'affiche à sa place. */
  libelle: string
  nombre: number
  /** Image de la proposition (QCM, QUIZZARD-147) ; absente sans image. */
  image?: ImageSegment
}

export interface QuestionResultat {
  idQuestion: number
  position: number
  enonce: string
  type: TypeQuestion
  /** Entre 0 et 1 ; `null` si la séance n'a aucun participant. */
  tauxReussite: number | null
  /** Moyenne des temps mesurés par le serveur ; `null` sans réponse. */
  tempsMoyenMs: number | null
  repartition: SegmentRepartition[]
}

export interface PointsQuestion {
  idQuestion: number
  points: number
}

export interface ParticipantResultat {
  rang: number
  /** Clé d'une ligne : jamais affichée, jamais dans l'URL. */
  idParticipant: number
  pseudonyme: string
  /** « Prénom Nom (identifiant) » : seulement pour un quiz noté et une identité connue. */
  identite: string | null
  /** Faux pour tous les participants d'un quiz non noté : ne signale rien hors quiz noté (`participantNonVerifie`). */
  identiteVerifiee: boolean
  /** Une entrée par question, dans l'ordre de `questions` ; 0 sans réponse. */
  points: PointsQuestion[]
  total: number
}

/** Moyennes simples du serveur ; une valeur nulle masque sa carte (plan UC17, D7). */
export interface Synthese {
  reussiteMoyenne: number | null
  scoreMoyen: number | null
  tempsMoyenMs: number | null
}

export interface ResultatsSeance {
  idSession: number
  titreQuiz: string
  dateCloture: string
  estNote: boolean
  nbQuestions: number
  nbParticipants: number
  /** Réponses libres pas encore corrigées (UC16). */
  nbReponsesAExaminer: number
  synthese: Synthese
  questions: QuestionResultat[]
  participants: ParticipantResultat[]
}

// ---- Correction des réponses libres (UC16)

/** Réponses encore à examiner pour une question (clé `A_EXAMINER` de sa répartition) ; 0 hors réponse libre. */
export function reponsesAExaminer(question: QuestionResultat): number {
  return question.repartition.find((segment) => segment.cle === 'A_EXAMINER')?.nombre ?? 0
}

/**
 * Question que le bouton « Réponses libres à corriger » ouvre : la première (dans l'ordre de la séance) qui a des réponses à
 * examiner ; à défaut la première question à réponse libre ; `null` sans question à réponse libre (plan UC16, D2).
 */
export function premiereQuestionACorriger(questions: readonly QuestionResultat[]): QuestionResultat | null {
  const libres = questions.filter((q) => q.type === 'REPONSE_LIBRE')
  return libres.find((q) => reponsesAExaminer(q) > 0) ?? libres[0] ?? null
}

// ---- Historique et filtres (élément 1)

export type FiltreNote = 'TOUTES' | 'NOTEES' | 'NON_NOTEES'

export interface FiltresSeances {
  note: FiltreNote
  /** Jour `AAAA-MM-JJ` ; `null` : toutes les dates. */
  jour: string | null
}

export const FILTRES_VIDES: FiltresSeances = { note: 'TOUTES', jour: null }

/** Jour de la séance, `AAAA-MM-JJ`, dans le fuseau du serveur. */
export function jourDeLaDate(dateIso: string): string {
  return dateIso.slice(0, 10)
}

/** Heure de la séance, `HH:MM`, dans le fuseau du serveur. */
export function heureDeLaDate(dateIso: string): string {
  return dateIso.slice(11, 16)
}

/** De la plus récente à la plus ancienne (le back trie déjà : ce tri est une précaution). À date égale, identifiant décroissant. */
export function trierSeances(seances: readonly SeanceResumee[]): SeanceResumee[] {
  return [...seances].sort((a, b) => Date.parse(b.dateCloture) - Date.parse(a.dateCloture) || b.idSession - a.idSession)
}

/** Jours qui ont au moins une séance, du plus récent au plus ancien (filtre « Date »). */
export function joursDesSeances(seances: readonly SeanceResumee[]): string[] {
  return [...new Set(seances.map((s) => jourDeLaDate(s.dateCloture)))].sort().reverse()
}

export function filtrerSeances(seances: readonly SeanceResumee[], { note, jour }: FiltresSeances): SeanceResumee[] {
  return seances.filter((s) =>
    (note === 'TOUTES' || (note === 'NOTEES') === s.estNote) && (jour === null || jourDeLaDate(s.dateCloture) === jour))
}

/** Minuscules sans accents, pour une recherche tolérante. */
function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/**
 * Filtre « Étudiant… » (plan UC17, D4 et Q1) : les lignes du tableau de la séance affichée dont le pseudonyme ou
 * l'identité (quiz noté) contient le texte, sans tenir compte des accents ni de la casse. Texte vide : tout.
 */
export function filtrerParticipants<P extends { pseudonyme: string, identite?: string | null }>(
  participants: readonly P[], texte: string,
): P[] {
  const recherche = normaliser(texte)
  if (recherche === '') return [...participants]
  return participants.filter((p) => normaliser(p.pseudonyme).includes(recherche) || normaliser(p.identite ?? '').includes(recherche))
}

// ---- Règles de la séance affichée

/** Un quiz noté qui a encore des réponses libres à examiner ne doit pas servir à l'évaluation (back, DESIGN §5). */
export function utilisablePourEvaluation(resultats: Pick<ResultatsSeance, 'estNote' | 'nbReponsesAExaminer'>): boolean {
  return !(resultats.estNote && resultats.nbReponsesAExaminer > 0)
}

/**
 * Participant à signaler « identité non vérifiée » : seulement en quiz noté. Le back met `identiteVerifiee` à faux pour
 * tous les participants d'un quiz non noté (entrée sans compte), où il n'y a rien à signaler.
 */
export function participantNonVerifie(estNote: boolean, participant: Pick<ParticipantResultat, 'identiteVerifiee'>): boolean {
  return estNote && !participant.identiteVerifiee
}

/** Points d'un participant à une question (0 si le back n'envoie pas l'entrée). */
export function pointsALaQuestion(participant: ParticipantResultat, idQuestion: number): number {
  return participant.points.find((p) => p.idQuestion === idQuestion)?.points ?? 0
}

// ---- Barre segmentée de la répartition (élément 2)

/** Couleur d'un segment : variables de la charte (`--couleur-reponse-a` à `d`, succès, alerte), lavande, neutre. */
export type TonSegment = 'reponse-a' | 'reponse-b' | 'reponse-c' | 'reponse-d' | 'accepte' | 'a-examiner' | 'refuse' | 'neutre'

export interface SegmentAffiche extends SegmentRepartition {
  /** Largeur en pourcentage de la barre ; la somme des segments affichés vaut 100. */
  largeur: number
  ton: TonSegment
}

const TONS_QCM: readonly TonSegment[] = ['reponse-a', 'reponse-b', 'reponse-c', 'reponse-d']
const TONS_PAR_CLE: Readonly<Record<string, TonSegment>> = {
  ACCEPTEES: 'accepte',
  TOUTES: 'accepte',
  A_EXAMINER: 'a-examiner',
  PARTIEL: 'a-examiner',
  REFUSEES: 'refuse',
  AUCUNE: 'refuse',
}

/**
 * Segments à dessiner : ceux qui ont des réponses (un segment vide est omis), avec leur largeur. Les largeurs sont des
 * entiers dont la somme vaut exactement 100 (méthode du plus fort reste). Aucune réponse : liste vide.
 */
export function segmentsAffiches(question: Pick<QuestionResultat, 'type' | 'repartition'>): SegmentAffiche[] {
  const total = question.repartition.reduce((somme, s) => somme + s.nombre, 0)
  if (total === 0) return []
  const bruts = question.repartition.map((s, indice) => ({
    segment: s,
    ton: question.type === 'QCM' ? TONS_QCM[indice % TONS_QCM.length] : TONS_PAR_CLE[s.cle] ?? 'neutre',
    exact: (s.nombre * 100) / total,
  })).filter((b) => b.segment.nombre > 0)
  const entiers = bruts.map((b) => Math.floor(b.exact))
  let reste = 100 - entiers.reduce((somme, n) => somme + n, 0)
  const parReste = bruts.map((b, i) => ({ i, reste: b.exact - entiers[i] })).sort((a, b) => b.reste - a.reste || a.i - b.i)
  for (const { i } of parReste) {
    if (reste <= 0) break
    entiers[i] += 1
    reste -= 1
  }
  return bruts.map((b, i) => ({ ...b.segment, largeur: entiers[i], ton: b.ton }))
}

// TODO(QUIZZARD-147): mot absent du dossier, pour une proposition qui n'a qu'une image. Valeur provisoire.
export const LIBELLE_IMAGE_SEULE = 'image'

/**
 * Texte d'un segment pour la légende et les lecteurs d'écran : jamais la couleur seule. QCM : « A (Tableau) : 3 »,
 * « B (image) : 2 » pour une proposition qui n'a qu'une image ; autres types : « 14 acceptées ».
 */
export function texteSegment(type: TypeQuestion, segment: SegmentRepartition): string {
  if (type !== 'QCM') return `${segment.nombre} ${segment.libelle.toLowerCase()}`
  const libelle = segment.libelle === '' && segment.image !== undefined ? LIBELLE_IMAGE_SEULE : segment.libelle
  return `${segment.cle} (${libelle}) : ${segment.nombre}`
}
