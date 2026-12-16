// Conversion des réponses du back en types du domaine `quiz` (plan UC4, D1 et B2). Seul fichier qui lit leur forme :
// une fonction par route. Chaque réponse est vérifiée champ par champ ; mal formée, elle donne `null`. Seuls les champs
// utiles sont lus. Aucune règle métier ici : complétude, lignes à envoyer et erreurs sont dans quiz/domain.

import { contenuDepuisServeur } from '../domain/contenuQuestion.ts'
import type {
  ContenuEnregistre, ContenuServeur, ImageQuestion, ImageTeleversee, ModeMotif, TypeQuestion,
} from '../domain/contenuQuestion.ts'

type Objet = Record<string, unknown>

function estObjet(valeur: unknown): valeur is Objet {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
}

const estEntier = (valeur: unknown): valeur is number => Number.isInteger(valeur)
const estTexte = (valeur: unknown): valeur is string => typeof valeur === 'string'

function estListe<T>(valeur: unknown, lireElement: (element: unknown) => T | null): T[] | null {
  if (!Array.isArray(valeur)) return null
  const elements = valeur.map(lireElement)
  return elements.every((e) => e !== null) ? (elements as T[]) : null
}

const TYPES: readonly TypeQuestion[] = ['QCM', 'POINTS_A_RELIER', 'REPONSE_LIBRE']
const MODES: readonly ModeMotif[] = ['SIMPLE', 'REGEX']

/**
 * Image facultative d'une réponse (QUIZZARD-147) : absente ou `null` → `null` ; présente mais mal formée →
 * `undefined`, qui rend la réponse mal formée (comme l'image de la question).
 */
function lireImageFacultative(valeur: unknown): ImageQuestion | null | undefined {
  if (valeur === undefined || valeur === null) return null
  return lireImage(valeur) ?? undefined
}

function lireProposition(valeur: unknown) {
  if (!estObjet(valeur)) return null
  const { libelle, estCorrecte, rang } = valeur
  const image = lireImageFacultative(valeur.image)
  if (!estTexte(libelle) || typeof estCorrecte !== 'boolean' || !estEntier(rang) || image === undefined) return null
  return { libelle, estCorrecte, rang, image }
}

function lirePaire(valeur: unknown) {
  if (!estObjet(valeur)) return null
  const { elementGauche, elementDroit } = valeur
  const imageGauche = lireImageFacultative(valeur.imageGauche)
  const imageDroite = lireImageFacultative(valeur.imageDroite)
  if (!estTexte(elementGauche) || !estTexte(elementDroit) || imageGauche === undefined || imageDroite === undefined) return null
  return { elementGauche, elementDroit, imageGauche, imageDroite }
}

function lireMotif(valeur: unknown) {
  if (!estObjet(valeur)) return null
  const { motif, modeMotif } = valeur
  return estTexte(motif) && MODES.includes(modeMotif as ModeMotif) ? { motif, modeMotif: modeMotif as ModeMotif } : null
}

function lireImage(valeur: unknown): ImageQuestion | null {
  if (!estObjet(valeur)) return null
  const { idImage, largeur, hauteur } = valeur
  return estEntier(idImage) && estEntier(largeur) && estEntier(hauteur) ? { idImage, largeur, hauteur } : null
}

/**
 * `GET` et `PUT /api/questions/{idQuestion}/contenu` : `{idQuestion, idQuestionRemplacee, type, enonce, verrouillee,
 * propositions, paires, motifs, image, complete, manques, pointsPartielsDesactives}` ; `null` si mal formé. Les
 * propositions sont rangées par `rang`. Images des réponses (QUIZZARD-147) : `propositions[i].image`,
 * `paires[i].imageGauche` et `paires[i].imageDroite`, `{idImage, url, largeur, hauteur}` ou `null` (`url` non lue :
 * l'aperçu passe par `GET /api/images/{idImage}`).
 */
export function convertirContenuQuestion(valeur: unknown): ContenuEnregistre | null {
  if (!estObjet(valeur)) return null
  const { idQuestion, idQuestionRemplacee, type, enonce, verrouillee, complete, pointsPartielsDesactives } = valeur
  if (!estEntier(idQuestion) || !TYPES.includes(type as TypeQuestion) || !estTexte(enonce)) return null
  if (idQuestionRemplacee !== null && !estEntier(idQuestionRemplacee)) return null
  if (typeof verrouillee !== 'boolean' || typeof complete !== 'boolean') return null
  if (typeof pointsPartielsDesactives !== 'boolean') return null

  const propositions = estListe(valeur.propositions, lireProposition)
  const paires = estListe(valeur.paires, lirePaire)
  const motifs = estListe(valeur.motifs, lireMotif)
  const manques = estListe(valeur.manques, (m) => estTexte(m) ? m : null)
  if (propositions === null || paires === null || motifs === null || manques === null) return null
  // Une image absente est `null` ; une image présente mais mal formée rend toute la réponse mal formée.
  const image = valeur.image === null ? null : lireImage(valeur.image)
  if (valeur.image !== null && image === null) return null

  const contenuServeur: ContenuServeur = {
    type: type as TypeQuestion,
    enonce,
    propositions: [...propositions].sort((a, b) => a.rang - b.rang),
    paires,
    motifs,
    image,
  }
  return {
    idQuestion,
    idQuestionRemplacee,
    verrouillee,
    contenu: contenuDepuisServeur(contenuServeur),
    complete,
    manques,
    pointsPartielsDesactives,
  }
}

/** `POST /api/images` : `{idImage, typeMime, tailleOctets, largeur, hauteur, url}` ; `null` si mal formé. */
export function convertirImageTeleversee(valeur: unknown): ImageTeleversee | null {
  if (!estObjet(valeur)) return null
  const image = lireImage(valeur)
  const { typeMime, tailleOctets } = valeur
  if (image === null || !estTexte(typeMime) || !estEntier(tailleOctets)) return null
  return { ...image, typeMime, tailleOctets }
}

/** `POST /api/motifs/test` : `{correspond}` ; `null` si mal formé. */
export function convertirResultatTest(valeur: unknown): boolean | null {
  return estObjet(valeur) && typeof valeur.correspond === 'boolean' ? valeur.correspond : null
}
