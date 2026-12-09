# TODO – front-end Quizzard

Reste à faire côté front-end, classé par priorité MoSCoW du cahier des charges. Le détail des tickets vit dans Jira ;
ce fichier donne la vue d'ensemble et se met à jour à chaque Sprint Review.

## UC8 « Rejoindre un quiz » (E7, quiz non noté)

En place (plan [`docs/plans/UC8-rejoindre-quiz.md`](docs/plans/UC8-rejoindre-quiz.md), blocs B1 à B4). Reste :

- B5 : compléter les tests prévus au plan.
- Questions au back : codes d'erreur et `suggestion` (K1, K2, K5), décompte des caractères (K3), pseudonyme envoyé
  nettoyé (K4), message d'un `400` (K6), CSRF sur `/api/public/**` (K7), limite d'entrées par appareil (K8).
- Questions à l'équipe et à l'enseignant : messages de panne réseau et de stockage indisponible (U1, U2, U5), texte
  de la mention E7-5 (U3), titre « Choisis ton pseudo pour rejoindre » (U4).
- E7-4, connexion avec le compte IUT pour un quiz noté (UC15).
## UC7 « Lancer un quiz en séance » (E3 élément 11, E5)

En place (plan [docs/plans/UC7-lancer-quiz-seance.md](docs/plans/UC7-lancer-quiz-seance.md)). Reste :

- Désactiver « Lancer la présentation » quand une question est incomplète, une fois les questions connues (UC4, Q2).
- Faire valider les libellés provisoires de E5 et du lancement (U1, U2) et la mise en page de E5 (aucune maquette).
- Classement projeté E6 (UC11), image de la question (UC4), autorisation « identité non vérifiée » après coup (UC15).

## UC14 « Paramétrer le déroulé d'un quiz » (E3 éléments 14 à 17, E5)

En place côté front, d'après le contrat du dossier UC14 (route `/api/quiz/{idQuiz}/deroule` pas encore livrée par le
back). Reste :

- Vérifier le front contre le back une fois la PR back UC14 fusionnée (forme de `champs` des 422, texte de
  `DEROULE_INCOHERENT`) ; `/ecran` et `/classement` suivent déjà son `docs/API.md`.
- Régler `nbLignes` du classement et `afficherPourcentages` de la répartition (envoyés avec leurs défauts : 5, vrai).
- Délai proposé au passage en automatique (10 s) et libellés « provisoire » à valider.
- `modeModifie` (mode noté changé) : lu mais non affiché.

## UC5 « Définir la durée d'un quiz » (E3)

Durée par défaut du quiz en place sur la route réelle, d'après le contrat du dossier UC5 (route `/api/quiz/{idQuiz}/duree`
pas encore livrée par le back). Reste :

- Vérifier le front contre le back une fois la route livrée (forme de `modifiable`, `champs` du 422).
- Durée par question (`dureeSec`) : attend l'éditeur de questions (UC4).
- Faire valider le libellé provisoire « Durée par défaut » et la saisie en secondes.

## E3 « Éditeur cours + quiz » : éléments 5 à 18 (maquette)

Interface en place dans la démo `/demo/editeur` (état local). Reste :

- Brancher sur le back : questions (UC4 : `POST /api/quiz/{idQuiz}/questions`, `PUT` / `DELETE /api/questions/{idQuestion}`,
  image `PUT` / `DELETE .../image`), barème (UC5) et durée par question (UC5, après UC4), réappliquer les quiz (UC6), UC13, puis les afficher sur
  la route réelle `/cours/:idCours/editeur` (le déroulé UC14 y est déjà).
- Réordonner les écrans intermédiaires (poignée de la maquette) ; l'ordre suit l'activation pour l'instant.
- Numérotation de la bande des pages : position dans le cours (UC3) ou numéro de page du PDF (maquette) ?
- Faire valider les libellés « provisoire » de `quiz/presentation/libellesQuiz.ts`.
