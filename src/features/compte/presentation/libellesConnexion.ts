// Libellés de E1 « Connexion » (UC1). « Identifiant », « Mot de passe » et « Se connecter » viennent du cahier
// (§5.2.1) ; le titre, l'accroche et la note viennent de la maquette E1 (Figure 28). Les messages d'échec sont dans
// `compte/domain/connexion.ts`.

export const LIBELLES_E1 = {
  titre: 'Connexion enseignant',
  identifiant: 'Identifiant',
  motDePasse: 'Mot de passe',
  seConnecter: 'Se connecter',
  note: 'Compte de l\'annuaire de l\'IUT. Le mot de passe n\'est pas conservé.',
  slogan: 'Des cours qui répondent.',
  accroche: 'Importez votre cours, glissez-y des quiz, animez-les en séance.',
  // TODO(UC1): mention d'information de E1 (cahier §4.4), texte absent de la maquette (plan UC1, U1). Valeur
  // provisoire : celle de E7-5, au vouvoiement ; à valider par le délégué à la protection des données.
  mentionDebut: 'Finalité, base légale, durée de conservation et contact : ',
  mentionLien: 'mention d\'information',
} as const
