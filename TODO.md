# TODO – front-end Quizzard

Reste à faire côté front-end, classé par priorité MoSCoW du cahier des charges. Le détail des tickets vit dans Jira ;
ce fichier donne la vue d'ensemble et se met à jour à chaque Sprint Review.

## UC1 « S'authentifier » (E1, E12)

En place côté front (QUIZZARD-8 ; dossier [`docs/uc/UC1-s-authentifier.md`](docs/uc/UC1-s-authentifier.md), QUIZZARD-199 ;
plan [`docs/plans/UC1-s-authentifier.md`](docs/plans/UC1-s-authentifier.md), blocs B0 à B7, QUIZZARD-192) : écran E1
d'après la maquette, arrivée sur E2 (ou l'écran demandé) ou E12 selon le rôle, garde des écrans enseignant et de E12.
Reste :

- Back (QUIZZARD-198) : coder `POST /api/auth/connexion`, `GET /api/auth/moi`, `POST /api/auth/deconnexion` et
  `GET /api/auth/csrf` (documentées dans son `docs/API.md`, §3.1) ; tant qu'elles manquent, E1 ne peut pas se
  connecter et la garde laisse passer (`SECURITE_OUVERTE`).
- Faire valider le dossier UC1 (V1 à V6) : rôle dans l'annuaire (M. Groff), limite des tentatives, durée de session,
  messages proposés (`429`, `503`, panne réseau), message après une session expirée, titre pour l'administrateur.
- Texte du lien de la mention d'information sur E1 (provisoire) ; chemin `/administration` de E12 (proposé).
- E12 : contenu (UC19, UC20).
- Cahier de recette (QUIZZARD-200) et tests fonctionnels (QUIZZARD-201).
## UC20 « Supprimer des contenus volumineux ou orphelins » (E12)

En place côté front (QUIZZARD-27 ; fiche [`docs/uc/UC20-supprimer-contenus.md`](docs/uc/UC20-supprimer-contenus.md), plan
[`docs/plans/UC20-supprimer-contenus.md`](docs/plans/UC20-supprimer-contenus.md), blocs B0 à B8) : E12 sur
`/administration`, tableau des contenus et liste des fichiers orphelins, « Supprimer » avec fenêtre de confirmation
(impact : archivage ou suppression), espace libéré annoncé. Reste :

- Back (QUIZZARD-218) : documenter et coder les routes de l'UC20. Le front utilise un **contrat proposé**
  (`GET /api/admin/contenus`, format de `GET /api/admin/fichiers/orphelins`, `DELETE` d'un cours, d'un quiz et d'un
  fichier orphelin avec l'espace libéré) à faire valider (plan UC20, Q1, Q2 ; `docs/API.md`, A12).
- Dossier de conception UC20 (QUIZZARD-219) : messages de la fenêtre de confirmation, de l'espace libéré et des
  erreurs, codes d'erreur (Q3) ; séance en cours (Q4), unités des tailles (Q5), contenu déjà archivé (Q6).
- Fusion avec l'UC1 (`FEAT/uc1-authentification`) : passer `/administration` sous la garde du rôle administrateur.
- UC19 (QUIZZARD-26) : jauge et seuil d'alerte (élément 2), journal des actions (élément 6), tri au choix.
- Cahier de recette (QUIZZARD-220) et tests fonctionnels (QUIZZARD-221).

## UC11 « Intégrer le classement au cours » (E3, E6)

En place (plan [`docs/plans/UC11-integrer-classement-cours.md`](docs/plans/UC11-integrer-classement-cours.md), blocs B0 à
B8) : insertion d'une page de classement depuis E3, retrait et déplacement, écran projeté E6 avec podium animé. Reste :

- UC10 (E4, côté back et front) : sans `GET /api/classements`, le dialogue de E3 affiche une erreur avec « Réessayer » ;
  son bouton « Intégrer au cours » (élément 6) ouvrira E3 du cours choisi (plan UC11, D1 et Q1).
- Back : diffuser `/topic/sessions/{codeAcces}/classement` avec `titre` (A9 de `docs/API.md`) ; classement cumulé
  (`cumule` toujours faux, K7).
- Faire valider les libellés provisoires (U1 : dialogue « Choisir le classement », « Afficher le classement », E6), le message d'un corps invalide
  propre à l'UC11 (U3) et le maintien du retrait et du déplacement d'une page de classement (Q2).
- Vérifier l'animation de E6 sur le vidéoprojecteur de la salle (lisibilité à 24 px, 300 participants).

## Présenter le cours en séance (E13, QUIZZARD-181)

En place sur l'écran projeté, sans changement du back (plan
[`docs/plans/QUIZZARD-181-presenter-cours.md`](docs/plans/QUIZZARD-181-presenter-cours.md)). Limites et reste à faire :

- Pas de pages du cours sur les téléphones : il manque au back la page courante et le réglage « Cours en séance » par page.
- Une connexion par quiz : une séance ne couvre qu'un quiz (QUIZZARD-227). Les questions d'un autre quiz du cours sont
  signalées et ne se lancent pas.
- Le PDF n'est téléchargé qu'une fois par présentation, mais un rechargement de la page le retélécharge (le back ne donne pas
  d'`ETag`).
- Faire valider les libellés provisoires (`cours/presentation/libellesPresentation.ts`, « Retour au cours ») et mettre à
  jour le cahier des charges et le dossier de conception (E13, UC21, révision de l'UC7).

## Séances d'un cours (QUIZZARD-191) et E10Bis (QUIZZARD-223)

En place, sans maquette (E10Bis reprend celle de E10). Reste à faire valider : textes provisoires
(`libellesResultats.ts`), et le déplacement du classement total d'E4 vers E10Bis.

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
- Conservation d'une séance notée : 12 mois retenus, comme `docs/DATABASE.md` du back (QUIZZARD-79) ; le cahier §4.4 dit
  24 mois, à mettre à jour (Q3, hors UC17).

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
- Page « Mention d'information » (`/mention-information`, QUIZZARD-79), liée depuis E7-5 : texte provisoire tiré du
  cahier §4.4, à faire valider par le délégué à la protection des données (base légale et durées « proposées »,
  adresse de contact absente). Quiz noté : 12 mois, durée de `docs/DATABASE.md` du back (le cahier dit 24 mois ; la
  suppression automatique n'est pas encore codée côté back). Liée aussi depuis E1 (UC1) ; à lier depuis la connexion
  LDAP d'un étudiant (UC15) ; la page tutoie, comme les écrans étudiant.

- QUIZZARD-80 : faire valider par l'équipe `localStorage` et la durée de 24 h (le plan UC8 avait retenu `sessionStorage`).
  Appareil partagé : l'étudiant suivant qui ouvre le même lien pendant la séance reprend la place du précédent.

## UC10 « Créer un classement » (E4)

En place, aligné sur le contrat du back (`docs/API.md` du back, §3.6). Reste :

- « Intégrer au cours » (UC11). Le détail d'un classement (QUIZZARD-164), sa modification et sa suppression
  (QUIZZARD-165) sont en place.
- Faire valider les libellés « provisoire » de `classement/presentation/libellesMesClassements.ts`.

## UC12 « Consulter le classement » (E9, étudiant)

En place (dossier UC12, partie 4.9) : dernier rang gardé, rang absent avant la première question close, relecture par
`GET …/classement/moi` à chaque connexion STOMP. Reste :

- Vérifier avec le back de l'UC12 (QUIZZARD-125) une fois fusionné : route, forme de `MonRangResponse` et `position`
  dans `/user/queue/resultat`.
- Faire valider « Le quiz est terminé. » et « Ton rang s'affichera après la première question. » (textes du dossier).
- QUIZZARD-84 : score total et rang de la dernière question close affichés dès la validation (lus aussi dans
  `GET …/etat`). Faire confirmer au client que « les points dès la validation » veut bien dire le score **avant** la
  question en cours (choix du back : ses points n'arrivent qu'à la clôture). Libellé « Score total : N pts » provisoire.

## UC7 « Lancer un quiz en séance » (E3 élément 11, E5)

En place (plan [docs/plans/UC7-lancer-quiz-seance.md](docs/plans/UC7-lancer-quiz-seance.md)). Reste :

- Faire valider les libellés provisoires de E5 et du lancement (U1, U2) et l'écran d'attente de E5 (aucune maquette).
- Image de la question (UC4), autorisation « identité non vérifiée » après coup (UC15).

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
- « Durée du quiz (N s) » de la carte barème (UC13) ne lit pas encore la durée par défaut : la brancher sur `/duree`.
- Faire valider le libellé « Temps par question » (QUIZZARD-190) et la saisie en secondes.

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

- Images en séance (QUIZZARD-148) : faire valider les textes alternatifs provisoires (`libellesImagesSeance.ts`) ; tester
  contre le back une fois le ticket 146 fusionné (branche `FIX/146-images-visibles-etudiants`). Limite connue : la bonne
  réponse en texte de E9 peut avoir un côté vide si l'élément n'a qu'une image.
- Images des réponses (QUIZZARD-147) : faire valider les libellés provisoires (« Ajouter une image à la proposition A »,
  « Retirer l'image… », « image » dans la répartition de E10) ; tester contre le back (`develop`).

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

- Brancher sur le back : réappliquer les quiz (UC6).
- « Supprimer la question » (QUIZZARD-143) : faire valider le titre et le texte de la confirmation et le libellé
  « Supprimer » (provisoires, `cours/presentation/libelles.ts`) ; tester contre le back (`develop`).
- Menu du « + » (QUIZZARD-228) : faire valider les libellés « Question », « Classement » et « Question dans un nouveau
  quiz » (provisoires, `cours/presentation/libelles.ts`). L'équipe doit mettre à jour l'UC3, qui prévoit encore de choisir
  le quiz.
- Écrans intermédiaires réordonnables (QUIZZARD-160) : faire valider le libellé de la poignée (provisoire) et le choix
  « les délais restent aux positions ».
- Numérotation (QUIZZARD-155) : la bande suit les pages du PDF, mais le message `QUIZ_INCOMPLET` du back (« … (page 6) »)
  compte encore les pages insérées : à aligner avec l'équipe back.
- Faire valider les textes de QUIZZARD-149 (quitter avec des modifications non enregistrées) et 179 (écran d'attente).
- Faire valider les libellés « provisoire » de `quiz/presentation/libellesQuiz.ts`.
