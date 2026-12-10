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
  choisir: 'Choisissez un classement ou créez-en un.', // provisoire
  // TODO(UC10): modifier les quiz reliés et le détail du classement sont hors du cas (PUT, UC12).
  detailAVenir: 'Le détail du classement et la modification des quiz reliés arrivent bientôt.', // provisoire
}
