// Conversion des réponses du back en types du domaine `resultat` pour E11 (plan UC16, D3 et B2). Seul fichier qui lit leur
// forme : une fonction par route. Chaque réponse est vérifiée champ par champ ; mal formée, elle donne `null`. Seuls les
// champs utiles sont lus. Aucune règle métier ici : décisions et propositions sont dans resultat/domain/correction.ts.

import { DECISIONS, MODES_MOTIF, STATUTS_GROUPE } from '../domain/correction.ts'
import type {
  Decision, EffetCorrection, GroupeReponses, ModeMotif, MotifQuestion, ParticipantModifie, ReponsesLibres, StatutGroupe,
} from '../domain/correction.ts'

type Objet = Record<string, unknown>

const estObjet = (valeur: unknown): valeur is Objet => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur)
const estEntier = (valeur: unknown): valeur is number => Number.isInteger(valeur)
const estEntierPositifOuNul = (valeur: unknown): valeur is number => Number.isInteger(valeur) && (valeur as number) >= 0
const estTexte = (valeur: unknown): valeur is string => typeof valeur === 'string'

function estListe<T>(valeur: unknown, lireElement: (element: unknown) => T | null): T[] | null {
  if (!Array.isArray(valeur)) return null
  const elements = valeur.map(lireElement)
  return elements.every((e) => e !== null) ? (elements as T[]) : null
}

function lireMotif(valeur: unknown): MotifQuestion | null {
  if (!estObjet(valeur)) return null
  const { motif, mode } = valeur
  return estTexte(motif) && MODES_MOTIF.includes(mode as ModeMotif) ? { motif, mode: mode as ModeMotif } : null
}

function lireGroupe(valeur: unknown): GroupeReponses | null {
  if (!estObjet(valeur)) return null
  const { texteNormalise, exemple, nbReponses, statut, decision } = valeur
  if (!estTexte(texteNormalise) || !estTexte(exemple) || !estEntierPositifOuNul(nbReponses)) return null
  if (!STATUTS_GROUPE.includes(statut as StatutGroupe)) return null
  // `decision` est absente (ou nulle) tant que le groupe n'est pas tranché.
  if (decision !== undefined && decision !== null && !DECISIONS.includes(decision as Decision)) return null
  return {
    texteNormalise,
    exemple,
    nbReponses,
    statut: statut as StatutGroupe,
    decision: (decision as Decision | null | undefined) ?? null,
  }
}

/**
 * `GET /api/sessions/{idSession}/questions/{idQuestion}/reponses-libres` : `{idSession, idQuestion, enonce, motifs,
 * groupes, resteAExaminer}` ; `null` si mal formé. L'ordre des groupes (les plus nombreux d'abord) est gardé.
 */
export function convertirReponsesLibres(valeur: unknown): ReponsesLibres | null {
  if (!estObjet(valeur)) return null
  const { idSession, idQuestion, enonce, resteAExaminer } = valeur
  if (!estEntier(idSession) || !estEntier(idQuestion) || !estTexte(enonce) || !estEntierPositifOuNul(resteAExaminer)) return null
  const motifs = estListe(valeur.motifs, lireMotif)
  const groupes = estListe(valeur.groupes, lireGroupe)
  if (motifs === null || groupes === null) return null
  return { idSession, idQuestion, enonce, motifs, groupes, resteAExaminer }
}

/** `POST .../motifs/test` : `{groupesAcceptes: [texteNormalise…]}` ; `null` si mal formé. */
export function convertirGroupesAcceptes(valeur: unknown): string[] | null {
  if (!estObjet(valeur)) return null
  return estListe(valeur.groupesAcceptes, (t) => estTexte(t) ? t : null)
}

function lireParticipantModifie(valeur: unknown): ParticipantModifie | null {
  if (!estObjet(valeur)) return null
  const { idParticipant, pseudonyme, ancienScore, nouveauScore } = valeur
  if (!estEntier(idParticipant) || !estTexte(pseudonyme) || !estEntier(ancienScore) || !estEntier(nouveauScore)) return null
  return { idParticipant, pseudonyme, ancienScore, nouveauScore }
}

/**
 * `PUT .../corrections` : `{idSession, idQuestion, nbGroupesCorriges, nbReponsesModifiees, resteAExaminer,
 * participantsModifies}` ; `null` si mal formé. Seul le pseudonyme est lu : jamais une identité.
 */
export function convertirEffet(valeur: unknown): EffetCorrection | null {
  if (!estObjet(valeur)) return null
  const { nbGroupesCorriges, nbReponsesModifiees, resteAExaminer } = valeur
  if (!estEntierPositifOuNul(nbGroupesCorriges) || !estEntierPositifOuNul(nbReponsesModifiees) || !estEntierPositifOuNul(resteAExaminer)) {
    return null
  }
  const participantsModifies = estListe(valeur.participantsModifies, lireParticipantModifie)
  return participantsModifies === null ? null : { nbGroupesCorriges, nbReponsesModifiees, resteAExaminer, participantsModifies }
}
