// Libellés de E12 « Administration » (UC20). Repris de la maquette E12 (cahier, figure 40) quand elle les donne ;
// les autres sont marqués « provisoire » (plan UC20, Q3).

import type { SuppressionReussie } from '../application/useSuppressionContenus.ts'
import { formaterTaille } from '../domain/contenus.ts'
import type { Impact } from '../domain/contenus.ts'

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

export const LIBELLES_ADMINISTRATION = {
  ecran: 'Administration • Stockage', // maquette
  // Élément 3
  contenus: 'Contenus, du plus volumineux au plus léger', // maquette
  colEnseignant: 'Enseignant', // maquette
  colContenu: 'Cours ou quiz', // maquette
  colTaille: 'Taille', // maquette
  colSeances: 'Séances conservées', // maquette
  colDerniere: 'Dernière séance', // maquette
  colAction: 'Action', // provisoire (colonne sans titre sur la maquette, nommée pour les lecteurs d'écran)
  typeCours: 'cours', // maquette
  typeQuiz: 'quiz', // maquette
  archive: 'Archivé', // maquette
  sansSeance: '–', // maquette
  aucunContenu: 'Aucun cours ni quiz.', // provisoire
  rappelHistorique:
    'Supprimer retire les fichiers volumineux : l\'historique des séances (questions, réponses, scores) est toujours conservé.', // maquette
  // Élément 4
  orphelins: 'Fichiers orphelins', // maquette
  aucunOrphelin: 'Aucun fichier orphelin.', // provisoire
  // Élément 5
  supprimer: 'Supprimer', // maquette
  supprimerCible: (nom: string) => `Supprimer « ${nom} »`, // provisoire (nom accessible du bouton)
  // Fenêtre de confirmation (E12-5 : « fenêtre de confirmation ») : textes provisoires.
  confirmationTitre: (nom: string) => `Supprimer « ${nom} » ?`, // provisoire
  confirmationImpact: ({ action, taille, nombreSeances }: Impact, genre: 'cours' | 'quiz' | 'fichier') => {
    if (action === 'ARCHIVE') {
      const ce = genre === 'cours' ? 'Ce cours' : 'Ce quiz'
      return `${ce} a ${pluriel(nombreSeances, 'séance')} ${nombreSeances > 1 ? 'conservées' : 'conservée'} : il sera archivé et ses fichiers volumineux supprimés (environ ${formaterTaille(taille)} libérés).`
    }
    if (genre === 'fichier') return `Ce fichier sera supprimé (${formaterTaille(taille)} libérés).`
    const ce = genre === 'cours' ? 'Ce cours' : 'Ce quiz'
    return `${ce} n'a aucune séance : il sera supprimé entièrement (environ ${formaterTaille(taille)} libérés).`
  }, // provisoire
  confirmationHistorique: 'L\'historique des séances (questions, réponses, scores) est conservé.', // provisoire
  confirmationIrreversible: 'Cette action est irréversible, hors restauration de la sauvegarde quotidienne.', // provisoire, d'après le cahier §3.5.2.4
  annuler: 'Annuler', // provisoire
  confirmer: 'Supprimer', // provisoire
  suppressionEnCours: 'Suppression…', // provisoire
  // Résultat (E12-5 : « Affiche l'espace libéré et rappelle que l'historique des séances est conservé »)
  reussie: ({ nom, resultat, espaceLibere, nombreSeancesConservees }: SuppressionReussie) => {
    const fait = resultat === 'ARCHIVE' ? 'archivé' : 'supprimé'
    const historique = nombreSeancesConservees > 0
      ? ` L'historique des séances est conservé (${pluriel(nombreSeancesConservees, 'séance')}).`
      : ' L\'historique des séances est conservé.'
    return `« ${nom} » ${fait} : ${formaterTaille(espaceLibere)} libérés.${historique}`
  }, // provisoire
  // Communs
  chargement: 'Chargement…', // provisoire
  reessayer: 'Réessayer', // provisoire
  reference: 'Référence :', // provisoire
}
