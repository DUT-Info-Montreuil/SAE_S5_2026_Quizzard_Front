// Libellés de l'écran E10 « Résultats de la séance » (UC17). Repris de la maquette (figure 38) et du cahier des charges
// (§5.2.8) quand ils y sont : « Réponses libres à corriger », « Exporter en CSV », « Réussite moyenne », « Participants »,
// « Score moyen », « Temps moyen par réponse », « identité non vérifiée », « Étudiant… ». Les messages d'erreur viennent
// du dossier de conception (domain/erreursResultat.ts).
// TODO(UC17): les autres libellés sont absents de la spec : provisoires, à valider avec l'auteur de l'UC17 (plan UC17,
// question U1). Regroupés ici pour être remplacés en un seul endroit.

export const LIBELLES_RESULTATS = {
  // En-tête et élément 1
  resultats: 'Résultats',
  retourCours: 'Mes cours',
  // Liste des séances d'un cours (QUIZZARD-191) : textes absents de la spec, provisoires.
  retourSeances: 'Séances',
  seancesTitre: 'Séances terminées',
  quizNote: 'Noté',
  quizNonNote: 'Non noté',
  nbParticipants: (nombre: number) => `${nombre} participant${nombre > 1 ? 's' : ''}`,
  coursArchive: 'Cours archivé',
  filtreNote: 'Quiz noté',
  noteToutes: 'Noté ou non',
  noteNotees: 'Notées',
  noteNonNotees: 'Non notées',
  filtreEtudiant: 'Étudiant',
  etudiantPlaceholder: 'Étudiant…',
  filtreDate: 'Date',
  dateToutes: 'Toutes les dates',
  filtreSeance: 'Séance',
  aucuneSeanceListee: 'Aucune séance',
  // E10Bis « Résultats d'un classement » (QUIZZARD-223) : textes absents de la spec, provisoires.
  resultatsClassement: 'Résultats du classement',
  retourClassements: 'Mes classements',
  filtreClassement: 'Classement',
  resumeClassement: (nbQuiz: number, nbCours: number, nbParticipants: number, cumule: boolean) =>
    `${nbQuiz} quiz · ${nbCours} cours · ${nbParticipants} participant${nbParticipants > 1 ? 's' : ''} · classement ${cumule ? 'cumulé' : 'simple'}`,
  syntheseClassement: 'Synthèse du classement',
  quizRelies: 'Quiz reliés',
  meilleurScore: 'Meilleur score',
  parSeance: 'Résultats par séance',
  reussi: 'de réussite',
  nonReussi: 'non réussi',
  colSeances: 'Séances',
  sansSeance: (titres: readonly string[]) => `Sans séance jouée : ${titres.join(', ')}.`,
  aucuneSeanceClassement: 'Aucune séance jouée pour ces quiz.',
  // Séance terminée qui a eu au moins un participant : la seule que le classement compte.
  seancesJouees: 'Séances jouées',
  // Points d'un étudiant (QUIZZARD-225)
  detailEtudiant: (pseudonyme: string) => `Points de ${pseudonyme} par séance`,
  chargementDetail: 'Chargement du détail…',
  detailIndisponible: 'Le détail de cet étudiant n\'est pas disponible. Ouvrez une séance pour voir ses points.',
  aucunParticipantClassement: 'Aucun participant dans ce classement.',
  // États
  chargementSeances: 'Chargement des séances…',
  chargementResultats: 'Chargement des résultats…',
  aucuneSeance: 'Aucune séance terminée pour ce cours.',
  aucuneSeanceFiltres: 'Aucune séance ne correspond aux filtres.',
  reessayer: 'Réessayer',
  retourMesCours: 'Retour à mes cours',
  reference: 'Référence :',
  // Séance affichée
  titreSeance: (date: string) => `Séance du ${date}`,
  annonceSeance: (date: string) => `Résultats de la séance du ${date}`,
  resume: (nbQuestions: number, nbParticipants: number, estNote: boolean) =>
    `${nbQuestions} question${nbQuestions > 1 ? 's' : ''} · ${nbParticipants} participant${nbParticipants > 1 ? 's' : ''} · ${estNote ? 'quiz noté' : 'quiz non noté'}`,
  // Bandeau : un quiz noté qui a encore des réponses à examiner ne sert pas à l'évaluation (back, DESIGN §5)
  nonUtilisable: (nombre: number) =>
    `Quiz noté non utilisable pour l'évaluation : ${nombre} réponse${nombre > 1 ? 's' : ''} libre${nombre > 1 ? 's' : ''} ` +
    'reste' + (nombre > 1 ? 'nt' : '') + ' à examiner.',
  // Éléments 4 et 5 : emplacements, désactivés jusqu'aux UC16 et UC18 (plan UC17, D6)
  reponsesACorriger: (nombre: number) => `${nombre} réponse${nombre > 1 ? 's' : ''} libre${nombre > 1 ? 's' : ''} à corriger`,
  exporterCsv: 'Exporter en CSV',
  aVenirUc16: 'À venir (UC16)',
  // UC16 : lien de chaque question à réponse libre vers E11 (provisoire, plan UC16, Q3)
  corriger: 'Corriger', // provisoire
  corrigerQuestion: (numero: number) => `Corriger les réponses de la question ${numero}`, // provisoire
  aVenirUc18: 'À venir (UC18)',
  // Cartes de synthèse
  syntheseTitre: 'Synthèse de la séance',
  reussiteMoyenne: 'Réussite moyenne',
  participants: 'Participants',
  scoreMoyen: 'Score moyen',
  tempsMoyen: 'Temps moyen par réponse',
  // Élément 2 : par question
  parQuestion: 'Résultats par question',
  colQuestion: 'Question',
  colRepartition: 'Répartition des réponses',
  colReussite: 'Réussite',
  colTemps: 'Temps moyen',
  question: (position: number) => `Question ${position}`,
  typeQcm: 'QCM',
  typeLibre: 'Libre',
  typeRelier: 'Relier',
  aucuneReponse: 'Aucune réponse',
  // QUIZZARD-147 : texte de remplacement de l'image d'une proposition. Provisoire, absent du dossier.
  imageProposition: (cle: string) => `Image de la proposition ${cle}`,
  // Élément 3 : par participant
  parParticipant: 'Résultats par participant',
  colRang: 'Rang',
  colIdentite: 'Identité',
  colPseudo: 'Pseudo',
  colTotal: 'Total',
  identiteNonVerifiee: 'identité non vérifiée',
  identiteAbsente: '—',
  aucunParticipant: 'Aucun participant dans cette séance.',
  aucunEtudiant: 'Aucun étudiant ne correspond.',
  etudiantsAffiches: (affiches: number, total: number) => `${affiches} sur ${total} participants`,
}
