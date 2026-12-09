// Erreurs de l'édition du contenu d'une question (UC4, tableaux « Cas d'erreur » de docs/uc/UC4-choisir-type-question.md ;
// plan UC4, D11). Messages repris mot pour mot du dossier : ne pas les reformuler. Le message est choisi par `code` ; le
// `error` du back n'est affiché que pour `CONTENU_INVALIDE`, dont le message est propre à la règle (« 10 propositions au
// plus. »). Aucune donnée saisie par l'enseignant dans un message.

import { ErreurHttp } from '../../../shared/http/ErreurHttp.ts'
import type { LignesEnvoyees } from './contenuQuestion.ts'

export type OperationContenu = 'LIRE' | 'ENREGISTRER' | 'TELEVERSER' | 'LIRE_IMAGE' | 'TESTER'

/** Bouton proposé avec le message : « Recharger » quand le message dit « rechargez l'éditeur ». */
export type ActionErreurContenu = 'RECHARGER' | 'AUCUNE'

export interface ErreurContenu {
  message: string
  requestId: string | null
  action: ActionErreurContenu
  /** Valeurs fautives d'un `422` (`propositions[3].libelle`…) : voir `repartirChamps`. */
  champs: Record<string, string> | undefined
}

export type DecisionErreurContenu =
  | { decision: 'CONNEXION' }
  | { decision: 'AFFICHER', erreur: ErreurContenu }

export const MESSAGES_CONTENU = {
  actionNonAutorisee: 'Action non autorisée.',
  valeursInvalides: 'Certaines valeurs sont invalides.',
  requeteMalFormee: 'La requête est mal formée.',
  questionIntrouvable: 'Question introuvable : rechargez l\'éditeur.',
  quizEnSeance: 'Ce quiz est en cours de séance : réessayez après sa clôture.',
  motifInvalide: 'Ce motif n\'est pas une expression régulière valide.',
  imageIntrouvable: 'Image introuvable : ajoutez-la à nouveau.',
  imageDejaRattachee: 'Cette image illustre déjà une autre question.',
  imageTropVolumineuse: 'L\'image dépasse 2 Mo.',
  imageTypeInvalide: 'Formats acceptés : PNG, JPEG ou WebP.',
  imageIllisible: 'L\'image est illisible.',
  enregistrementEchoue: 'L\'enregistrement a échoué, réessayez.',
  envoiImageEchoue: 'L\'envoi de l\'image a échoué, réessayez.',
  // Barème et durée (dossier UC13).
  pointsMaxHorsBornes: 'Les points maximum vont de 0 à 2 000.',
  pasDePointsPartiels: 'Pas de points partiels pour une réponse libre.',
  dureeHorsBornes: 'La durée va de 10 s à 10 min.',
  // Absents du dossier : textes provisoires (plan UC4, question Q2).
  lectureEchouee: 'Le contenu de la question n\'a pas pu être chargé, réessayez.',
  lectureImageEchouee: 'L\'image n\'a pas pu être chargée, réessayez.',
  testEchoue: 'Le test n\'a pas pu être fait, réessayez.',
} as const

const MESSAGE_PAR_DEFAUT: Readonly<Record<OperationContenu, string>> = {
  LIRE: MESSAGES_CONTENU.lectureEchouee,
  ENREGISTRER: MESSAGES_CONTENU.enregistrementEchoue,
  TELEVERSER: MESSAGES_CONTENU.envoiImageEchoue,
  LIRE_IMAGE: MESSAGES_CONTENU.lectureImageEchouee,
  TESTER: MESSAGES_CONTENU.testEchoue,
}

const MESSAGES_PAR_CODE: Readonly<Record<string, string>> = {
  REQUETE_INVALIDE: MESSAGES_CONTENU.valeursInvalides,
  QUESTION_INTROUVABLE: MESSAGES_CONTENU.questionIntrouvable,
  QUIZ_EN_SEANCE: MESSAGES_CONTENU.quizEnSeance,
  MOTIF_INVALIDE: MESSAGES_CONTENU.motifInvalide,
  IMAGE_INTROUVABLE: MESSAGES_CONTENU.imageIntrouvable,
  IMAGE_DEJA_RATTACHEE: MESSAGES_CONTENU.imageDejaRattachee,
  IMAGE_TROP_VOLUMINEUSE: MESSAGES_CONTENU.imageTropVolumineuse,
  IMAGE_TYPE_INVALIDE: MESSAGES_CONTENU.imageTypeInvalide,
  IMAGE_ILLISIBLE: MESSAGES_CONTENU.imageIllisible,
  DUREE_INVALIDE: MESSAGES_CONTENU.dureeHorsBornes,
}

function messageDe(erreur: ErreurHttp, operation: OperationContenu): string {
  if (erreur.code === 'CONTENU_INVALIDE') return erreur.error ?? MESSAGES_CONTENU.valeursInvalides
  // Un même code, deux messages du dossier : le champ fautif (`champs`) dit lequel.
  if (erreur.code === 'BAREME_INVALIDE') {
    return erreur.champs?.pointsPartiels === undefined ? MESSAGES_CONTENU.pointsMaxHorsBornes : MESSAGES_CONTENU.pasDePointsPartiels
  }
  if (erreur.code !== undefined && erreur.code in MESSAGES_PAR_CODE) return MESSAGES_PAR_CODE[erreur.code]
  if (erreur.statut === 403) return MESSAGES_CONTENU.actionNonAutorisee
  if (erreur.statut === 400) {
    // Corps illisible : « Certaines valeurs sont invalides. » pour le contenu (dossier), « La requête est mal formée. »
    // pour le fichier absent (docs/API.md du back).
    return operation === 'TELEVERSER' ? MESSAGES_CONTENU.requeteMalFormee : MESSAGES_CONTENU.valeursInvalides
  }
  return MESSAGE_PAR_DEFAUT[operation]
}

/**
 * Décide quoi faire d'un échec : 401 → écran de connexion ; sinon un message. Une panne réseau (pas de réponse du
 * serveur, ou réponse mal formée) reçoit le message d'échec de l'opération, sans `request_id`.
 */
export function lireErreurContenu(erreur: unknown, operation: OperationContenu): DecisionErreurContenu {
  if (!(erreur instanceof ErreurHttp)) {
    return {
      decision: 'AFFICHER',
      erreur: { message: MESSAGE_PAR_DEFAUT[operation], requestId: null, action: 'AUCUNE', champs: undefined },
    }
  }
  if (erreur.statut === 401) return { decision: 'CONNEXION' }
  return {
    decision: 'AFFICHER',
    erreur: {
      message: messageDe(erreur, operation),
      requestId: erreur.request_id,
      action: erreur.code === 'QUESTION_INTROUVABLE' ? 'RECHARGER' : 'AUCUNE',
      champs: erreur.champs,
    },
  }
}

export interface ErreursParLigne {
  /** Message à afficher sous la ligne, par identifiant local de ligne. */
  parLigne: Record<number, string>
  /** Messages qui ne se rapportent à aucune ligne (énoncé, liste entière). */
  generales: string[]
}

const CHAMP_DE_LISTE = /^(propositions|paires|motifs)\[(\d+)\]/

/**
 * Répartit les `champs` d'un `422` : l'index du back (`propositions[3].libelle`) est celui de la liste envoyée, dont les
 * lignes vides ont été retirées ; `lignes` donne l'identifiant local de chaque ligne envoyée.
 */
export function repartirChamps(champs: Record<string, string> | undefined, lignes: LignesEnvoyees): ErreursParLigne {
  const resultat: ErreursParLigne = { parLigne: {}, generales: [] }
  for (const [champ, message] of Object.entries(champs ?? {})) {
    const trouve = CHAMP_DE_LISTE.exec(champ)
    const idLigne = trouve === null ? undefined : lignes[trouve[1] as keyof LignesEnvoyees][Number(trouve[2])]
    if (idLigne === undefined) {
      if (!resultat.generales.includes(message)) resultat.generales.push(message)
    } else if (!(idLigne in resultat.parLigne)) {
      resultat.parLigne[idLigne] = message
    }
  }
  return resultat
}
