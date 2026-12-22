// Libellés de l'écran projeté E6 « Classement » (UC11). « Retour au quiz » remplace le « Page suivante du cours » du
// cahier des charges (E6, élément 5 ; QUIZZARD-187) ; les autres sont absents de la spec et du cahier.
// TODO(UC11): libellés provisoires, à valider avec l'auteur de l'UC11 (plan UC11, question U1). Regroupés ici pour être
// remplacés en un seul endroit.

export const LIBELLES_CLASSEMENT = {
  chargement: 'Chargement du classement…',
  connexionPerdue: 'Connexion perdue, reconnexion en cours…',
  participants: (nombre: number) => `${nombre} participant${nombre > 1 ? 's' : ''}`,
  podium: 'Podium',
  place: (place: number) => `Place ${place}`,
  suite: 'Suite du classement',
  points: 'pts',
  vide: 'Le classement s\'affichera après la première question.',
  // Fiche UC11, point 8 (classement sans participant), mot pour mot : pas un libellé provisoire.
  aucunParticipant: 'Aucun participant pour l\'instant',
  // E6, élément 5 (QUIZZARD-187)
  retourQuiz: 'Retour au quiz',
  retourEditeur: 'Retour à l\'éditeur',
  reference: 'Référence :',
}
