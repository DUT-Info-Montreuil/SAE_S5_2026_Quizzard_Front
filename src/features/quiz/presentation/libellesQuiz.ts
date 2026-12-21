// Libellés de l'édition d'une page de quiz dans E3 (éléments 5 à 18).
// Repris de la maquette (docs/maquettes/Capture d'écran 2026-11-26 102631.png) et de la « Charte Editeur ». Les autres
// sont marqués « provisoire ».
// TODO(UC4): libellés à valider avec l'auteur des UC4, UC5, UC13 et UC14.

import type { ModeMotif, TypeEcranIntermediaire, TypeQuestion } from '../domain/questionEditee.ts'

const FORMAT_POINTS = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const LIBELLES_TYPES = { QCM: 'QCM', POINTS_A_RELIER: 'Relier', REPONSE_LIBRE: 'Libre' } satisfies Record<TypeQuestion, string>

export const LIBELLES_QUIZ = {
  // Barre du quiz (éléments 14 et 17)
  pageQuiz: 'Page quiz',
  entrePages: (avant: number, apres: number) => `entre la page ${avant} et la page ${apres}`,
  avantPage: (apres: number) => `avant la page ${apres}`, // provisoire
  apresPage: (avant: number) => `après la page ${avant}`, // provisoire
  mode: 'Mode',
  nonNote: 'Non noté',
  note: 'Noté',
  coursEnSeance: 'Cours en séance',
  monEcran: 'Mon écran',
  aussiTelephones: 'Aussi sur téléphones',

  // Aperçu (élément 4) et image (élément 18)
  entete: (titreQuiz: string, numero: number, total: number) => `${titreQuiz} · Question ${numero} sur ${total}`,
  enonceVide: 'Énoncé de la question', // provisoire
  duree: (secondes: number) => `${secondes} s`,
  image: 'Image de la question',
  formatsImage: 'PNG, JPEG ou WebP · 2 Mo maximum',
  remplacer: 'Remplacer',
  retirer: 'Retirer',
  bonneReponse: 'Bonne réponse',
  saisieEtudiant: 'Saisie de l\'étudiant (texte libre)', // maquette, figure 31
  envoiImage: 'Envoi de l\'image…', // provisoire
  // Question incomplète (UC4) : les phrases détaillées viennent du back (`manques`).
  incomplete: 'Question incomplète', // provisoire
  // Dossier UC4 : message affiché avant de modifier une question déjà jouée.
  questionJouee: 'Cette question a déjà été jouée : vos modifications créeront une nouvelle version, les résultats passés restent inchangés.',
  enregistree: 'Question enregistrée.', // provisoire
  chargementQuestion: 'Chargement de la question…', // provisoire
  reessayer: 'Réessayer', // provisoire
  recharger: 'Recharger', // provisoire
  reference: 'Référence', // provisoire

  // Question (éléments 5 à 7)
  typeQuestion: 'Type de question',
  types: LIBELLES_TYPES,
  typesLongs: {
    QCM: 'QCM', POINTS_A_RELIER: 'Points à relier', REPONSE_LIBRE: 'Réponse libre',
  } satisfies Record<TypeQuestion, string>,
  enonce: 'Énoncé',
  reponses: 'Réponses',
  proposition: (lettre: string) => `Proposition ${lettre}`,
  marquerBonne: (lettre: string) => `${lettre} est une bonne réponse`,
  ajouterProposition: '+ Proposition', // provisoire
  retirerProposition: (lettre: string) => `Retirer la proposition ${lettre}`, // provisoire
  gauche: (n: number) => `Élément ${n} à gauche`, // provisoire
  droite: (n: number) => `Élément ${n} à droite`, // provisoire
  ajouterPaire: '+ Paire', // provisoire
  retirerPaire: (n: number) => `Retirer la paire ${n}`, // provisoire
  // Image d'une réponse (QUIZZARD-147) : libellés provisoires, absents du dossier. `reponse` : « proposition A »,
  // « élément 2 à gauche ».
  imageReponse: (reponse: string) => `Image de la ${reponse}`, // provisoire
  ajouterImageReponse: (reponse: string) => `Ajouter une image à la ${reponse}`, // provisoire
  retirerImageReponse: (reponse: string) => `Retirer l'image de la ${reponse}`, // provisoire
  reponseProposition: (lettre: string) => `proposition ${lettre}`, // provisoire
  reponseElement: (n: number, cote: 'gauche' | 'droite') => `réponse ${n} à ${cote}`, // provisoire
  // Motifs de réponse libre (élément 13) : libellés provisoires (plan UC4, Q2).
  motif: (n: number) => `Motif ${n}`, // provisoire
  modeMotif: (n: number) => `Mode du motif ${n}`, // provisoire
  modes: { SIMPLE: 'Texte', REGEX: 'Expression régulière' } satisfies Record<ModeMotif, string>, // provisoire
  motifsAcceptes: 'Motifs acceptés', // maquette, figure 31
  ajouterMotif: '+ Ajouter un motif', // maquette, figure 31
  retirerMotif: (n: number) => `Retirer le motif ${n}`, // provisoire
  tester: 'Tester', // provisoire
  testerMotif: (n: number) => `Tester le motif ${n}`, // provisoire
  exemple: 'Exemple de réponse', // provisoire
  exempleMotif: (n: number) => `Exemple de réponse pour le motif ${n}`, // provisoire
  testEnCours: 'Test en cours…', // provisoire
  correspond: 'Correspond', // provisoire
  neCorrespondPas: 'Ne correspond pas', // provisoire

  // Changement de type : confirmation (dossier UC4 : « le navigateur demande une confirmation »), texte provisoire.
  changerTypeTitre: 'Changer de type de question ?', // provisoire
  changerTypeTexte: 'Les réponses déjà saisies seront effacées ; l\'énoncé et l\'image sont conservés.', // provisoire
  changerType: 'Changer de type', // provisoire
  annuler: 'Annuler', // provisoire

  // Barème (éléments 12 et 8)
  bareme: 'Barème',
  pointsMax: 'Points maximum',
  decroissance: 'Décroissance, moitié des points à la limite',
  pointsPartiels: 'Points partiels',
  dureeMax: 'Durée maximale',
  // UC13 : « Durée du quiz (30 s) » est le libellé de l'UC5 (dossier) ; sans valeur connue, texte provisoire.
  dureeDuQuiz: (secondes: number | null) => secondes === null ? 'Durée du quiz' : `Durée du quiz (${secondes} s)`,
  secondes: 's',
  dureesProposees: 'Durées proposées', // provisoire
  pointsPartielsSansObjet: 'Sans objet pour une réponse libre : tout ou rien.', // provisoire
  // Aperçu (élément 4) : la phrase du dossier UC13, valeurs du serveur ; sans décroissance, texte provisoire.
  reponseJuste: (pointsMax: number, pointsMinimumJuste: number, dureeSec: number) => {
    const points = (n: number) => `${FORMAT_POINTS.format(n)} ${n > 1 ? 'points' : 'point'}`
    return pointsMinimumJuste === pointsMax
      ? `Réponse juste : ${points(pointsMax)}, ${dureeSec} s`
      : `Réponse juste : de ${FORMAT_POINTS.format(pointsMax)} à ${points(pointsMinimumJuste)}, ${dureeSec} s`
  },
  // Bande des pages (élément 2) : « QCM · 30 s » ; sans durée connue, le type seul.
  detailPage: (type: TypeQuestion, dureeSec: number | null) =>
    dureeSec === null ? LIBELLES_TYPES[type] : `${LIBELLES_TYPES[type]} · ${dureeSec} s`,

  // Après la question (éléments 15 et 16)
  apresQuestion: 'Après la question',
  manuel: 'Manuel',
  auto: 'Auto',
  ecrans: {
    BONNE_REPONSE: 'Bonne réponse', REPARTITION: 'Répartition', CLASSEMENT: 'Classement',
  } satisfies Record<TypeEcranIntermediaire, string>,
  aLaCloture: 'à la clôture',
  delai: (secondes: number) => `+${secondes} s`,
  desactive: 'désactivé',
  afficherEcran: (ecran: string) => `Afficher l'écran « ${ecran} »`,
  // TODO(UC14): libellé de la poignée absent de la maquette (provisoire).
  deplacerEcran: (ecran: string) => `Déplacer l'écran « ${ecran} » (flèches haut et bas)`,
  delaiPassage: 'Passage après (s)', // provisoire
  delaiEcran: (ecran: string) => `Délai après la clôture de l'écran « ${ecran} », en secondes`,
  bornesDelai: (min: number, max: number) => `De ${min} à ${max} s`,
  dureeQuiz: 'Durée par défaut', // provisoire (UC5 : absent de la maquette)

  // En-tête (élément 10)
  enregistrer: 'Enregistrer',
  enregistrement: 'Enregistrement…', // provisoire
  nonEnregistre: 'Modifications non enregistrées', // provisoire
}
