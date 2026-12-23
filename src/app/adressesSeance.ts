// Adresses des écrans projetés E5, E6 et E13. Une séance présentée avec le cours (QUIZZARD-181) garde dans l'adresse de E5
// et de E6 le cours et l'étape d'où l'on vient (`?cours=4&etape=3`) : le retour survit à un rechargement et à une
// reconnexion, contrairement à l'état de navigation.
import { identifiantValide } from './identifiantRoute.ts'

/** Étape de E13 (à partir de 1) d'où E5 ou E6 a été ouvert. */
export interface OrigineCours {
  idCours: number
  etape: number
}

export const routeEditeur = (idCours: number) => `/cours/${idCours}/editeur`

/** E13 ; sans `etape`, l'écran choisit la page (première, ou celle qui suit la dernière question posée). */
export const routePresentation = (idCours: number, idSession: number, etape?: number) =>
  `/cours/${idCours}/presentation/${idSession}${etape === undefined ? '' : `?etape=${etape}`}`

const parametres = (origine: OrigineCours | null) =>
  origine === null ? '' : `?cours=${origine.idCours}&etape=${origine.etape}`

export const routeSeance = (idSession: number, origine: OrigineCours | null = null) =>
  `/seances/${idSession}${parametres(origine)}`

/** E6 ; `depuisQuestion` : ouvert depuis E5, il y revient au lieu de passer à la page suivante du cours. */
export const routeClassement = (idSession: number, origine: OrigineCours | null = null, depuisQuestion = false) =>
  `/seances/${idSession}/classement${parametres(origine)}${origine !== null && depuisQuestion ? '&depuis=question' : ''}`

/** Origine lue dans l'adresse ; `null` si elle est absente ou illisible (E5 et E6 sans le cours). */
export function lireOrigineCours(recherche: URLSearchParams): OrigineCours | null {
  const idCours = identifiantValide(recherche.get('cours'))
  const etape = identifiantValide(recherche.get('etape'))
  return idCours === null || etape === null ? null : { idCours, etape }
}

/** Vrai pour un écran projeté : on y arrive depuis l'éditeur après avoir déjà confirmé le départ (QUIZZARD-149). */
export const estEcranProjete = (chemin: string) =>
  chemin.startsWith('/seances/') || /^\/cours\/\d+\/presentation\//.test(chemin)
