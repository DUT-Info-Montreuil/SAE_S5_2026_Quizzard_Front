# Plan d'implémentation – UC16 « Corriger les réponses libres » (front)

Périmètre : **front React uniquement** : écran E11 « Correction des réponses libres » (éléments 1 à 6) et l'activation du
bouton « Réponses libres à corriger » de E10 (élément 4 de E10). Spécification : le **dossier de conception intégré**
(`Cahier des charges + dossier de conception.pdf`, § 4.7 et 5.2.9, maquette figure 39) ; la fiche
[`docs/uc/UC16-corriger-reponses-libres.md`](../uc/UC16-corriger-reponses-libres.md) en reprend la partie utile au front.
Contrat : `docs/API.md` du back (branche `release`, `0a9afe6`), § 3.7. Maquette : `docs/maquettes/E11.png`. Branche front :
`feature/uc16-front`, **créée depuis `feature/uc17-front`** (`0a34770`, choix de l'utilisateur le 09/12/2026) : l'UC16
ajoute un écran à la feature `resultat` et active un bouton de E10, qui n'est pas encore dans `develop`. À fusionner après
l'UC17.

Hors périmètre : saisie des motifs avant la séance (UC4), correspondance automatique pendant la séance (UC9), export CSV
(UC18), détail des réponses d'un participant (UC17, K5).

## 1. État de départ

- **Front** (`feature/uc17-front`) :
  - `features/resultat` : E10 (`EcranResultats`, `ActionsSeance`, `TableauQuestions`…), `useResultatsCours`, `resultatApi`
    (`listerSeances`, `lireResultats`), domaine (`resultat.ts`, `formats.ts`, `erreursResultat.ts`).
  - `ActionsSeance` : le bouton « Réponses libres à corriger (N) » est affiché si `nbReponsesAExaminer > 0`, **désactivé**
    (infobulle « À venir (UC16) »). `ResultatsSeance.questions[]` donne le type de chaque question et sa répartition
    (`ACCEPTEES`, `A_EXAMINER`, `REFUSEES` pour une réponse libre).
  - `app/RouteResultats.tsx` : route `/cours/:idCours/resultats?seance=…`.
  - `shared/http` (CSRF sur `POST` et `PUT`, `ErreurHttp` avec `code` et `champs`), `shared/ui` (`Icone`, `LogoIut`).
- **Back** (`origin/release`) : les trois routes de l'UC16 sont **livrées** (§ 3.7) : `GET .../reponses-libres`,
  `POST .../motifs/test`, `PUT .../corrections`, avec leurs messages d'erreur (fiche UC16).
- **Maquette** : E11 (figure 39), éléments 1 à 6.

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Route** `/cours/:idCours/resultats/:idSession/corrections/:idQuestion`, en `lazy` comme E10 : l'identifiant de cours sert au retour « ← Résultats » (`/cours/:idCours/resultats?seance={idSession}`). Les trois identifiants sont validés (entiers strictement positifs) avant tout appel ; sinon « Cette séance n'existe pas ou a été supprimée. ». L'URL ne porte jamais un texte de réponse ni un pseudonyme. |
| D2 | **Accès depuis E10** : le bouton « Réponses libres à corriger (N) » s'active et ouvre E11 sur la **première question à réponse libre qui a des réponses à examiner** (répartition `A_EXAMINER` > 0) ; chaque ligne « Libre » du tableau des questions reçoit un lien « Corriger » (texte provisoire) pour corriger une autre question ou revoir une décision. E10 reste lecture seule pour tout le reste ; `resultat` ne connaît pas `cours` : la navigation est faite par `app` (`onCorriger`). |
| D3 | **Lecture** : `GET .../reponses-libres` à l'ouverture, annulable, pas de cache (un score peut changer à chaque correction). Réponse vérifiée champ par champ ; statuts reconnus : `ACCEPTEE_PAR_MOTIF`, `A_EXAMINER`, `VALIDEE`, `REFUSEE` (`SANS_OBJET` n'a pas de sens ici : réponse refusée). Les groupes restent dans l'ordre du serveur (les plus nombreux d'abord). |
| D4 | **Décisions locales** : un état `texteNormalise → VALIDEE ou REFUSEE`, **rien n'est envoyé** avant « Enregistrer et recalculer ». Le choix affiché d'un groupe est la décision locale, sinon la décision enregistrée, sinon « Valider » pour un groupe accepté par motif (la maquette le montre ainsi, sans que ce soit une décision à envoyer). Revenir à la décision enregistrée annule la décision locale. Boutons « Valider » et « Refuser » en bascule (`aria-pressed`). |
| D5 | **Test d'un motif** (élément 4) : champ, mode « Texte » ou « Expression régulière » (libellés provisoires) et bouton ; `POST .../motifs/test`. Les groupes acceptés qui sont encore `A_EXAMINER`, **sans décision locale**, reçoivent « Valider » en proposition (jamais une décision déjà prise par l'enseignant) ; un message dit combien ; le motif **n'est pas ajouté** à la question. Le bouton s'appelle « Tester un motif » (provisoire) : la maquette dit « Ajouter un motif ». |
| D6 | **Enregistrement** (élément 6) : un seul `PUT .../corrections` avec **toutes** les décisions locales (1 à 300), verrou synchrone contre le double clic, jamais de renvoi automatique ; désactivé sans décision à envoyer. Succès : l'effet du serveur est affiché, les décisions locales sont vidées et la liste est relue. Panne réseau : message, décisions conservées. |
| D7 | **Effet sur les scores** (élément 5) : texte du serveur seulement. Avant l'enregistrement : « N décisions à enregistrer » (provisoire) ; après : « +N points répartis sur M participants » (somme des écarts `nouveauScore - ancienScore` donnés par le serveur : arithmétique d'affichage, pas une règle de calcul) et la liste « pseudonyme, ancien score → nouveau score » avec un signe, jamais la couleur seule. La maquette dit « mis à jour à chaque décision » : le back n'a **pas de route de simulation** (question Q1). Aucune identité d'étudiant, pseudonyme seulement. |
| D8 | **Reste à examiner** : `resteAExaminer` du serveur s'affiche en tête (« N réponses restent à examiner. » provisoire) ; à zéro, « Toutes les réponses sont corrigées. » (provisoire). |
| D9 | **Erreurs** : messages du dossier mot pour mot, choisis par code (fiche UC16) ; `GROUPE_INCONNU` propose « Recharger » ; `SEANCE_INTROUVABLE`, `QUESTION_INTROUVABLE`, `QUESTION_NON_LIBRE`, `SEANCE_NON_TERMINEE` : retour aux résultats ; `401` : `/connexion?retour=…` ; `500` de la lecture : texte provisoire. Les messages et le `request_id` seulement : jamais le texte d'une réponse dans un message, un journal ou la console. |
| D10 | **Confidentialité et sécurité** : les textes d'étudiants s'affichent comme **texte** (jamais de HTML interprété, CLAUDE.md règle 8), dans le DOM seulement. Le motif saisi par l'enseignant n'est jamais exécuté par le navigateur : le serveur le compile (moteur à temps linéaire). Aucune donnée d'étudiant dans `console.log`. |
| D11 | **Écran** (maquette) : en-tête (logo, « Correction des réponses libres », « ← Résultats »), énoncé en titre avec les motifs en pastilles (« /sous-typage/i » pour une expression régulière, texte pour un motif simple), liste des groupes (réponse, « 14 étudiants », statut en texte, « Valider » / « Refuser »), colonne violette « Effet sur les scores » avec le bouton rouge. Une réponse de 1 000 caractères au plus (valeur du serveur) est coupée en CSS, le texte complet en `title`. |
| D12 | **Accessibilité** : un `<table>` avec `<caption>` masquée et `scope`, boutons nommés avec leur réponse (« Valider « polymorphisme » »), statut écrit (jamais la couleur seule), annonces polies (`role="status"`) pour le test d'un motif, l'enregistrement et le reste à examiner, focus sur le titre de la question à l'ouverture. |
| D13 | **Alerte de départ** : tant qu'il reste une décision non enregistrée, le navigateur alerte à la fermeture de l'onglet (`beforeunload`). Pas d'alerte à la navigation interne « ← Résultats » (question Q5). |
| D14 | **Développement sans back** : `/demo/correction` (développement seulement) avec une fausse API : six groupes comme la maquette, 300 réponses en 40 groupes, motif invalide, séance non terminée, `GROUPE_INCONNU`, panne réseau, lenteur. |

## 3. Questions ouvertes

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Élément 5 : « mis à jour à chaque décision » (maquette). Le back ne donne l'effet qu'après `PUT`. Une route de simulation est-elle prévue ? | Effet affiché après l'enregistrement ; avant, le nombre de décisions à enregistrer. |
| Q2 | Élément 4 : « Ajouter un motif » (maquette) mais le back **teste** seulement le motif. | « Tester un motif » ; le motif n'est pas ajouté à la question. |
| Q3 | E10 n'a qu'un bouton pour toute la séance ; E11 corrige **une** question. | Le bouton ouvre la première question à examiner ; chaque ligne « Libre » a un lien « Corriger ». |
| Q4 | Libellés absents du dossier : statuts « Validée » et « Refusée » (la maquette dit « Aucun motif »), pastilles, textes de l'effet, du reste à examiner, du test d'un motif. | Marqués « provisoire » dans `libellesCorrection.ts`. |
| Q5 | Alerte à la navigation interne (« ← Résultats ») avec des décisions non enregistrées. | `beforeunload` seulement. |

## 4. Blocs

- [x] **B0 – Préparation** : branche, fiche, plan, maquette, état du back vérifié.
- [x] **B1 – Domaine** : `correction.ts` (groupes, décisions locales, propositions du test d'un motif, effet), messages
  d'erreur, et leurs tests.
- [x] **B2 – API** : `convertirCorrection.ts`, `correctionApi.ts` (lire, tester un motif, enregistrer) et leurs tests.
- [x] **B3 – Hook** : `useCorrection` (lecture, décisions locales, test d'un motif, enregistrement, effet) et ses tests.
- [x] **B4 – Présentation** : `EcranCorrection` (éléments 1 à 6), libellés, styles ; tests.
- [x] **B5 – E10 et route** : bouton et liens « Corriger » de E10, `app/RouteCorrection`, route dans `main.tsx` ;
  tests.
- [x] **B6 – Démo** : `/demo/correction`.
- [x] **B7 – Documentation** : `docs/API.md`, `ARCHITECTURE.md`, `DESIGN.md` (E11), `TODO.md`.
- [x] **B8 – Vérification** : lint, types, build, tests, essai dans le navigateur, fusions simulées avec
  `feature/uc11-front` et `feature/uc4-front`, commits préparés dans un clone jetable.

## 5. Risques

- **E10 est modifié** (`ActionsSeance`, `TableauQuestions`, `EcranResultats`) : ses tests existants restent valables
  (le bouton désactivé reste désactivé sans `onCorriger`).
- **Textes d'étudiants** : affichage en texte seul, coupure en CSS ; jamais dans un message d'erreur ni dans les journaux.
- **Pas de calcul côté front** : l'effet vient du serveur ; le « total » affiché est une somme d'écarts fournis.
