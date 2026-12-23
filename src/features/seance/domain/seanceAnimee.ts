// Séance vue par l'enseignant qui l'anime (UC7, écran E5) : types, règles et réducteur.
// Domaine pur : aucun import de React, du réseau ni de STOMP.
// Écrans intermédiaires (`…/ecran`, UC14) et classement (UC11) : hors périmètre de l'UC7.

import { echeanceQuestion } from './echeance.ts'
import type { DimensionsImage, ElementARelier, Proposition } from './question.ts'

/** PREPAREE : lancée, avant la première question (back, `EtatSession`). */
export type StatutSeance = 'PREPAREE' | 'EN_COURS' | 'CLOTUREE'

/** Question projetée : jamais de réponse attendue. `echeance` vaut `null` une fois la question close. */
interface QuestionProjeteeCommune {
  idQuestion: number
  position: number
  enonce: string
  dureeSec: number
  echeance: string | number | null
  /** Image de la question (QUIZZARD-148) : dimensions, fichier sur la route publique de la séance. */
  image?: DimensionsImage
}

export type QuestionProjetee =
  | (QuestionProjeteeCommune & { type: 'QCM', propositions: Proposition[] })
  | (QuestionProjeteeCommune & {
    type: 'POINTS_A_RELIER'
    elementsGauche: ElementARelier[]
    elementsDroite: ElementARelier[]
  })
  | (QuestionProjeteeCommune & { type: 'REPONSE_LIBRE' })

export interface NombreParProposition {
  idProposition: number
  nombre: number
}

/** Réponses reçues ; une proposition jamais cochée est absente. */
export interface Repartition {
  idQuestion: number
  total: number
  propositions: NombreParProposition[]
}

/** Correction d'une question close (`…/correction`) ; les listes hors du type de la question sont vides. */
export interface Correction {
  idQuestion: number
  position: number
  bonnesPropositions: number[]
  /**
   * Paires justes ; `gauche` et `droite` (QUIZZARD-148) : `id` des éléments envoyés avec la question, pour retrouver
   * leurs images ; absents d'un message plus ancien.
   */
  paires: { gauche?: number, droite?: number, libelleGauche: string, libelleDroite: string }[]
  reponsesAcceptees: string[]
  total: number
  repartition: NombreParProposition[]
}

/** Séance créée par le lancement (201) ou reprise ; l'écran projeté relit ensuite l'état complet. */
export interface SeanceLancee {
  idSession: number
  /** Quiz et mode de la séance, pour choisir l'écran projeté (E13 ou E5, QUIZZARD-181) ; absents : E5. */
  idQuiz?: number
  modeNote?: boolean
}

/** État complet lu par REST (`GET /api/sessions/{idSession}` et réponses des commandes). */
export interface EtatSeance {
  idSession: number
  /** Quiz de la séance, pour lire ses écrans prévus (UC14) ; absent d'une réponse qui ne le donne pas. */
  idQuiz?: number
  titre: string
  statut: StatutSeance
  modeNote: boolean
  nbQuestions: number
  /** Rang de la question courante ; 0 avant la première. */
  position: number
  codeAcces: string
  /** Absents d'une séance terminée : le lien et le QR code ne valent plus rien. */
  lienAcces: string | null
  /** Image PNG du QR code, prête pour `src` (`data:image/png;base64,…`). */
  qrCode: string | null
  connectes: number
  questionOuverte: boolean
  question: QuestionProjetee | null
  tempsRestantMs: number | null
  repartition: Repartition | null
  correction: Correction | null
}

/** Fin de la question ouverte, sur l'heure du serveur (heure de l'appareil + `ecartMs`). */
export interface FinDeQuestion {
  echeanceMs: number
  ecartMs: number
}

export type TypeEcranProjete = 'BONNE_REPONSE' | 'REPARTITION' | 'CLASSEMENT'

export interface LigneClassementProjete {
  rang: number
  pseudonyme: string
  scoreTotal: number
  /** Places gagnées depuis la question précédente (négatif : places perdues). */
  evolution: number
}

/** Nombre de lignes du classement intermédiaire quand l'enseignant ne l'a pas réglé (UC14). */
export const NB_LIGNES_CLASSEMENT_PAR_DEFAUT = 5

/**
 * Écran intermédiaire projeté après la clôture d'une question (`…/ecran`, UC14). Le message ne porte que le type et
 * les réglages : la bonne réponse et la répartition sont déjà dans `seance.correction`, le classement arrive par
 * `…/classement`.
 */
export interface EcranProjete {
  idQuestion: number
  /** Position de la question close. */
  position: number
  typeEcran: TypeEcranProjete
  rang: number
  /** `parametres.nbLignes` : lignes du classement affichées. */
  nbLignes: number
  /** `parametres.afficherPourcentages` : pourcentages à côté des nombres de la répartition (QUIZZARD-173). */
  afficherPourcentages: boolean
}

/** Classement de la séance à la dernière question close (`…/classement`, UC12), corps de `GET …/classement`. */
export interface ClassementSeance {
  /** Position de la dernière question close (0 avant la première clôture). */
  position: number
  nombreParticipants: number
  lignes: LigneClassementProjete[]
}

export interface SeanceEnDirect {
  seance: EtatSeance
  fin: FinDeQuestion | null
  /** Écrans intermédiaires reçus pour la question courante (UC14), par rang croissant ; absent ou vide sinon. */
  ecrans?: readonly EcranProjete[]
  /**
   * Question trouvée close en relisant l'état (rechargement, coupure) : ses messages `…/ecran` ont pu être manqués, le
   * dernier écran prévu est affiché (`affichageApresCloture`).
   */
  reprise?: boolean
  /** Dernier classement reçu (`…/classement` ou `GET …/classement`) ; absent ou `null` s'il n'est pas encore connu. */
  classement?: ClassementSeance | null
  /** Passage automatique à la question suivante (UC14, `prochainPassage` de `…/etat`) ; absent ou `null` sinon. */
  prochainPassage?: FinDeQuestion | null
  /** Dernier écart connu avec l'heure du serveur ; `null` si inconnu. */
  ecartMs: number | null
}

export type ActionSeance =
  /**
   * État relu par REST. `ecartMs` : écart relevé sur l'en-tête Date de cette réponse. `commande` : réponse d'une
   * commande de l'enseignant (« Clore maintenant »…), dont les messages STOMP suivent ; absent pour une relecture.
   */
  | { type: 'ETAT_RELU', seance: EtatSeance, ecartMs: number | null, recuA: number, commande?: boolean }
  | { type: 'QUESTION_DEMARREE', question: QuestionProjetee, recuA: number }
  | { type: 'QUESTION_CLOSE', correction: Correction }
  | { type: 'REPARTITION_RECUE', repartition: Repartition }
  | { type: 'CONNECTES_RECUS', nombre: number }
  | { type: 'SEANCE_TERMINEE' }
  /** Écran intermédiaire reçu (UC14). */
  | { type: 'ECRAN_RECU', ecran: EcranProjete }
  /** Classement reçu par `…/classement` ou relu par REST (UC12) ; affiché par l'écran intermédiaire « Classement ». */
  | { type: 'CLASSEMENT_RECU', classement: ClassementSeance }
  /** `prochainPassage` de `…/etat` (UC14) : heure ISO du serveur, ou `null` sans passage automatique prévu. */
  | { type: 'PASSAGE_PREVU', prochainPassage: string | null }

/**
 * Avancement d'une séance, qui ne recule jamais : sert à ignorer une lecture REST ou un message arrivé en retard
 * (une lecture partie avant la clôture d'une question peut revenir après le message qui l'annonce).
 */
function avancement(s: Pick<EtatSeance, 'statut' | 'position' | 'questionOuverte'>): number {
  if (s.statut === 'CLOTUREE') return Number.POSITIVE_INFINITY
  return s.position * 2 + (s.position > 0 && !s.questionOuverte ? 1 : 0)
}

function finDe(question: QuestionProjetee, ecartMs: number | null, recuA: number): FinDeQuestion {
  // Échéance absente : texte vide, illisible, donc décompte calé sur la durée (repli de `echeanceQuestion`).
  const fin = echeanceQuestion({ echeance: question.echeance ?? '', dureeSec: question.dureeSec }, ecartMs, recuA)
  return { echeanceMs: fin.echeanceMs, ecartMs: fin.ecartMs }
}

/** `tempsRestantMs` est calculé par le serveur avec l'état : c'est la mesure la plus précise de la fin. */
function finDeLEtat(seance: EtatSeance, ecartMs: number | null, recuA: number): FinDeQuestion | null {
  if (!seance.questionOuverte || seance.question === null) return null
  if (seance.tempsRestantMs === null) return finDe(seance.question, ecartMs, recuA)
  return { echeanceMs: recuA + seance.tempsRestantMs, ecartMs: 0 }
}

function repartitionLaPlusRecente(a: Repartition | null, b: Repartition | null): Repartition | null {
  if (a === null || b === null || a.idQuestion !== b.idQuestion) return b ?? a
  return b.total >= a.total ? b : a
}

export function reduireSeance(etat: SeanceEnDirect | null, action: ActionSeance): SeanceEnDirect | null {
  if (action.type === 'ETAT_RELU') {
    const ecartMs = action.ecartMs ?? etat?.ecartMs ?? null
    const fin = finDeLEtat(action.seance, ecartMs, action.recuA)
    const close = action.seance.question !== null && !action.seance.questionOuverte
    const reprise = close && action.commande !== true
    if (etat === null) return { seance: action.seance, fin, ecartMs, reprise }
    const ancien = avancement(etat.seance)
    const nouveau = avancement(action.seance)
    if (nouveau < ancien) return { ...etat, ecartMs }
    if (nouveau > ancien) {
      // Même question, trouvée close : ce qui a déjà été reçu pour elle est gardé, les écrans peuvent précéder l'état.
      const memeQuestion = etat.seance.question?.idQuestion === action.seance.question?.idQuestion
      return {
        seance: action.seance,
        fin,
        ecartMs,
        reprise,
        classement: etat.classement,
        ...(memeQuestion && !estTerminee(action.seance)
          ? { ecrans: etat.ecrans, prochainPassage: etat.prochainPassage }
          : {}),
      }
    }
    return {
      ...etat,
      ecartMs,
      fin,
      reprise: etat.reprise === true || reprise,
      seance: {
        ...action.seance,
        repartition: repartitionLaPlusRecente(etat.seance.repartition, action.seance.repartition),
      },
    }
  }

  if (etat === null || estTerminee(etat.seance)) return etat
  const { seance } = etat

  switch (action.type) {
    case 'QUESTION_DEMARREE': {
      const { question } = action
      if (question.position <= seance.position) return etat
      return {
        ...etat,
        fin: finDe(question, etat.ecartMs, action.recuA),
        ecrans: [],
        reprise: false,
        prochainPassage: null,
        seance: {
          ...seance,
          statut: 'EN_COURS',
          position: question.position,
          questionOuverte: true,
          question,
          tempsRestantMs: null,
          repartition: null,
          correction: null,
        },
      }
    }
    case 'QUESTION_CLOSE': {
      const { correction } = action
      if (seance.question?.idQuestion !== correction.idQuestion || seance.position !== correction.position) return etat
      return {
        ...etat,
        fin: null,
        seance: {
          ...seance,
          questionOuverte: false,
          correction,
          repartition: {
            idQuestion: correction.idQuestion, total: correction.total, propositions: correction.repartition,
          },
        },
      }
    }
    case 'REPARTITION_RECUE': {
      const { repartition } = action
      if (!seance.questionOuverte || seance.question?.idQuestion !== repartition.idQuestion) return etat
      return {
        ...etat,
        seance: { ...seance, repartition: repartitionLaPlusRecente(seance.repartition, repartition) },
      }
    }
    case 'CONNECTES_RECUS':
      return { ...etat, seance: { ...seance, connectes: action.nombre } }
    case 'ECRAN_RECU': {
      // Un écran ne vaut que pour la question courante (affiché une fois close : il peut précéder `…/correction`) ;
      // un écran de rang inférieur arrivé en retard ne remplace pas le suivant.
      const { ecran } = action
      if (seance.question?.idQuestion !== ecran.idQuestion) return etat
      const recus = etat.ecrans ?? []
      if (recus.some((e) => e.rang > ecran.rang)) return etat
      return { ...etat, ecrans: [...recus.filter((e) => e.rang !== ecran.rang), ecran] }
    }
    case 'CLASSEMENT_RECU': {
      // Un classement plus ancien que celui connu (REST et STOMP croisés) ne le remplace pas.
      const { classement } = action
      if (etat.classement && etat.classement.position > classement.position) return etat
      return { ...etat, classement }
    }
    case 'PASSAGE_PREVU': {
      const echeanceMs = action.prochainPassage === null ? Number.NaN : Date.parse(action.prochainPassage)
      if (Number.isNaN(echeanceMs)) return { ...etat, prochainPassage: null }
      // Heure ISO du serveur : convertie en heure de l'appareil par l'écart connu (0 s'il est inconnu).
      return { ...etat, prochainPassage: { echeanceMs, ecartMs: etat.ecartMs ?? 0 } }
    }
    case 'SEANCE_TERMINEE':
      return {
        ...etat,
        fin: null,
        ecrans: [],
        prochainPassage: null,
        seance: { ...seance, statut: 'CLOTUREE', questionOuverte: false, lienAcces: null, qrCode: null },
      }
  }
}

export function estTerminee(seance: Pick<EtatSeance, 'statut'>): boolean {
  return seance.statut === 'CLOTUREE'
}

/**
 * Vrai si `…/questions/suivante` ouvrirait bien la question `rang` (QUIZZARD-181) : la commande ouvre toujours la
 * prochaine question non posée et termine la séance après la dernière.
 */
export function peutLancerQuestion(
  seance: Pick<EtatSeance, 'statut' | 'position' | 'nbQuestions' | 'questionOuverte'>, rang: number,
): boolean {
  return !estTerminee(seance) && !seance.questionOuverte && rang === seance.position + 1 && rang <= seance.nbQuestions
}

/** Commande « question suivante » : démarre la première question, passe à la suivante, ou termine après la dernière. */
export type EtapeSuivante = 'DEMARRER' | 'SUIVANT' | 'TERMINER'

export function etapeSuivante(seance: Pick<EtatSeance, 'position' | 'nbQuestions'>): EtapeSuivante {
  if (seance.position === 0) return 'DEMARRER'
  return seance.position >= seance.nbQuestions ? 'TERMINER' : 'SUIVANT'
}

/** Une barre de l'histogramme, dans l'ordre d'affichage des propositions. */
export interface Barre {
  idProposition: number
  lettre: string
  /** Vide pour une proposition qui n'a qu'une image. */
  libelle: string
  image?: DimensionsImage
  nombre: number
  /** Part des réponses reçues, de 0 à 1 (en choix multiple, la somme des parts peut dépasser 1). */
  part: number
  /** Faux tant que la question n'est pas close. */
  bonne: boolean
}

export function barres(
  propositions: Proposition[], repartition: Repartition | null, correction: Correction | null,
): Barre[] {
  const total = repartition?.total ?? 0
  return propositions.map((p, i) => {
    const nombre = repartition?.propositions.find((n) => n.idProposition === p.idProposition)?.nombre ?? 0
    return {
      idProposition: p.idProposition,
      lettre: String.fromCharCode(65 + i),
      libelle: p.libelle,
      ...(p.image === undefined ? {} : { image: p.image }),
      nombre,
      part: total > 0 ? nombre / total : 0,
      bonne: correction?.bonnesPropositions.includes(p.idProposition) ?? false,
    }
  })
}
