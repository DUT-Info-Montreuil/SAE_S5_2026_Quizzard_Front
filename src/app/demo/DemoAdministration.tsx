// DÉMO de l'écran E12 « Administration », partie UC20 (plan UC20, D9), sans back :
// http://localhost:5173/demo/administration, en développement seulement (route absente du build de production). L'écran
// est le vrai `EcranAdministration` : seule l'API est fausse. Contenus et fichiers orphelins de la maquette (figure 40).
// Un sélecteur change le comportement du faux serveur : contenu déjà supprimé (404), refus (409), erreur 500 à la
// suppression, liste en panne, panne réseau, session expirée, lenteur. Le faux serveur suit la règle du cahier
// (figure 26) : un contenu qui a des séances est archivé, les autres sont supprimés.

import { useState } from 'react'
import { ErreurHttp } from '../../shared/http/ErreurHttp.ts'
import type { ApiAdministration } from '../../features/administration/application/useSuppressionContenus.ts'
import type { Cible, Contenu, FichierOrphelin } from '../../features/administration/domain/contenus.ts'
import { EcranAdministration } from '../../features/administration/presentation/EcranAdministration.tsx'

const DELAI_MS = 500
const SCENARIOS = [
  'Normal (maquette)',
  'Aucun contenu',
  'Contenu déjà supprimé (404)',
  'Séance en cours (409)',
  'Erreur serveur à la suppression (500)',
  'Liste des contenus en panne (500)',
  'Panne réseau à la suppression',
  'Session expirée (401)',
  'Lenteur (3 s)',
] as const
type Scenario = (typeof SCENARIOS)[number]

const Mo = 1024 * 1024
const Go = 1024 * Mo

const MAQUETTE: Contenu[] = [
  { type: 'COURS', id: 1, titre: 'CM 2 Réseaux', numeroVersion: 4, enseignant: 'J. Martin', taille: 1.8 * Go, nombreSeances: 6, dateDerniereSeance: '2026-09-12T10:00:00+02:00', archive: false },
  { type: 'COURS', id: 2, titre: 'TP Bases de données', numeroVersion: 2, enseignant: 'S. Petit', taille: 1.2 * Go, nombreSeances: 3, dateDerniereSeance: '2026-10-03T14:00:00+02:00', archive: false },
  { type: 'COURS', id: 3, titre: 'CM 1 Programmation avancée', numeroVersion: 3, enseignant: 'L. Roux', taille: 640 * Mo, nombreSeances: 9, dateDerniereSeance: '2026-10-06T09:00:00+02:00', archive: false },
  { type: 'QUIZ', id: 7, titre: 'Quiz révision S3', numeroVersion: null, enseignant: 'J. Martin', taille: 210 * Mo, nombreSeances: 2, dateDerniereSeance: '2026-06-19T11:00:00+02:00', archive: true },
  { type: 'COURS', id: 4, titre: 'Cours test (sans séance)', numeroVersion: null, enseignant: 'S. Petit', taille: 95 * Mo, nombreSeances: 0, dateDerniereSeance: null, archive: false },
  { type: 'QUIZ', id: 8, titre: 'Quiz images chapitre 4', numeroVersion: null, enseignant: 'L. Roux', taille: 48 * Mo, nombreSeances: 1, dateDerniereSeance: '2026-09-28T16:00:00+02:00', archive: false },
]

const ORPHELINS: FichierOrphelin[] = [
  { idFichier: 'f-3f9a', nom: 'import_3f9a.pdf.part', taille: 412 * Mo, date: '2026-09-14T08:00:00+02:00' },
  { idFichier: 'i-77c1', nom: 'img_77c1.png', taille: 3.4 * Mo, date: '2026-10-02T08:00:00+02:00' },
  { idFichier: 'i-09be', nom: 'img_09be.webp', taille: 1.1 * Mo, date: '2026-10-05T08:00:00+02:00' },
]

const erreur = (statut: number, code: string, error: string) => new ErreurHttp(statut, { error, request_id: 'demo-0001', code })
const attente = (ms: number, signal?: AbortSignal) => new Promise<void>((resoudre, rejeter) => {
  const minuterie = window.setTimeout(resoudre, ms)
  signal?.addEventListener('abort', () => {
    window.clearTimeout(minuterie)
    rejeter(new DOMException('Annulé', 'AbortError'))
  })
})

function creerApi(scenario: Scenario): ApiAdministration {
  let contenus = scenario === 'Aucun contenu' ? [] : MAQUETTE.map((c) => ({ ...c }))
  let orphelins = scenario === 'Aucun contenu' ? [] : ORPHELINS.map((f) => ({ ...f }))
  const delai = scenario === 'Lenteur (3 s)' ? 3000 : DELAI_MS

  async function simuler(operation: 'LIRE_CONTENUS' | 'LIRE_ORPHELINS' | 'SUPPRIMER', signal?: AbortSignal) {
    await attente(delai, signal)
    if (scenario === 'Session expirée (401)') throw new ErreurHttp(401, { error: 'Vous devez être connecté.', request_id: 'demo-0001' })
    if (operation === 'LIRE_CONTENUS' && scenario === 'Liste des contenus en panne (500)') throw erreur(500, 'ERREUR_SERVEUR', 'Erreur interne.')
    if (operation !== 'SUPPRIMER') return
    switch (scenario) {
      case 'Contenu déjà supprimé (404)': throw erreur(404, 'CONTENU_INTROUVABLE', 'Contenu introuvable.')
      case 'Séance en cours (409)': throw erreur(409, 'SEANCE_EN_COURS', 'Une séance de ce contenu est en cours : réessayez après sa clôture.')
      case 'Erreur serveur à la suppression (500)': throw erreur(500, 'ERREUR_SERVEUR', 'Erreur interne.')
      case 'Panne réseau à la suppression': throw new TypeError('Failed to fetch')
      default:
    }
  }

  return {
    listerContenus: async (signal) => {
      await simuler('LIRE_CONTENUS', signal)
      return contenus.map((c) => ({ ...c }))
    },
    listerFichiersOrphelins: async (signal) => {
      await simuler('LIRE_ORPHELINS', signal)
      return orphelins.map((f) => ({ ...f }))
    },
    supprimerContenu: async (cible: Cible, signal) => {
      await simuler('SUPPRIMER', signal)
      if (cible.genre === 'ORPHELIN') {
        orphelins = orphelins.filter((f) => f.idFichier !== cible.fichier.idFichier)
        return { resultat: 'SUPPRIME', espaceLibere: cible.fichier.taille, nombreSeancesConservees: 0 }
      }
      const { type, id, taille, nombreSeances } = cible.contenu
      if (nombreSeances === 0) {
        contenus = contenus.filter((c) => !(c.type === type && c.id === id))
        return { resultat: 'SUPPRIME', espaceLibere: taille, nombreSeancesConservees: 0 }
      }
      // Archivé : les fichiers volumineux partent, il reste les données de l'historique (taille inventée).
      const reste = Math.min(taille, 2 * Mo)
      contenus = contenus.map((c) => c.type === type && c.id === id ? { ...c, archive: true, taille: reste } : c)
      return { resultat: 'ARCHIVE', espaceLibere: taille - reste, nombreSeancesConservees: nombreSeances }
    },
  }
}

/** Écran de démo pour un scénario : remonté (état neuf, faux serveur neuf) à chaque changement de scénario. */
function Banc({ scenario }: { scenario: Scenario }) {
  const [api] = useState(() => creerApi(scenario))
  return <EcranAdministration api={api} onNonConnecte={() => window.alert('Retour à la connexion (401).')} />
}

export default function DemoAdministration() {
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[0])
  return (
    <>
      <label>
        Comportement du faux serveur{' '}
        <select value={scenario} onChange={(evenement) => setScenario(evenement.target.value as Scenario)}>
          {SCENARIOS.map((nom) => <option key={nom}>{nom}</option>)}
        </select>
      </label>
      <Banc key={scenario} scenario={scenario} />
    </>
  )
}
