// Libellés du lancement (E3, élément 11) et de l'écran projeté E5 (UC7).
// Repris de la spec quand elle les donne : « Lancer la présentation » (UC7, E3 élément 11), et des maquettes E5 (cahier
// des charges, figures 33 et 34, QUIZZARD-224) : « Question n sur N », « n connectés », « Clore maintenant », « Question
// suivante », « Afficher le classement », « n étudiants sur N ont trouvé ». Les autres sont absents de la spec et du cahier des charges.
// TODO(UC7): libellés provisoires, à valider (plan UC7, question U1). Regroupés ici pour être remplacés en un seul
// endroit. Les messages d'erreur, eux, viennent de la spec (domain/erreursLancement.ts).

const FORMAT_POURCENTAGE = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 })

export const LIBELLES_ANIMATION = {
  // E3, élément 11
  lancer: 'Lancer la présentation',
  // Texte visible du bouton dans la maquette E3 ; le nom accessible garde le nom de l'élément 11.
  lancerCourt: 'Lancer',
  lancementEnCours: 'Lancement…',
  quizALancer: 'Quiz à lancer',
  aucunQuiz: 'Insérez une page de quiz pour pouvoir lancer la présentation.',
  quizIncomplet: 'Une question est incomplète. Complétez-la avant de lancer.',
  reprendre: 'La reprendre',
  terminerEtLancer: 'La terminer et lancer ce quiz',
  autoriser: 'Autoriser',
  annuler: 'Annuler',

  // E5
  chargement: 'Chargement de la séance…',
  connexionPerdue: 'Connexion perdue, reconnexion en cours…',
  question: (position: number, nbQuestions: number) => `Question ${position} sur ${nbQuestions}`,
  connectes: (nombre: number) => nombre > 1 ? 'connectés' : 'connecté',
  rejoindre: 'Rejoindre le quiz',
  qrCode: 'QR code pour rejoindre le quiz',
  quizNote: 'Quiz noté : connexion avec le compte de l\'IUT.',
  enAttente: 'Les étudiants peuvent rejoindre le quiz. Démarrez quand tout le monde est là.',
  questionEnCours: 'Question en cours',
  bonneReponse: 'Bonne réponse',
  ontTrouve: (trouve: number, total: number) =>
    `${trouve} ${trouve > 1 ? 'étudiants' : 'étudiant'} sur ${total} ${trouve > 1 ? 'ont' : 'a'} trouvé`,
  reponsesRecues: 'Réponses reçues',
  reponsesPour: (lettre: string, nombre: number) => `Réponses ${lettre} : ${nombre}`,
  reponsesPourAvecPart: (lettre: string, nombre: number, part: number) =>
    `Réponses ${lettre} : ${nombre}, ${FORMAT_POURCENTAGE.format(part)}`,
  // QUIZZARD-173 : « Oui 3, 75 % ».
  pourcentage: (part: number) => FORMAT_POURCENTAGE.format(part),
  questionClose: 'Réponses closes.',
  demarrer: 'Démarrer',
  suivant: 'Question suivante',
  terminer: 'Terminer',
  // QUIZZARD-181 : remplace « Question suivante » quand la question a été lancée depuis le cours (E13).
  retourCours: 'Retour au cours',
  clore: 'Clore maintenant',
  cloreQuiz: 'Clore le quiz',
  // UC11 : ouvre l'écran projeté E6 « Classement ».
  afficherClassement: 'Afficher le classement',
  confirmerFin: 'Terminer la séance ? Le lien et le QR code ne seront plus valides.',
  confirmerFinBouton: 'Terminer la séance',
  seanceTerminee: 'La séance est terminée. Le lien et le QR code ne sont plus valides.',
  retourEditeur: 'Retour à l\'éditeur',
  reference: 'Référence :',

  // E5, écrans intermédiaires et passage automatique (UC14). TODO(UC14): libellés provisoires.
  ecrans: { BONNE_REPONSE: 'Bonne réponse', REPARTITION: 'Répartition des réponses', CLASSEMENT: 'Classement' },
  participants: (nombre: number) => `${nombre} participant${nombre > 1 ? 's' : ''}`,
  // TODO(UC14) : libellés provisoires, à valider.
  classementEnChargement: 'Classement en cours de chargement…',
  evolution: (places: number) => places === 0
    ? 'Même place'
    : `${Math.abs(places)} place${Math.abs(places) > 1 ? 's' : ''} ${places > 0 ? 'gagnée' : 'perdue'}${Math.abs(places) > 1 ? 's' : ''}`,
  prochainPassage: (secondes: number) => `Question suivante dans ${secondes} s`,
}
