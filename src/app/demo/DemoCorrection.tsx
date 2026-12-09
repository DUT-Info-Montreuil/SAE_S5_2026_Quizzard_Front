// DÉMO de l'écran E11 « Correction des réponses libres » (plan UC16, D14), sans back :
// http://localhost:5173/demo/correction, en développement seulement (route absente du build de production). L'écran est le
// vrai `EcranCorrection` : seule l'API est fausse. Six groupes comme la maquette (figure 39), ou 300 réponses en 45 groupes.
// Un sélecteur change le comportement du faux serveur : séance non terminée, question non libre, groupes qui ont changé,
// motif invalide, erreur 500, panne réseau, session expirée, lenteur. Le faux serveur n'est qu'un décor : les scores qu'il
// renvoie sont inventés pour l'affichage, le vrai serveur applique le barème figé au lancement de la séance.

import { useState } from 'react'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'
import type { ApiCorrection } from '../../features/resultat/application/useCorrection.ts'
import type { GroupeReponses, ModeMotif, ReponsesLibres } from '../../features/resultat/domain/correction.ts'
import { EcranCorrection } from '../../features/resultat/presentation/EcranCorrection.tsx'

const DELAI_MS = 500
const SCENARIOS = [
  'Normal (6 groupes)',
  '300 réponses (45 groupes)',
  'Séance non terminée (409)',
  'Question qui n\'est pas libre (422)',
  'Groupes qui ont changé (422 à l\'enregistrement)',
  'Motif invalide (422 au test)',
  'Erreur serveur (500)',
  'Panne réseau',
  'Session expirée (401)',
  'Lenteur (3 s)',
] as const
type Scenario = (typeof SCENARIOS)[number]

const groupe = (texteNormalise: string, nbReponses: number, statut: GroupeReponses['statut']): GroupeReponses =>
  ({ texteNormalise, exemple: texteNormalise, nbReponses, statut, decision: null })

/** Les six groupes de la maquette. */
const MAQUETTE = [
  groupe('polymorphisme', 14, 'ACCEPTEE_PAR_MOTIF'),
  groupe('le polymorphisme', 6, 'ACCEPTEE_PAR_MOTIF'),
  groupe('polymorphisme d\'héritage', 3, 'A_EXAMINER'),
  groupe('sous typage', 2, 'A_EXAMINER'),
  { ...groupe('heritage', 4, 'REFUSEE'), decision: 'REFUSEE' as const },
  { ...groupe('je sais pas', 3, 'REFUSEE'), decision: 'REFUSEE' as const },
]

const PSEUDOS = ['Capybara', 'Zébulon', 'Bitwise', 'NullPointer', 'Octet', 'Lambda', 'Heap', 'Stack', 'Mutex', 'Daemon']

function groupesDepart(scenario: Scenario): GroupeReponses[] {
  if (scenario !== '300 réponses (45 groupes)') return MAQUETTE.map((g) => ({ ...g }))
  return Array.from({ length: 45 }, (_, i) => groupe(`réponse ${i + 1} sur le polymorphisme`, 7, i % 3 === 0 ? 'ACCEPTEE_PAR_MOTIF' : 'A_EXAMINER'))
}

const erreur = (statut: number, code: string, error: string) => new ErreurHttp(statut, { error, request_id: 'demo-0001', code })
const attente = (ms: number, signal?: AbortSignal) => new Promise<void>((resoudre, rejeter) => {
  const minuterie = window.setTimeout(resoudre, ms)
  signal?.addEventListener('abort', () => {
    window.clearTimeout(minuterie)
    rejeter(new DOMException('Annulé', 'AbortError'))
  })
})

function creerApi(scenario: Scenario): ApiCorrection {
  const groupes = groupesDepart(scenario)
  const delai = scenario === 'Lenteur (3 s)' ? 3000 : DELAI_MS

  async function simuler(operation: 'LIRE' | 'TESTER' | 'ENREGISTRER', signal?: AbortSignal) {
    await attente(delai, signal)
    switch (scenario) {
      case 'Séance non terminée (409)': throw erreur(409, 'SEANCE_NON_TERMINEE', 'Séance non terminée.')
      case 'Question qui n\'est pas libre (422)': throw erreur(422, 'QUESTION_NON_LIBRE', 'Question non libre.')
      case 'Erreur serveur (500)': throw erreur(500, 'ERREUR_SERVEUR', 'Erreur interne.')
      case 'Panne réseau': throw new TypeError('Failed to fetch')
      case 'Session expirée (401)': throw new ErreurHttp(401, { error: 'Vous devez être connecté.', request_id: 'demo-0001' })
      case 'Groupes qui ont changé (422 à l\'enregistrement)':
        if (operation === 'ENREGISTRER') throw erreur(422, 'GROUPE_INCONNU', 'Groupe inconnu.')
        break
      case 'Motif invalide (422 au test)':
        if (operation === 'TESTER') throw erreur(422, 'MOTIF_INVALIDE', 'Motif invalide.')
        break
      default:
    }
  }

  const resteAExaminer = () => groupes.filter((g) => g.statut === 'A_EXAMINER').reduce((somme, g) => somme + g.nbReponses, 0)
  const lecture = (): ReponsesLibres => ({
    idSession: 4,
    idQuestion: 12,
    enonce: 'Expliquez le polymorphisme',
    motifs: [{ motif: '^(le )?polymorphisme$', mode: 'REGEX' }, { motif: 'sous-typage', mode: 'SIMPLE' }],
    groupes: groupes.map((g) => ({ ...g })),
    resteAExaminer: resteAExaminer(),
  })

  return {
    lireReponsesLibres: async (_idSession, _idQuestion, signal) => {
      await simuler('LIRE', signal)
      return lecture()
    },
    testerMotifCorrection: async (_idSession, _idQuestion, { motif, mode }: { motif: string, mode: ModeMotif }, signal) => {
      await simuler('TESTER', signal)
      // Le faux SERVEUR compile le motif : le navigateur, lui, n'exécute jamais un motif.
      let correspond: (texte: string) => boolean
      if (mode === 'SIMPLE') {
        correspond = (texte) => texte.includes(motif.toLowerCase())
      } else {
        try {
          const expression = new RegExp(motif, 'i')
          correspond = (texte) => expression.test(texte)
        } catch {
          throw erreur(422, 'MOTIF_INVALIDE', 'Motif invalide.')
        }
      }
      return groupes.filter((g) => g.statut === 'A_EXAMINER' && correspond(g.texteNormalise)).map((g) => g.texteNormalise)
    },
    enregistrerCorrections: async (_idSession, _idQuestion, decisions, signal) => {
      await simuler('ENREGISTRER', signal)
      let nbReponses = 0
      for (const { texteNormalise, decision } of decisions) {
        const g = groupes.find((x) => x.texteNormalise === texteNormalise)
        if (g === undefined) throw erreur(422, 'GROUPE_INCONNU', 'Groupe inconnu.')
        g.decision = decision
        g.statut = decision
        nbReponses += g.nbReponses
      }
      // Scores inventés pour l'affichage : 800 points par réponse validée, jamais retirés ici.
      const gagnants = decisions.filter((d) => d.decision === 'VALIDEE')
      const participantsModifies = Array.from({ length: Math.min(PSEUDOS.length, gagnants.length * 3) }, (_, i) => ({
        idParticipant: i + 1,
        pseudonyme: PSEUDOS[i],
        ancienScore: 1000 + i * 150,
        nouveauScore: 1000 + i * 150 + 800,
      }))
      return { nbGroupesCorriges: decisions.length, nbReponsesModifiees: nbReponses, resteAExaminer: resteAExaminer(), participantsModifies }
    },
  }
}

/** Écran de démo pour un scénario : remonté (état neuf, faux serveur neuf) à chaque changement de scénario. */
function Banc({ scenario }: { scenario: Scenario }) {
  // Faux serveur créé une fois par scénario : l'écran lit l'API au premier rendu seulement.
  const [api] = useState(() => creerApi(scenario))
  return <EcranCorrection idSession={4} idQuestion={12} lienResultats="/demo/resultats" onNonConnecte={() => window.alert('Retour à la connexion (401).')} api={api} />
}

export default function DemoCorrection() {
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[0])
  return (
    <>
      <label>
        Comportement du faux serveur{' '}
        <select value={scenario} onChange={(evenement) => setScenario(evenement.target.value as Scenario)}>
          {SCENARIOS.map((nom) => <option key={nom}>{nom}</option>)}
        </select>
      </label>
      {/* « ← Résultats » mène à la démo de E10 (/demo/resultats). */}
      <Banc key={scenario} scenario={scenario} />
    </>
  )
}
