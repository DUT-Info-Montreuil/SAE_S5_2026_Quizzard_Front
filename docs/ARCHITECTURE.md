# Architecture du front-end Quizzard

Ce document décrit l'architecture du front-end de **Quizzard**, l'outil de quiz dynamique de l'IUT de Montreuil
(SAÉ 5.01A, BUT 3, 2026-2027). Il complète le dossier de conception et d'architecture technique de l'équipe et la
documentation du back-end (dépôt `DUT-Info-Montreuil/SAE_S5_2026_Quizzard_Back`, `docs/ARCHITECTURE.md`) ; en cas de
désaccord, le dossier de conception fait foi et ce fichier doit être mis à jour.

Documents liés : [DESIGN.md](DESIGN.md) (charte, écrans, conventions de code), [API.md](API.md) (consommation de
l'API du back).

Ce qui est **en place** est signalé comme tel ; le reste est la **cible** proposée par l'équipe. Les briques marquées
« à choisir » ne sont pas encore décidées : ne pas les présenter comme acquises.

---

## 1. Vue d'ensemble

Le front est une **application monopage** (SPA) React, responsive, servie en fichiers statiques sur le serveur de
l'IUT, derrière le même reverse proxy HTTPS que le back (`/api` et `/ws` sont relayés vers le back). Il sert trois
publics, sur trois supports :

| Public | Support | Écrans |
|---|---|---|
| Enseignant | Ordinateur | E1 Connexion, E2 Mes cours, E3 Éditeur cours + quiz, E4 Classements, E10 Résultats, E11 Correction |
| Salle (écran projeté) | Ordinateur de l'enseignant relié au vidéoprojecteur | E5 Quiz en cours, E6 Classement, E13 Présentation du cours |
| Étudiant | Smartphone ou ordinateur personnel | E7 Rejoindre, E8 Question, E9 Résultat et classement |

Choix venant de l'étude de faisabilité (option 1, développement sur mesure) : front **React**, rendu du PDF dans le
navigateur avec **PDF.js**, temps réel par **WebSocket (STOMP)**, aucune dépendance externe à l'exécution.

Contraintes du cahier des charges qui pèsent sur le front :

- **Hébergement interne** : pas de CDN, de police ni d'image distante ; toutes les bibliothèques sont embarquées dans
  le build ; le QR code est généré par le back (`image/png`).
- **Temps réel** : réponses reçues affichées en moins de 1 s sur E5, classement à jour en moins de 2 s après la
  clôture ; jusqu'à 300 participants par séance.
- **Page étudiant chargée en moins de 3 s en Wi-Fi** et **sobriété** : bundle léger pour les écrans E7 à E9.
- **Ergonomie** : un étudiant rejoint un quiz en trois actions au plus.
- **Fiabilité** : reconnexion automatique d'un étudiant après une coupure réseau, reprise sur la question en cours.
- **Navigateurs** : versions récentes de Chrome, Firefox, Edge, Safari, sur ordinateur et smartphone (iOS, Android).

## 2. Pile technique

| Brique | État | Détail |
|---|---|---|
| React | En place | `react` et `react-dom` 19 |
| TypeScript | En place | 6.0, mode `bundler`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` |
| Vite | En place | 8, extension `@vitejs/plugin-react` ; serveur de développement sur le port 5173 |
| ESLint | En place | 10, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` |
| Routeur | En place | `react-router` 7, mode données (`createBrowserRouter`) dans `app/main.tsx` (§4) |
| Gestion de l'état | Rien d'installé | Proposition : outils de React seuls, bibliothèque seulement si le besoin apparaît (§5) |
| Client HTTP | Rien d'installé | Proposition : `fetch` du navigateur, enveloppé dans `shared/http` (§6) |
| Client STOMP | En place | `@stomp/stompjs` 7, WebSocket natif, sans SockJS (§7) |
| PDF.js | En place | `pdfjs-dist` 6, dans `shared/pdf` ; chargé seulement par les routes de l'éditeur et de la présentation du cours (§8) |
| Tests | En place | Vitest (`jsdom`), React Testing Library, `user-event`, `jest-dom` ; `npm test` |
| Image Docker du front | **À écrire** | Serveur de fichiers statiques à choisir (§11) |

## 3. Organisation du code

Le code est découpé **par fonctionnalité** (« feature »), avec les mêmes noms que les features du back, et chaque
feature suit les mêmes couches. L'arborescence ci-dessous est celle du dépôt (dossiers encore vides, `.gitkeep`).

```text
src/
├── app/
│   └── main.tsx            Point d'entrée et routes ; à venir : fournisseurs de contexte, mise en page commune
├── features/
│   ├── compte/             E1 : connexion et déconnexion (enseignant, administrateur), profil connecté, garde
│   ├── cours/              E2, E3 (pages) : liste des cours, import, versions, pages insérées, aperçu PDF
│   ├── quiz/               E3 (questions) : contenu (UC4) et barème (UC13) des questions, en place ; déroulé (UC5, UC14)
│   ├── seance/             E5, E7, E8, E9 : lancement, présentation projetée, parcours étudiant, temps réel
│   ├── classement/         E4 (à venir, UC10), E6 (UC11) : classement projeté, podium animé, liste des classements
│   ├── resultat/           E10 (UC17) : historique des séances et résultats d'une séance ; E11 (UC16) : correction des réponses libres ; export CSV à venir
│   └── administration/     E12 (UC20) : contenus, fichiers orphelins et leur suppression ; jauge et journal à venir (UC19)
└── shared/
    ├── config/             Lecture de la configuration (import.meta.env)
    ├── http/               Client HTTP commun : session, CSRF, jeton de participant, erreurs
    ├── lib/                Utilitaires sans lien avec une feature (dates, heure du serveur, évolution d'un rang…)
    ├── styles/             Variables de la charte (tokens.css, seul fichier avec des couleurs en dur), police Rubik
    └── ui/                 Composants communs de la charte (bouton, carte, champ, en-tête avec logo…)
```

`src/App.tsx`, `src/App.css`, `src/index.css` et `src/assets/` (image et logos React et Vite) viennent du modèle Vite
et seront remplacés par les écrans et la feuille de style de la charte.

Chaque feature suit la même structure :

```text
features/<feature>/
├── domain/         Types métier et règles pures : temps restant, question complète, ordre des pages…
│                   Aucune dépendance à React, au réseau ou au navigateur.
├── api/            Appels au back pour cette feature, via shared/http ; conversion DTO ↔ types du domaine
├── application/    Hooks et cas d'usage (useMesCours, useSeanceEnDirect) : orchestrent api et domain,
│                   gèrent chargement, erreurs et état local
└── presentation/   Composants React et écrans ; n'appellent pas le réseau directement
```

### Règle de dépendance

```mermaid
flowchart LR
    PRES["presentation<br/>(composants, écrans)"] --> APP["application<br/>(hooks, cas d'usage)"]
    APP --> API["api<br/>(appels au back)"]
    APP --> DOM["domain<br/>(types, règles)"]
    API --> DOM
    API --> HTTP["shared/http"]
    PRES --> UI["shared/ui"]
```

- Le **domaine** ne dépend de rien d'autre que de TypeScript et de `shared/lib`.
- La **présentation** n'appelle jamais `fetch` ni STOMP : elle passe par un hook de la couche application.
- Une feature n'importe **jamais** le code interne d'une autre feature. Ce qui est commun va dans `shared` ;
  l'assemblage (routes, mise en page) se fait dans `app`.

## 4. Routage des écrans E1 à E11

Routeur : `react-router` 7, routes déclarées dans `src/app/main.tsx`. Routes en place : E7 (`app/RouteRejoindre.tsx`,
UC8), E8/E9 (`app/RouteQuestion.tsx`, UC9), E3 (`app/RouteEditeur.tsx`, chargée en `lazy`, UC3), E6
(`app/RouteClassement.tsx`, chargée en `lazy`, UC11), E10 (`app/RouteResultats.tsx`, chargée en `lazy`, UC17), E11
(`app/RouteCorrection.tsx`, chargée en `lazy`, UC16), E1 (`app/RouteConnexion.tsx`, UC1) et E12 provisoire
(`app/RouteAdministration.tsx`, UC1). Les autres chemins restent une **proposition**, fixée au ticket de l'écran.
Toute autre URL renvoie vers `/cours`.
(`app/RouteCorrection.tsx`, chargée en `lazy`, UC16), E12 (`app/RouteAdministration.tsx`, chargée en `lazy`, UC20) et E1 (page vide
provisoire `app/ConnexionProvisoire.tsx`, `TODO(UC1)`). Les autres chemins restent une **proposition**, fixée au
ticket de l'écran. Toute autre URL affiche encore le modèle Vite.
En développement seulement, `/demo/question` affiche E8/E9 sans back (faux client temps réel et fausse API,
`app/demo/DemoQuestion.tsx`), `/demo/rejoindre?cas=…` affiche E7 avec un sélecteur de cas (fausse API,
`app/demo/DemoRejoindre.tsx`), `/demo/editeur` affiche E3 sans back (`app/demo/DemoEditeur.tsx`), `/demo/classement`
affiche E6 sans back (fausses routes et faux client temps réel, `app/demo/DemoClassement.tsx`), `/demo/resultats`
affiche E10 sans back (fausses routes, dix cas dont 300 participants et les erreurs, `app/demo/DemoResultats.tsx`),
`/demo/correction` affiche E11 sans back (six groupes de la maquette, 300 réponses en 45 groupes, un sélecteur de pannes et
d'erreurs du back, `app/demo/DemoCorrection.tsx`), `/demo/administration` affiche E12 (UC20) sans back (contenus et
fichiers orphelins de la maquette, un sélecteur de pannes et d'erreurs, `app/demo/DemoAdministration.tsx`) ; ces
routes sont absentes du build de production.

| Chemin proposé | Écran | Accès | Remarque |
|---|---|---|---|
| `/connexion` | E1 Connexion | Public | **En place** (UC1, plan [`docs/plans/UC1-s-authentifier.md`](plans/UC1-s-authentifier.md)). Écran à rouvrir après la connexion : `?retour=` ou état de navigation `{retour}`, suivi seulement s'il est interne à l'application (`app/retourConnexion.ts`) ; administrateur → `/administration` ; enseignant → `retour`, sinon `/cours` ; navigation `replace`. Session déjà ouverte → écran d'arrivée sans formulaire. Hook `useConnexion` |
| `/administration` | E12 Administration | Administrateur | **Provisoire** (UC1) : titre, « Écran à venir. » et « Se déconnecter » (`app/PageAVenir.tsx`) ; contenu avec l'UC19 et l'UC20. Chemin proposé |
| `/mention-information` | Mention d'information | Public | **En place** (QUIZZARD-79) : finalité, base légale, données, durées de conservation, droits, contact (cahier §4.4, texte à valider) ; `app/PageMentionInformation.tsx`, chemin dans `shared/config/routesPubliques.ts` ; ouverte depuis E7-5 dans un nouvel onglet |
| `/cours` | E2 Mes cours | Enseignant | Page d'accueil de l'enseignant ; **en place** (UC2) |
| `/cours/:idCours/editeur` | E3 Éditeur cours + quiz | Enseignant | **En place** (UC3, éléments 1 à 4). Ouvre la dernière version ; sélection de page dans l'état ; hook `useEditeurCours` ; identifiant non entier → « Cours introuvable. » ; routes de lecture livrées par le back (cours, pages avec titre du quiz, PDF) ; retirer et déplacer une page de quiz ou de classement (`DELETE` / `PATCH /api/pages/{idPage}`) ; **UC4** : éléments 4 à 7, 10, 13 et 18, contenu des questions par `useContenusQuestions` (`quiz/application`), monté par `app/useQuestionsEditeur` : lecture de toutes les questions, brouillons gardés par question, enregistrement en un `PUT`, image téléversée aussitôt, complétude qui désactive « Lancer » ; **UC13** : barème et durée de chaque question (éléments 8 et 12) lus avec le contenu (`GET .../bareme`), enregistrés par le même bouton « Enregistrer » (`PUT .../bareme` après le contenu), détail « QCM · 30 s » de la bande des pages ; **UC11** : le « + » ouvre un dialogue qui propose aussi une page de classement (liste lue à l'ouverture par `app/EcranEditeurCours.tsx`, qui la tire de `classement/api` : `cours` n'importe pas `classement`) |
| `/classements` | E4 Classements | Enseignant | **En place** (UC10) : hook `useMesClassements` |
| `/cours/:idCours/presentation/:idSession?etape=N` | E13 Présentation du cours | Enseignant | **En place** (QUIZZARD-181), en `lazy` : ouvert par « Lancer » pour un quiz non noté en passage manuel. L'adresse porte le cours (absent de l'état de séance) et `etape`, rang de la page dans l'ordre de l'éditeur : un rechargement garde la page ; sans `etape`, première page ou page qui suit la dernière question posée. Assemblage `app/EcranPresentationCours.tsx` : `usePresentationCours` (`cours`, porté par la route parente `app/PresentationEnSeance.tsx`, §8) et `useSeanceEnDirect` (`seance`) ; ordre et état des pages dans `cours/domain/presentationCours.ts`. Question ouverte → E5 ; quiz noté ou absent du cours → E5 sans le cours |
| `/seances/:idSession` | E5 Quiz en cours | Enseignant | **En place** (UC7), en `lazy` : ouvert par « Lancer la présentation » (E3, élément 11), état relu par `GET /api/sessions/{idSession}` (un rechargement reprend la séance) ; hook `useSeanceEnDirect`. Bouton « Afficher le classement » (UC11) vers E6. Écrans intermédiaires (UC14) : ceux choisis par l'enseignant seulement (`seance/domain/affichageCloture.ts`). Avec `?cours=…&etape=…` (question lancée depuis E13, `app/adressesSeance.ts`) : cette question seulement, puis « Retour au cours » |
| `/seances/:idSession/classement` | E6 Classement | Enseignant | **En place** (UC11), en `lazy` : ouvert depuis E5 (état de navigation `retour` conservé), « Retour au quiz » ramène à E5 ; ouvert depuis une page de classement de E13 (`?cours=…&etape=…`), « Page suivante du cours » reprend la présentation (QUIZZARD-181) ; hook `useClassementEnDirect` (REST à l'ouverture, STOMP ensuite, relecture toutes les 2 s sans STOMP) ; animation FLIP en CSS et Web Animations, sans bibliothèque |
| `/rejoindre/:codeAcces` | E7 Rejoindre | Public | **En place** (UC8). Cible du lien et du QR code ; hook `useRejoindreQuiz`, écran `EcranRejoindre` |
| `/rejoindre/:codeAcces/question` | E8 Question, E9 Résultat | Étudiant (jeton) | **En place** (UC9). E8 et E9 alternent selon les messages temps réel (E9-4) ; hook `useRepondreQuestion` |
| `/classements/:idClassement/resultats` | E10Bis Résultats d'un classement | Enseignant | **En place** (QUIZZARD-223), en `lazy` : ouvert depuis E4 ; `app/RouteResultatsClassement.tsx` donne à `resultat` le classement lu par `classement` |
| `/cours/:idCours/resultats` | Séances du cours, puis E10 Résultats de la séance | Enseignant | **En place** (UC17, lecture seule), en `lazy` : ouvert par « Résultats » (E2) sur la liste des séances (QUIZZARD-191) ; `?seance={idSession}` ouvre E10 sur cette séance ; hook `useResultatsCours` (liste, filtres côté front, détail annulable) ; le titre et l'état archivé du cours sont lus par `app/RouteResultats.tsx` et donnés à `resultat` par propriétés (`resultat` n'importe rien de `cours`). L'adresse ne porte jamais d'identité d'étudiant |
| `/cours/:idCours/resultats/:idSession/corrections/:idQuestion` | E11 Correction des réponses libres | Enseignant | **En place** (UC16), en `lazy` : ouvert depuis E10 (bouton « Réponses libres à corriger » = première question qui a des réponses à examiner, lien « Corriger » sur chaque question à réponse libre) ; « ← Résultats » revient sur `/cours/:idCours/resultats?seance={idSession}`. Hook `useCorrection` (lecture, décisions locales, test d'un motif, enregistrement) ; `app/RouteCorrection.tsx` valide les identifiants (`app/identifiantRoute.ts`, partagé avec E10) et donne le lien de retour par propriété (`resultat` ne connaît pas les routes). L'adresse ne porte ni texte de réponse ni pseudonyme. Chemin différent de la proposition initiale `/seances/:idSession/questions/:idQuestion/correction` : le cours reste dans l'adresse pour que « ← Résultats » retrouve E10 sans appel supplémentaire |
| `/administration` | E12 Administration | Administrateur | **En place pour l'UC20** (contenus, fichiers orphelins, suppression avec confirmation), en `lazy` ; hook `useSuppressionContenus`, écran `EcranAdministration`, `app/RouteAdministration.tsx`. Routes du back **proposées, à valider** (plan UC20, Q1). La garde du rôle administrateur arrive avec l'UC1 (`GardeCompte`, branche `FEAT/uc1-authentification`) : à la fusion, la route passe sous la garde (plan UC20, D1). Jauge et journal : UC19 |

Règles :

- **Garde enseignant et administrateur** (UC1, `app/GardeCompte.tsx`, route parente dans `main.tsx`, hook
  `compte/application/useGarde`) : à l'ouverture d'un écran enseignant (E2 à E6, E10, E11) ou de E12, le front
  appelle `GET /api/auth/moi`. Un `401` renvoie vers `/connexion?retour=…` (sans `retour` pour E12), puis vers
  l'écran demandé après la connexion ; un profil de l'autre rôle renvoie vers l'écran de ce rôle (l'administrateur
  n'ouvre jamais l'espace enseignant). Rien n'est affiché pendant la vérification. Route absente, panne ou `5xx`
  (back en `SECURITE_OUVERTE=true`) : l'écran s'ouvre quand même. Chaque écran garde aussi le traitement du `401` de
  ses propres requêtes (session expirée en cours d'usage) : l'éditeur E3 passe à l'état `CONNEXION` et redirige vers
  `/connexion?retour=/cours/{idCours}/editeur`.
- **Garde étudiant** : sans jeton de participant pour ce `codeAcces`, `/rejoindre/:codeAcces/question` renvoie vers
  E7 (`app/RouteQuestion.tsx`). Le jeton est supprimé quand la session expire (`JETON_INVALIDE`, par STOMP ou par un `401`
  de n'importe quelle route) ou que la séance est close. Session expirée : retour direct à E7 avec le message, passé par
  l'état de navigation (QUIZZARD-226). Le back refuse aussi le jeton d'une séance close : si un rang est connu, la séance
  est relue avant, et E9 garde ce rang si elle est terminée.
- **Garde inverse** (UC8) : si un jeton existe déjà pour ce `codeAcces`, `/rejoindre/:codeAcces` renvoie vers
  `/rejoindre/:codeAcces/question` sans nouvelle entrée dans la séance (`app/RouteRejoindre.tsx`). Un jeton périmé
  étant supprimé par E8/E9, les deux gardes ne bouclent pas. Après une entrée réussie, le jeton est enregistré puis
  la navigation remplace E7 dans l'historique : le bouton Retour ne ramène pas au formulaire.
- **Lien de séance** : le back renvoie `lien` au lancement (`POST /api/quiz/{idQuiz}/sessions`). Ce lien doit pointer
  vers la route de E7 : le format est à aligner avec l'équipe back.
- **Liens profonds** : le serveur de fichiers statiques doit renvoyer `index.html` pour tout chemin qui n'est pas un
  fichier, sinon un QR code scanné aboutit à une erreur 404.
- **Découpage du bundle** : les écrans étudiants (E7 à E9) ne doivent pas charger le code de l'éditeur ni PDF.js
  quand le mode d'affichage ne l'exige pas (chargement différé par route, `import()` dynamique de Vite).

## 5. Gestion de l'état

Proposition, sans bibliothèque tant que le besoin ne se présente pas :

| État | Où | Comment |
|---|---|---|
| Données du serveur (cours, quiz, classements, résultats) | Hook de la couche `application` de la feature | Chargement à l'ouverture de l'écran, rechargement après une action ; états chargement, erreur, vide |
| Enseignant connecté | Contexte React `ContexteProfil` (`compte/application/contexteProfil.ts`), fourni par la garde dans `app` | Rempli par `GET /api/auth/moi` à l'ouverture d'un écran gardé ; lu par l'en-tête (`useCompte`), qui ne relit pas `/moi` ; quitté à la déconnexion (retour à E1, hors de la garde) |
| Participant (jeton, pseudonyme) | Feature `seance` | Conservé par `codeAcces` pour survivre à un rechargement et à la fermeture de l'onglet (QUIZZARD-80) : `localStorage`, clé `quizzard.jeton.<codeAcces>`, avec une date d'expiration (24 h, `seance/application/stockageParticipant.ts`) (`seance/application/jetonParticipant.ts` : `lireJeton`, `enregistrerJeton`, `supprimerJeton`, chacune protégée contre un stockage indisponible). Écrit par E7 (UC8), lu par les deux gardes. `idParticipant` n'est pas gardé. À côté, `seance/application/memoireParticipant.ts` garde de la même façon le pseudonyme et le titre du quiz (`quizzard.inscription.<codeAcces>`, écran d'attente, QUIZZARD-179) et la dernière réponse envoyée (`quizzard.reponse.<codeAcces>`, affichée en lecture seule après un rechargement car le back ne renvoie que `dejaRepondu`, QUIZZARD-188) ; tout est effacé avec le jeton, à la fin de la séance ou si la session expire |
| Entrée dans le quiz (E7) | Feature `seance` | Réducteur pur `seance/domain/ecranRejoindre.ts`, assemblé par `useRejoindreQuiz` (consultation du quiz, envoi du pseudonyme nettoyé, enregistrement du jeton) |
| Séance en direct (question, échéance, répartition, classement) | Feature `seance` | Réducteur (`useReducer`) alimenté par les messages STOMP et par les resynchronisations REST ; côté étudiant, assemblé par `useRepondreQuestion` (envoi REST, temps réel, décompte) |
| Formulaire de l'éditeur (E3) | Composant de l'écran | Alerte en cas de modifications non enregistrées (E3-10) : `beforeunload` à la fermeture de l'onglet, `useBlocker` de React Router pour quitter E3 dans l'application (QUIZZARD-149) ; les tests d'E3 utilisent donc un routeur de données (`test/RouteurDeTest.tsx`) |

Si un cache partagé entre écrans ou une invalidation fine devient nécessaire, le choix d'une bibliothèque se fait
en équipe et est reporté ici.

## 6. Client REST

Un seul client, dans `src/shared/http`, construit sur `fetch`. Toutes les features passent par lui.

- **Adresse** : `VITE_API_URL` (§10) + chemin du back (`/api/...`, `/api/public/...`).
- **Cookies** : `credentials: "include"` sur toutes les requêtes, pour la session de l'enseignant.
- **CSRF** (`shared/http/csrf.ts`) : sur `POST`, `PUT`, `PATCH`, `DELETE` hors `/api/public/**`, en-tête
  `X-XSRF-TOKEN` avec le jeton obtenu par `GET /api/auth/csrf` au premier besoin et gardé en mémoire. Route absente
  ou en échec (`SECURITE_OUVERTE`) : envoi sans en-tête. Sur un `403`, nouveau jeton puis **un seul** rejeu. Rien
  pour `/api/public/**` (détail dans [API.md](API.md)).
- **Étudiant** : en-tête `X-Jeton-Participant` sur les routes `/api/public/**` qui l'exigent.
- **JSON** par défaut ; `multipart/form-data` pour l'import d'un PDF (ne pas fixer `Content-Type`, le navigateur ajoute
  la frontière) ; réponse binaire (`requeteBinaire`, `ArrayBuffer`, mêmes erreurs typées que `requete`) pour le PDF,
  le QR code et l'export CSV.
- **Erreurs** : toute réponse non 2xx est convertie en une erreur typée qui garde `status`, `error`, `request_id` et,
  pour un `422`, `champs`. Les écrans affichent `error` et, pour un incident, le `request_id` à transmettre à
  l'équipe. Comportement par statut : [API.md](API.md).
- **Heure du serveur** : le client relève l'écart entre l'en-tête `Date` des réponses et l'horloge de l'appareil,
  utilisé pour le décompte (§7).
- Les types des DTO vivent dans la couche `api` de chaque feature, avec les noms JSON du back.

## 7. Client STOMP et reconnexion

Le serveur **pousse** l'état de la séance ; le front **n'envoie aucune commande par STOMP** (commandes en REST).

- Connexion : `/ws` sur la même origine que l'API (`wss://` en production), protocole STOMP. Bibliothèque :
  `@stomp/stompjs`, en WebSocket natif (pas de SockJS). Adresse `urlWs` de `shared/config`, déduite de
  `VITE_API_URL`.
- Code : interface `ClientTempsReel` (`connecter`, `sAbonner`, `deconnecter`) dans `shared/tempsReel`, avec
  `creerClientStomp` (réel) et `creerClientFactice` (rejoue un scénario, pour les tests et les démos). Pour
  l'étudiant : destinations dans `seance/api/destinationsSeance.ts` (seul endroit), conversion des messages en
  actions du reducer dans `seance/api/messagesSeance.ts` (message mal formé ignoré), cycle de connexion dans le hook
  `seance/application/useTempsReelSeance.ts`, utilisé par `useRepondreQuestion`, qui reçoit le client par injection
  (`creerClient`). Démo sans back : `http://localhost:5173/demo/question` (développement seulement).
- Authentification : cookie de session pour l'enseignant ; en-tête STOMP `X-Jeton-Participant` dans la trame
  `CONNECT` pour l'étudiant.
- Abonnements par écran (destinations du back, [API.md](API.md)) :
  - E5 (enseignant, en place, UC7) : `etat`, `question`, `connectes`, `repartition`, `correction` sous
    `/topic/sessions/{codeAcces}/` (`seance/api/destinationsAnimation.ts`, seul endroit ; conversion dans
    `seance/api/lecturesAnimation.ts` ; cycle dans `seance/application/useSeanceEnDirect.ts`, client injectable
    `creerClient`). Aucun en-tête : l'enseignant est reconnu par son cookie. À venir : `ecran` (UC14), `classement`
    (UC11) ;
  - E8, E9 (étudiant) : `etat`, `question`, `correction` sous `/topic/sessions/{codeAcces}/`, et
    `/user/queue/resultat` ; `correction` garde les bonnes propositions et paires de la question close, pour la
    bonne réponse de E9 avec ses images (QUIZZARD-157) ;
  - E6 (enseignant, UC11) : `classement`, `etat` et `connectes` (`classement/api/destinationsClassement.ts`) ;
    `etat` et `connectes` déclenchent la relecture REST du classement (QUIZZARD-153).
- Un seul client STOMP par onglet, ouvert à l'entrée dans la séance et fermé à la sortie ou à la clôture.

### Reconnexion

Le broker du back est en mémoire et ne rejoue pas les messages manqués. Après une coupure :

1. le client STOMP retente la connexion avec un délai croissant et borné (1 s, doublé à chaque échec, 30 s au
   plus) ; un jeton refusé (`JETON_INVALIDE`) ou la clôture de la séance arrête le client, sans reconnexion ;
2. une fois reconnecté, il se réabonne aux mêmes destinations ;
3. le front **resynchronise l'état par REST** : `GET /api/public/sessions/{codeAcces}/etat` (forme provisoire,
   plan UC9 question B7) ou `POST /api/public/sessions/{codeAcces}/reconnexion` pour l'étudiant (état courant et
   score), `GET /api/sessions/{idSession}` pour l'enseignant ;
4. pendant la coupure, un bandeau indique la perte de connexion ; à la reconnexion, l'écran est gardé puis corrigé par
   l'état relu : une réponse confirmée reste confirmée, un résultat affiché reste affiché, un envoi en cours attend sa
   réponse HTTP.

Un rechargement de la page suit le même chemin : le jeton de participant conservé (§5) permet de relire l'état
(`GET .../etat` pour l'instant) ; l'écran reste en chargement jusque-là, puis affiche E8 ou E9.

Côté enseignant, une question trouvée close en relisant l'état a pu manquer ses messages `…/ecran` : E5 affiche alors le
dernier écran prévu, lu une fois par séance dans `GET /api/quiz/{idQuiz}/deroule` (QUIZZARD-178).

Renvoi d'une réponse après une panne réseau (plan UC9, D14, précisé le 23/11/2026) : **un seul** renvoi automatique
du même corps, tout de suite si STOMP est resté connecté, sinon à la reconnexion. `DEJA_REPONDU` au renvoi mène à
« Réponse enregistrée ». Si le renvoi échoue aussi, ou s'il n'a plus le temps de partir, l'écran repasse par le
chargement et relit l'état : tout de suite si STOMP est connecté, sinon à la reconnexion. Un résultat reçu entre-temps
s'affiche.

### Décompte

Le temps restant = `echeance` (envoyée par le serveur) − heure du serveur estimée (horloge de l'appareil + écart
mesuré au §6). Le bouton Valider se désactive à 0 (E8-1), mais c'est le serveur qui refuse une réponse hors délai
(`409`). Points à régler avec le back : [API.md](API.md) §8.

## 8. Rendu du PDF avec PDF.js

Retenu par l'étude de faisabilité (licence Apache 2.0), **installé** : `pdfjs-dist` 6, enveloppé dans
`src/shared/pdf/documentPdf.ts` (ouverture depuis un `ArrayBuffer`, rendu d'une page dans un `<canvas>` annulable,
texte brut d'une page, fermeture). Les types de PDF.js ne sortent pas de ce fichier. Il n'est importé que par un
`import()` dynamique des hooks `useEditeurCours` (E3) et `usePresentationCours` (E13), dont les routes sont en `lazy` :
absent du bundle étudiant.

- Le PDF n'est jamais servi en accès direct : PDF.js le charge par la route protégée (**faite** côté back ;
  `404` `FICHIER_INTROUVABLE` si le fichier a été supprimé) `GET /api/cours/{idCours}/versions/{idVersion}/fichier`, avec le cookie de session (enseignant) ou l'en-tête
  `X-Jeton-Participant` (étudiant, si le mode d'affichage l'exige).
- **Tout est embarqué** : le worker de PDF.js est importé par `?url` (Vite le copie dans `dist/assets`) et servi
  par l'application ; aucune adresse de CDN. Polices standard (`pdfjs-dist/standard_fonts`) copiées
  sous `pdfjs/standard_fonts/` par un plugin de `vite.config.ts` (servies aussi par `npm run dev`) et passées à
  `getDocument()` (`standardFontDataUrl`, `shared/config`). Tables de caractères (`cmaps/`) **pas encore copiées**
  (question U6 du plan UC3) : un PDF en écriture asiatique peut mal s'afficher.
- Usages :
  - E3 : miniatures des pages du cours et aperçu de la page sélectionnée ;
  - présentation projetée (E13, QUIZZARD-181) : page courante en grand, ajustée en largeur et en hauteur (`hauteurMax` de
    `rendrePage`), pages de quiz (E5) et de classement (E6) intercalées selon l'ordre des pages insérées. Un seul
    téléchargement et un seul document ouvert : la route parente de E13, E5 et E6 (`app/PresentationEnSeance.tsx`) porte
    `usePresentationCours` et garde le PDF de l'un à l'autre. Il est fermé à la fin de la séance, en sortant de ces écrans,
    et pour un autre cours ou une nouvelle version. Seul E13 le demande : E5 ou E6 seuls ne chargent pas PDF.js. Un
    rechargement de la page le retélécharge ;
  - écrans étudiants : seulement si le mode « pages du cours aussi sur l'appareil des étudiants » est retenu
    (**point ouvert** du cahier des charges, §2.7 point 8).
- Les pages de quiz et de classement ne sont pas dans le PDF : ce sont des composants React placés entre deux pages,
  à partir de `GET /api/cours/{idCours}/versions/{idVersion}/pages`.
- Performance : rendu des miniatures à la demande (pages proches de l'écran seulement, `IntersectionObserver` ; canvas
  retiré et vidé quand la miniature s'en éloigne), données de chaque page libérées après rendu (`page.cleanup()`
  dans `shared/pdf`), une instance du document par écran, fermée au rechargement et quand on quitte l'écran (E3 : `useEditeurCours`).
- Solution de repli en séance (cahier des charges §4.8) : le PDF d'origine reste téléchargeable et projetable sans
  quiz.

## 9. Sécurité côté navigateur

| Sujet | Décision |
|---|---|
| Session enseignant | Cookie `HttpOnly` posé par le back : le front ne le lit pas et ne stocke aucun mot de passe ni jeton de session. |
| CSRF | En-tête `X-XSRF-TOKEN` sur toute requête qui modifie des données. |
| Jeton de participant | Valable pour une seule séance, invalidé à la clôture ; conservé seulement le temps de la séance, supprimé à la clôture. |
| Injection | Rendu par React (échappement par défaut) ; pas de `dangerouslySetInnerHTML` pour un contenu saisi (énoncé, proposition, pseudonyme, réponse libre). |
| Confidentialité | Écrans projetés : pseudonyme et score uniquement. L'identité d'un étudiant (quiz noté) n'apparaît que sur E10 et dans l'export, pour l'enseignant propriétaire. |
| Réponses attendues | Le front ne les reçoit pas avant la clôture (garantie par le back) ; il ne les déduit ni ne les met en cache côté étudiant. |
| Journalisation | Aucune donnée personnelle (nom, pseudonyme, identifiant, texte de réponse) dans la console du navigateur. |
| Ressources externes | Aucune : pas de CDN, police, image ou script tiers. Une politique de sécurité du contenu (CSP) limitée à la même origine est à définir au reverse proxy. |
| Liens | `rel="noopener noreferrer"` sur tout lien qui ouvre un nouvel onglet. |
| Messages d'erreur | Message générique pour un échec de connexion (E1-4, E7-4), sans préciser le champ erroné. |
| Information RGPD | Mention d'information sur E1, E7 (E7-5) et à la connexion LDAP d'un étudiant : finalité, base légale, durée de conservation, contact ; textes à valider avec le délégué à la protection des données. Texte complet sur la page publique `/mention-information` (QUIZZARD-79), liée depuis E7-5. |

## 10. Configuration

Vite lit `.env` (non commité) ; seules les variables préfixées par `VITE_` sont visibles dans le code, par
`import.meta.env`, et elles sont **recopiées dans le JavaScript envoyé au navigateur** : elles sont publiques.

| Variable | Défaut (`.env.example`) | Usage |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8080` | Adresse du back ; aussi base de l'adresse `/ws` |

- La lecture se fait à un seul endroit (`src/shared/config`) ; le reste du code n'utilise pas `import.meta.env`.
- En développement, le front (`http://localhost:5173`) et le back (`http://localhost:8080`) ont des origines
  différentes : le back autorise l'origine `FRONT_URL` par CORS, cookies compris.
- En production, front et back sont derrière le même reverse proxy : même origine, pas de CORS. La valeur de
  `VITE_API_URL` pour la production (vide pour un chemin relatif, ou adresse complète) est **à fixer** avec le
  déploiement. Comme Vite l'inscrit au moment du build, l'image du front est construite pour une adresse donnée.

## 11. Build et déploiement

- `npm run build` : `tsc -b` (vérification des types) puis `vite build` ; résultat statique dans `dist/`.
- Cible (cohérente avec le back) : une image Docker du front qui sert `dist/` en statique, dans le Docker Compose de
  production, derrière le reverse proxy HTTPS de l'IUT (WebSocket compris). Le Dockerfile et le serveur de fichiers
  statiques sont **à choisir et à écrire**.
- Le serveur statique doit : renvoyer `index.html` pour les routes de la SPA (§4) ; mettre en cache longtemps les
  fichiers à empreinte de `dist/assets/` et ne pas mettre en cache `index.html`.
- Mise à jour hors des plages de cours (8 h – 20 h en semaine) pour ne pas couper une séance.
- Guide d'installation commun rédigé en anglais (livrable du Sprint 4).
- Chaîne d'intégration continue (lint, build, tests) : à mettre en place par le Dev/Ops – Dev qualité.

## 12. Décisions et points ouverts

| # | Décision ou point | État |
|---|---|---|
| F1 | React + TypeScript + Vite | En place |
| F2 | Découpage par feature, mêmes noms que le back ; couches `api`, `application`, `domain`, `presentation` | En place (dossiers) |
| F3 | Commandes en REST, diffusion en STOMP, resynchronisation REST après reconnexion | Retenu (aligné sur le back) |
| F4 | Décompte calé sur l'échéance et l'heure du serveur | Retenu |
| F5 | PDF.js embarqué, PDF chargé par route protégée | En place (`pdfjs-dist`, `shared/pdf`, E3) ; polices standard embarquées ; cmaps à copier (U6) |
| F6 | Routeur, client STOMP, outil de test | Retenu et installé : React Router (`react-router`), `@stomp/stompjs`, Vitest + RTL |
| F7 | Chemins des écrans (§4) et format du `lien` de séance | Proposition, à confirmer avec le back |
| F8 | Mode d'affichage du cours sur les appareils étudiants | Point ouvert du cahier des charges, à redemander au client |
