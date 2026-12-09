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
## UC12 « Consulter le classement » (E9, étudiant)

En place (dossier UC12, partie 4.9) : dernier rang gardé, rang absent avant la première question close, relecture par
`GET …/classement/moi` à chaque connexion STOMP. Reste :

- Vérifier avec le back de l'UC12 (QUIZZARD-125) une fois fusionné : route, forme de `MonRangResponse` et `position`
  dans `/user/queue/resultat`.
- Faire valider « Le quiz est terminé. » et « Ton rang s'affichera après la première question. » (textes du dossier).

## UC7 « Lancer un quiz en séance » (E3 élément 11, E5)

En place (plan [docs/plans/UC7-lancer-quiz-seance.md](docs/plans/UC7-lancer-quiz-seance.md)). Reste :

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

## UC4 « Choisir le type de question » (E3 éléments 4 à 7, 10, 13 et 18)

En place (plan [docs/plans/UC4-choisir-type-question.md](docs/plans/UC4-choisir-type-question.md), démo
`/demo/contenu-question`). Reste :

- Faire valider les libellés provisoires de `quiz/presentation/libellesQuiz.ts` : confirmation du changement de type,
  modes de motif (« Texte », « Expression régulière »), test d'un exemple, état de l'image, titre « Question incomplète »,
  « Question enregistrée. », texte du bouton « Réessayer » (Q2).
- Nombre maximal de propositions d'un QCM : 4 (charte, quatre couleurs) ou 10 (back) ? (Q1).
- Après la copie d'une question verrouillée, l'éditeur relit le cours et revient à la page 1 du PDF : garder la page
  sélectionnée (Q3).
- « Enregistrer » n'enregistre que la question affichée ; les brouillons des autres pages sont gardés et signalés à la
  fermeture de l'onglet seulement. Enregistrer toutes les questions modifiées ? Alerte à la navigation interne
  (« ← Mes cours ») (Q4).
- `GET /api/quiz/{idQuiz}` (indicateur « prêt à lancer ») pourrait remplacer les lectures page par page (Q5).
- L'image de la question n'est pas encore montrée aux étudiants ni sur l'écran projeté (UC7, UC9 : canal de la séance).

## UC13 « Paramétrer le barème d'une question » (E3 éléments 8 et 12)

En place (plan [docs/plans/UC13-parametrer-bareme-question.md](docs/plans/UC13-parametrer-bareme-question.md), démo
`/demo/contenu-question`). Reste :

- Bornes « à valider avec le client » : points maximum de 0 à 2 000, durée de 10 à 600 s (Q1).
- Faire valider les libellés provisoires de `quiz/presentation/libellesQuiz.ts` : durée du quiz sans valeur, « Durées
  proposées », explication des points partiels pour une réponse libre, phrase de l'aperçu sans décroissance (Q2).
- Question jouée dont le contenu **et** le barème changent, avec un barème refusé après la copie : l'éditeur recharge et le
  brouillon du barème est perdu (Q3).
- « Durée du quiz (N s) » n'a de valeur que si la question n'avait pas de durée propre : la durée par défaut du quiz
  viendra de l'UC5 (Q4).
- Jusqu'à 2 × une vingtaine de `GET` à l'ouverture de E3 (contenu et barème de chaque page) : une route
  `GET /api/quiz/{idQuiz}` qui rendrait tout en une fois les éviterait.

## E3 « Éditeur cours + quiz » : éléments 5 à 18 (maquette)

Contenu des questions branché sur la route réelle (UC4, voir la section suivante). Reste :

- Brancher sur le back : durée par défaut du quiz (UC5, champ de la barre du quiz), réappliquer les quiz (UC6), déroulé et
  écrans intermédiaires (UC14), `DELETE /api/questions/{idQuestion}`.
- Réordonner les écrans intermédiaires (poignée de la maquette) ; ordre fixe pour l'instant.
- Numérotation de la bande des pages : position dans le cours (UC3) ou numéro de page du PDF (maquette) ?
- Faire valider les libellés « provisoire » de `quiz/presentation/libellesQuiz.ts`.
