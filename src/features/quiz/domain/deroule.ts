// Déroulé d'un quiz tel qu'il est enregistré (UC14, PUT / GET /api/quiz/{idQuiz}/deroule).
// Les réglages (éléments 14, 15 et 17) valent pour tout le quiz ; les écrans intermédiaires (élément 16) sont
// propres à chaque question. Les règles reprennent celles du back (bornes « à valider avec le client ») : le back
// fait foi, la vérification locale évite seulement un aller-retour.

import { DEROULE_PAR_DEFAUT, DELAI_ECRAN_MAX_SEC } from './questionEditee.ts'
import type { DerouleQuiz, EcranIntermediaireEdite } from './questionEditee.ts'

export const DELAI_PASSAGE_MIN_SEC = 3
export const DELAI_PASSAGE_MAX_SEC = 60
/** En passage automatique, le dernier écran de chaque question reste visible au moins 3 s. */
export const MARGE_PASSAGE_SEC = 3
export const NB_LIGNES_MIN = 3
export const NB_LIGNES_MAX = 10

/** Réglages du quiz et écrans de chaque question connue (clé : `idQuestion`). */
export interface DerouleEdite extends Omit<DerouleQuiz, 'ecrans'> {
  ecransParQuestion: Record<number, EcranIntermediaireEdite[]>
}

/** Clés des erreurs de champ : `delaiPassageAutoSec`, ou `ecrans.<idQuestion>`. */
export const CHAMP_DELAI_PASSAGE = 'delaiPassageAutoSec'
export const champEcrans = (idQuestion: number) => `ecrans.${idQuestion}`

// Messages du back (dossier UC14), repris pour la vérification locale.
export const MESSAGES_DEROULE = {
  delaiPassage: 'Le délai de passage va de 3 à 60 s.',
  ecrans: 'Écrans intermédiaires invalides : vérifiez l\'ordre et les délais.',
  // TODO(UC14): texte de DEROULE_INCOHERENT absent du dossier (provisoire).
  incoherent: 'En passage automatique, le délai doit dépasser d\'au moins 3 s le dernier écran.',
}

export const DEROULE_EDITE_PAR_DEFAUT: DerouleEdite = {
  note: DEROULE_PAR_DEFAUT.note,
  coursSurTelephones: DEROULE_PAR_DEFAUT.coursSurTelephones,
  passage: DEROULE_PAR_DEFAUT.passage,
  delaiPassageAutoSec: DEROULE_PAR_DEFAUT.delaiPassageAutoSec,
  ecransParQuestion: {},
}

/** Déroulé vu depuis une question ; écrans par défaut si la question n'en a pas encore (ou `idQuestion` null). */
export function derouleDeQuestion(deroule: DerouleEdite, idQuestion: number | null): DerouleQuiz {
  const { ecransParQuestion, ...reglages } = deroule
  const ecrans = idQuestion === null ? undefined : ecransParQuestion[idQuestion]
  return { ...reglages, ecrans: ecrans ?? DEROULE_PAR_DEFAUT.ecrans }
}

/** Reporte une modification faite depuis une question : réglages du quiz, et écrans si la question est connue. */
export function avecDerouleDeQuestion(deroule: DerouleEdite, idQuestion: number | null, modifie: DerouleQuiz): DerouleEdite {
  const { ecrans, ...reglages } = modifie
  return {
    ...reglages,
    ecransParQuestion: idQuestion === null
      ? deroule.ecransParQuestion
      : { ...deroule.ecransParQuestion, [idQuestion]: ecrans },
  }
}

function ecransValides(ecrans: EcranIntermediaireEdite[]): boolean {
  const actifs = ecrans.filter((e) => e.actif)
  if (new Set(actifs.map((e) => e.type)).size !== actifs.length) return false
  return actifs.every((e, i) => {
    if (!Number.isInteger(e.delaiSec) || e.delaiSec < 0 || e.delaiSec > DELAI_ECRAN_MAX_SEC) return false
    if (i > 0 && e.delaiSec < actifs[i - 1].delaiSec) return false
    const nbLignes = e.parametres?.nbLignes
    return nbLignes === undefined || (Number.isInteger(nbLignes) && nbLignes >= NB_LIGNES_MIN && nbLignes <= NB_LIGNES_MAX)
  })
}

/** Délai du dernier écran actif ; `null` sans écran. */
function dernierDelai(ecrans: EcranIntermediaireEdite[]): number | null {
  return ecrans.filter((e) => e.actif).at(-1)?.delaiSec ?? null
}

/** Erreurs de champ du déroulé (vide : envoi possible). */
export function verifierDeroule(deroule: DerouleEdite): Record<string, string> {
  const erreurs: Record<string, string> = {}
  const auto = deroule.passage === 'AUTO'
  const delai = deroule.delaiPassageAutoSec
  if (auto && (!Number.isInteger(delai) || delai < DELAI_PASSAGE_MIN_SEC || delai > DELAI_PASSAGE_MAX_SEC)) {
    erreurs[CHAMP_DELAI_PASSAGE] = MESSAGES_DEROULE.delaiPassage
  }
  for (const [cle, ecrans] of Object.entries(deroule.ecransParQuestion)) {
    if (!ecransValides(ecrans)) erreurs[champEcrans(Number(cle))] = MESSAGES_DEROULE.ecrans
  }
  if (auto && erreurs[CHAMP_DELAI_PASSAGE] === undefined) {
    // Questions sans écrans enregistrés : écrans par défaut, vérifiés aussi par le back (questions déjà enregistrées).
    const tous = [DEROULE_PAR_DEFAUT.ecrans, ...Object.values(deroule.ecransParQuestion)]
    const plusLong = Math.max(...tous.map((e) => dernierDelai(e) ?? 0))
    if (delai < plusLong + MARGE_PASSAGE_SEC) erreurs[CHAMP_DELAI_PASSAGE] = MESSAGES_DEROULE.incoherent
  }
  return erreurs
}

/** Questions dans l'ordre d'envoi (`ecransParQuestion[i]` du contrat) : identifiants croissants. */
export function questionsDansLOrdre(deroule: DerouleEdite): number[] {
  return Object.keys(deroule.ecransParQuestion).map(Number).sort((a, b) => a - b)
}

/**
 * Convertit les `champs` d'un 422 du back en erreurs de champ de l'éditeur :
 * `delaiPassageAutoSec` tel quel, `ecransParQuestion[i]…` vers `ecrans.<idQuestion>`. Les autres sont ignorés.
 */
export function erreursDuBack(deroule: DerouleEdite, champs: Record<string, string> | undefined): Record<string, string> {
  const erreurs: Record<string, string> = {}
  if (champs === undefined) return erreurs
  const ordre = questionsDansLOrdre(deroule)
  for (const [chemin, message] of Object.entries(champs)) {
    if (chemin === CHAMP_DELAI_PASSAGE) erreurs[CHAMP_DELAI_PASSAGE] = message
    const index = /^ecransParQuestion\[(\d+)\]/.exec(chemin)?.[1]
    const idQuestion = index === undefined ? undefined : ordre[Number(index)]
    if (idQuestion !== undefined) erreurs[champEcrans(idQuestion)] ??= message
  }
  return erreurs
}
