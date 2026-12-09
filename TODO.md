# TODO – front-end Quizzard

Reste à faire côté front-end, classé par priorité MoSCoW du cahier des charges. Le détail des tickets vit dans Jira ;
ce fichier donne la vue d'ensemble et se met à jour à chaque Sprint Review.

## UC17 « Consulter les résultats d'une séance » (E10)

En place (plan [`docs/plans/UC17-consulter-resultats-seance.md`](docs/plans/UC17-consulter-resultats-seance.md), blocs B0 à
B7), en lecture seule : historique des séances d'un cours avec filtres, résultats par question et par participant, cartes
de synthèse. Reste :

- UC18 : activer « Exporter en CSV » (`GET /api/sessions/{idSession}/export.csv`) ; le bouton est désactivé (« À venir »).
  « Réponses libres à corriger » est actif depuis l'UC16 (voir ci-dessous).
- Back : détail des réponses d'un participant (A11 de `docs/API.md`, K5 du plan) ; le tableau n'affiche que les points de
  chaque question.
- Faire valider les libellés provisoires (U1 : états, bandeau « non utilisable pour l'évaluation », infobulles, filtres),
  la façon de filtrer « Étudiant… » (Q1 : lignes du tableau, ou séances où l'étudiant a participé, ce que le back ne
  permet pas pour l'instant) et le filtre « Date » (Q4 : liste des jours).
- Conservation d'une séance notée : 24 mois (cahier §4.4) ou 12 mois (`docs/DATABASE.md` du back) : à aligner (Q3, hors UC17).

## UC16 « Corriger les réponses libres » (E11)

En place (plan [`docs/plans/UC16-corriger-reponses-libres.md`](docs/plans/UC16-corriger-reponses-libres.md), blocs B0 à B8) :
groupes de réponses identiques, « Valider » / « Refuser » locaux, test d'un motif, « Enregistrer et recalculer », effet sur
les scores ; accès depuis E10 (bouton et lien « Corriger » de chaque question à réponse libre). Reste à faire valider :

- Effet sur les scores (élément 5 de la maquette « mis à jour à chaque décision ») : le back ne le donne qu'**après**
  l'enregistrement ; demander une simulation (ou un calcul côté front avec le barème) si l'équipe la veut (Q1).
- « Ajouter un motif » (maquette) alors que le back ne fait que **tester** un motif (Q2) ; libellé « Tester un motif »
  provisoire.
- Accès depuis E10 : un seul bouton pour toute la séance alors que E11 corrige **une** question (Q3) ; le lien « Corriger »
  par question est provisoire.
- Libellés provisoires (statuts, colonnes, erreurs de lecture et de test, messages de test d'un motif) et absence de garde
  de navigation interne à l'application quand il reste des choix (seule la fermeture de la page est gardée) (Q4, Q5).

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
- Écrans intermédiaires (UC14, `…/ecran`), classement projeté E6 (UC11), image de la question (UC4), autorisation
  « identité non vérifiée » après coup (UC15).

## E3 « Éditeur cours + quiz » : éléments 5 à 18 (maquette)

Interface en place dans la démo `/demo/editeur` (état local). Reste :

- Brancher sur le back : questions (UC4 : `POST /api/quiz/{idQuiz}/questions`, `PUT` / `DELETE /api/questions/{idQuestion}`,
  image `PUT` / `DELETE .../image`), barème et durée (UC5), réappliquer les quiz (UC6), déroulé et écrans
  intermédiaires (UC13, UC14), puis les afficher sur la route réelle `/cours/:idCours/editeur`.
- Réordonner les écrans intermédiaires (poignée de la maquette) ; ordre fixe pour l'instant.
- Numérotation de la bande des pages : position dans le cours (UC3) ou numéro de page du PDF (maquette) ?
- Faire valider les libellés « provisoire » de `quiz/presentation/libellesQuiz.ts`.
