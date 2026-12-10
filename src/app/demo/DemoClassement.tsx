// DÉMO de l'écran E6 « Classement » (plan UC11, B6 et D20), sans back : http://localhost:5173/demo/classement, en
// développement seulement (route absente du build de production). Le vrai écran et le vrai hook tournent ; seules les
// routes REST et le client STOMP sont fausses. Les corps (REST et STOMP) sont des JSON bruts au format de
// docs/API.md du back (§3.6), lus par le vrai convertisseur. Panneau en bas à gauche :
// - nombre de participants (3, 8, 32, 300) ou « avant la première clôture » (classement vide, pas une erreur) ;
// - « Clore une question » : les scores bougent, le classement est envoyé par STOMP avec l'évolution des rangs ;
// - coupure puis reconnexion de STOMP (le classement est alors relu par REST toutes les 2 s) ;
// - réponse de REST : normale, en panne (500), séance introuvable (404) ou session expirée (401).

import { useCallback, useRef, useState } from 'react'
import { convertirClassementSeance } from '../../features/classement/api/convertirClassement.ts'
import type { ApiClassementEnDirect } from '../../features/classement/application/useClassementEnDirect.ts'
import { EcranClassementEnDirect } from '../../features/classement/presentation/EcranClassementEnDirect.tsx'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'
import type { ClientTempsReel, EcouteursConnexion } from '../../shared/tempsReel/ClientTempsReel.ts'

const PSEUDONYMES = [
  'Octet42', 'Capybara', 'PixelPanda', 'Lambda_', 'NullPointer', 'Zébulon', 'Bitwise', 'RatonLaveur', 'Gaufre.js',
  'Tortue_Rapide',
]
const SCENARIOS = [
  { libelle: '8 participants, avant la première clôture', taille: 8, cloture: false },
  { libelle: '3 participants', taille: 3, cloture: true },
  { libelle: '8 participants', taille: 8, cloture: true },
  { libelle: '32 participants', taille: 32, cloture: true },
  { libelle: '300 participants', taille: 300, cloture: true },
]
const MODES_REST = ['Normale', 'En panne (500)', 'Séance introuvable (404)', 'Session expirée (401)']
const CODE_ACCES = 'demo'

const pseudonyme = (i: number) => PSEUDONYMES[i] ?? `Étudiant_${i + 1}`

/** Faux serveur : scores cumulés, rang précédent pour l'évolution, position de la dernière question close. */
interface Serveur {
  scores: number[]
  /** Rang de chaque participant à la clôture précédente (indice = participant) ; `null` avant la deuxième. */
  rangsPrecedents: number[] | null
  position: number
}

function nouveauServeur(taille: number, cloture: boolean): Serveur {
  const serveur: Serveur = { scores: Array.from({ length: taille }, () => 0), rangsPrecedents: null, position: 0 }
  if (cloture) cloreQuestion(serveur)
  return serveur
}

/** Rangs 1…n : score décroissant, puis ordre d'arrivée (indice). */
function rangs(scores: readonly number[]): number[] {
  const ordre = scores.map((score, i) => ({ score, i })).sort((a, b) => b.score - a.score || a.i - b.i)
  const rang = new Array<number>(scores.length)
  ordre.forEach(({ i }, r) => {
    rang[i] = r + 1
  })
  return rang
}

/** Corps brut du classement, tel que le back l'envoie (REST et STOMP). */
function corps(serveur: Serveur): object {
  const rang = rangs(serveur.scores)
  const lignes = serveur.position === 0
    ? []
    : serveur.scores
      .map((scoreTotal, i) => ({
        rang: rang[i],
        pseudonyme: pseudonyme(i),
        scoreTotal,
        // 0 à la première question (docs/API.md du back, §3.6) ; places gagnées (positif) ou perdues sinon.
        evolution: serveur.rangsPrecedents === null || serveur.position <= 1 ? 0 : serveur.rangsPrecedents[i] - rang[i],
      }))
      .sort((a, b) => a.rang - b.rang)
  return {
    titre: 'Quiz 1 + Quiz 2',
    position: serveur.position,
    cumule: true,
    nombreParticipants: serveur.scores.length,
    lignes,
  }
}

/** Une question de plus est close : chacun gagne de 0 à 1000 points, les rangs bougent. */
function cloreQuestion(serveur: Serveur) {
  serveur.rangsPrecedents = rangs(serveur.scores)
  serveur.scores = serveur.scores.map((score) => score + Math.round(Math.random() * 10) * 100)
  serveur.position += 1
}

/** Client temps réel piloté par la démo : même interface que `creerClientStomp`, sans réseau. */
function creerClientDemo() {
  const rappels = new Map<string, (corps: string) => void>()
  let ecouteurs: EcouteursConnexion | null = null
  let connecte = false
  let minuteur: ReturnType<typeof setTimeout> | undefined
  const client: ClientTempsReel = {
    connecter(_enTetes, l) {
      ecouteurs = l
      minuteur = setTimeout(() => {
        connecte = true
        l.connecte(false)
      }, 300)
    },
    sAbonner(destination, rappel) {
      rappels.set(destination, rappel)
      return () => {
        rappels.delete(destination)
      }
    },
    deconnecter() {
      clearTimeout(minuteur)
      rappels.clear()
      connecte = false
    },
  }
  return {
    client,
    /** Comme un broker : le message n'arrive qu'à un abonné connecté. */
    envoyer(destination: string, message: object) {
      if (connecte) rappels.get(destination)?.(JSON.stringify(message))
    },
    couper() {
      connecte = false
      ecouteurs?.coupe()
    },
    reconnecter() {
      connecte = true
      ecouteurs?.connecte(true)
    },
  }
}

type Pilote = ReturnType<typeof creerClientDemo>

function Demo({ taille, cloture }: { taille: number, cloture: boolean }) {
  const [serveur] = useState(() => ({ courant: nouveauServeur(taille, cloture) }))
  const mode = useRef(MODES_REST[0])
  const pilote = useRef<Pilote | null>(null)
  const [, redessiner] = useState(0)

  const [api] = useState<ApiClassementEnDirect>(() => ({
    async lireClassementSeance() {
      await new Promise((resoudre) => setTimeout(resoudre, 300))
      if (mode.current === MODES_REST[1]) throw new ErreurHttp(500, { error: 'Erreur du serveur.', request_id: 'demo-0003' })
      if (mode.current === MODES_REST[2]) throw new ErreurHttp(404, { error: 'Cette séance n\'existe pas ou a été supprimée.', request_id: null })
      if (mode.current === MODES_REST[3]) throw new ErreurHttp(401, null)
      const classement = convertirClassementSeance(corps(serveur.courant))
      if (classement === null) throw new Error('Corps de la démo mal formé')
      return classement
    },
    lireCodeAcces: async () => CODE_ACCES,
  }))

  const creerClient = useCallback((): ClientTempsReel => {
    const nouveau = creerClientDemo()
    pilote.current = nouveau
    return nouveau.client
  }, [])

  return (
    <>
      <EcranClassementEnDirect
        idSession={1}
        api={api}
        creerClient={creerClient}
        onNonConnecte={() => window.alert('401 : retour à l\'écran de connexion')}
        onPageSuivante={() => window.alert('« Page suivante du cours » : retour à E5 (/seances/1)')}
        onQuitter={() => window.alert('Retour à l\'éditeur')}
      />
      <div className="demo-panneau" style={{ position: 'fixed', bottom: 8, left: 8, zIndex: 10, display: 'flex', gap: 8, padding: 8, borderRadius: 8, background: 'white', color: 'black', font: '14px system-ui' }}>
        <button
          type="button"
          onClick={() => {
            cloreQuestion(serveur.courant)
            pilote.current?.envoyer(`/topic/sessions/${CODE_ACCES}/classement`, corps(serveur.courant))
            redessiner((n) => n + 1)
          }}
        >
          Clore une question (position {serveur.courant.position + 1})
        </button>
        <button type="button" onClick={() => pilote.current?.couper()}>Couper STOMP</button>
        <button type="button" onClick={() => pilote.current?.reconnecter()}>Reconnecter STOMP</button>
        <label>
          REST{' '}
          <select defaultValue={MODES_REST[0]} onChange={(evenement) => { mode.current = evenement.target.value }}>
            {MODES_REST.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
      </div>
    </>
  )
}

export default function DemoClassement() {
  const [indice, setIndice] = useState(2)
  const { taille, cloture } = SCENARIOS[indice]
  return (
    <>
      {/* `key` : un autre nombre de participants repart d'un faux serveur neuf et d'un écran neuf. */}
      <Demo key={indice} taille={taille} cloture={cloture} />
      <label style={{ position: 'fixed', bottom: 8, right: 8, zIndex: 10, padding: 8, borderRadius: 8, background: 'white', color: 'black', font: '14px system-ui' }}>
        Scénario{' '}
        <select value={indice} onChange={(evenement) => setIndice(Number(evenement.target.value))}>
          {SCENARIOS.map((sc, i) => <option key={sc.libelle} value={i}>{sc.libelle}</option>)}
        </select>
      </label>
    </>
  )
}
