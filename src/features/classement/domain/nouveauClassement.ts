// Création d'un classement (UC10, dossier de conception et docs/API.md du back, §3.6).
// Le back fait foi ; ces règles servent seulement à désactiver « Enregistrer » et à éviter un aller-retour.

export const NOM_MAX = 150
/** Limite du back (`400 REQUETE_INVALIDE` au-delà). */
export const QUIZ_MAX = 200

export type TypeClassement = 'SIMPLE' | 'CUMULE'

/** Classement de la liste de E4 (`GET /api/classements`). */
export interface ClassementListe {
  idClassement: number
  nom: string
  nbQuiz: number
  nbCours: number
}

/** Quiz proposé au choix, avec son cours (cases regroupées par cours). */
export interface QuizChoisissable {
  idQuiz: number
  titre: string
  /** Quiz archivé : toujours reliable, son historique compte (QUIZZARD-168). */
  archive: boolean
  /** Personnes distinctes des séances closes du quiz (maquette E4) ; absent si le back ne l'a pas donné. */
  nombreParticipants?: number
}

export interface CoursAvecQuiz {
  idCours: number
  titre: string
  /** Cours archivé ; ses quiz restent reliables. */
  archive: boolean
  quiz: QuizChoisissable[]
}

/** Réponse 201 de `POST /api/classements` (type déduit de `cumule`). */
export interface ClassementCree extends ClassementListe {
  type: TypeClassement
}

/** Simple avec un quiz, cumulé avec plusieurs : le type se déduit du nombre de quiz reliés. */
export function typeSelonNombre(nbQuiz: number): TypeClassement {
  return nbQuiz > 1 ? 'CUMULE' : 'SIMPLE'
}

/** Nom envoyé : espaces de début et de fin retirés, comme le fait le back avant de vérifier l'unicité. */
export const nomNettoye = (nom: string) => nom.trim()

/** « Enregistrer » est actif quand le nom est rempli (150 caractères au plus) et qu'au moins un quiz est coché. */
export function creationPossible(nom: string, coches: readonly number[]): boolean {
  const n = nomNettoye(nom)
  return n.length > 0 && n.length <= NOM_MAX && coches.length > 0 && coches.length <= QUIZ_MAX
}

/** Nombre de cours touchés par les quiz cochés. */
export function nombreDeCours(cours: readonly CoursAvecQuiz[], coches: readonly number[]): number {
  return cours.filter((c) => c.quiz.some((q) => coches.includes(q.idQuiz))).length
}

/** Ajoute le classement créé à la liste, triée par nom comme celle du back. */
export function ajouterALaListe(liste: readonly ClassementListe[], cree: ClassementListe): ClassementListe[] {
  return [...liste.filter((c) => c.idClassement !== cree.idClassement), cree]
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

// Messages du dossier UC10 (« Cas d'erreur »).
export const MESSAGES_CREATION = {
  requeteInvalide: 'Certaines valeurs sont invalides.',
  nomInvalide: 'Le nom est obligatoire (150 caractères au plus).',
  sansQuiz: 'Cochez au moins un quiz.',
  quizIntrouvable: 'Un des quiz choisis n\'existe plus : rechargez la page.',
  nomDejaUtilise: 'Vous avez déjà un classement de ce nom.',
  echec: 'La création a échoué, réessayez.',
  nonAutorise: 'Action non autorisée.',
  // TODO(UC10): texte absent du dossier (provisoire).
  pasDeReponse: 'Le serveur ne répond pas : réessayez.',
}

export interface ErreurCreation {
  /** 401 : retour à l'écran de connexion. */
  sessionExpiree: boolean
  message: string
  /** Messages par champ du formulaire (`nom`, `idQuiz`). */
  champs: Record<string, string>
  requestId: string | null
}

/**
 * Erreur de `POST /api/classements` → message affiché. `erreur` vaut `null` quand le serveur n'a pas répondu.
 * Le message vient du dossier (le nom du classement n'y figure jamais) ; le 409 est rattaché au champ « nom ».
 */
export function lireErreurCreation(
  erreur: { statut: number, code?: string, champs?: Record<string, string>, request_id: string | null } | null,
): ErreurCreation {
  const base = { sessionExpiree: false, champs: {}, requestId: erreur?.request_id ?? null }
  if (erreur === null) return { ...base, message: MESSAGES_CREATION.pasDeReponse }
  switch (erreur.statut) {
    case 401:
      return { ...base, sessionExpiree: true, message: '' }
    case 403:
      return { ...base, message: MESSAGES_CREATION.nonAutorise }
    case 422:
      if (erreur.code === 'NOM_CLASSEMENT_INVALIDE') {
        return { ...base, message: MESSAGES_CREATION.nomInvalide, champs: { nom: MESSAGES_CREATION.nomInvalide } }
      }
      if (erreur.code === 'CLASSEMENT_SANS_QUIZ') {
        return { ...base, message: MESSAGES_CREATION.sansQuiz, champs: { idQuiz: MESSAGES_CREATION.sansQuiz } }
      }
      return { ...base, message: MESSAGES_CREATION.requeteInvalide, champs: erreur.champs ?? {} }
    case 400:
      return { ...base, message: MESSAGES_CREATION.requeteInvalide, champs: erreur.champs ?? {} }
    case 404:
      return { ...base, message: MESSAGES_CREATION.quizIntrouvable }
    case 409:
      return { ...base, message: MESSAGES_CREATION.nomDejaUtilise, champs: { nom: MESSAGES_CREATION.nomDejaUtilise } }
    default:
      return { ...base, message: MESSAGES_CREATION.echec }
  }
}
