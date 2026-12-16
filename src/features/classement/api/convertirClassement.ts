// Lecture des classements reçus du back : seul fichier de `classement` qui connaît leur forme (plan UC11, §3). Chaque
// donnée est vérifiée champ par champ ; mal formée, elle est refusée (`null`), jamais affichée à moitié.
// Aucun champ d'identité n'est lu, même s'il est envoyé (CLAUDE.md, règle 6) : pseudonyme et score seulement.

import type { ClassementAffiche, ClassementListe, LigneClassement } from '../domain/classement.ts'

type Objet = Record<string, unknown>

function estObjet(v: unknown): v is Objet {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

const estEntier = (v: unknown): v is number => Number.isInteger(v)
const estEntierPositifOuNul = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0

/**
 * Lignes `[{rang, pseudonyme, scoreTotal, evolution}]`. La clé d'une ligne est son pseudonyme, unique dans la séance
 * (docs/API.md du back) ; un doublon, que le back ne doit pas envoyer, reçoit un suffixe pour ne jamais confondre deux
 * lignes à l'écran.
 */
function lireLignes(valeur: unknown): LigneClassement[] | null {
  if (!Array.isArray(valeur)) return null
  const vus = new Map<string, number>()
  const lignes: LigneClassement[] = []
  for (const element of valeur) {
    if (!estObjet(element)) return null
    const { rang, pseudonyme, scoreTotal, evolution } = element
    if (!Number.isInteger(rang) || (rang as number) < 1 || typeof pseudonyme !== 'string' || pseudonyme === '') return null
    if (typeof scoreTotal !== 'number' || !Number.isFinite(scoreTotal) || !estEntier(evolution)) return null
    const n = vus.get(pseudonyme) ?? 0
    vus.set(pseudonyme, n + 1)
    lignes.push({
      cle: n === 0 ? pseudonyme : `${pseudonyme}#${n}`,
      rang: rang as number,
      pseudonyme,
      score: scoreTotal,
      evolution,
    })
  }
  return lignes
}

/**
 * `GET /api/sessions/{idSession}/classement` et message de `/topic/sessions/{codeAcces}/classement` (même corps) :
 * `{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}` ; `null` si mal
 * formé. `titreParDefaut` : titre déjà affiché, repris si le message n'en porte pas (le `ClassementMessage` du dossier
 * de l'UC12 n'en liste pas ; `docs/API.md` du back l'y met).
 */
export function convertirClassementSeance(valeur: unknown, titreParDefaut?: string): ClassementAffiche | null {
  if (!estObjet(valeur)) return null
  const { position, cumule, nombreParticipants } = valeur
  const titre = valeur.titre ?? titreParDefaut
  if (typeof titre !== 'string' || !estEntierPositifOuNul(position) || typeof cumule !== 'boolean') return null
  if (!estEntierPositifOuNul(nombreParticipants)) return null
  const lignes = lireLignes(valeur.lignes)
  if (lignes === null) return null
  return { titre, cumule, nombreParticipants, position, lignes }
}

/** Corps brut d'un message STOMP : JSON illisible ou mal formé → `null` (le message est ignoré, REST rattrape). */
export function convertirMessageClassement(corps: string, titreParDefaut?: string): ClassementAffiche | null {
  try {
    return convertirClassementSeance(JSON.parse(corps), titreParDefaut)
  } catch {
    return null
  }
}

/**
 * `GET /api/classements` : `[{idClassement, nom, nombreQuiz, nombreCours}]` (docs/API.md du back, §3.6). Seuls `idClassement` et
 * `nom` sont lus (UC11) ; `null` si la liste ou un de ses éléments est mal formé.
 */
export function convertirListeClassements(valeur: unknown): ClassementListe[] | null {
  if (!Array.isArray(valeur)) return null
  const liste: ClassementListe[] = []
  for (const element of valeur) {
    if (!estObjet(element) || !estEntier(element.idClassement) || typeof element.nom !== 'string') return null
    liste.push({ idClassement: element.idClassement, nom: element.nom })
  }
  return liste
}

/** `codeAcces` de `GET /api/sessions/{idSession}` : seul champ lu, il donne les destinations STOMP ; `null` sinon. */
export function convertirCodeAcces(valeur: unknown): string | null {
  return estObjet(valeur) && typeof valeur.codeAcces === 'string' && valeur.codeAcces !== '' ? valeur.codeAcces : null
}
