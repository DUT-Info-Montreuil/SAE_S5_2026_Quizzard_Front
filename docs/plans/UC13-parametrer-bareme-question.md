# Plan d'implémentation – UC13 « Paramétrer le barème d'une question » (front)

Périmètre : **front React uniquement**, écran E3 « Éditeur cours + quiz », éléments 12 (barème : points maximum,
décroissance, points partiels) et 8 (durée maximale **de la question**), le résultat dans l'élément 4 (aperçu), le détail
« QCM · 30 s » de la bande des pages et l'enregistrement par l'élément 10. Spécification : le **dossier de conception
intégré** (`Cahier des charges + dossier de conception.pdf`, § 3.1.7 et 4.6, partage avec l'UC5 au § 4.11) ; la fiche
[`docs/uc/UC13-parametrer-bareme-question.md`](../uc/UC13-parametrer-bareme-question.md) en reprend la partie utile au
front. Contrat : `docs/API.md` du back (branche `release`, `0a9afe6`), § 3.3. Branche front : `feature/uc13-front`,
**créée depuis `feature/uc4-front`** (`ecb19ae`, choix de l'utilisateur le 09/12/2026) : l'UC13 s'ajoute au montage de
E3 de l'UC4 (`app/useQuestionsEditeur`, `useContenusQuestions`), qui n'est pas encore dans `develop`. À fusionner après
l'UC4.

Hors périmètre : durée par défaut du quiz (**UC5**, champ de la barre du quiz), mode noté, déroulé et écrans
intermédiaires (éléments 14 à 17, **UC14**), calcul des points d'une réponse (UC9).

## 1. État de départ

- **Front** (`feature/uc4-front`) :
  - `quiz/domain/questionEditee.ts` : `QuestionEditee = ContenuEdite & BaremeEdite` ; `BaremeEdite` = `{dureeSec: number,
    pointsMax, decroissance, pointsPartiels}` (formes provisoires de l'UC3), reducer `reduireQuestion` (actions `DUREE`,
    `POINTS_MAX`, `BASCULER_DECROISSANCE`, `BASCULER_POINTS_PARTIELS`), `DUREES_PROPOSEES` = 10, 20, 30, 45, 60 s.
  - `quiz/presentation/PanneauQuestion.tsx` : la carte « Barème » (points maximum « 1 000 », deux interrupteurs, pastilles
    de durée) existe mais **n'est pas montée** dans E3 ; l'aperçu (`ApercuQuestion`) a une prop `dureeSec` facultative,
    non fournie.
  - `quiz/application` : `useContenusQuestions` et `etatContenus` (UC4) lisent et enregistrent le **contenu** de chaque
    question (brouillons par question, un `PUT`, verrou contre le double clic, époque, annulation) ; le barème n'y est
    pas.
  - `app/useQuestionsEditeur.tsx` monte l'aperçu, la carte « contenu », « Enregistrer » et `quizPret`.
    `EditeurCours` accepte déjà `detailsPages` (« QCM · 30 s ») ; non fourni.
- **Back** (`origin/release`) : `GET` et `PUT /api/questions/{idQuestion}/bareme` **livrées** (§ 3.3), avec `dureeSec`
  (durée propre de la question, ou nulle = durée du quiz), `dureeEffectiveSec`, `pointsMinimumJuste`, `modifiable`.
  Pas de route de durée par défaut du quiz dans ce périmètre (UC5).
- **Maquette** : E3 (`docs/maquettes/Capture d'écran 2026-11-26 102631.png`), éléments 8 et 12.

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Une seule question éditée, deux routes** : le brouillon d'une question devient `courant: QuestionEditee` (contenu **et** barème). `useContenusQuestions` et `etatContenus` lisent les deux routes à l'ouverture (`GET .../contenu` et `GET .../bareme`, en parallèle, pour **toutes** les pages de quiz : détail de la bande des pages) ; une lecture qui échoue donne une erreur pour la question (« Réessayer »). Aucune route inventée. |
| D2 | **Enregistrement** (élément 10) : un seul bouton. Il envoie d'abord le **contenu** (`PUT .../contenu`, UC4) s'il a changé, puis le **barème** (`PUT .../bareme`) s'il a changé, chacun en une requête, et s'arrête au premier refus. Ce sens permet d'envoyer le barème à la **nouvelle** question quand le contenu d'une question jouée en a créé une copie (`idQuestionRemplacee`), et d'accepter « points partiels » juste après un changement de type. Un refus du barème après un contenu enregistré laisse le barème modifié, avec son message. |
| D3 | **Barème** : points maximum (entier de 0 à 2 000, affiché « 1 000 »), « Décroissance, moitié des points à la limite » et « Points partiels » (libellés de la maquette), **désactivés** pour une question d'un quiz en séance (`modifiable: false`, message du dossier). Passer en **réponse libre** met les points partiels à faux (écran et envoi) et désactive la case, avec une explication (provisoire) ; l'envoi force `false` pour une réponse libre. |
| D4 | **Durée** (élément 8) : champ numérique en secondes (de 10 à 600), pastilles rapides 10, 20, 30, 45 et 60 s (maquette). **Vide = durée du quiz** : le champ affiche « Durée du quiz (N s) » (N = `dureeEffectiveSec` lu quand la question n'avait pas de durée propre ; sans N connu : « Durée du quiz »). L'état garde `dureeSec: number \| null`. |
| D5 | **Contrôles du navigateur** (le serveur fait foi) : points hors de 0 à 2 000 et durée hors de 10 à 600 s affichent le message du dossier **sous le champ** et désactivent « Enregistrer » (pas d'envoi inutile). Les `422` du serveur (`champs.pointsMax`, `champs.pointsPartiels`, `champs.dureeSec`) s'affichent sous le même champ. |
| D6 | **Aperçu** (élément 4) : la durée de l'en-tête et la phrase « Réponse juste : de 1 000 à 500 points, 20 s » viennent **de la réponse du serveur** (`pointsMinimumJuste`, `dureeEffectiveSec`) : le front ne refait aucun calcul. La phrase n'est affichée que si le barème n'est pas modifié (sinon elle montrerait des valeurs périmées) ; sans décroissance : « Réponse juste : 1 000 points, 20 s » (provisoire). |
| D7 | **Bande des pages** : `detailsPages` = « QCM · 30 s » (type et durée de la saisie en cours, durée effective du serveur si la question reprend celle du quiz), pour les pages dont la question est lue. |
| D8 | **Erreurs** : messages du dossier mot pour mot, choisis par code (`BAREME_INVALIDE` selon `champs.pointsMax` ou `champs.pointsPartiels`, `DUREE_INVALIDE`, `QUIZ_EN_SEANCE`, `QUESTION_INTROUVABLE`, `REQUETE_INVALIDE`, `500`) ; mêmes règles que l'UC4 (401 → connexion, brouillon conservé, jamais de renvoi automatique). |
| D9 | **Montage** : `app/useQuestionsEditeur` ajoute la carte « Barème » (éléments 8 et 12) sous la carte « contenu » ; reste « Éléments 14 à 17 : hors périmètre UC13 ». `PanneauQuestion` compose les mêmes cartes (son test reste valable). Aucune dépendance entre `cours` et `quiz`. |
| D10 | **Démo** : `/demo/contenu-question` fournit un faux serveur de barème (bornes du back, `409`, `422`, quiz en séance). |

## 3. Questions ouvertes

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Bornes « à valider avec le client » : points maximum 0 à 2 000, durée 10 à 600 s. | Celles du back. |
| Q2 | Libellés absents du dossier : champ de durée (« Durée du quiz (N s) » vient de l'UC5), phrase de l'aperçu sans décroissance, explication des points partiels pour une réponse libre. | Marqués « provisoire » dans `libellesQuiz.ts`. |
| Q3 | Question jouée dont le contenu **et** le barème changent : le contenu crée une copie, le barème part sur la copie, puis l'éditeur recharge. Si le barème est refusé à ce moment, l'éditeur recharge quand même et le brouillon du barème est perdu. | Cas très rare (bornes contrôlées avant l'envoi). |
| Q4 | La durée par défaut du quiz (UC5) n'est lue que si la question n'a pas de durée propre. Après avoir vidé une durée propre enregistrée, « Durée du quiz » s'affiche sans valeur. | Sans valeur tant que l'UC5 n'est pas là. |

## 4. Blocs

- [x] **B0 – Préparation** : branche, fiche, plan, état du back vérifié.
- [x] **B1 – Domaine** : `bareme.ts` (modèle, actions, bornes, contrôle, corps envoyé), messages d'erreur du barème,
  adaptation de `questionEditee.ts` (durée nulle, réponse libre), et leurs tests.
- [x] **B2 – API** : `convertirBareme.ts`, `baremeApi.ts` (lire, enregistrer) et leurs tests.
- [x] **B3 – État et hook** : barème dans `etatContenus` et `useContenusQuestions` (lecture parallèle, enregistrement
  contenu puis barème, erreurs par champ), et leurs tests.
- [x] **B4 – Présentation** : `CarteBareme` (éléments 12 et 8), `PanneauQuestion` recomposé, aperçu (durée, phrase),
  libellés, styles ; tests.
- [x] **B5 – Assemblage** : carte « Barème », `detailsPages`, « Enregistrer » dans `useQuestionsEditeur` ; tests de
  l'écran.
- [x] **B6 – Démo** : faux serveur de barème dans `/demo/contenu-question`.
- [x] **B7 – Documentation** : `docs/API.md`, `ARCHITECTURE.md`, `DESIGN.md` (E3), `TODO.md`.
- [x] **B8 – Vérification** : lint, types, build, tests, essai dans le navigateur, fusions simulées avec
  `feature/uc11-front` et `feature/uc17-front`, commits préparés dans un clone jetable.

## 5. Risques

- **Ordre d'enregistrement** (D2) : contenu puis barème est le seul ordre qui marche pour une question jouée (copie) et
  pour les points partiels après un changement de type ; il est testé cas par cas.
- **Fichiers de l'UC4 modifiés** (`etatContenus`, `useContenusQuestions`, `PanneauQuestion`, `questionEditee`,
  `useQuestionsEditeur`) : ce sont les miens, sur la même pile de branches ; leurs tests sont adaptés, pas réécrits.
- **Charge réseau** : jusqu'à 2 × une vingtaine de `GET` à l'ouverture de E3 (contenu et barème de chaque page).
