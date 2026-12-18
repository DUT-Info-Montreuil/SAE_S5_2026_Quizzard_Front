// Types du domaine de l'UC9 « Répondre à une question » et règles de saisie (plan UC9, B2).
// Domaine pur : aucun import de React, du réseau ni de STOMP.

/**
 * Dimensions d'une image de la séance (QUIZZARD-148, ticket back 146) : le fichier se lit sur la route publique de la
 * séance (`adresseImageSeance`), la place est réservée avec ces proportions pour que l'écran ne saute pas.
 */
export interface DimensionsImage {
  largeur: number
  hauteur: number
}

/** Proposition d'un QCM. */
export interface Proposition {
  idProposition: number
  /** Vide pour une proposition qui n'a qu'une image. */
  libelle: string
  image?: DimensionsImage
}

/**
 * Élément d'une question « points à relier » (QUIZZARD-148). `id` = place de l'élément dans sa colonne (1, 2, 3…),
 * colonnes mélangées par le serveur, dans le même ordre pour tous : le même `id` à gauche et à droite ne veut rien
 * dire, aucune paire ne se déduit des `id`.
 */
export interface ElementARelier {
  id: number
  /** Vide pour un élément qui n'a qu'une image. */
  libelle: string
  image?: DimensionsImage
}

/** Lien entre un élément de gauche et un élément de droite : les `id` reçus, renvoyés tels quels (QUIZZARD-148). */
export interface Lien {
  gauche: number
  droite: number
}

interface QuestionCommune {
  idQuestion: number
  position: number
  enonce: string
  dureeSec: number
  /** Échéance telle qu'envoyée par le back ; à lire avec `lireInstantServeur` uniquement (D11). */
  echeance: string | number
  /** Image affichée sous l'énoncé, si elle existe (D15 ; QUIZZARD-148 : dimensions, fichier sur la route publique). */
  image?: DimensionsImage
}

// TODO(UC9): valeur exacte du type QCM envoyée par le back inconnue (plan UC9, question B6). Valeur provisoire : 'QCM'.
export interface QuestionQcm extends QuestionCommune {
  type: 'QCM'
  propositions: Proposition[]
  /** Champ demandé au back ; absent = choix unique (D13). */
  choixMultiple?: boolean
}

export interface QuestionARelier extends QuestionCommune {
  type: 'POINTS_A_RELIER'
  elementsGauche: ElementARelier[]
  elementsDroite: ElementARelier[]
}

// TODO(UC9): forme du message de question pour REPONSE_LIBRE inconnue (plan UC9, question B6).
export interface QuestionLibre extends QuestionCommune {
  type: 'REPONSE_LIBRE'
}

export type Question = QuestionQcm | QuestionARelier | QuestionLibre

/** Réponse en cours de saisie, une variante par type de question. */
export type ReponseSaisie =
  | { type: 'QCM', propositions: number[] }
  | { type: 'POINTS_A_RELIER', liens: Lien[] }
  | { type: 'REPONSE_LIBRE', texte: string }

/** Résultat reçu sur `/user/queue/resultat` (docs/API.md du back §4 ; dossier UC12, ResultatPersonnelMessage). */
export interface ResultatQuestion {
  /** Question close ; absente si le message ne la donne pas. Sert à rapprocher la correction (QUIZZARD-157). */
  idQuestion?: number
  /** Position de la question close (UC12) ; absente si le message ne la donne pas. */
  position?: number
  points: number
  scoreTotal: number
  rang: number
  nombreParticipants: number
  /** Places gagnées depuis la question précédente : positif = hausse, négatif = baisse, 0 = égalité (UC12). */
  evolution: number
  /** Libellés de la bonne réponse, s'ils sont fournis (UC9 : « Afficher E9 : justesse, bonne réponse, points et rang »). */
  // TODO(UC9): champ absent du contrat ; vient-il de `/user/queue/resultat` ou de `/correction` (plan UC9, questions
  // B7 et B10) ? Valeur provisoire : liste de libellés, facultative.
  bonneReponse?: string[]
}

/** Longueur maximale d'une réponse libre (UC9, contrat du message). */
export const LONGUEUR_MAX_REPONSE_LIBRE = 1000

/**
 * Vrai si la saisie peut être envoyée :
 * - QCM : au moins une proposition de la question (au plus une en choix unique) ;
 * - points à relier : chaque élément de gauche relié exactement une fois, chaque élément de droite au plus une fois ;
 * - réponse libre : non vide (hors espaces) et au plus 1000 caractères.
 */
export function reponseComplete(question: Question, saisie: ReponseSaisie): boolean {
  if (question.type === 'QCM' && saisie.type === 'QCM') {
    const ids = new Set(question.propositions.map((p) => p.idProposition))
    const choix = new Set(saisie.propositions)
    return (
      choix.size >= 1 &&
      choix.size === saisie.propositions.length &&
      (question.choixMultiple === true || choix.size === 1) &&
      saisie.propositions.every((id) => ids.has(id))
    )
  }
  if (question.type === 'POINTS_A_RELIER' && saisie.type === 'POINTS_A_RELIER') {
    const gauches = saisie.liens.map((l) => l.gauche)
    const droites = saisie.liens.map((l) => l.droite)
    const idsDroite = new Set(question.elementsDroite.map((e) => e.id))
    return (
      saisie.liens.length === question.elementsGauche.length &&
      question.elementsGauche.every((e) => gauches.filter((g) => g === e.id).length === 1) &&
      new Set(droites).size === droites.length &&
      droites.every((d) => idsDroite.has(d))
    )
  }
  if (question.type === 'REPONSE_LIBRE' && saisie.type === 'REPONSE_LIBRE') {
    // `.length` compte en UTF-16, comme `String.length` côté Java : même limite que le back.
    return saisie.texte.trim().length > 0 && saisie.texte.length <= LONGUEUR_MAX_REPONSE_LIBRE
  }
  return false
}

/**
 * Coche ou décoche une proposition de QCM (D13).
 * Choix unique : un nouveau choix remplace le précédent ; un nouveau clic sur le choix courant le décoche.
 */
export function basculerProposition(choix: number[], idProposition: number, choixMultiple = false): number[] {
  if (choix.includes(idProposition)) return choix.filter((id) => id !== idProposition)
  return choixMultiple ? [...choix, idProposition] : [idProposition]
}

/**
 * Relie un élément de gauche à un élément de droite (D8). Chaque élément n'est relié qu'une fois :
 * un lien existant de l'un ou l'autre élément est remplacé.
 */
export function relier(liens: Lien[], gauche: number, droite: number): Lien[] {
  return [...liens.filter((l) => l.gauche !== gauche && l.droite !== droite), { gauche, droite }]
}

/** Défait le lien de l'élément donné, à gauche ou à droite. */
export function delier(liens: Lien[], cote: 'gauche' | 'droite', id: number): Lien[] {
  return liens.filter((l) => l[cote] !== id)
}

/** Saisie vide du type de la question, à l'arrivée d'une nouvelle question. */
export function saisieVide(question: Question): ReponseSaisie {
  switch (question.type) {
    case 'QCM':
      return { type: 'QCM', propositions: [] }
    case 'POINTS_A_RELIER':
      return { type: 'POINTS_A_RELIER', liens: [] }
    case 'REPONSE_LIBRE':
      return { type: 'REPONSE_LIBRE', texte: '' }
  }
}

/**
 * Dernier rang connu de l'étudiant (UC12, E9-3) : reçu à chaque clôture sur `/user/queue/resultat`, ou relu par
 * `GET …/classement/moi` après une (re)connexion, le broker ne rejouant pas les messages manqués. À défaut, score et
 * rang relus par `GET …/etat` (QUIZZARD-84), sans évolution ni points de la question.
 */
export interface RangConnu {
  /** Position de la dernière question close (0 avant la première) ; `null` si le message ne la donne pas. */
  position: number | null
  /** `null` avant la première clôture : « Ton rang s'affichera après la première question. » */
  rang: number | null
  nombreParticipants: number
  /** `null` si inconnue (rang relu par `GET …/etat`, qui ne la donne pas) : elle n'est pas affichée. */
  evolution: number | null
  /** Points de la dernière question close ; `null` si inconnus (`GET …/etat`). */
  points: number | null
  scoreTotal: number
}

/**
 * Score et rang de la **dernière question close**, lus dans `GET …/etat` (QUIZZARD-84, docs/API.md du back §3.5) : les
 * points d'une question encore ouverte n'y entrent pas, sinon le score dirait si la réponse est juste avant la
 * clôture. `rang` est `null` avant la première clôture.
 */
export interface ScoreEtat {
  scoreTotal: number
  rang: number | null
  nombreParticipants: number
}

/** Rang connu tiré de `GET …/etat` : sans position, ce qui laisse une relecture ou un message le remplacer. */
export function rangDeEtat({ scoreTotal, rang, nombreParticipants }: ScoreEtat): RangConnu {
  return { position: null, rang, nombreParticipants, evolution: null, points: null, scoreTotal }
}

export function rangDeResultat(resultat: ResultatQuestion): RangConnu {
  const { position, rang, nombreParticipants, evolution, points, scoreTotal } = resultat
  return { position: position ?? null, rang, nombreParticipants, evolution, points, scoreTotal }
}

/**
 * Vrai si `lu` peut remplacer `connu` : une relecture plus ancienne que le dernier message reçu (position inférieure)
 * est ignorée ; sans position d'un côté, la valeur la plus récente l'emporte.
 */
export function rangPlusRecent(lu: RangConnu, connu: RangConnu | null): boolean {
  if (connu === null || lu.position === null || connu.position === null) return true
  return lu.position >= connu.position
}
