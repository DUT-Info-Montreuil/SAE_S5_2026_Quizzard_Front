// Libellés de l'écran E11 « Correction des réponses libres » (UC16). Repris de la maquette (figure 39) et du cahier des
// charges (§ 5.2.9) quand ils y sont : « Correction des réponses libres », « Résultats », « Motifs », « Valider »,
// « Refuser », « Acceptée par motif », « À examiner », « étudiants », « Effet sur les scores », « points répartis sur N
// participants », « Enregistrer et recalculer ». Les messages d'erreur viennent du dossier de conception
// (domain/erreursCorrection.ts).
// TODO(UC16): les autres libellés sont absents de la spec : provisoires, à valider avec l'auteur de l'UC16 (plan UC16,
// question Q4). Regroupés ici pour être remplacés en un seul endroit.

import type { ModeMotif, StatutGroupe } from '../domain/correction.ts'

export const LIBELLES_CORRECTION = {
  // En-tête
  titrePage: 'Correction des réponses libres',
  retourResultats: 'Résultats',
  // Question et motifs (élément 1)
  motifs: 'Motifs',
  aucunMotif: 'Aucun motif',
  motifRegex: 'expression régulière', // provisoire
  motifTexte: 'texte', // provisoire
  // Test d'un motif (élément 4) : la maquette dit « Ajouter un motif », le back teste seulement (plan UC16, Q2)
  testerMotif: 'Tester un motif', // provisoire
  champMotif: 'Motif à tester', // provisoire
  modeMotif: 'Mode du motif', // provisoire
  modes: { SIMPLE: 'Texte', REGEX: 'Expression régulière' } satisfies Record<ModeMotif, string>, // provisoire
  testEnCours: 'Test en cours…', // provisoire
  testAucun: 'Aucun groupe à examiner ne correspond à ce motif.', // provisoire
  testFait: (nbAcceptes: number, nbProposes: number) =>
    `${nbAcceptes} ${nbAcceptes > 1 ? 'groupes à examiner acceptés' : 'groupe à examiner accepté'} : ${
      nbProposes === 0 ? 'déjà décidé, rien à proposer.' : `« Valider » est proposé pour ${nbProposes}.`}`, // provisoire
  // Groupes de réponses (éléments 2 et 3)
  groupes: 'Groupes de réponses', // provisoire
  groupesZone: 'Défilement des groupes de réponses', // provisoire
  colReponse: 'Réponse', // provisoire
  colEtudiants: 'Étudiants',
  colStatut: 'Statut', // provisoire
  colDecision: 'Décision', // provisoire
  etudiants: (n: number) => n > 1 ? 'étudiants' : 'étudiant',
  statuts: {
    ACCEPTEE_PAR_MOTIF: 'Acceptée par motif',
    A_EXAMINER: 'À examiner',
    VALIDEE: 'Validée', // provisoire
    REFUSEE: 'Refusée', // provisoire
  } satisfies Record<StatutGroupe, string>,
  valider: 'Valider',
  refuser: 'Refuser',
  validerGroupe: (texte: string) => `Valider « ${texte} »`,
  refuserGroupe: (texte: string) => `Refuser « ${texte} »`,
  aEnregistrer: 'À enregistrer', // provisoire
  // Reste à examiner (plan UC16, D8)
  resteAExaminer: (n: number) => `${n} ${n > 1 ? 'réponses restent' : 'réponse reste'} à examiner.`, // provisoire
  toutCorrige: 'Toutes les réponses sont corrigées.', // provisoire
  // Effet sur les scores (éléments 5 et 6)
  effetTitre: 'Effet sur les scores',
  effetAucuneDecision: 'Aucune décision à enregistrer.', // provisoire
  effetADecider: (n: number) => `${n} ${n > 1 ? 'décisions à enregistrer' : 'décision à enregistrer'}.`, // provisoire
  effetRepartis: (nbParticipants: number) =>
    `points répartis sur ${nbParticipants} ${nbParticipants > 1 ? 'participants' : 'participant'}`,
  effetPointsLu: (signe: string, valeur: string) => `${signe}${valeur} points`,
  effetResume: (nbGroupes: number, nbReponses: number) =>
    `${nbGroupes} ${nbGroupes > 1 ? 'groupes corrigés' : 'groupe corrigé'}, ${nbReponses} ${nbReponses > 1 ? 'réponses modifiées' : 'réponse modifiée'}.`, // provisoire
  effetAucunScore: 'Aucun score n\'a changé.', // provisoire
  effetNonEnregistrees: 'Des décisions ne sont pas encore enregistrées.', // provisoire
  listeParticipants: 'Scores modifiés', // provisoire
  hausse: 'hausse', // provisoire
  baisse: 'baisse', // provisoire
  stable: 'inchangé', // provisoire
  enregistrer: 'Enregistrer et recalculer',
  enregistrement: 'Enregistrement…', // provisoire
  // États
  chargement: 'Chargement des réponses…', // provisoire
  reessayer: 'Réessayer', // provisoire
  recharger: 'Recharger', // provisoire
  retourAuxResultats: 'Retour aux résultats', // provisoire
  reference: 'Référence :', // provisoire
  aucunGroupe: 'Aucune réponse à corriger pour cette question.', // provisoire
} as const
