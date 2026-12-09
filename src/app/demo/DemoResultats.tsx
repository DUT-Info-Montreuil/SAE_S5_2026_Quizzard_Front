// DÉMO de l'écran E10 « Résultats de la séance » (plan UC17, B5 et D16), sans back : http://localhost:5173/demo/resultats,
// en développement seulement (route absente du build de production). Le vrai écran et le vrai hook tournent ; seules les
// deux routes REST sont fausses. Sélecteur de cas : historique complet (séance notée avec une identité non vérifiée et des
// réponses à examiner, séance non notée, séance de 300 participants sur 20 questions, séance d'une année précédente),
// cours sans séance, pannes de la liste ou du détail, séance purgée (404), séance non terminée (409), séance d'un autre
// enseignant (403), 401, détail lent (pour voir l'annulation en changeant de séance).

import { useState } from 'react'
import type { ApiResultats } from '../../features/resultat/application/useResultatsCours.ts'
import type {
  ParticipantResultat, QuestionResultat, ResultatsSeance, SegmentRepartition, SeanceResumee,
} from '../../features/resultat/domain/resultat.ts'
import { EcranResultats } from '../../features/resultat/presentation/EcranResultats.tsx'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'

const DELAI_MS = 500

const attendre = (ms: number, signal?: AbortSignal) => new Promise<void>((resoudre, rejeter) => {
  const minuterie = setTimeout(resoudre, ms)
  signal?.addEventListener('abort', () => {
    clearTimeout(minuterie)
    rejeter(new DOMException('Annulé', 'AbortError'))
  })
})

const SEANCES: SeanceResumee[] = [
  { idSession: 31, dateCloture: '2026-10-06T10:15:00+02:00', idQuiz: 7, titreQuiz: 'Quiz 1', estNote: true, nbParticipants: 6 },
  { idSession: 32, dateCloture: '2026-10-13T14:00:00+02:00', idQuiz: 8, titreQuiz: 'Quiz 2', estNote: false, nbParticipants: 5 },
  { idSession: 33, dateCloture: '2026-10-20T09:30:00+02:00', idQuiz: 9, titreQuiz: 'Quiz 3', estNote: true, nbParticipants: 300 },
  { idSession: 12, dateCloture: '2025-12-02T16:45:00+01:00', idQuiz: 3, titreQuiz: 'Quiz de révision', estNote: false, nbParticipants: 4 },
]

const qcm = (nombres: number[]): SegmentRepartition[] =>
  nombres.map((nombre, i) => ({ cle: 'ABCD'[i], libelle: ['Tableau', 'Liste chaînée', 'Pile', 'Arbre'][i], nombre }))
const libre = (a: number, e: number, r: number): SegmentRepartition[] => [
  { cle: 'ACCEPTEES', libelle: 'Acceptées', nombre: a },
  { cle: 'A_EXAMINER', libelle: 'À examiner', nombre: e },
  { cle: 'REFUSEES', libelle: 'Refusées', nombre: r },
]
const relier = (t: number, p: number, n: number): SegmentRepartition[] => [
  { cle: 'TOUTES', libelle: 'Toutes les paires', nombre: t },
  { cle: 'PARTIEL', libelle: 'Partiel', nombre: p },
  { cle: 'AUCUNE', libelle: 'Aucune', nombre: n },
]

const QUESTIONS_MAQUETTE: QuestionResultat[] = [
  { idQuestion: 1, position: 1, enonce: 'Quelle structure garantit un accès en O(1) en moyenne ?', type: 'QCM', tauxReussite: 0.66,
    tempsMoyenMs: 14_000, repartition: qcm([3, 20, 6, 3]) },
  { idQuestion: 2, position: 2, enonce: 'Expliquez le polymorphisme', type: 'REPONSE_LIBRE', tauxReussite: 0.41, tempsMoyenMs: 38_000,
    repartition: libre(14, 6, 2) },
  { idQuestion: 3, position: 3, enonce: 'Reliez chaque pattern à son intention', type: 'POINTS_A_RELIER', tauxReussite: 0.52, tempsMoyenMs: 41_000,
    repartition: relier(10, 17, 5) },
]

const PSEUDOS = ['Capybara', 'Octet42', 'PixelPanda', 'Lambda_', 'NullPointer', 'Zébulon']
const IDENTITES = ['Camille Roux (croux)', 'Noah Béziers (nbeziers)', 'Inès Martin (imartin)', 'Yanis Kerjean (ykerjean)', 'Sarah Lopez (slopez)', 'Hugo Delmas (hdelmas)']

function participantsMaquette(estNote: boolean): ParticipantResultat[] {
  const points = [[1000, 900, 2920], [940, 830, 2885], [880, 760, 2770], [820, 690, 2592], [760, 620, 2600], [700, 550, 2514]]
  return PSEUDOS.map((pseudonyme, i) => ({
    rang: i + 1,
    idParticipant: 300 + i,
    pseudonyme,
    identite: estNote ? IDENTITES[i] : null,
    // Le back met `identiteVerifiee` à faux pour tous en quiz non noté : l'écran ne doit rien signaler.
    identiteVerifiee: estNote ? i !== 4 : false,
    points: points[i].map((p, q) => ({ idQuestion: q + 1, points: p })),
    total: points[i].reduce((a, b) => a + b, 0),
  }))
}

function resultatsMaquette(seance: SeanceResumee): ResultatsSeance {
  const participants = participantsMaquette(seance.estNote).slice(0, seance.nbParticipants)
  return {
    idSession: seance.idSession, titreQuiz: seance.titreQuiz, dateCloture: seance.dateCloture, estNote: seance.estNote,
    nbQuestions: 3, nbParticipants: seance.nbParticipants, nbReponsesAExaminer: seance.estNote ? 12 : 0,
    synthese: { reussiteMoyenne: 0.53, scoreMoyen: 3214, tempsMoyenMs: 31_000 },
    questions: QUESTIONS_MAQUETTE, participants,
  }
}

/** 300 participants sur 20 questions, valeurs pseudo-aléatoires reproductibles. */
function resultatsGrands(seance: SeanceResumee): ResultatsSeance {
  let graine = 424_242
  const suivant = () => {
    graine = (graine * 16_807) % 2_147_483_647
    return graine / 2_147_483_647
  }
  const questions: QuestionResultat[] = Array.from({ length: 20 }, (_, i) => ({
    idQuestion: i + 1, position: i + 1, enonce: `Question ${i + 1} : un énoncé assez long pour être coupé sur une seule ligne dans le tableau`,
    type: (['QCM', 'REPONSE_LIBRE', 'POINTS_A_RELIER'] as const)[i % 3], tauxReussite: i === 4 ? null : suivant(),
    tempsMoyenMs: i === 4 ? null : Math.round(suivant() * 60_000),
    repartition: i % 3 === 0 ? qcm([40, 120, 90, 50]) : i % 3 === 1 ? libre(150, 100, 50) : relier(100, 150, 50),
  }))
  const participants: ParticipantResultat[] = Array.from({ length: 300 }, (_, i) => {
    const points = questions.map((q) => ({ idQuestion: q.idQuestion, points: Math.round(suivant() * 10) * 100 }))
    return {
      rang: i + 1, idParticipant: 1000 + i, pseudonyme: `Étudiant_${i + 1}`, identite: seance.estNote ? `Prénom${i + 1} Nom${i + 1} (u${i + 1})` : null,
      identiteVerifiee: seance.estNote ? i % 25 !== 7 : false, points, total: points.reduce((a, p) => a + p.points, 0),
    }
  }).sort((a, b) => b.total - a.total).map((p, i) => ({ ...p, rang: i + 1 }))
  return {
    idSession: seance.idSession, titreQuiz: seance.titreQuiz, dateCloture: seance.dateCloture, estNote: seance.estNote,
    nbQuestions: 20, nbParticipants: 300, nbReponsesAExaminer: seance.estNote ? 37 : 0,
    synthese: { reussiteMoyenne: 0.49, scoreMoyen: 5120, tempsMoyenMs: 28_000 }, questions, participants,
  }
}

type Cas = {
  libelle: string
  api: () => ApiResultats
}

const erreur = (statut: number, code: string | undefined, error: string) => new ErreurHttp(statut, { error, request_id: 'demo-0042', code })

const detail = async (idSession: number): Promise<ResultatsSeance> => {
  const seance = SEANCES.find((s) => s.idSession === idSession)
  if (seance === undefined) throw erreur(404, 'SEANCE_INTROUVABLE', 'Cette séance n\'existe pas ou a été supprimée.')
  return seance.nbParticipants === 300 ? resultatsGrands(seance) : resultatsMaquette(seance)
}

const complet = (surcharge: Partial<ApiResultats> = {}): ApiResultats => ({
  listerSeances: async (_idCours, signal) => {
    await attendre(DELAI_MS, signal)
    return SEANCES
  },
  lireResultats: async (idSession, signal) => {
    await attendre(DELAI_MS, signal)
    return detail(idSession)
  },
  ...surcharge,
})

const CAS: Cas[] = [
  { libelle: 'Historique complet', api: () => complet() },
  { libelle: 'Cours sans séance terminée', api: () => complet({ listerSeances: async () => [] }) },
  { libelle: 'Liste en panne (500)', api: () => complet({ listerSeances: async () => { throw erreur(500, 'ERREUR_SERVEUR', 'Erreur.') } }) },
  { libelle: 'Cours introuvable (404)', api: () => complet({ listerSeances: async () => { throw erreur(404, 'COURS_INTROUVABLE', 'Cours introuvable.') } }) },
  { libelle: 'Liste : 401', api: () => complet({ listerSeances: async () => { throw new ErreurHttp(401, null) } }) },
  { libelle: 'Détail en panne (500) pour la séance du 6 oct.', api: () => complet({
    lireResultats: async (id) => { if (id === 31) throw erreur(500, 'ERREUR_SERVEUR', 'Erreur.'); return detail(id) },
  }) },
  { libelle: 'Séance du 13 oct. non terminée (409)', api: () => complet({
    lireResultats: async (id) => { if (id === 32) throw erreur(409, 'SEANCE_NON_TERMINEE', 'x'); return detail(id) },
  }) },
  { libelle: 'Séance du 20 oct. d\'un autre enseignant (403)', api: () => complet({
    lireResultats: async (id) => { if (id === 33) throw erreur(403, undefined, 'x'); return detail(id) },
  }) },
  { libelle: 'Séance du 6 oct. purgée (404 au choix)', api: () => complet({
    lireResultats: async (id) => { if (id === 31) throw erreur(404, 'SEANCE_INTROUVABLE', 'x'); return detail(id) },
  }) },
  { libelle: 'Détail lent (3 s) : changer vite de séance', api: () => complet({
    lireResultats: async (id, signal) => { await attendre(3000, signal); return detail(id) },
  }) },
]

export default function DemoResultats() {
  const [indice, setIndice] = useState(0)
  return (
    <>
      <label style={{ position: 'fixed', bottom: 8, right: 8, zIndex: 10, padding: 8, borderRadius: 8, background: 'white', color: 'black', font: '14px system-ui', boxShadow: '0 0 6px rgba(0,0,0,.3)' }}>
        Cas de la démo{' '}
        <select value={indice} onChange={(evenement) => setIndice(Number(evenement.target.value))}>
          {CAS.map((c, i) => <option key={c.libelle} value={i}>{c.libelle}</option>)}
        </select>
      </label>
      {/* `key` : un autre cas repart d'un écran neuf, avec ses fausses routes. */}
      <EcranResultats key={indice} idCours={1} titreCours="CM 1 Programmation avancée" archive={indice === 0 ? false : indice === 1} api={CAS[indice].api()} onNonConnecte={() => window.alert('401 : retour à l\'écran de connexion')} />
    </>
  )
}
