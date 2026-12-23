// Libellés de l'écran projeté E13 « Présentation du cours » (QUIZZARD-181). « Précédent », « Suivant », « Lancer la
// question », « Afficher le classement » et « Page n / N » viennent du ticket et de ses maquettes ; les autres sont
// absents de la spec.
// TODO(QUIZZARD-181): libellés provisoires, à valider. Regroupés ici pour être remplacés en un seul endroit.

export const LIBELLES_PRESENTATION = {
  chargement: 'Chargement du cours…',
  reessayer: 'Réessayer',
  sansCours: 'Continuer sans le cours',
  reference: 'Référence :',

  precedent: 'Précédent',
  suivant: 'Suivant',
  reperes: 'Repères du cours',
  page: (numero: number) => `Page ${numero}`,
  pageSur: (numero: number, nbPages: number) => `Page ${numero} / ${nbPages}`,
  question: (rang: number) => `Question ${rang}`,
  questionSur: (rang: number, nbQuestions: number) => `Question ${rang} / ${nbQuestions}`,
  questionCourte: (rang: number | null) => `Q${rang ?? ''}`,
  autreQuiz: 'Question d\'un autre quiz',
  classement: 'Classement',

  lancerQuestion: 'Lancer la question',
  dejaPosee: 'Cette question a déjà été posée.',
  autreQuizExplication: (titre: string | null) =>
    `Cette question fait partie d'un autre quiz${titre === null ? '' : ` (${titre})`} : elle ne peut pas être lancée dans cette séance. Passez à la page suivante.`,
  precedenteNonPosee: (rang: number) => `La question ${rang} n'a pas encore été posée. Les questions se posent dans l'ordre du cours.`,
  allerQuestion: (rang: number) => `Aller à la question ${rang}`,
  afficherClassement: 'Afficher le classement',

  questionsAPoser: (nombre: number) => `${nombre} question${nombre > 1 ? 's' : ''} à poser`,
}
