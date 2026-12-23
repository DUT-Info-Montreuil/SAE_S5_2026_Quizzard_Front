// Libellés de l'éditeur E3 absents de la spec (plan UC3, D18).
// TODO(UC3): libellés provisoires, à valider avec l'auteur de l'UC3 (plan UC3, question U2). Regroupés ici pour être
// remplacés en un seul endroit. Les messages d'erreur, eux, viennent de la spec (domain/erreursEditeur.ts).

export const LIBELLES = {
  chargement: 'Chargement de l\'éditeur…',
  recharger: 'Recharger',
  identifiantRequete: 'Identifiant de la requête :',
  version: (numero: number) => `version ${numero}`,
  pagesDuCours: 'Pages du cours',
  // Numéro de la page du PDF (QUIZZARD-155) : une page insérée n'en a pas.
  page: (numeroPage: number) => `Page ${numeroPage}`,
  pageQuiz: 'Page de quiz',
  pageClassement: 'Page de classement',
  // Bouton « + » (élément 3) : question ou classement, d'où un libellé générique (QUIZZARD-155), aussi nom du menu.
  insererPage: 'Insérer une page',
  insererAvant: (numeroPage: number) => `Insérer une page avant la page ${numeroPage}`,
  insererApres: (numeroPage: number) => `Insérer une page après la page ${numeroPage}`,
  insererApresInseree: (nom: string) => `Insérer une page après « ${nom} »`,
  // Poignée d'une page insérée (QUIZZARD-185).
  glisser: 'Glisser pour déplacer',
  insertionEnCours: 'Insertion en cours…',
  // Menu du « + » (QUIZZARD-228).
  // TODO(UC3): libellés provisoires, à valider avec l'équipe ; l'UC3 prévoit encore de choisir le quiz.
  ajouterQuestion: 'Question',
  ajouterClassement: 'Classement',
  ajouterQuestionNouveauQuiz: 'Question dans un nouveau quiz',
  inserer: 'Insérer',
  annuler: 'Annuler',
  apercu: 'Aperçu de la page',
  apercuIndisponible: 'Aperçu indisponible.',
  questionAParametrer: 'Question à paramétrer',
  horsPerimetre: (elements: string) => `Éléments ${elements} : hors périmètre UC3`,
  // Retrait et déplacement d'une page de quiz : textes fixés par l'équipe (26/11/2026), absents du cahier des charges.
  retirer: 'Retirer',
  deplacer: 'Déplacer',
  retraitTitre: 'Retirer cette page de quiz ?',
  retraitTexte: (titreQuiz: string) => `La question reste enregistrée dans le quiz « ${titreQuiz} ».`,
  // Suppression de la question d'une page de quiz (QUIZZARD-143) : absents du cahier des charges. Valeurs provisoires,
  // à valider ; seul « Supprimer la question » vient des consignes du back.
  supprimerQuestion: 'Supprimer la question',
  supprimer: 'Supprimer',
  suppressionTitre: 'Supprimer cette question ?',
  suppressionTexte: (titreQuiz: string) => 'La question et sa page seront retirées du cours. C\'est définitif : vous ne '
    + `pourrez pas la restaurer. Le quiz « ${titreQuiz} » et les résultats des séances passées sont conservés.`,
  // Élément 9 (UC6) : libellé de la maquette (docs/maquettes/Capture d'écran 2026-11-26 102631.png).
  reappliquer: (version: number) => `Réappliquer les quiz de la v${version}`,
  quizAReappliquer: (nombre: number) => `${nombre} quiz à réappliquer`,
  // Détail d'une page de classement dans la bande des pages (maquette : « Classement · cumulé »).
  classement: 'Classement',

  // UC11 « Intégrer le classement au cours » : dialogue de choix du classement, retrait d'une page de
  // classement. « Aucun classement » est le texte du dossier (étapes fonctionnelles, N4) ; les autres libellés
  // sont absents de la spec.
  // TODO(UC11): libellés provisoires, à valider avec l'auteur de l'UC11 (plan UC11, question U1).
  choixClassementTitre: 'Choisir le classement',
  classementsLegende: 'Classement de la nouvelle page',
  classementsChargement: 'Chargement des classements…',
  aucunClassement: 'Aucun classement',
  aucunClassementAide: 'Créez-en un dans',
  mesClassements: 'Mes classements',
  reessayer: 'Réessayer',
  actionsPageQuiz: 'Actions sur la page de quiz',
  actionsPageClassement: 'Actions sur la page de classement',
  retraitClassementTitre: 'Retirer cette page de classement ?',
  retraitClassementTexte: (nom: string) => `Le classement « ${nom} » reste enregistré.`,
  retraitClassementSansNom: 'Le classement reste enregistré.',
}
