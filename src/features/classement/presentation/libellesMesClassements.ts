// Libellés de E4 « Mes classements » (UC10). Repris de la maquette E4 et du dossier UC10 quand ils les donnent ;
// les autres sont marqués « provisoire ».

export const LIBELLES_MES_CLASSEMENTS = {
  ecran: 'Mes classements',
  mesCours: 'Mes cours',
  nouveau: 'Nouveau classement',
  liste: 'Mes classements',
  vide: 'Aucun classement pour l\'instant.',
  resume: (nbQuiz: number, nbCours: number) => `${nbQuiz} quiz · ${nbCours} cours`,
  nom: 'Nom du classement',
  quizRelies: 'Quiz reliés',
  enregistrer: 'Enregistrer',
  enregistrement: 'Enregistrement…', // provisoire
  chargement: 'Chargement…', // provisoire
  reessayer: 'Réessayer', // provisoire
  reference: 'Référence :', // provisoire
  aucunQuiz: 'Aucun quiz dans vos cours : insérez une page de quiz dans un cours pour pouvoir le classer.', // provisoire
  aucuneCoche: 'Cochez au moins un quiz.', // provisoire
  simple: 'Classement simple : le score du quiz coché.', // provisoire
  cumule: (nbQuiz: number, nbCours: number) =>
    `Les scores des ${nbQuiz} quiz cochés sont additionnés (${nbCours} cours).`, // d'après la maquette
  cumuleParticipants: (nbQuiz: number, n: number) =>
    `Les scores des ${nbQuiz} quiz cochés sont additionnés pour ${n} participant${n > 1 ? 's' : ''}.`, // maquette
  choisir: 'Choisissez un classement ou créez-en un.', // provisoire
  // Détail d'un classement (QUIZZARD-164) : hors du dossier UC10, textes provisoires.
  participants: (n: number) => `${n} participant${n > 1 ? 's' : ''}`, // provisoire
  archive: '(archivé)', // QUIZZARD-168
  seances: (n: number) => `${n} séance${n > 1 ? 's' : ''} close${n > 1 ? 's' : ''}`, // provisoire
  total: 'Classement total', // provisoire
  colRang: 'Rang', // provisoire
  colPseudonyme: 'Pseudonyme', // provisoire
  colScore: 'Score total', // provisoire
  colSeances: 'Séances', // provisoire
  aucuneSeance: 'Aucune séance close pour ces quiz : le classement se remplira à la fin de la première séance.', // provisoire
  // Modifier et supprimer un classement (QUIZZARD-165) : hors du dossier UC10, textes provisoires.
  modifier: 'Modifier le classement', // provisoire
  aucuneModification: 'Aucune modification à enregistrer.', // provisoire
  supprimer: 'Supprimer', // provisoire
  supprimerClassement: 'Supprimer le classement', // provisoire
  suppressionTitre: 'Supprimer ce classement ?', // provisoire
  suppressionTexte: (nom: string) =>
    `Le classement « ${nom} » sera supprimé, ainsi que ses pages insérées dans vos cours. Les quiz et leurs scores sont conservés.`, // provisoire
  suppressionEnCours: 'Suppression…', // provisoire
  annuler: 'Annuler', // provisoire
}
