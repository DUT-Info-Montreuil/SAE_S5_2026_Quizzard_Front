// Correction des réponses libres d'une question (UC16, écran E11) : types et règles d'affichage. Domaine pur : ni React,
// ni réseau.
//
// Le serveur fait tous les calculs (regroupement par texte normalisé, correspondance avec les motifs, points finaux avec
// le barème figé au lancement, scores) : le front les lit et ne les refait jamais (CLAUDE.md : pas de règle de calcul
// inventée). Il garde les décisions de l'enseignant en local jusqu'à « Enregistrer et recalculer », qui les envoie toutes
// ensemble. Les textes des réponses sont ceux des étudiants : affichés comme texte seulement, jamais dans un message
// d'erreur, un journal ou l'adresse de la page.

/** Statuts d'un groupe de réponses : posés pendant la séance (motifs) puis par l'enseignant (`VALIDEE`, `REFUSEE`). */
export type StatutGroupe = 'ACCEPTEE_PAR_MOTIF' | 'A_EXAMINER' | 'VALIDEE' | 'REFUSEE'

/** Décision de l'enseignant sur un groupe ; elle prime sur les motifs. */
export type Decision = 'VALIDEE' | 'REFUSEE'

/** Mode d'un motif : texte simple, comparé au texte normalisé, ou expression régulière (compilée par le serveur). */
export type ModeMotif = 'SIMPLE' | 'REGEX'

export const STATUTS_GROUPE: readonly StatutGroupe[] = ['ACCEPTEE_PAR_MOTIF', 'A_EXAMINER', 'VALIDEE', 'REFUSEE']
export const DECISIONS: readonly Decision[] = ['VALIDEE', 'REFUSEE']
export const MODES_MOTIF: readonly ModeMotif[] = ['SIMPLE', 'REGEX']

/** Un motif de la question, en lecture seule (élément 1 de E11). */
export interface MotifQuestion {
  motif: string
  mode: ModeMotif
}

/** Réponses identiques de la séance, regroupées par le serveur (élément 2). */
export interface GroupeReponses {
  /** Clé du groupe et texte envoyé avec la décision, tel que le serveur l'a rendu. */
  texteNormalise: string
  /** Un texte tel que saisi par un étudiant. */
  exemple: string
  /** Nombre d'étudiants du groupe. */
  nbReponses: number
  statut: StatutGroupe
  /** Décision déjà enregistrée ; `null` tant que le groupe n'est pas tranché. */
  decision: Decision | null
}

/** `GET .../reponses-libres` : la question et ses groupes, les plus nombreux d'abord. */
export interface ReponsesLibres {
  idSession: number
  idQuestion: number
  enonce: string
  motifs: MotifQuestion[]
  groupes: GroupeReponses[]
  /** Réponses encore à examiner : un quiz noté ne doit pas servir à l'évaluation avant zéro. */
  resteAExaminer: number
}

/** Un participant dont le score a changé (élément 5 de E11) : pseudonyme seulement, jamais l'identité. */
export interface ParticipantModifie {
  idParticipant: number
  pseudonyme: string
  ancienScore: number
  nouveauScore: number
}

/** `PUT .../corrections` : l'effet de l'enregistrement, calculé par le serveur. */
export interface EffetCorrection {
  nbGroupesCorriges: number
  nbReponsesModifiees: number
  resteAExaminer: number
  participantsModifies: ParticipantModifie[]
}

/** Décision envoyée au serveur : une par groupe, avec le texte tel que renvoyé par la lecture. */
export interface DecisionEnvoyee {
  texteNormalise: string
  decision: Decision
}

/** Plafond du serveur pour une requête (liste de décisions de 1 à 300). */
export const DECISIONS_MAX = 300

/** Longueur maximale d'un motif testé (le serveur refuse au-delà : `MOTIF_INVALIDE`). */
export const MOTIF_MAX = 500

// ---- Décisions locales

/** Choix de l'enseignant pas encore enregistrés, par `texteNormalise`. Rien n'est envoyé avant l'enregistrement. */
export type DecisionsLocales = Readonly<Record<string, Decision>>

export const AUCUNE_DECISION: DecisionsLocales = {}

/**
 * Décision affichée pour un groupe : le choix local, sinon la décision enregistrée, sinon « Valider » pour un groupe
 * accepté par un motif (la maquette le montre ainsi : ce n'est pas une décision, rien n'est envoyé). `null` : groupe à
 * examiner ou sans décision.
 */
export function decisionAffichee(groupe: GroupeReponses, locales: DecisionsLocales): Decision | null {
  const locale = locales[groupe.texteNormalise]
  if (locale !== undefined) return locale
  if (groupe.decision !== null) return groupe.decision
  return groupe.statut === 'ACCEPTEE_PAR_MOTIF' ? 'VALIDEE' : null
}

/**
 * L'enseignant choisit « Valider » ou « Refuser » pour un groupe. Revenir à la décision déjà enregistrée annule le choix
 * local : il n'y a plus rien à envoyer pour ce groupe.
 */
export function decider(locales: DecisionsLocales, groupe: GroupeReponses, decision: Decision): DecisionsLocales {
  const autres = Object.fromEntries(Object.entries(locales).filter(([texte]) => texte !== groupe.texteNormalise))
  return decision === groupe.decision ? autres : { ...autres, [groupe.texteNormalise]: decision }
}

/** Choix locaux à envoyer, dans l'ordre des groupes ; ceux d'un groupe qui n'existe plus sont ignorés. */
export function decisionsAEnvoyer(groupes: readonly GroupeReponses[], locales: DecisionsLocales): DecisionEnvoyee[] {
  return groupes.flatMap((g) => {
    const decision = locales[g.texteNormalise]
    return decision === undefined || decision === g.decision ? [] : [{ texteNormalise: g.texteNormalise, decision }]
  })
}

/**
 * Le test d'un motif propose « Valider » pour les groupes qu'il accepte. Seuls les groupes encore à examiner, sans choix
 * local ni décision, sont touchés : une décision déjà prise par l'enseignant n'est jamais écrasée.
 */
export function proposerValidations(
  groupes: readonly GroupeReponses[],
  locales: DecisionsLocales,
  groupesAcceptes: readonly string[],
): { locales: DecisionsLocales, nbProposes: number } {
  const acceptes = new Set(groupesAcceptes)
  const nouvelles: Record<string, Decision> = {}
  for (const g of groupes) {
    if (acceptes.has(g.texteNormalise) && g.statut === 'A_EXAMINER' && g.decision === null && locales[g.texteNormalise] === undefined) {
      nouvelles[g.texteNormalise] = 'VALIDEE'
    }
  }
  const nbProposes = Object.keys(nouvelles).length
  return { locales: nbProposes === 0 ? locales : { ...locales, ...nouvelles }, nbProposes }
}

// ---- Effet sur les scores

/** Somme des écarts donnés par le serveur : arithmétique d'affichage (« +5 800 points »), pas une règle de calcul. */
export function totalPointsGagnes(effet: EffetCorrection): number {
  return effet.participantsModifies.reduce((somme, p) => somme + (p.nouveauScore - p.ancienScore), 0)
}

export type SensVariation = 'HAUSSE' | 'BAISSE' | 'STABLE'

export function sensVariation(participant: ParticipantModifie): SensVariation {
  if (participant.nouveauScore > participant.ancienScore) return 'HAUSSE'
  return participant.nouveauScore < participant.ancienScore ? 'BAISSE' : 'STABLE'
}
