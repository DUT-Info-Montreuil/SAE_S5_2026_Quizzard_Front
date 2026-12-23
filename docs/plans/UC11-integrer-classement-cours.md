# Plan d'implémentation – UC11 « Intégrer le classement au cours » (front)

Périmètre : **front React uniquement** : E3 « Éditeur cours + quiz » (insérer, afficher, retirer et déplacer une page de
classement) et E6 « Classement » (écran projeté, podium animé). Spécification : le **dossier de conception intégré**
(`Cahier des charges + dossier de conception.pdf`, §4.14, 5.1.14 et 5.2.14, mis à jour le 07/12/2026) fait foi ; la fiche
détaillée [`docs/uc/UC11-integrer-classement-cours.md`](../uc/UC11-integrer-classement-cours.md) en reste la version
longue (voir « Mise à jour du 08/12/2026 » ci-dessous pour les écarts). Contrat : `docs/API.md` du back (branche
`release`, `0a9afe6`), §3.2, §3.6 et §4. Branche front : `feature/uc11-front`, créée depuis `origin/develop`
(`e3993ca`).

## Mise à jour du 08/12/2026

Le back a livré l'UC11 (branche `feature/uc11-integrer-classement-cours`, fusionnée dans `release`) et le dossier de
conception intégré a été complété. Ce qui change par rapport au plan du 02/12/2026 (les décisions ci-dessous sont
corrigées en conséquence) :

| Sujet | Avant (02/12) | Maintenant (08/12) |
|---|---|---|
| `POST …/versions/{idVersion}/pages` | Cible | **Livrée** : corps `{numeroPage, ordre, idClassement, repereTexte?}`, `201` avec `pages` (K1, K2 réglées) |
| Repère de texte | Non envoyé (K4) | **Envoyé**, comme pour une page de quiz : 300 caractères au plus, extrait par `extraireRepere` (K4 réglée) |
| `GET …/pages` | `+ idClassement, nomClassement, cumule` proposés | `idClassement` et `nomClassement` livrés ; pas de `cumule` (nuls pour une page de quiz) |
| Corps invalide (`400`) | « Requête invalide, rechargez l'éditeur. » (UC3) | **« Certaines valeurs sont invalides. »** (`REQUETE_INVALIDE`) ; JSON illisible (400 sans code) : **« La requête est mal formée. »** ; sans bouton « Recharger » (dossier UC11, §4.14.1). L'UC3 garde son message |
| `GET /api/sessions/{idSession}/classement` | `{idSession, titre, cumule, nbParticipants, lignes: [{idParticipant?, rang, pseudonyme, score, evolution}]}` | **Livrée** : `{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}` ; `cumule` toujours `false`, `position` = dernière question close (K6 réglée pour la route) ; pas d'`idParticipant` : clé = pseudonyme (D17) |
| STOMP `…/classement` | Cible | **Pas encore diffusé** par le back : E6 s'y abonne et relit en plus la route REST à chaque message `…/etat` (D12) |
| `GET /api/classements` | Cible (UC10) | **Toujours absente** du back (UC10 non livrée) : le dialogue de E3 affiche l'erreur du back avec « Réessayer » ; la démo `/demo/editeur` la simule |
| 403 sur la séance d'un autre enseignant | 403 et 404 | Confirmé : `403` « Action non autorisée. » et `404` `SEANCE_INTROUVABLE` |

Hors périmètre : écran E4 « Classements » (liste, création, édition : **UC10**) ; classement côté étudiant, E9 (UC12) ;
écrans intermédiaires de type classement entre deux questions (`…/ecran`, UC14) ; présentation du cours en séance
(pages du PDF projetées entre les questions, point ouvert K5) ; résultats (UC17), correction (UC16), export (UC18).

Calendrier (cahier des charges §2.4) : sprint 2 du 26/11 au 10/12/2026, sprint 3 du 10/12/2026 au 06/01/2027,
soutenance 2 le 16 décembre. Priorité de l'UC11 : **SHOULD** (UC12, qui partage E6, est MUST).

## 1. État de départ

- **Front** (`origin/develop`, `e3993ca`) :
  - E3 en place (UC3) : `features/cours` (`machineEditeur`, `useEditeurCours`, `ListePages`, `DialogueChoixQuiz`,
    `erreursEditeur`). Une page `type: 'CLASSEMENT'` est déjà lue, numérotée et affichée avec une icône de trophée et la
    classe `miniature-classement`, **sans action** ; « Retirer » et « Déplacer » ne visent que `type === 'QUIZ'`
    (`pageQuizSelectionnee`).
  - E5 en place (UC7) : `features/seance` (`useSeanceEnDirect`, `seanceAnimee`, `destinationsAnimation`), route
    `/seances/:idSession`. Le canal `…/classement` n'y est **pas** abonné (« hors périmètre de l'UC7 »).
  - `features/classement` : dossiers vides (`.gitkeep`). Route `/classements` : `PageAVenir` (E4, UC10).
  - `evolution` d'un rang : `seance/presentation/CarteRang.tsx` (`decrireEvolution`) lit un entier, positif = places
    gagnées ; même sens côté back (`ClassementDeSeance.Rang`, `ResultatPersonnel`).
  - Temps réel : `shared/tempsReel` (`ClientTempsReel`, `clientStomp`, `ClientTempsReelFactice`).
- **Back** (vérifié le 02/12/2026, `origin/develop` `bcc7429`) :
  - `features/classement` et `features/resultat` : dossiers vides (`.gitkeep`). **Aucune** route `/api/classements` ni
    `/api/sessions/{idSession}/classement`. `POST /api/cours/{idCours}/versions/{idVersion}/pages` (page de
    classement) **absente** ; seul `POST /api/cours/{idCours}/pages-quiz` est codé.
  - Livrés : `GET /api/cours/{idCours}/versions/{idVersion}/pages` (le champ `type` vaut `QUIZ` ou `CLASSEMENT`,
    `idQuestion`, `idQuiz` et `titreQuiz` nuls pour un classement), `PATCH` et `DELETE /api/pages/{idPage}`.
  - Existe côté domaine seulement : `ClassementDeSeance` (rang de chaque participant : score décroissant, puis somme
    des temps de réponse, puis ordre d'arrivée ; `evolution` = places gagnées, positif, ou perdues, négatif).
  - Schéma : `classement`, `classement_quiz`, `page_inseree` (`id_classement` **ou** `id_question`, `num_nonnulls = 1`).
- **Maquettes** : E6 (figure 35) et E4 (figure 32) ajoutées dans `docs/maquettes/` (`E6.png`, `E4.png`) ; E10 (figure 38)
  y est aussi, pour l'UC17.

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Point d'entrée : l'éditeur E3** (choix du 02/12/2026). L'enseignant intègre le classement là où il insère un quiz. L'écran E4 reste à l'UC10 ; son futur bouton « Intégrer au cours » (élément 6) ouvrira E3 du cours choisi. |
| D2 | **E6 complet** (choix du 02/12/2026) : podium animé, évolution, suite du classement, « Page suivante du cours », alimenté par REST et STOMP. |
| D3 | *Remplacée par QUIZZARD-228 : le « + » ouvre un menu (« Question », « Classement », « Question dans un nouveau quiz ») ; « Classement » ouvre le dialogue, qui ne liste plus que les classements (`DialogueChoixClassement`, état `CHOIX_CLASSEMENT`).* **Un seul bouton « + » par espace** (celui de l'UC3) ; le dialogue de choix commence par le **type de page** (deux options : « Page de quiz », choisie par défaut, et « Page de classement »), puis liste les quiz du cours et « Nouveau quiz » (comme l'UC3) ou les classements de l'enseignant. Évite de doubler les boutons (un cours de 60 pages en aurait 120). Sans `chargerClassements`, le dialogue est celui de l'UC3, inchangé. Variante « deux boutons par espace » : question U2. |
| D4 | **Insertion** : `POST /api/cours/{idCours}/versions/{idVersion}/pages` `{numeroPage, ordre, idClassement, repereTexte?}` (route du back, `docs/API.md` §3.2), distincte de `pages-quiz`. Le front ne recalcule jamais les décalages : après un `201`, la liste des pages est **remplacée** par `pages` de la réponse (D9 de l'UC3). **Repère de texte** envoyé comme pour un quiz (`extraireRepere` ; échec d'extraction : requête sans repère) : le dossier le prévoit pour la réapplication à une nouvelle version (UC6). |
| D5 | **Même machine à états que l'UC3** : `CHOIX_QUIZ` devient un choix de contenu (quiz ou classement), `ENVOI` porte le contenu envoyé ; `INSERTION_REFUSEE`, `ECHEC_RESEAU_INSERTION`, la relecture des pages, `bloquee` et les verrous (une seule opération à la fois, D12 de l'UC3) sont réutilisés tels quels. |
| D6 | **Frontière des features** (CLAUDE.md, règle 1) : `cours` ne lit pas les classements. `EditeurCours` reçoit un chargeur `chargerClassements` par prop (comme `actionsEntete` de l'UC7, D8), fourni par `app/EcranEditeurCours.tsx` qui l'obtient de `classement/api`. `cours/domain` définit son propre type minimal `ClassementResume {idClassement, nom}`. L'insertion (route de `cours`) est dans `cours/api`. |
| D7 | **Liste des classements** lue à l'**ouverture du dialogue** (`GET /api/classements`), pas au chargement de l'éditeur : états chargement, erreur (avec « Réessayer »), vide (« aucun classement : créez-en un dans Mes classements », lien vers `/classements`). Classement présélectionné : celui de la dernière insertion, sinon aucun (le choix du type reste l'enseignant). |
| D8 | **Erreurs** : codes et messages de l'UC3 réutilisés pour les mêmes codes (`COURS_ARCHIVE`, `VERSION_PERIMEE`, `EMPLACEMENT_INVALIDE`, `COURS_INTROUVABLE`, `ERREUR_SERVEUR`) ; message choisi par `code`, jamais par le `error` du back pour un code connu. **Deux écarts avec l'UC3, fixés par le dossier de l'UC11** : `REQUETE_INVALIDE` → « Certaines valeurs sont invalides. » et JSON illisible → « La requête est mal formée. » (sans « Recharger ») ; nouveau code `CLASSEMENT_INTROUVABLE` (404) → « Classement introuvable. » (K3 réglée). Le genre de la page (quiz ou classement) choisit la table (`lireErreurInsertion(erreur, genre)`). |
| D9 | **Page de classement dans E3** : miniature et aperçu montrent le **nom du classement** et « simple » ou « cumulé » quand le back les donne (K2) ; sinon « Page de classement ». Aucun faux podium dans l'aperçu. |
| D10 | **Retirer et déplacer une page de classement** : `DELETE` et `PATCH /api/pages/{idPage}` sont génériques côté back ; `pageQuizSelectionnee` devient `pageInsereeSelectionnee` (les deux types). Sans cela, un classement mal placé ne se corrige pas. Extension du périmètre de l'UC3, pas de la spec : question Q2. |
| D11 | **E6 = composant autonome** `EcranClassement` (propriétés : classement affiché, `onPageSuivante`), alimenté par `useClassementEnDirect`. Montée sur `/seances/:idSession/classement` (route proposée, en `lazy`, comme E5). E5 ouvre E6 par un bouton « Afficher le classement » (provisoire, U1) ; « Page suivante du cours » ramène sur E5 `/seances/:idSession` tant que la présentation du cours n'existe pas (K5). |
| D12 | **Sources de E6** : `GET /api/sessions/{idSession}/classement` à l'ouverture et après chaque (re)connexion STOMP ; abonnement à `/topic/sessions/{codeAcces}/classement` **et à `…/etat`** : le back ne diffuse pas encore `…/classement`, un message `…/etat` (clôture d'une question) fait relire la route REST, ce qui tient le délai de 2 s. Le `codeAcces` est lu dans `GET /api/sessions/{idSession}` par `classement/api` (une feature n'importe pas l'autre). Tant que STOMP n'est pas connecté, relecture REST toutes les 2 s (même règle que E5, D2 de l'UC7). Un message sans `titre` reprend le titre affiché (le `ClassementMessage` du dossier de l'UC12 n'en liste pas). Une page de classement qui référence un `idClassement` cumulé : K7. |
| D13 | **Réducteur pur** `reduireClassement` : le dernier classement reçu gagne, sauf si le message porte un `position` (numéro de la question close) plus ancien que celui déjà affiché (proposition K6). L'ordre entre REST et STOMP est sans effet. |
| D14 | **Rang et ordre viennent du back** : le front trie par `rang` reçu et n'applique aucune règle de départage ni de calcul (CLAUDE.md : pas de règle de calcul inventée). Ex æquo de rang : affichés tels quels, sans les départager (Q4). |
| D15 | **Podium** (E6-2) : trois premiers rangs, ordre d'affichage 2ᵉ, 1ᵉʳ, 3ᵉ (maquette), pastille avec l'initiale du pseudonyme, pseudonyme, score. Moins de trois participants : emplacements vides non affichés. **Suite** (E6-4) : rangs 4 et suivants, zone défilante au clavier et à la molette (`tabindex="0"`, `role="region"` étiquetée), sans défilement automatique (Q3) ; 300 lignes sans bibliothèque. |
| D16 | **Animation** : montée et descente par `transform`, **700 ms** (moins de 1 s), technique FLIP avec l'API Web Animations (`useAnimationRangs`) : une ligne garde sa clé (D17) d'un classement à l'autre et glisse de son ancienne place vers la nouvelle. Une transition CSS ne suffit pas : React réordonne les éléments du DOM, ce qui l'annule (constaté dans le navigateur). La durée vient de `--duree-classement`, qui vaut 0 avec `prefers-reduced-motion` (pas de glissement, fondu de 150 ms à l'apparition). Annonces `aria-live="polite"` : trio de tête et « n participants », jamais chaque ligne (DESIGN §3). |
| D17 | **Clé d'une ligne** : le pseudonyme (unique dans la séance, 2 à 20 caractères) ; le back n'envoie pas d'`idParticipant`. Un doublon, que le back ne doit pas envoyer, reçoit un suffixe. Le front ne s'appuie pas sur l'identité de l'étudiant : aucun champ nominatif n'est lu, même s'il est envoyé (CLAUDE.md, règle 6). |
| D18 | **Évolution** (E6-3) : symbole (▲, ▼, =) **et** nombre de places, vert et rouge en plus, jamais seuls. La fonction `decrireEvolution` de `CarteRang` passe dans `shared/lib/evolutionRang.ts` (importée par `CarteRang`, comportement et tests inchangés) pour ne pas être dupliquée entre `seance` et `classement`. |
| D19 | **Écran projeté** : plein écran sans barre de défilement de la page (seule la suite défile), texte d'au moins 24 px, contraste 4,5 : 1, logo de l'IUT embarqué (`shared/ui/LogoIut`), couleurs de la charte (`docs/DESIGN.md`) par variables CSS. Aucune ressource externe. |
| D20 | **Développement sans back** : `/demo/classement` (développement seulement) avec de fausses routes REST et un faux client temps réel (clôture d'une question à la demande, coupure et reconnexion de STOMP, 3, 8, 32 et 300 participants, classement vide, REST en panne, 404, 401) ; les corps passent par le vrai convertisseur. `/demo/editeur` reçoit un faux `chargerClassements` (liste, vide, panne, 401) et un faux serveur qui insère, retire et déplace une page de classement. |
| D21 | **Libellés absents de la spec** (titre et sections du dialogue, « Insérer », « Aucun classement », « Réessayer », « Afficher le classement », sous-titre de E6, état vide « Aucun participant pour l'instant », textes de chargement) : provisoires, regroupés dans `cours/presentation/libelles.ts` et `classement/presentation/libellesClassement.ts`, à valider (U1). |

## 3. Contrats des routes

Formes du `docs/API.md` du back (branche `release`, 08/12/2026), lues et vérifiées dans `cours/api` et
`classement/api` (`convertir…`), seuls endroits à changer si le back les modifie. Une réponse mal formée est une
erreur, jamais un affichage à moitié rempli.

| Route | Statut | Requête | Réponse utilisée par le front |
|---|---|---|---|
| `GET /api/classements` | **Absente** (UC10 non livrée) | cookie de session | `[{idClassement, nom, nbQuiz, nbCours}]` ; le front n'utilise que `idClassement` et `nom` |
| `POST /api/cours/{idCours}/versions/{idVersion}/pages` | **Livrée** (UC11) | `{numeroPage, ordre, idClassement, repereTexte?}` + `X-XSRF-TOKEN` | `201 {idPage, idClassement, nomClassement, numeroPage, ordre, pages: [...]}` ; `pages` : même forme que `GET .../pages` ; `Location` non lu |
| `GET /api/cours/{idCours}/versions/{idVersion}/pages` | **Livrée** (UC3, complétée par l'UC11) | — | `[{idPage, numeroPage, ordre, type, idQuestion, idQuiz, titreQuiz, idClassement, nomClassement}]` ; `idClassement` et `nomClassement` nuls pour une page de quiz |
| `GET /api/sessions/{idSession}/classement` | **Livrée** (UC11, UC12) | — | `{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}` ; `cumule` toujours faux ; `lignes` vide avant la première clôture ; `Cache-Control: no-store` |
| `GET /api/sessions/{idSession}` | Livrée (UC7) | — | seul `codeAcces` est lu par E6 (destinations STOMP) |
| STOMP `/topic/sessions/{codeAcces}/classement` | **Pas encore diffusé** | abonnement (cookie) | Même corps que la route du classement de la séance |
| STOMP `/topic/sessions/{codeAcces}/etat` | Livrée (UC7) | abonnement (cookie) | corps ignoré : un message fait relire le classement par REST (D12) |
| `GET /api/classements/{idClassement}` | Cible (UC10), **non utilisée** | — | cumul d'un classement (K7) |

Erreurs : `{error, request_id, champs?, code?}` (`ErreurHttp`).

## 4. Tableau des erreurs de l'insertion d'une page de classement

Les messages sont ceux du dossier de conception intégré (§4.14.1) ; ceux des codes déjà dans l'UC3 reprennent le texte de
l'UC3, pour que l'enseignant voie le même message pour la même cause (sauf le corps invalide, voir D8). « Bloquer » : boutons désactivés jusqu'au rechargement.

| Code | Statut | Message | Affichage | Action |
|---|---|---|---|---|
| — | 401 | Aucun (redirection) | — | `/connexion?retour=…` (D5 de l'UC3) |
| — | 403 | « Action non autorisée. » | Bandeau de l'éditeur | Réactiver (après le rejeu CSRF unique) |
| `REQUETE_INVALIDE` | 400 | « Certaines valeurs sont invalides. » (dossier UC11, §4.14.1 ; l'UC3 garde le sien) | Bandeau | Réactiver |
| (aucun) | 400 | « La requête est mal formée. » (JSON illisible) | Bandeau | Réactiver |
| `COURS_INTROUVABLE` | 404 | « Cours introuvable. » | Bandeau | Réactiver |
| `COURS_ARCHIVE` | 409 | « Ce cours est archivé : il n'est plus modifiable. » | Bandeau | Réactiver |
| `VERSION_PERIMEE` | 409 | « Une nouvelle version du cours a été importée : rechargez l'éditeur. » | Bandeau + « Recharger » | Bloquer |
| `EMPLACEMENT_INVALIDE` | 422 | « Emplacement invalide : rechargez l'éditeur. » | Bandeau + « Recharger » | Bloquer |
| `CLASSEMENT_INTROUVABLE` | 404 | « Classement introuvable. » (dossier UC11) | Bandeau | Réactiver (la liste est relue à la réouverture) |
| `ERREUR_SERVEUR` | 500 | « L'insertion a échoué, réessayez. » | Bandeau | Réactiver |
| autre 404, 409, 422 sans code connu | — | `error` du back, sinon ligne `ERREUR_SERVEUR` | Bandeau | Réactiver |
| réseau | — | Ligne `ERREUR_SERVEUR` + « Recharger » | Bandeau | Réactiver (la page a pu être créée) |

Chargement de la liste des classements (dialogue) : `401` → redirection ; autre → `error` du back et `request_id`, sinon
texte provisoire, avec « Réessayer ». Chargement de E6 : `401` → redirection ; `403` et `404` (séance d'un autre
enseignant ou inconnue) → `error` du back, plus rien à relire (comme E5) ; autre → relecture REST toutes les 2 s et
bandeau « Connexion perdue » discret (comme E5).

## 5. Domaine

- **`cours/domain`** : `ClassementResume`, `ContenuPage = {genre: 'QUIZ', idQuiz | null} | {genre: 'CLASSEMENT',
  idClassement}`, extension de `machineEditeur` (§6), `CodeErreurInsertion` + `CLASSEMENT_INTROUVABLE`,
  `pageInsereeSelectionnee`. Toute la numérotation et les emplacements de l'UC3 sont réutilisés sans changement.
- **`classement/domain`** : `LigneClassement {rang, pseudonyme, score, evolution, cle}`, `ClassementAffiche {titre,
  cumule, nbParticipants, position, lignes}`, `separerPodium(lignes) → {podium: [2ᵉ, 1ᵉʳ, 3ᵉ] sans trou, suite}`,
  `titreClassement(cumule) → « Classement simple » | « Classement cumulé »`, `reduireClassement` (D13),
  `erreursClassement.ts` (chargement de E6, D12).
- **`shared/lib/evolutionRang.ts`** : `decrireEvolution(evolution) → {sens, symbole, nombre, texte}` (D18).

## 6. États

```text
Dialogue de l'éditeur (extension de CHOIX_QUIZ, plan UC3 §6) :
AUCUNE ──« + » (emplacement), insertion non bloquée──▶ CHOIX_CONTENU (quiz proposé, classement non choisi)
CHOIX_CONTENU ──« Annuler » ou Échap──▶ AUCUNE
CHOIX_CONTENU ──« Insérer » (quiz ou nouveau quiz)──▶ ENVOI (contenu = quiz)        : comme l'UC3
CHOIX_CONTENU ──« Insérer » (classement)──▶ ENVOI (contenu = classement)
ENVOI (classement) ──201──▶ AUCUNE : pages = réponse.pages, sélection = nouvelle page, idDernierClassement mémorisé
ENVOI (classement) ──401──▶ redirection E1
ENVOI (classement) ──VERSION_PERIMEE | EMPLACEMENT_INVALIDE──▶ AUCUNE + message + « Recharger », insertion bloquée
ENVOI (classement) ──autre erreur ou réseau──▶ AUCUNE + message (+ « Recharger »), boutons réactivés
ENVOI : « + » et « Insérer » ignorés (une seule opération à la fois)

Liste des classements du dialogue (hors machine, état local du dialogue) :
CHARGEMENT ──liste lue──▶ PRETE (vide ou non) ; CHARGEMENT ──échec──▶ ERREUR (« Réessayer ») ; ERREUR ──« Réessayer »──▶ CHARGEMENT

E6 (hook useClassementEnDirect) :
OUVERTURE ──GET classement de la séance──▶ AFFICHE ; ──401──▶ redirection ; ──403, 404──▶ REFUS (message, fin)
AFFICHE ──message STOMP ou relecture REST (position non plus ancienne)──▶ AFFICHE (animation des changements de rang)
AFFICHE ──connexion STOMP perdue──▶ AFFICHE + « Connexion perdue », relecture REST toutes les 2 s
AFFICHE ──« Page suivante du cours »──▶ retour sur E5
```

## 7. Étapes (un bloc = une session de travail)

- [x] **B0 Préparation** : fiche UC11 (`docs/uc/UC11-integrer-classement-cours.md`), maquettes E4, E6 et E10
  (`docs/maquettes/`), ce plan.
- [x] **B1 Domaine** : `classement/domain` (`classement.ts`, `reduireClassement`, `erreursClassement.ts`), extension de
  `cours/domain` (`ContenuPage`, machine : `CHOIX_CONTENU`, `CONFIRMER_CLASSEMENT`, `INSERTION_CLASSEMENT_REUSSIE`,
  `SESSION_EXPIREE`, `pageInsereeSelectionnee` ; erreurs), `shared/lib/evolutionRang.ts` (`CarteRang` l'importe). Tests
  unitaires de chaque fichier.
- [x] **B2 API** : `classement/api` (`classementApi.ts`, `convertirClassement.ts`, `destinationsClassement.ts`),
  `cours/api` (`insererPageClassement`, conversion de `idClassement` et `nomClassement` des pages). Tests de lecture
  vérifiée (corps mal formé, champs nominatifs ignorés).
- [x] **B3 Application** : `useEditeurCours` (insertion d'un classement, `onSessionExpiree`), `useClassementEnDirect`
  (REST + STOMP, D12, D13), `useListeClassements` (liste du dialogue).
- [x] **B4 Présentation de E3** : `DialogueChoixQuiz` → `DialogueChoixContenu` (type de page, D3 et D7), miniature et
  aperçu d'une page de classement (D9), « Retirer » et « Déplacer » pour les deux types (D10), libellés.
- [x] **B5 Présentation de E6** : `EcranClassement`, `EcranClassementEnDirect`, `Podium`, `SuiteClassement`,
  `IndicateurEvolution`, `useAnimationRangs` (FLIP), `classement.css` (animation, mouvement réduit, écran projeté),
  `libellesClassement.ts`.
- [x] **B6 Assemblage et démo** : route `/seances/:idSession/classement` (`RouteClassement`, `lazy`), bouton de E5
  (`onAfficherClassement`), `chargerClassements` dans `EcranEditeurCours`, `/demo/classement`, `/demo/editeur` avec
  classements.
- [x] **B7 Tests** : domaine et lecture (B1, B2), dialogue et parcours E3 (insérer, refus, panne, retirer), E6 (podium,
  suite défilante, évolution avec symbole, mouvement réduit, REST en panne), assemblage (`app`), bouton de E5.
- [x] **B8 Documentation** : `docs/API.md` (routes consommées), `docs/ARCHITECTURE.md` (routes, features),
  `docs/DESIGN.md` (E3, E6), `TODO.md`.

## 8. Questions ouvertes

### Au back (équipe back)

| # | Question | Valeur provisoire du front |
|---|---|---|
| K1 | ~~La feature `classement` est vide~~ **Réglé le 08/12/2026** : `POST …/pages` et `GET /api/sessions/{idSession}/classement` livrées, formes au §3. Reste `GET /api/classements` (UC10), absente | Dialogue de E3 : erreur du back avec « Réessayer » |
| K2 | ~~`201` avec `pages` ; `idClassement` et `nomClassement` dans `GET …/pages`~~ **Réglé** | — |
| K3 | ~~`CLASSEMENT_INTROUVABLE` (404)~~ **Réglé** (dossier, §4.14.1). Classement sans quiz : non précisé | Le reste par `error` du back |
| K4 | ~~`repereTexte` pour une page de classement~~ **Réglé** : attendu, 300 caractères au plus | Envoyé (D4) |
| K5 | Comment la séance arrive-t-elle sur une page de classement ? `position_courante` ne compte que les pages de quiz ; le classement vient-il d'un écran intermédiaire (`…/ecran`, UC14) ou d'une page du cours ? Le front n'a pas non plus de présentation du cours (PDF projeté) | E6 ouvert à la main depuis E5 (D11) ; depuis QUIZZARD-181, aussi depuis une page de classement de E13 |
| K6 | ~~Corps du message `…/classement`~~ **Réglé pour la route** : `position` est envoyé. Reste : diffuser le message (le back l'annonce « pas encore diffusé ») et y mettre `titre` (le `ClassementMessage` du dossier de l'UC12 n'en liste pas) | Relecture REST à chaque message `…/etat` ; titre affiché repris (D12) |
| K7 | Une page de classement porte un `idClassement` (cumulé, plusieurs quiz) : pendant une séance, E6 lit-il `GET /api/sessions/{idSession}/classement` (la séance) ou `GET /api/classements/{idClassement}` (le cumul) ? Le back répond `cumule = false` « jusqu'à l'UC10 » | `…/sessions/{id}/classement` ; le titre dit « cumulé » si `cumule` |

### À l'équipe

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Qui fait l'UC10 (E4) et quand ? Sans classement créé, le dialogue de E3 est vide (et sans `GET /api/classements`, il est en erreur). | Dialogue vide avec lien vers `/classements` (page à venir) |
| Q2 | Retirer et déplacer une page de classement dans E3 : à garder (D10) ? | Oui |
| Q3 | « Défilement si plus de 8 participants » (E6-4) : zone défilante à la main, ou défilement automatique ? | À la main |
| Q4 | Ex æquo : même rang affiché deux fois, ou le back départage toujours (`ClassementDeSeance`) ? | Rang du back, sans départage |

### Libellés à faire valider (D21)

| # | Question | Valeur provisoire |
|---|---|---|
| U1 | Textes absents de la spec (titre et sections du dialogue, « Insérer », « Aucun classement », « Réessayer », « Afficher le classement », sous-titre et état vide de E6, messages du §4 sans fiche) | `libelles.ts`, `libellesClassement.ts` |
| U2 | Un « + » par espace (D3) ou deux boutons (« Insérer un quiz ici », « Insérer un classement ici ») ? Le nom accessible du « + » reste « Insérer un quiz … » (élément 3 de la spec) | Un « + », dialogue avec choix du type de page |
| U3 | Messages de l'UC11 différents de l'UC3 pour un corps invalide : « Certaines valeurs sont invalides. » (UC11) et « Requête invalide, rechargez l'éditeur. » (UC3) pour la même cause. Aligner l'UC3 ? | Chaque UC garde son message |
