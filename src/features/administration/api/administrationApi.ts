// Administration (UC20, écran E12) : listes de E12 et suppression d'un contenu.
//
// CONTRAT PROPOSÉ, À VALIDER PAR LE BACK (plan UC20, Q1 et Q2). Le `docs/API.md` du back (§3.8) ne donne que
// `GET /api/admin/fichiers/orphelins` (sans format de réponse) et `DELETE /api/admin/versions/{idVersion}/fichier` ;
// aucune des deux n'est codée. Les routes et les formats ci-dessous sont une proposition du front, rassemblée ici pour
// être ajustée en un seul endroit quand le back aura tranché :
//   GET    /api/admin/contenus                     (proposé, UC19) → [{type, id, titre, numeroVersion, enseignant,
//                                                     taille, nombreSeances, dateDerniereSeance, archive}]
//   GET    /api/admin/fichiers/orphelins           (documenté, format proposé) → [{idFichier, nom, taille, date}]
//   DELETE /api/admin/cours/{idCours}              (proposé) ┐
//   DELETE /api/admin/quiz/{idQuiz}                (proposé) ├→ 200 {resultat: ARCHIVE | SUPPRIME, espaceLibere,
//   DELETE /api/admin/fichiers/orphelins/{id}      (proposé) ┘        nombreSeancesConservees}
// Tailles en octets, dates en ISO 8601. CSRF sur DELETE (client HTTP commun). Les réponses sont vérifiées ici : le
// domaine ne voit jamais de DTO brut.

import { requete } from '../../../shared/http/clientHttp.ts'
import type { Action, Cible, Contenu, FichierOrphelin, ResultatSuppression, TypeContenu } from '../domain/contenus.ts'

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const estEntier = (v: unknown): v is number => Number.isInteger(v)
const estPositif = (v: unknown): v is number => estEntier(v) && v >= 0
const TYPES: readonly TypeContenu[] = ['COURS', 'QUIZ']
const ACTIONS: readonly Action[] = ['ARCHIVE', 'SUPPRIME']

function lireListe<T>(v: unknown, lire: (e: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const liste = v.map(lire)
  return liste.every((e) => e !== null) ? (liste as T[]) : null
}

function lireContenu(v: unknown): Contenu | null {
  if (!estObjet(v)) return null
  const { type, id, titre, numeroVersion, enseignant, taille, nombreSeances, dateDerniereSeance, archive } = v
  if (!TYPES.includes(type as TypeContenu) || !estEntier(id) || typeof titre !== 'string') return null
  if (typeof enseignant !== 'string' || !estPositif(taille) || !estPositif(nombreSeances)) return null
  if (typeof archive !== 'boolean') return null
  const version = numeroVersion ?? null
  if (version !== null && !estEntier(version)) return null
  const derniere = dateDerniereSeance ?? null
  if (derniere !== null && typeof derniere !== 'string') return null
  return {
    type: type as TypeContenu, id, titre, numeroVersion: version, enseignant, taille, nombreSeances,
    dateDerniereSeance: derniere, archive,
  }
}

function lireFichierOrphelin(v: unknown): FichierOrphelin | null {
  if (!estObjet(v)) return null
  const { idFichier, nom, taille, date } = v
  if (typeof idFichier !== 'string' || idFichier === '' || typeof nom !== 'string') return null
  if (!estPositif(taille) || typeof date !== 'string') return null
  return { idFichier, nom, taille, date }
}

/** Liste des contenus (`null` si mal formée) ; seuls les champs utiles à E12 sont lus. */
export const lireContenus = (v: unknown) => lireListe(v, lireContenu)

/** Liste des fichiers orphelins (`null` si mal formée). */
export const lireFichiersOrphelins = (v: unknown) => lireListe(v, lireFichierOrphelin)

/** Réponse d'une suppression (`null` si mal formée). */
export function lireResultatSuppression(v: unknown): ResultatSuppression | null {
  if (!estObjet(v)) return null
  const { resultat, espaceLibere, nombreSeancesConservees } = v
  if (!ACTIONS.includes(resultat as Action) || !estPositif(espaceLibere) || !estPositif(nombreSeancesConservees)) return null
  return { resultat: resultat as Action, espaceLibere, nombreSeancesConservees }
}

/** `GET /api/admin/contenus` (proposé) : cours et quiz de tous les enseignants, avec leur taille. */
export async function listerContenus(signal?: AbortSignal): Promise<Contenu[]> {
  const { donnees } = await requete<unknown>('/api/admin/contenus', { signal })
  const liste = lireContenus(donnees)
  if (liste === null) throw new Error('Liste des contenus illisible.')
  return liste
}

/** `GET /api/admin/fichiers/orphelins` : fichiers sans cours ni quiz associé. */
export async function listerFichiersOrphelins(signal?: AbortSignal): Promise<FichierOrphelin[]> {
  const { donnees } = await requete<unknown>('/api/admin/fichiers/orphelins', { signal })
  const liste = lireFichiersOrphelins(donnees)
  if (liste === null) throw new Error('Liste des fichiers orphelins illisible.')
  return liste
}

/** Chemin de la suppression d'une cible (routes proposées). */
export function cheminSuppression(cible: Cible): string {
  if (cible.genre === 'ORPHELIN') return `/api/admin/fichiers/orphelins/${encodeURIComponent(cible.fichier.idFichier)}`
  return cible.contenu.type === 'COURS'
    ? `/api/admin/cours/${cible.contenu.id}`
    : `/api/admin/quiz/${cible.contenu.id}`
}

/**
 * `DELETE` de la cible (proposé) : le serveur archive un cours ou un quiz qui a des séances, supprime le reste,
 * journalise l'action et renvoie l'espace libéré. Jamais renvoyé automatiquement.
 */
export async function supprimerContenu(cible: Cible, signal?: AbortSignal): Promise<ResultatSuppression> {
  const { donnees } = await requete<unknown>(cheminSuppression(cible), { methode: 'DELETE', signal })
  const resultat = lireResultatSuppression(donnees)
  if (resultat === null) throw new Error('Résultat de la suppression illisible.')
  return resultat
}
