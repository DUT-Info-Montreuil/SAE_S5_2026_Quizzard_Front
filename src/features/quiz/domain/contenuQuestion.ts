// Contenu d'une question en cours d'édition dans E3 (éléments 5, 6, 7, 13 et 18 ; UC4 « Choisir le type de question »).
// Domaine pur : aucun import de React ni du réseau. Règles du dossier de conception (fiche docs/uc/UC4) :
//   - énoncé : 1 000 caractères au plus ; obligatoire pour que la question soit complète, vide accepté en brouillon ;
//   - QCM : 0 à 10 propositions de 1 à 500 caractères ; complète avec 2 propositions dont 1 bonne ;
//   - points à relier : 0 à 10 paires, éléments de 1 à 300 caractères ; complète avec 2 paires ;
//   - réponse libre : 0 à 20 motifs de 1 à 500 caractères, mode simple ou expression régulière ; complète avec 1 motif.
// Les bornes du back sont reprises ici pour éviter un envoi inutile ; le serveur fait foi.

export type TypeQuestion = 'QCM' | 'POINTS_A_RELIER' | 'REPONSE_LIBRE'
export type ModeMotif = 'SIMPLE' | 'REGEX'

export interface PropositionEditee {
  id: number
  libelle: string
  correcte: boolean
}

export interface PaireEditee {
  id: number
  gauche: string
  droite: string
}

export interface MotifEdite {
  id: number
  motif: string
  mode: ModeMotif
}

/** Image rattachée à la question : téléversée (`POST /api/images`) ou lue sur le serveur. */
export interface ImageQuestion {
  idImage: number
  largeur: number
  hauteur: number
}

/** Ce que l'enseignant édite : un brouillon, avec des lignes vides possibles. Les identifiants `id` sont locaux. */
export interface ContenuEdite {
  type: TypeQuestion
  enonce: string
  propositions: PropositionEditee[]
  paires: PaireEditee[]
  motifs: MotifEdite[]
  image: ImageQuestion | null
}

/** Quatre couleurs et lettres de réponse (charte §1) : « + Proposition » s'arrête à quatre (question Q1 du plan UC4). */
export const PROPOSITIONS_MAX = 4
export const PROPOSITIONS_MIN = 2
export const PAIRES_MIN = 2
export const PAIRES_MAX = 10
export const MOTIFS_MIN = 1
export const MOTIFS_MAX = 20

export const ENONCE_MAX = 1000
export const LIBELLE_MAX = 500
export const ELEMENT_PAIRE_MAX = 300
export const MOTIF_MAX = 500
export const EXEMPLE_MAX = 1000

let prochainId = 1_000
export const nouvelId = () => prochainId++

const ligneProposition = (): PropositionEditee => ({ id: nouvelId(), libelle: '', correcte: false })
const lignePaire = (): PaireEditee => ({ id: nouvelId(), gauche: '', droite: '' })
const ligneMotif = (): MotifEdite => ({ id: nouvelId(), motif: '', mode: 'SIMPLE' })

/** Complète les listes avec des lignes vides jusqu'au nombre minimal affiché (elles ne sont jamais envoyées). */
function completerLignes(c: ContenuEdite): ContenuEdite {
  return {
    ...c,
    propositions: remplir(c.propositions, PROPOSITIONS_MIN, ligneProposition),
    paires: remplir(c.paires, PAIRES_MIN, lignePaire),
    motifs: remplir(c.motifs, MOTIFS_MIN, ligneMotif),
  }
}

function remplir<T>(liste: T[], minimum: number, creer: () => T): T[] {
  const lignes = [...liste]
  while (lignes.length < minimum) lignes.push(creer())
  return lignes
}

export function contenuVide(type: TypeQuestion = 'QCM'): ContenuEdite {
  return completerLignes({ type, enonce: '', propositions: [], paires: [], motifs: [], image: null })
}

/** Contenu lu sur le serveur : identifiants locaux, lignes vides ajoutées pour l'affichage. */
export interface ContenuServeur {
  type: TypeQuestion
  enonce: string
  propositions: { libelle: string, estCorrecte: boolean }[]
  paires: { elementGauche: string, elementDroit: string }[]
  motifs: { motif: string, modeMotif: ModeMotif }[]
  image: ImageQuestion | null
}

export function contenuDepuisServeur(s: ContenuServeur): ContenuEdite {
  return completerLignes({
    type: s.type,
    enonce: s.enonce,
    propositions: s.propositions.map((p) => ({ id: nouvelId(), libelle: p.libelle, correcte: p.estCorrecte })),
    paires: s.paires.map((p) => ({ id: nouvelId(), gauche: p.elementGauche, droite: p.elementDroit })),
    motifs: s.motifs.map((m) => ({ id: nouvelId(), motif: m.motif, mode: m.modeMotif })),
    image: s.image,
  })
}

// ---- Actions de l'éditeur (éléments 5, 6, 7, 13 et 18)

export type ActionContenu =
  | { type: 'TYPE', valeur: TypeQuestion }
  | { type: 'ENONCE', valeur: string }
  | { type: 'PROPOSITION', id: number, libelle: string }
  | { type: 'BASCULER_CORRECTE', id: number }
  | { type: 'AJOUTER_PROPOSITION' }
  | { type: 'RETIRER_PROPOSITION', id: number }
  | { type: 'PAIRE', id: number, cote: 'gauche' | 'droite', valeur: string }
  | { type: 'AJOUTER_PAIRE' }
  | { type: 'RETIRER_PAIRE', id: number }
  | { type: 'MOTIF', id: number, valeur: string }
  | { type: 'MODE_MOTIF', id: number, mode: ModeMotif }
  | { type: 'AJOUTER_MOTIF' }
  | { type: 'RETIRER_MOTIF', id: number }
  | { type: 'IMAGE', valeur: ImageQuestion | null }

export function reduireContenu<T extends ContenuEdite>(c: T, action: ActionContenu): T {
  switch (action.type) {
    case 'TYPE':
      // Changer de type supprime le contenu de l'ancien type ; l'énoncé et l'image sont conservés (dossier UC4).
      return action.valeur === c.type ? c : { ...c, ...contenuVide(action.valeur), enonce: c.enonce, image: c.image }
    case 'ENONCE':
      return { ...c, enonce: action.valeur }
    case 'PROPOSITION':
      return { ...c, propositions: c.propositions.map((p) => p.id === action.id ? { ...p, libelle: action.libelle } : p) }
    case 'BASCULER_CORRECTE':
      return { ...c, propositions: c.propositions.map((p) => p.id === action.id ? { ...p, correcte: !p.correcte } : p) }
    case 'AJOUTER_PROPOSITION':
      if (c.propositions.length >= PROPOSITIONS_MAX) return c
      return { ...c, propositions: [...c.propositions, ligneProposition()] }
    case 'RETIRER_PROPOSITION':
      if (c.propositions.length <= PROPOSITIONS_MIN) return c
      return { ...c, propositions: c.propositions.filter((p) => p.id !== action.id) }
    case 'PAIRE':
      return { ...c, paires: c.paires.map((p) => p.id === action.id ? { ...p, [action.cote]: action.valeur } : p) }
    case 'AJOUTER_PAIRE':
      if (c.paires.length >= PAIRES_MAX) return c
      return { ...c, paires: [...c.paires, lignePaire()] }
    case 'RETIRER_PAIRE':
      if (c.paires.length <= PAIRES_MIN) return c
      return { ...c, paires: c.paires.filter((p) => p.id !== action.id) }
    case 'MOTIF':
      return { ...c, motifs: c.motifs.map((m) => m.id === action.id ? { ...m, motif: action.valeur } : m) }
    case 'MODE_MOTIF':
      return { ...c, motifs: c.motifs.map((m) => m.id === action.id ? { ...m, mode: action.mode } : m) }
    case 'AJOUTER_MOTIF':
      if (c.motifs.length >= MOTIFS_MAX) return c
      return { ...c, motifs: [...c.motifs, ligneMotif()] }
    case 'RETIRER_MOTIF':
      if (c.motifs.length <= MOTIFS_MIN) return c
      return { ...c, motifs: c.motifs.filter((m) => m.id !== action.id) }
    case 'IMAGE':
      return { ...c, image: action.valeur }
  }
}

// ---- Contenu envoyé (PUT /api/questions/{idQuestion}/contenu)

const rempli = (texte: string) => texte.trim() !== ''

/** Corps du `PUT` : seule la liste du type est présente ; textes rognés, lignes entièrement vides retirées. */
export interface CorpsContenu {
  type: TypeQuestion
  enonce: string
  propositions?: { libelle: string, estCorrecte: boolean }[]
  paires?: { elementGauche: string, elementDroit: string }[]
  motifs?: { motif: string, modeMotif: ModeMotif }[]
  /** `null` retire l'image. */
  idImage: number | null
}

/** Identifiants des lignes envoyées, dans l'ordre : l'index d'une erreur `champs` du back est un index de cette liste. */
export interface LignesEnvoyees {
  propositions: number[]
  paires: number[]
  motifs: number[]
}

export function preparerEnvoi(c: ContenuEdite): { corps: CorpsContenu, lignes: LignesEnvoyees } {
  const lignes: LignesEnvoyees = { propositions: [], paires: [], motifs: [] }
  const corps: CorpsContenu = { type: c.type, enonce: c.enonce.trim(), idImage: c.image?.idImage ?? null }
  switch (c.type) {
    case 'QCM': {
      const gardees = c.propositions.filter((p) => rempli(p.libelle))
      lignes.propositions = gardees.map((p) => p.id)
      corps.propositions = gardees.map((p) => ({ libelle: p.libelle.trim(), estCorrecte: p.correcte }))
      break
    }
    case 'POINTS_A_RELIER': {
      // Une paire à moitié remplie est envoyée : le serveur la refuse et la désigne (`champs`).
      const gardees = c.paires.filter((p) => rempli(p.gauche) || rempli(p.droite))
      lignes.paires = gardees.map((p) => p.id)
      corps.paires = gardees.map((p) => ({ elementGauche: p.gauche.trim(), elementDroit: p.droite.trim() }))
      break
    }
    case 'REPONSE_LIBRE': {
      const gardes = c.motifs.filter((m) => rempli(m.motif))
      lignes.motifs = gardes.map((m) => m.id)
      corps.motifs = gardes.map((m) => ({ motif: m.motif.trim(), modeMotif: m.mode }))
      break
    }
  }
  return { corps, lignes }
}

/** Vrai si le brouillon envoyé différerait du contenu enregistré (lignes vides et espaces autour ignorés). */
export function contenuModifie(courant: ContenuEdite, enregistre: ContenuEdite): boolean {
  return JSON.stringify(preparerEnvoi(courant).corps) !== JSON.stringify(preparerEnvoi(enregistre).corps)
}

/** Vrai si un changement de type effacerait des réponses déjà saisies (confirmation demandée, dossier UC4). */
export function reponsesSaisies(c: ContenuEdite): boolean {
  const { corps } = preparerEnvoi(c)
  return (corps.propositions?.length ?? 0) + (corps.paires?.length ?? 0) + (corps.motifs?.length ?? 0) > 0
}

// ---- Complétude

export const MANQUE_ENONCE = 'Saisissez l\'énoncé de la question.'
export const MANQUE_PROPOSITIONS = 'Ajoutez au moins 2 propositions.'
export const MANQUE_BONNE_REPONSE = 'Cochez au moins une bonne réponse.'
export const MANQUE_PAIRES = 'Ajoutez au moins 2 paires.'
export const MANQUE_MOTIF = 'Ajoutez au moins un motif de réponse.'

export interface Completude {
  complete: boolean
  /** Phrases du back (`Completude`) : ce qui manque, dans le même ordre. */
  manques: string[]
}

/**
 * Complétude d'une saisie non enregistrée : mêmes règles et mêmes phrases que le back (`ContenuQuestion.completude`),
 * qui fait foi pour le contenu enregistré (`complete` et `manques` de sa réponse).
 */
export function completude(c: ContenuEdite): Completude {
  const { corps } = preparerEnvoi(c)
  const manques: string[] = []
  if (corps.enonce === '') manques.push(MANQUE_ENONCE)
  switch (c.type) {
    case 'QCM':
      if ((corps.propositions?.length ?? 0) < PROPOSITIONS_MIN) manques.push(MANQUE_PROPOSITIONS)
      if (!corps.propositions?.some((p) => p.estCorrecte)) manques.push(MANQUE_BONNE_REPONSE)
      break
    case 'POINTS_A_RELIER':
      if ((corps.paires?.length ?? 0) < PAIRES_MIN) manques.push(MANQUE_PAIRES)
      break
    case 'REPONSE_LIBRE':
      if ((corps.motifs?.length ?? 0) < MOTIFS_MIN) manques.push(MANQUE_MOTIF)
      break
  }
  return { complete: manques.length === 0, manques }
}

// ---- Réponses du serveur (déjà converties et vérifiées par la couche api)

/** Contenu lu ou enregistré (`GET` et `PUT /api/questions/{idQuestion}/contenu`). */
export interface ContenuEnregistre {
  idQuestion: number
  /** Ancienne question, verrouillée, remplacée par la copie `idQuestion` ; `null` si modifiée sur place. */
  idQuestionRemplacee: number | null
  /** Question déjà jouée : une modification créera une nouvelle version. */
  verrouillee: boolean
  contenu: ContenuEdite
  /** Calcul du back : fait foi pour le contenu enregistré. */
  complete: boolean
  /** Phrases à afficher telles quelles. */
  manques: string[]
  pointsPartielsDesactives: boolean
}

/** Image téléversée (`POST /api/images`), orpheline jusqu'à l'enregistrement du contenu. */
export interface ImageTeleversee extends ImageQuestion {
  typeMime: string
  tailleOctets: number
}
