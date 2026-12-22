// Déroulé d'un quiz (UC14) : GET et PUT /api/quiz/{idQuiz}/deroule, avec CSRF pour le PUT (clientHttp).
// Contrat (dossier UC14) :
//   corps   {estNote, passageAutomatique, delaiPassageAutoSec (null en manuel), affichageCours,
//            ecransParQuestion: [{idQuestion, ecrans: [{typeEcran, rang, delaiApresClotureSec, parametres}]}]}
//   réponse DerouleResponse : mêmes champs, avec idQuiz, modeModifie et modifiable.
// Les réponses sont vérifiées ici : le domaine ne voit jamais de DTO brut.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { DerouleEdite } from '../domain/deroule.ts'
import { questionsDansLOrdre } from '../domain/deroule.ts'
import { DEROULE_PAR_DEFAUT } from '../domain/questionEditee.ts'
import type { EcranIntermediaireEdite, ParametresEcran, TypeEcranIntermediaire } from '../domain/questionEditee.ts'

export type AffichageCours = 'PROJETE_SEUL' | 'AUSSI_ETUDIANTS'

export interface EcranContrat {
  typeEcran: TypeEcranIntermediaire
  rang: number
  delaiApresClotureSec: number
  parametres?: ParametresEcran
}

export interface DerouleContrat {
  estNote: boolean
  passageAutomatique: boolean
  delaiPassageAutoSec: number | null
  affichageCours: AffichageCours
  ecransParQuestion: { idQuestion: number, ecrans: EcranContrat[] }[]
}

export interface DerouleLu {
  deroule: DerouleEdite
  /** Faux si une séance du quiz est lancée et pas terminée : éléments 14 à 17 grisés (QUIZZARD-172). */
  modifiable: boolean
  /** Vrai si le PUT a changé le mode noté (journalisé par le back). Toujours faux après un GET. */
  modeModifie: boolean
}

const TYPES: readonly TypeEcranIntermediaire[] = ['BONNE_REPONSE', 'REPARTITION', 'CLASSEMENT']
const AFFICHAGES: readonly AffichageCours[] = ['PROJETE_SEUL', 'AUSSI_ETUDIANTS']

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estEntier = (v: unknown): v is number => Number.isInteger(v)

/** Écrans actifs, dans l'ordre affiché, avec leur rang (1, 2, 3). */
export function versEcransContrat(ecrans: EcranIntermediaireEdite[]): EcranContrat[] {
  return ecrans.filter((e) => e.actif).map((e, i) => ({
    typeEcran: e.type,
    rang: i + 1,
    delaiApresClotureSec: e.delaiSec,
    ...(e.type !== 'BONNE_REPONSE' && e.parametres !== undefined ? { parametres: e.parametres } : {}),
  }))
}

export function versContrat(deroule: DerouleEdite): DerouleContrat {
  const auto = deroule.passage === 'AUTO'
  return {
    estNote: deroule.note,
    passageAutomatique: auto,
    delaiPassageAutoSec: auto ? deroule.delaiPassageAutoSec : null,
    affichageCours: deroule.coursSurTelephones ? 'AUSSI_ETUDIANTS' : 'PROJETE_SEUL',
    ecransParQuestion: questionsDansLOrdre(deroule).map((idQuestion) => ({
      idQuestion,
      ecrans: versEcransContrat(deroule.ecransParQuestion[idQuestion]),
    })),
  }
}

function lireParametres(valeur: unknown): ParametresEcran | undefined | null {
  if (valeur === undefined || valeur === null) return undefined
  if (!estObjet(valeur)) return null
  const parametres: ParametresEcran = {}
  if (valeur.nbLignes !== undefined) {
    if (!estEntier(valeur.nbLignes)) return null
    parametres.nbLignes = valeur.nbLignes
  }
  if (valeur.afficherPourcentages !== undefined) {
    if (typeof valeur.afficherPourcentages !== 'boolean') return null
    parametres.afficherPourcentages = valeur.afficherPourcentages
  }
  return parametres
}

/** Écrans reçus → liste complète de l'éditeur : actifs triés par rang, puis les autres types, désactivés. */
function lireEcrans(valeur: unknown): EcranIntermediaireEdite[] | null {
  if (!Array.isArray(valeur)) return null
  const actifs: { rang: number, ecran: EcranIntermediaireEdite }[] = []
  for (const e of valeur) {
    if (!estObjet(e) || !TYPES.includes(e.typeEcran as TypeEcranIntermediaire)) return null
    if (!estEntier(e.rang) || !estEntier(e.delaiApresClotureSec)) return null
    const parametres = lireParametres(e.parametres)
    if (parametres === null) return null
    // Paramètres absents : ceux par défaut du type (nbLignes 5, pourcentages affichés).
    const parametresRetenus = parametres ?? DEROULE_PAR_DEFAUT.ecrans.find((d) => d.type === e.typeEcran)?.parametres
    actifs.push({
      rang: e.rang,
      ecran: {
        type: e.typeEcran as TypeEcranIntermediaire,
        actif: true,
        delaiSec: e.delaiApresClotureSec,
        ...(parametresRetenus === undefined ? {} : { parametres: parametresRetenus }),
      },
    })
  }
  actifs.sort((a, b) => a.rang - b.rang)
  const inactifs = DEROULE_PAR_DEFAUT.ecrans
    .filter((d) => !actifs.some((a) => a.ecran.type === d.type))
    .map((d) => ({ ...d, actif: false }))
  return [...actifs.map((a) => a.ecran), ...inactifs]
}

export function lireDerouleContrat(valeur: unknown): DerouleLu | null {
  if (!estObjet(valeur)) return null
  const { estNote, passageAutomatique, delaiPassageAutoSec, affichageCours, ecransParQuestion, modeModifie, modifiable } = valeur
  if (typeof estNote !== 'boolean' || typeof passageAutomatique !== 'boolean') return null
  if (delaiPassageAutoSec !== null && delaiPassageAutoSec !== undefined && !estEntier(delaiPassageAutoSec)) return null
  if (!AFFICHAGES.includes(affichageCours as AffichageCours)) return null
  const parQuestion: Record<number, EcranIntermediaireEdite[]> = {}
  if (ecransParQuestion !== undefined && ecransParQuestion !== null) {
    if (!Array.isArray(ecransParQuestion)) return null
    for (const q of ecransParQuestion) {
      if (!estObjet(q) || !estEntier(q.idQuestion)) return null
      const ecrans = lireEcrans(q.ecrans)
      if (ecrans === null) return null
      parQuestion[q.idQuestion] = ecrans
    }
  }
  return {
    deroule: {
      note: estNote,
      coursSurTelephones: affichageCours === 'AUSSI_ETUDIANTS',
      passage: passageAutomatique ? 'AUTO' : 'MANUEL',
      // En manuel, le back ne garde pas de délai : on propose le délai par défaut si l'enseignant passe en auto.
      delaiPassageAutoSec: estEntier(delaiPassageAutoSec) ? delaiPassageAutoSec : DEROULE_PAR_DEFAUT.delaiPassageAutoSec,
      ecransParQuestion: parQuestion,
    },
    // Absent (back plus ancien) : modifiable, le 409 du PUT fait foi.
    modifiable: modifiable !== false,
    modeModifie: modeModifie === true,
  }
}

function lireOuEchouer(donnees: unknown): DerouleLu {
  const lu = lireDerouleContrat(donnees)
  if (lu === null) throw new Error('Déroulé mal formé.')
  return lu
}

const chemin = (idQuiz: number) => `/api/quiz/${encodeURIComponent(idQuiz)}/deroule`

export async function lireDeroule(idQuiz: number, signal?: AbortSignal): Promise<DerouleLu> {
  const { donnees } = await requete<unknown>(chemin(idQuiz), { signal })
  return lireOuEchouer(donnees)
}

export async function enregistrerDeroule(idQuiz: number, deroule: DerouleEdite, signal?: AbortSignal): Promise<DerouleLu> {
  const { donnees } = await requete<unknown>(chemin(idQuiz), { methode: 'PUT', corps: versContrat(deroule), signal })
  return lireOuEchouer(donnees)
}
