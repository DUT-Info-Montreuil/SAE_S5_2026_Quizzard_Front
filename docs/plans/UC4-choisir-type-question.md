# Plan d'implémentation – UC4 « Choisir le type de question » (front)

Périmètre : **front React uniquement**, écran E3 « Éditeur cours + quiz », éléments 5 (type), 6 (énoncé), 7 (réponses),
13 (motifs de réponse libre) et 18 (image), le résultat dans l'élément 4 (aperçu), l'élément 10 « Enregistrer » et la
désactivation de l'élément 11 « Lancer la présentation » tant qu'une question est incomplète. Spécification : le
**dossier de conception intégré** (`Cahier des charges + dossier de conception.pdf`, § 3.1.4, et le dossier
« UC4 – Choisir le type de question », § 4.3, 5.1.3, 5.2.3) ; la fiche
[`docs/uc/UC4-choisir-type-question.md`](../uc/UC4-choisir-type-question.md) en reprend la partie utile au front.
Contrat : `docs/API.md` du back (branche `release`, `0a9afe6`), § 3.3. Branche front : `feature/uc4-front`, créée depuis
`origin/develop` (`f06e4a0`), indépendante de `feature/uc11-front` et de `feature/uc17-front`.

Hors périmètre : barème et durée (éléments 8 et 12, **UC13** et UC5), déroulé du quiz (éléments 14 à 17, **UC14**),
« Réappliquer les quiz » (élément 9, UC6), création de la page de quiz (UC3), correction des réponses libres (UC16),
affichage de l'image aux étudiants (UC7, UC9).

## 1. État de départ

- **Front** (`origin/develop`) :
  - `features/quiz` : `domain/questionEditee.ts` (type `QuestionEditee`, reducer `reduireQuestion`, règles de
    complétude) et `presentation/` (`PanneauQuestion`, `ApercuQuestion`, `BarreQuiz`, `BoutonEnregistrer`, `Segments`,
    `libellesQuiz.ts`, `EditeurQuiz.css`) : **composants écrits mais montés nulle part** (ni dans E3, ni dans une démo).
    `api/` et `application/` sont vides. Les formes sont **provisoires** (`TODO(UC4)`) : réponses libres = simples
    chaînes (pas de mode), image = adresse locale.
  - `features/cours` : E3 est prêt à les recevoir (`EditeurCours` : `apercuQuiz`, `panneau`, `actionsEntete`,
    `barreQuiz`, `detailsPages`), `ApercuPage` affiche `apercuQuiz` pour une page de quiz. `useEditeurCours` lit les pages
    mais **ne garde pas `idQuestion`** (le back le donne dans chaque page).
  - `app/EcranEditeurCours.tsx` : seul l'élément 11 est branché, avec `quizPret` toujours vrai
    (`TODO(UC7)` : « l'éditeur ne connaît pas les questions »).
  - `shared/http` : `requete` envoie déjà un `FormData` en `multipart/form-data` avec le jeton CSRF ; `requeteBinaire`
    lit une réponse binaire.
- **Back** (`origin/release`) : `GET` et `PUT /api/questions/{idQuestion}/contenu`, `POST /api/images`,
  `GET /api/images/{idImage}`, `POST /api/motifs/test` **livrées** (§ 3.3). `POST /api/quiz/{idQuiz}/questions` et
  `PUT /api/questions/{idQuestion}` (anciennes routes du plan) ne sont **pas** livrées et ne servent pas : la question est
  créée par l'UC3. `GET /api/quiz/{idQuiz}` (indicateur « prêt à lancer ») n'est pas livrée non plus.
- **Maquette** : E3 (`docs/maquettes/Capture d'écran 2026-11-26 102631.png`) et « Charte Editeur ».

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Aucune route inventée** : seules les cinq routes livrées sont appelées. La question d'une page vient de `idQuestion` de `GET .../pages` (champ **ajouté** au type `PageInseree`, optionnel, lu par `convertirPage` : changement additif dans `cours`). |
| D2 | **Montage** : l'assemblage (`app/useQuestionsEditeur`, appelé par `app/EcranEditeurCours`) donne à `EditeurCours` `apercuQuiz` (aperçu + image), `panneau` (carte « contenu » : éléments 5, 6, 7, 13) et ajoute « Enregistrer » à `actionsEntete` avec « Lancer ». Les cartes « Barème » (UC13, UC5) et « Après la question » (UC14) ne sont **pas** montées : emplacement prévu seulement. `cours` n'importe rien de `quiz` (règle 1 de CLAUDE.md). |
| D3 | **Modèle d'édition** : `ContenuEdite` (type, énoncé, propositions, paires, **motifs** `{motif, mode}`, **image** `{idImage, url…}`) dans un nouveau `quiz/domain/contenuQuestion.ts`, avec son reducer. `QuestionEditee` devient `ContenuEdite & BaremeEdite` (barème et durée inchangés) pour que `PanneauQuestion`, ses tests et les UC13 et UC14 restent valables. `reponsesAcceptees` et l'image locale disparaissent. |
| D4 | **Enregistrement** (élément 10) : « Enregistrer » envoie le contenu de la question affichée en **un `PUT`** ; actif seulement s'il y a une modification, désactivé pendant l'envoi (verrou synchrone contre le double clic). Les lignes **vides** (proposition, paire, motif sans texte) ne sont pas envoyées (le back les refuse : libellé de 1 à 500 caractères) ; les textes sont rognés. « Modifié » = le contenu envoyé diffère de celui du serveur. Après `200`, l'éditeur affiche la réponse du serveur. |
| D5 | **Brouillons conservés** : changer de page, insérer ou retirer ne perd aucune saisie : le contenu édité de chaque question est gardé tant que l'éditeur est ouvert. « Recharger » les efface. L'alerte du navigateur à la fermeture de l'onglet (`BoutonEnregistrer`) vaut si **un** brouillon est modifié. |
| D6 | **Complétude** : le calcul du back fait foi (`complete`, `manques` de la réponse). Pour une saisie non enregistrée, le front applique les mêmes règles avec **les mêmes phrases** (« Saisissez l'énoncé de la question. », « Ajoutez au moins 2 propositions. », « Cochez au moins une bonne réponse. », « Ajoutez au moins 2 paires. », « Ajoutez au moins un motif de réponse. »). L'aperçu affiche une alerte avec ces phrases. |
| D7 | **Changement de type** : confirmation si des réponses déjà saisies seraient effacées (texte **provisoire** U1) ; énoncé et image conservés ; le contenu de l'ancien type est vidé. Passer en réponse libre n'a pas d'autre effet côté front (le barème est de l'UC13). |
| D8 | **Image** (élément 18) : fichier choisi → contrôle local (PNG, JPEG ou WebP, 2 Mo : mêmes textes que le back) → `POST /api/images` aussitôt, aperçu immédiat depuis le fichier choisi ; l'`idImage` part avec « Enregistrer ». « Retirer » met l'image à `null` dans le brouillon. Une image déjà enregistrée est lue par `GET /api/images/{idImage}` en binaire (cookie de session, pas de `<img src>` direct vers l'API) puis affichée par une URL d'objet, **libérée** au changement d'image et au démontage. Le type est lu dans les premiers octets (le back ne l'indique pas à la lecture). |
| D9 | **Motifs** (élément 13, réponse libre) : liste de 1 à 20 motifs, chacun avec son **mode** (« Texte » = `SIMPLE`, « Expression régulière » = `REGEX`, libellés provisoires U1) et un **test d'un exemple** (`POST /api/motifs/test`, sans écriture, résultat « Correspond » ou « Ne correspond pas », erreur `MOTIF_INVALIDE` sous le motif). Texte de l'expression jamais exécuté par le front (CLAUDE.md règle 8 du back : le moteur est côté serveur). |
| D10 | **Question verrouillée** : le bandeau du dossier s'affiche dès `verrouillee` (« Cette question a déjà été jouée : vos modifications créeront une nouvelle version, les résultats passés restent inchangés. »). Si le `200` donne `idQuestionRemplacee`, l'éditeur relit le cours (`RECHARGER`) : les pages portent le nouvel `idQuestion`. |
| D11 | **Erreurs** : messages du dossier mot pour mot, choisis par **code** (fiche UC4). `champs` des `422` (`propositions[3].libelle`, `motifs[0].motif`…) : le message s'affiche sous la ligne concernée ; l'index du back est celui de la liste **envoyée** (lignes vides retirées), le front garde la correspondance. `401` : retour à la connexion. `500` : « L'enregistrement a échoué, réessayez. », le brouillon est conservé. Panne réseau : message provisoire, brouillon conservé, jamais de renvoi automatique. |
| D12 | **Lancement** (élément 11) : le bouton est désactivé avec l'alerte de l'UC7 (« Quiz incomplet… ») si une question du quiz proposé (celui de la page sélectionnée) est **connue incomplète côté serveur**. Au chargement, le contenu de **toutes** les pages de quiz est lu (au plus une vingtaine de `GET`, hypothèse du dossier) : la complétude est connue sans visiter chaque page ; une lecture qui échoue compte « inconnue », donc non bloquante (le `422` `QUIZ_INCOMPLET` du back fait foi). |
| D13 | **Cours archivé** (`LECTURE_SEULE`) : le back répond `404` pour les questions d'un cours archivé ; aucun contenu n'est lu, l'encadré de l'UC3 reste. |
| D14 | **Pas de cache de réseau**, lectures annulables (`AbortController`), réponse tardive ignorée (réponse liée à sa clé, comme les hooks de l'UC17 et de l'UC11). Les bonnes réponses ne sont ni écrites dans les logs ni dans l'URL ; aucun `console.log`. |
| D15 | **Accessibilité** : un champ = un `<label>` ; erreurs reliées par `aria-describedby`, `aria-invalid` ; état d'enregistrement et résultat du test annoncés (`role="status"` / `alert`) ; case « bonne réponse » avec lettre écrite ; jamais la couleur seule. |
| D16 | **Démo sans back** : `/demo/contenu-question` (développement seulement) avec un faux serveur : les trois types, question verrouillée, image, erreurs (`409`, `422`, `500`, panne réseau). |

## 3. Questions ouvertes

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Nombre maximal de propositions d'un QCM : 10 (back) ou 4 (charte : quatre couleurs, lettres A à D) ? | « + Proposition » s'arrête à 4 ; une question qui en a plus (écrite autrement) les affiche toutes. |
| Q2 | Texte de la confirmation du changement de type, libellés des modes de motif, du test d'exemple et de l'état de l'image (absents du dossier). | Libellés marqués « provisoire » dans `libellesQuiz.ts`. |
| Q3 | Après `idQuestionRemplacee`, l'éditeur recharge et revient à la page 1 du PDF. Garder la page sélectionnée ? | Retour à la page 1 (comportement de `RECHARGER`), à améliorer avec l'UC3. |
| Q4 | « Enregistrer » enregistre la question **affichée** seulement, ou toutes les questions modifiées ? | La question affichée ; l'alerte du navigateur couvre les autres brouillons. |
| Q5 | `GET /api/quiz/{idQuiz}` (quiz avec questions et indicateur « prêt à lancer ») pourrait remplacer les lectures une à une. | Non livrée : une lecture par page de quiz. |

## 4. Blocs

- [x] **B0 – Préparation** : branche, fiche, plan, état du back vérifié.
- [x] **B1 – Domaine** : `contenuQuestion.ts` (modèle, reducer, complétude, contenu envoyé, brouillon modifié),
  `erreursContenu.ts` (messages par code), `imageQuestion.ts` (contrôle du fichier, type par octets) et leurs tests.
- [x] **B2 – API** : `convertirContenu.ts`, `contenuApi.ts` (lire, enregistrer, téléverser, lire l'image, tester un motif),
  `idQuestion` dans les pages de `cours`, et leurs tests.
- [x] **B3 – Hook** : `useContenusQuestions` (lecture de toutes les questions, brouillons, enregistrement, image, test de
  motif, question remplacée) et ses tests.
- [x] **B4 – Présentation** : carte « contenu » (éléments 5, 6, 7, 13), aperçu avec image et alerte (éléments 4 et 18),
  confirmation du changement de type, libellés, styles ; tests.
- [x] **B5 – Assemblage** : `useQuestionsEditeur` et `EcranEditeurCours` (aperçu, panneau, « Enregistrer », `quizPret`), tests de l'écran.
- [x] **B6 – Démo et route** : `/demo/contenu-question`.
- [x] **B7 – Documentation** : `docs/API.md`, `ARCHITECTURE.md`, `DESIGN.md` (E3), `TODO.md`.
- [x] **B8 – Vérification** : lint, types, build, tests, essai dans le navigateur, fusions simulées avec
  `feature/uc11-front` et `feature/uc17-front`, commits préparés dans un clone jetable.

## 5. Risques

- **E3 est partagé** avec l'UC11 (`feature/uc11-front` modifie `EditeurCours`, `EcranEditeurCours`, `cours.ts`,
  `convertirCours.ts`) et avec le binôme (UC5, UC13, UC14 reprendront `PanneauQuestion`). Les changements de `cours` sont
  additifs et minimes (`idQuestion`) ; les fusions sont simulées avant livraison (B8).
- **PanneauQuestion et ses tests** (écrits pour l'UC3, jamais montés) : la carte « contenu » en est extraite sans changer
  son rendu ; leurs tests restent verts.
