# Consommation de l'API du back-end

Comment le front React utilise l'API du back Spring Boot : adresse, format des erreurs, authentification et temps
réel. Ce fichier **ne redéfinit pas** le contrat.

> **Référence** : `docs/API.md` du dépôt `DUT-Info-Montreuil/SAE_S5_2026_Quizzard_Back` (branche `develop`). Les
> routes, corps de requête, codes de statut et destinations STOMP sont ceux de ce document. Une route ou un message
> qui manque se demande à l'équipe back, qui met à jour sa documentation ; on ne l'invente pas côté front.
>
> **État actuel du back** : seul le socle existe (`GET /actuator/health`, format d'erreur, sécurité, CORS). Les autres
> routes sont la **cible** de sa documentation. La documentation Swagger/OpenAPI générée depuis le code du back
> (`/swagger-ui.html` et `/v3/api-docs`, relayés par `deploy/nginx.conf` sur la réf) est la référence détaillée des schémas.

---

## 1. Adresse et généralités

| Élément | Valeur |
|---|---|
| Adresse du back | `VITE_API_URL` (`http://localhost:8080` en développement, voir [ARCHITECTURE.md](ARCHITECTURE.md) §10) |
| Routes métier | `/api/...` (enseignant connecté) |
| Routes étudiants sans compte | `/api/public/...` |
| Temps réel | `/ws` (WebSocket, STOMP) |
| Format | JSON, sauf import de PDF (`multipart/form-data`), PDF, QR code (`image/png`) et CSV (`text/csv`) |
| Nommage JSON | `camelCase` en français (`idCours`, `dureeParDefautSec`) ; seul le format d'erreur garde `error` et `request_id` |
| Dates | ISO 8601, heure du serveur |
| Traçabilité | En-tête `X-Request-Id` sur chaque réponse (exposé par CORS) |

Tous les appels passent par le client commun `src/shared/http` ([ARCHITECTURE.md](ARCHITECTURE.md) §6).

## 2. Format des erreurs

Toutes les erreurs du back, y compris `401` et `403`, ont la même forme :

```json
{
  "error": "Le cours 42 est introuvable.",
  "request_id": "8f0c6e0e-6a51-4c1e-9b0b-2f7f0f2d4c11"
}
```

Une erreur de validation (`422`) ajoute `champs` :

```json
{
  "error": "Certaines valeurs sont invalides.",
  "request_id": "…",
  "champs": { "titre": "Le titre est obligatoire." }
}
```

Le client HTTP convertit toute réponse non 2xx en une erreur qui garde `status`, `error`, `request_id` et `champs`.
Si le corps n'est pas dans ce format (panne réseau, reverse proxy, réponse vide), il produit un message générique.

Comportement du front par statut :

| Statut | Réaction du front |
|---|---|
| `400` | Message `error` ; signale une anomalie du front (requête mal formée) |
| `401` | Enseignant : retour à E1 (puis à l'écran demandé après connexion). Étudiant : jeton absent ou invalide, retour à E7. Échec de connexion : message générique (E1-4, E7-4) |
| `403` | Message `error` ; si le jeton CSRF manque ou a expiré, en redemander un puis rejouer la requête une fois |
| `404` | État « introuvable » de l'écran ; sur E7, code d'accès inconnu |
| `409` | Message `error` sans recharger l'écran : pseudonyme pris (afficher la suggestion), réponse hors délai ou déjà donnée, question verrouillée, PDF déjà importé, séance close |
| `413`, `415` | Import : fichier trop lourd ou qui n'est pas un PDF (ou une image acceptée) |
| `422` | Message de chaque entrée de `champs` sous le champ concerné, `error` en tête du formulaire |
| `500` | Message générique et `request_id` à transmettre à l'équipe |

Les messages `error` sont en français et sans donnée personnelle : ils s'affichent tels quels.

## 3. Authentification de l'enseignant

- **Session HTTP côté serveur** : le back pose un cookie de session `HttpOnly` ; le front ne le lit pas. Toutes les
  requêtes partent avec `credentials: "include"`.
- **Connexion** : `POST /api/auth/connexion` `{identifiant, motDePasse}` → `200` profil + cookie ; `401` message
  générique.
- **Profil** : `GET /api/auth/moi` → `{idEnseignant, nom, prenom, role}` ; `401` si non connecté. Appelé au démarrage
  de l'application et par la garde des écrans enseignant.
- **Déconnexion** : `POST /api/auth/deconnexion` → `204`, puis retour à E1.
- **CSRF** : le front obtient le jeton par `GET /api/auth/csrf` et le renvoie dans l'en-tête `X-XSRF-TOKEN` sur toute
  requête `POST`, `PUT`, `PATCH`, `DELETE` hors `/api/public/**`. En place (`shared/http/csrf.ts`) : jeton demandé au
  premier besoin et gardé en mémoire ; route en échec → envoi sans en-tête ; `403` → nouveau jeton et un seul rejeu.
  Nouveau jeton après une connexion (jeton oublié, redemandé au premier besoin) ou une déconnexion (redemandé aussitôt). La forme exacte du corps de la réponse de `/api/auth/csrf` est à préciser dans la documentation du back.
- **Développement** : tant que la connexion n'existe pas, le back tourne avec `SECURITE_OUVERTE=true` (routes ouvertes,
  CSRF coupé) ; le front doit fonctionner dans les deux cas.

## 4. Participation de l'étudiant

- Routes `/api/public/**`, sans compte.
- **Rejoindre** : `POST /api/public/sessions/{codeAcces}/participants` `{pseudonyme}` (quiz non noté) ou
  `POST /api/public/sessions/{codeAcces}/participants/ldap` `{identifiant, motDePasse, pseudonyme?}` (quiz noté) →
  `201` avec le **jeton de participant**.
- Le jeton est renvoyé dans l'en-tête **`X-Jeton-Participant`** sur les routes publiques suivantes, et dans la trame
  STOMP `CONNECT` (§6). Il n'est valable que pour cette séance et devient invalide à sa clôture.
- Le front conserve le jeton par `codeAcces` pour la durée de la séance (emplacement proposé dans
  [ARCHITECTURE.md](ARCHITECTURE.md) §5, à valider), 24 h au plus, et le supprime à la clôture ou sur un `401`.
- **E7 (UC8, en place pour le quiz non noté)** : `GET /api/public/sessions/{codeAcces}` →
  `{titreCours, titreQuiz, estNotee, etat}` (un `etat` `CLOTUREE` est traité comme un `409`), puis
  `POST .../participants` avec le pseudonyme **nettoyé** (espaces retirés et réduits, NFC). Seul `jeton` est lu dans
  le `201`. Le `409` « pseudonyme pris » ajoute `suggestion` (chaîne) au corps d'erreur ; le client HTTP la lit dans
  `ErreurHttp.suggestion`, jamais dans le message. Fonctions : `seance/api/rejoindreApi.ts`. Messages affichés : ceux
  du tableau de l'UC8, par `code`, avec repli par statut (plan UC8, §4).
- **Reprise** après une coupure ou un rechargement : `POST /api/public/sessions/{codeAcces}/reconnexion` → état courant
  et score.
- **Répondre** : `POST /api/public/sessions/{codeAcces}/reponses` ; le corps dépend du type de question (voir le back).
  Le front n'envoie **aucun horodatage** : le temps de réponse est mesuré par le serveur.

## 5. Routes utilisées par écran

Correspondance entre les écrans et les routes de la documentation du back (§3 de son `API.md`). Les priorités MoSCoW
sont celles du back.

| Écran | Routes du back |
|---|---|
| E1 Connexion | **En place (UC1, routes documentées, pas encore codées par le back : QUIZZARD-198)** : `GET /api/auth/moi` à l'ouverture (session déjà ouverte → écran d'arrivée), `GET /api/auth/csrf` puis `POST /api/auth/connexion` `{identifiant, motDePasse}` (identifiant sans espaces autour) → `200` `{idEnseignant, nom, prenom, role}`, `role` = `ENSEIGNANT` (→ `retour` ou E2) ou `ADMINISTRATEUR` (→ E12). `401` → « Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez. » (maquette E1), quel que soit le corps ; autre statut → `error` du back ; sans corps : `429`, `503`, `5xx` et panne réseau → messages proposés du dossier UC1 (`compte/domain/connexion.ts`). **Garde** des écrans enseignant et de E12 : `GET /api/auth/moi` à l'ouverture (`401` → E1 ; autre rôle → écran du rôle ; autre échec → écran ouvert) |
| E12 Administration | **Provisoire (UC1)** : garde (`GET /api/auth/moi`, rôle `ADMINISTRATEUR`) et « Se déconnecter » (`POST /api/auth/deconnexion`) ; contenu à venir (UC19, UC20, `/api/admin/**`) |
| E2 Mes cours | `GET /api/cours`, `POST /api/cours` (import), `POST /api/cours/{idCours}/versions`, `PATCH /api/cours/{idCours}`, `POST /api/auth/deconnexion` |
| E3 Éditeur | **Fait (UC3, routes livrées par le back)** : `GET /api/cours/{idCours}` (back UC2), `GET .../versions/{idVersion}/pages` (`{idPage, numeroPage, ordre, type, idQuestion, idQuiz, titreQuiz, idClassement, nomClassement}` : titre du quiz ou nom du classement de chaque page ; quiz du cours déduits, faute de `GET /api/cours/{idCours}/quiz`), `GET .../versions/{idVersion}/fichier` (PDF.js), `POST /api/cours/{idCours}/pages-quiz` (insertion d'une page de quiz, avec CSRF ; panne réseau → relecture des pages, jamais de renvoi). **Fait (UC11)** : `POST /api/cours/{idCours}/versions/{idVersion}/pages` `{numeroPage, ordre, idClassement, repereTexte?}` (insertion d'une page de classement, même parcours : `201` avec `pages`, panne réseau → relecture, jamais de renvoi ; `404` `CLASSEMENT_INTROUVABLE` → « Classement introuvable. », `400` `REQUETE_INVALIDE` → « Certaines valeurs sont invalides. », `400` sans code → « La requête est mal formée. »), et `GET /api/classements` à l'**ouverture du dialogue** d'insertion (le back ne l'a pas encore : UC10 ; l'erreur du back s'affiche avec « Réessayer »).  Erreurs de lecture : `404` `COURS_INTROUVABLE` (ou sans code) → « Cours introuvable. » ; `404` `VERSION_INTROUVABLE` ou `FICHIER_INTROUVABLE` (PDF supprimé) → `error` du back. Retirer une page de classement et déplacer une page de quiz **ou de classement** (boutons de l'aperçu, ou glisser-déposer, QUIZZARD-185) : `DELETE /api/pages/{idPage}` (`204`, puis relecture des pages) et `PATCH /api/pages/{idPage}` `{numeroPage, ordre}` (`200`, pages à jour ; `ordre` = rang parmi les autres pages) ; `PAGE_INTROUVABLE` et `500` → `error` du back. **Fait (QUIZZARD-143)** : « Supprimer la question » d'une page de quiz : `DELETE /api/questions/{idQuestion}` (CSRF, sans corps, `204` sans corps : la question est archivée et sa page retirée de la dernière version, le quiz reste listé ; confirmation avant l'appel ; bouton grisé pendant la requête et quand `modifiable` est faux dans `GET .../bareme`), puis relecture des pages (jamais de renumérotation côté front) et oubli de la question dans l'éditeur ; `401` → connexion ; `404` `QUESTION_INTROUVABLE` → `error` du back et relecture des pages ; `409` `QUIZ_EN_SEANCE` → message (séance préparée ou en cours, alors que « Retirer » n'est refusé qu'en cours). **Déroulé du quiz (UC14, contrat du dossier, route pas encore livrée par le back)** : `GET` / `PUT /api/quiz/{idQuiz}/deroule` (PUT avec CSRF) `{estNote, passageAutomatique, delaiPassageAutoSec (3 à 60, `null` en manuel), affichageCours (`PROJETE_SEUL` \| `AUSSI_ETUDIANTS`), ecransParQuestion: [{idQuestion, ecrans: [{typeEcran, rang, delaiApresClotureSec, parametres}]}]}` → même forme avec `idQuiz`, `modeModifie` et `modifiable` ; questions envoyées par identifiant croissant. `modifiable` faux à la lecture (QUIZZARD-172) ou `409` `QUIZ_EN_SEANCE` → éléments 14 à 17 désactivés (avec `error` du back pour le `409`) ; `422` (`DEROULE_INVALIDE`, `ECRANS_INVALIDES`, `DEROULE_INCOHERENT`) → `champs` rattachés au délai de passage ou aux écrans de la question ; autres erreurs → `error` du back. **Durée par défaut du quiz (UC5, contrat du dossier, route pas encore livrée par le back)** : `GET` / `PUT /api/quiz/{idQuiz}/duree` (PUT avec CSRF, corps `{dureeParDefautSec}`, 10 à 600 s) → `{idQuiz, dureeParDefautSec, modifiable, questions: [{idQuestion, dureeSec, dureeEffectiveSec}]}` ; après le `PUT`, la durée est reportée sur les questions sans durée propre, sans relecture (QUIZZARD-171). `modifiable` faux ou `409` `QUIZ_EN_SEANCE` → champ en lecture seule et `error` du back ; `422` `DUREE_INVALIDE` (ou `400`) → `champs.dureeParDefautSec` sous le champ ; autres erreurs → `error` du back. **À venir** : `POST .../pages/validation` (UC6), `GET` / `POST /api/cours/{idCours}/quiz`, `GET` / `PATCH` / `DELETE /api/quiz/{idQuiz}`, `DELETE /api/questions/{idQuestion}`, `POST /api/quiz/{idQuiz}/sessions` (lancer) |
| E3 Éditeur, contenu des questions | **Fait (UC4, routes livrées par le back)** : `GET /api/questions/{idQuestion}/contenu` (contenu actuel, bonnes réponses comprises, `verrouillee`, `complete`, `manques` ; lu pour **toutes** les pages de quiz à l'ouverture, au plus une vingtaine de requêtes) et `PUT /api/questions/{idQuestion}/contenu` (type, énoncé, propositions, paires ou motifs, `idImage` : tout le contenu en une requête, avec CSRF ; les lignes vides ne sont pas envoyées ; `idQuestionRemplacee` non nul → l'éditeur relit le cours ; `Cache-Control: no-store`), `POST /api/images` (`multipart/form-data`, champ `fichier`, aussitôt au choix du fichier), `GET /api/images/{idImage}` (octets lus par `requeteBinaire`, aperçu par URL d'objet : pas de `<img src>` vers l'API), `POST /api/motifs/test` (`{motif, modeMotif, exemple}` → `{correspond}`). Messages : ceux du dossier UC4 (`docs/uc/UC4-choisir-type-question.md`), choisis par `code` ; `CONTENU_INVALIDE` affiche le `error` du back, ses `champs` (`propositions[3].libelle`, `motifs[0].motif`) désignent une ligne de la liste **envoyée**. `POST /api/quiz/{idQuiz}/questions` et `PUT /api/questions/{idQuestion}` (anciennes routes du plan) ne sont pas utilisées : la question est créée par l'UC3. `GET /api/quiz/{idQuiz}` (indicateur « prêt à lancer ») n'est pas livrée : la complétude de chaque quiz vient des lectures page par page |**QUIZZARD-147** : image d'une réponse, téléversée par `POST /api/images` comme celle de la question, envoyée dans le `PUT` en `propositions[i].idImage` (QCM) ou `paires[i].idImageGauche` / `idImageDroite` (points à relier), champ **absent** sans image (le retire) ; texte facultatif seulement avec une image (une réponse faite d'une image seule compte comme remplie) ; lue dans `propositions[i].image`, `paires[i].imageGauche` / `imageDroite` (`{idImage, url, largeur, hauteur}` ou `null`), aperçu par `GET /api/images/{idImage}` en binaire ; après le `PUT`, l'état repart toujours de sa réponse (copie d'une question jouée : nouveaux `idQuestion` et `idImage`) ; `422 CONTENU_INVALIDE` (même image sur deux réponses, ou image de la question réutilisée) : `error` du back sous la ligne désignée par `champs` (`propositions[1].idImage`, `paires[0].idImageDroite`) ; `409 IMAGE_DEJA_RATTACHEE` et `404 IMAGE_INTROUVABLE` : messages du dossier |
| E3 Éditeur, barème et durée des questions | **Fait (UC13, routes livrées par le back)** : `GET /api/questions/{idQuestion}/bareme` (barème et durée actuels, lus **avec** le contenu pour toutes les pages de quiz à l'ouverture ; `modifiable: false` pendant une séance du quiz) et `PUT /api/questions/{idQuestion}/bareme` (`{pointsMax, decroissanceTemps, pointsPartiels, dureeSec}` : les quatre valeurs en une requête, avec CSRF, idempotent ; `dureeSec` nul = durée du quiz ; points partiels toujours faux pour une réponse libre). La réponse (`dureeEffectiveSec`, `pointsMinimumJuste`) alimente l'aperçu (« Réponse juste : de 1 000 à 500 points, 20 s ») : le front ne refait aucun calcul. « Enregistrer » envoie d'abord le contenu (`PUT .../contenu`) puis, s'il a changé, le barème, sur la **nouvelle** question si le contenu d'une question jouée en a créé une copie. Messages : ceux du dossier UC13 (`docs/uc/UC13-parametrer-bareme-question.md`), choisis par code ; `BAREME_INVALIDE` selon `champs.pointsMax` ou `champs.pointsPartiels`, `DUREE_INVALIDE`, `QUIZ_EN_SEANCE`. La durée **par défaut du quiz** (UC5) n'est pas lue : « Durée du quiz (N s) » n'affiche N que si la question n'avait pas de durée propre |
| E4 Classements | **Fait (UC10, routes livrées par le back, §3.6)** : `GET /api/classements` (`[{idClassement, nom, nombreQuiz, nombreCours}]`, triés par nom, sans type) et `POST /api/classements` (CSRF) `{nom, idQuiz: [1..200]}` → `201` `{idClassement, nom, cumule, nombreQuiz, nombreCours, nombreParticipants, quiz, lignes}` (type simple ou cumulé déduit de `cumule`) ; doublons de `idQuiz` retirés avant l'envoi. Quiz proposés (QUIZZARD-168) : `GET /api/classements/quiz` → `[{idCours, titre, archive, quiz: [{idQuiz, titre, archive, nombreParticipants}]}]`, archivés compris. Erreurs : `400` → « Certaines valeurs sont invalides. » et `champs` ; `422` `NOM_CLASSEMENT_INVALIDE` (sous le nom) et `CLASSEMENT_SANS_QUIZ` (sous les quiz) ; `404` `QUIZ_INTROUVABLE` (la liste des quiz est relue, QUIZZARD-167) ; `409` `NOM_CLASSEMENT_DEJA_UTILISE` (sous le nom) ; `500` → « La création a échoué, réessayez. ». Détail (QUIZZARD-164) : `GET /api/classements/{idClassement}`, relu à chaque sélection (le back calcule les lignes à la lecture) → `{idClassement, nom, cumule, nombreQuiz, nombreCours, nombreParticipants, quiz: [{idQuiz, titre, archive, idCours, titreCours, nombreSeances}], lignes: [{rang, pseudonyme, scoreTotal, nombreSeances}]}` ; `lignes` vide sans séance close (message, pas une erreur) ; `401` → connexion, `404` `CLASSEMENT_INTROUVABLE` → message du back et « Réessayer », `500` → « Impossible de charger ce classement, réessayez. » (provisoire). Modifier (QUIZZARD-165) : `PUT /api/classements/{idClassement}` (CSRF), même corps que `POST`, remplace le nom et **toute** la liste des quiz reliés (un quiz décoché est délié ; les quiz reliés absents de la liste lue restent cochés) → `200` détail recalculé, qui remplace celui affiché et met la liste à jour ; mêmes erreurs que la création, plus `404` `CLASSEMENT_INTROUVABLE` → « Classement introuvable. » et `500` → « La modification a échoué, réessayez. » (provisoire). Supprimer (QUIZZARD-165) : `DELETE /api/classements/{idClassement}` (CSRF) après confirmation → `204` (le back retire aussi les pages de ce classement insérées dans les cours) ; `404` → « Classement introuvable. », `500` → « La suppression a échoué, réessayez. » (provisoire), affichés dans la confirmation. **À venir** : `POST .../versions/{idVersion}/pages` (intégrer au cours, UC11) |
| E13 Présentation du cours | **En place (QUIZZARD-181)**, sans route nouvelle : `GET /api/cours/{idCours}`, `GET .../versions/{idVersion}/pages` et `GET .../versions/{idVersion}/fichier` à l'ouverture ; au retour de E5 ou de E6, le cours et ses pages seulement (PDF gardé ouvert) ; état de la séance, temps réel et `POST .../cloture` comme E5. « Lancer la question » relit `GET /api/sessions/{idSession}` puis envoie `POST .../questions/suivante` **seulement** si la question de la page est la prochaine : cette commande ouvre toujours la prochaine question et termine la séance après la dernière. Avant d'ouvrir E13, `GET /api/quiz/{idQuiz}/deroule` : passage automatique → E5 |
| E5 Quiz en cours | **En place (UC7)** : `GET /api/sessions/{idSession}` (ouverture, reprise après rechargement, après chaque reconnexion STOMP, toutes les 2 s sans STOMP), `POST .../questions/suivante`, `POST .../questions/courante/cloture`, `POST .../cloture` (chaque commande renvoie l'état à jour). QR code et lien : champs `qrCode` et `lienAcces` de l'état, pas de route séparée. `GET /api/quiz/{idQuiz}/deroule` (QUIZZARD-178) : écrans prévus de chaque question, lus une fois par séance pour remplacer les messages `…/ecran` manqués (rechargement, coupure) ; un échec est sans effet. **À venir** : `POST .../identites-non-verifiees` (UC15) ; **QUIZZARD-148** : images de la question projetée (dimensions dans la question de `GET /api/sessions/{idSession}` et de `…/question`, fichiers sur les mêmes routes publiques que E8) ; `…/correction` : `paires[].gauche` et `paires[].droite` = `id` des éléments envoyés avec la question, pour retrouver leurs images |
| E6 Classement | **En place (UC11)** : `GET /api/sessions/{idSession}/classement` (`{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}` : ouverture, après chaque (re)connexion STOMP, à chaque message `…/etat`, 500 ms après une série de messages `…/connectes` pour tenir le nombre de participants à jour avant la première clôture (QUIZZARD-153), toutes les 2 s sans STOMP ; `403` et `404` → message du back, plus de relecture) et `GET /api/sessions/{idSession}` (seul `codeAcces` est lu, pour les destinations STOMP). **Non utilisé** : `GET /api/classements/{idClassement}` (cumul, UC10) |
| E7 Rejoindre | `GET /api/public/sessions/{codeAcces}`, `POST .../participants`, `POST .../participants/ldap` |
| E8 Question | `GET /api/public/sessions/{codeAcces}/etat` (au chargement, après chaque reconnexion STOMP et après l'échec du renvoi), `POST .../reponses` (un seul renvoi automatique après une panne réseau), `POST .../reconnexion` (pas encore appelé : forme inconnue) ; **QUIZZARD-148** : `question.image`, `propositions[i].image`, `elementsGauche[i].image`, `elementsDroite[i].image` = `{largeur, hauteur}` (champ absent sans image, `libelle` vide pour une image seule) dans `…/etat` et `…/question` ; fichiers par `<img src>` sur les routes publiques `GET /api/public/sessions/{codeAcces}/questions/{idQuestion}/image`, `…/propositions/{idProposition}/image`, `…/elements-gauche/{id}/image`, `…/elements-droite/{id}/image` (sans jeton : le code d'accès suffit ; `404` hors de la question courante d'une séance en cours → image masquée). Points à relier : `id` des éléments = place dans chaque colonne (mélangées par le serveur), `liens` renvoyés tels quels, rien ne se déduit d'un même `id` à gauche et à droite (l'ancien format avec les `id` de paires reçoit `422 REPONSE_INVALIDE`) |
| E9 Résultat | Message `/user/queue/resultat` ; `GET /api/public/sessions/{codeAcces}/etat` après une reconnexion ; `GET /api/public/sessions/{codeAcces}/classement/moi` (UC12) à chaque connexion STOMP, première comprise : `{position, rang, nombreParticipants, evolution, points, scoreTotal}`, `rang` nul avant la première question close (route du dossier UC12, partie 5.1.9, pas encore dans le `docs/API.md` du back). **QUIZZARD-84** : `scoreTotal`, `rang` (absent avant la première clôture) et `nombreParticipants` de `…/etat`, ceux de la dernière question close, remplissent le score et le rang affichés tant qu'aucun résultat ni `classement/moi` n'en a donné (sans évolution, qui n'est alors pas affichée) |
| E10Bis Résultats d'un classement | **En place (QUIZZARD-223)** : `GET /api/classements/{idClassement}` et `GET /api/classements` (sélecteur), puis `GET /api/cours/{idCours}/sessions` une fois par cours relié, filtré sur `idQuiz`, puis `GET /api/sessions/{idSession}/resultats` de chaque séance qui a eu des participants : `synthese`, et points des `participants` par question (QUIZZARD-225) |
| E10 Résultats | **En place (UC17, lecture seule)** : `GET /api/cours/{idCours}/sessions` (séances terminées, de la plus récente à la plus ancienne, cours archivé accepté : `{idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants}`) à l'ouverture ; `GET /api/sessions/{idSession}/resultats` (`{idSession, titreQuiz, dateCloture, estNote, nbQuestions, nbParticipants, nbReponsesAExaminer, synthese, questions, participants}`) à chaque choix de séance, sans cache, requête précédente annulée ; `GET /api/cours/{idCours}` pour le titre et `archive` (facultatif). Filtres « Noté », « Date » et « Étudiant » appliqués par le front. Erreurs : `403` « Action non autorisée. », `404` `COURS_INTROUVABLE`, `404` `SEANCE_INTROUVABLE` (séance retirée de la liste), `409` `SEANCE_NON_TERMINEE`, `500` « Les résultats n'ont pas pu être chargés, réessayez. ». La correction des réponses libres (UC16) s'ouvre depuis cet écran (ligne E11 ci-dessous). **À venir** : `GET /api/sessions/{idSession}/export.csv` (UC18, bouton désactivé) ; **QUIZZARD-147** : une ligne de `repartition` d'un QCM peut porter `image` (`{idImage, url, largeur, hauteur}`, champ absent sinon) et un `libelle` vide : vignette lue par `GET /api/images/{idImage}` en binaire (URL d'objet), « image » à la place du libellé vide pour les lecteurs d'écran |
| E11 Correction | **En place (UC16)**, préfixe `/api/sessions/{idSession}/questions/{idQuestion}` : `GET .../reponses-libres` (énoncé, motifs et groupes de réponses identiques, `{idSession, idQuestion, enonce, motifs, groupes, resteAExaminer}`, sans cache, requête précédente annulée) à l'ouverture et après chaque enregistrement ; `POST .../motifs/test` (`{motif, mode}` → `{groupesAcceptes}`, aucune écriture) ; `PUT .../corrections` (« Enregistrer et recalculer » : `{decisions: [{texteNormalise, decision}]}`, 1 à 300 décisions en une requête, tout ou rien → `{nbGroupesCorriges, nbReponsesModifiees, resteAExaminer, participantsModifies: [{idParticipant, pseudonyme, ancienScore, nouveauScore}]}`). Statuts d'un groupe : `ACCEPTEE_PAR_MOTIF`, `A_EXAMINER`, `VALIDEE`, `REFUSEE` ; `decision` absente tant que le groupe n'est pas tranché. Les décisions restent **locales** jusqu'à « Enregistrer et recalculer » ; le front n'envoie que les groupes dont le choix diffère de l'état enregistré. Erreurs : `401` retour à la connexion, `400` `REQUETE_INVALIDE`, `403` « Action non autorisée. », `404` `SEANCE_INTROUVABLE` / `QUESTION_INTROUVABLE`, `409` `SEANCE_NON_TERMINEE`, `422` `QUESTION_NON_LIBRE` / `GROUPE_INCONNU` (« Les réponses ont changé : rechargez la page. ») / `MOTIF_INVALIDE`, `500` `ERREUR_SERVEUR`. Le front lit `code` et `request_id` du format d'erreur ; l'identité d'un étudiant n'est jamais lue, le texte d'une réponse n'est jamais journalisé ni mis dans un message d'erreur. Il n'existe **pas** de route `/recalcul` ni de simulation de l'effet avant l'enregistrement |
| E12 Administration (UC20) | **En place, contrat proposé à valider** (plan UC20, Q1 et Q2 ; point A12) : `GET /api/admin/contenus` (proposé : `[{type: COURS \| QUIZ, id, titre, numeroVersion, enseignant, taille, nombreSeances, dateDerniereSeance, archive}]`, tailles en octets, aucune donnée d'étudiant), `GET /api/admin/fichiers/orphelins` (documentée par le back sans format ; format proposé `[{idFichier, nom, taille, date}]`), `DELETE /api/admin/cours/{idCours}`, `DELETE /api/admin/quiz/{idQuiz}` et `DELETE /api/admin/fichiers/orphelins/{idFichier}` (proposées, CSRF) → `200 {resultat: ARCHIVE \| SUPPRIME, espaceLibere, nombreSeancesConservees}`. Les deux listes sont lues à l'ouverture, indépendamment, puis relues après chaque suppression. Erreurs (messages provisoires, aucun code dans le cahier) : `401` → `/connexion` ; `403` → « Cette action est réservée à l'administrateur. » ; `404` → fenêtre fermée, « Ce contenu n'existe plus : la liste a été mise à jour. », listes relues ; `409`, `422` → `error` du back ; panne réseau → message et listes relues (la suppression a pu avoir lieu), jamais de renvoi automatique |

Les chemins abrégés par `...` reprennent le préfixe de la ligne (par exemple
`/api/cours/{idCours}/versions/{idVersion}/pages`, `/api/sessions/{idSession}/questions/suivante`).

Fichiers :

- **Import d'un PDF** (`POST /api/cours`) : `FormData` avec `fichier`, `titre` (obligatoire, 200 caractères au plus) et
  `confirmerDoublon` ; ne pas fixer `Content-Type`. Sur `409 DOUBLON_COURS`, le même fichier est renvoyé avec
  `confirmerDoublon=true` si l'enseignant confirme. La taille (50 Mo) est contrôlée avant l'envoi.
- **Liste et ouverture d'un cours** : `GET /api/cours` (tableau sans enveloppe, champs de la réponse de l'import) sur
  E2 ; `GET /api/cours/{idCours}` (mêmes champs plus `idVersion`, la dernière version) à l'ouverture de E3 ; un `404`
  (`COURS_INTROUVABLE` : inexistant, archivé ou d'un autre enseignant) ou un identifiant illisible affiche « Ce cours
  n'existe pas ou n'est plus disponible. » (`features/cours`, `useCours`).
- **PDF** : chargé par PDF.js depuis la route protégée, jamais par un lien direct.
- **QR code** : image PNG générée par le back, reçue en base64 dans le champ `qrCode` de la séance (brut ou
  `data:image/png;base64,…`, les deux acceptés) et affichée telle quelle sur E5 ; absente une fois la séance close.
- **Export CSV** : téléchargé par le navigateur (réponse `text/csv` transformée en fichier) ; action journalisée par
  le back.

## 6. Temps réel (WebSocket / STOMP)

- Point d'entrée `/ws`, protocole STOMP. Abonnements : `/topic/...` (diffusion) et `/user/queue/...` (message
  personnel). Préfixe `/app` côté back, **non utilisé** par le front : les commandes passent par REST.
- Authentification : cookie de session pour l'enseignant ; en-tête STOMP `X-Jeton-Participant` dans la trame
  `CONNECT` pour l'étudiant.

Destinations du back et usage par le front :

| Destination | Contenu (back) | Écrans abonnés | Effet côté front |
|---|---|---|---|
| `/topic/sessions/{codeAcces}/etat` | `{etat, position, idQuestion, echeance, prochainPassage}` (`prochainPassage` : heure ISO du passage automatique ou `null`, UC14) | E5, E8, E9 | Change de page ou d'écran, met à jour l'échéance ; E5 affiche « Question suivante dans N s » |
| `/topic/sessions/{codeAcces}/question` | Énoncé, propositions sans réponse attendue, durée, échéance | E5, E8 | Affiche la question, lance le décompte |
| `/topic/sessions/{codeAcces}/connectes` | `{nombre}` | E5, E6 | E5 : compteur de connectés ; E6 : déclenche la relecture de `GET /api/sessions/{idSession}/classement` (nombre de participants, QUIZZARD-153) |
| `/topic/sessions/{codeAcces}/repartition` | Nombre de réponses par proposition, total | E5 | Histogramme en direct (au plus un message toutes les 300 ms) |
| `/topic/sessions/{codeAcces}/correction` | Bonnes réponses, répartition finale | E5, E8, E9 | Révèle la bonne réponse ; côté étudiant, `idQuestion`, `bonnesPropositions` et `paires` retrouvent dans la question close les bonnes réponses avec leur image (E9, QUIZZARD-157) ; sans correction reçue, E9 affiche le texte de `bonneReponse` de `/user/queue/resultat`, sans libellé vide |
| `/topic/sessions/{codeAcces}/ecran` | `{idQuestion, position, type, rang, delaiApresClotureSec, parametres}` (contrat du back, PR back UC14) ; `parametres.nbLignes` (classement, 5 par défaut), `parametres.afficherPourcentages` (répartition, vrai par défaut) | E5 (UC14) | Seul ce message révèle la bonne réponse, la répartition ou le classement après la clôture (QUIZZARD-178) ; les deux premiers se cumulent, le classement remplace la question projetée. Écran d'une autre question ou de rang inférieur au dernier reçu : ignoré |
| `/topic/sessions/{codeAcces}/classement` | Même corps que `GET /api/sessions/{idSession}/classement` : `{titre, position, cumule, nombreParticipants, lignes: [{rang, pseudonyme, scoreTotal, evolution}]}`, après chaque clôture | E5 (UC14), E6 (UC11) | E5 : lignes de l'écran « Classement » (les `nbLignes` premières, avec l'évolution) ; classement plus ancien que le dernier reçu : ignoré. Écran « Classement » affiché sans classement de cette question : relu par `GET /api/sessions/{idSession}/classement` ; E6 (UC11) relit aussi la route REST à chaque message `…/etat` |
| `/user/queue/resultat` | `{position, points, scoreTotal, rang, nombreParticipants, evolution}` | E9 | Points, score total, rang de l'étudiant ; `evolution` = places gagnées (positif = hausse, dossier UC12) |

D'après la documentation du back, `connectes`, `repartition`, `ecran` et `classement` sont destinés à l'enseignant :
le front étudiant ne s'y abonne pas.

Reconnexion : le broker ne rejoue pas les messages manqués ; après une reconnexion, le front se réabonne puis
resynchronise l'état par REST (`reconnexion` ou `etat` pour l'étudiant, `GET /api/sessions/{idSession}` pour
l'enseignant). Détail : [ARCHITECTURE.md](ARCHITECTURE.md) §7.

## 7. Heure du serveur et décompte

D'après le back, le front calcule le temps restant à partir d'`echeance` et de l'heure du serveur, lue dans l'en-tête
`Date` d'une réponse REST, pour ne pas dépendre de l'horloge du téléphone :

```text
ecart          = heure de l'en-tête Date − Date.now() au moment de la réponse
tempsRestantMs = echeance − (Date.now() + ecart)
```

L'en-tête `Date` a une précision d'une seconde : l'écart est relevé sur plusieurs réponses et le décompte s'affiche à
la seconde. Le serveur reste seul juge : une réponse hors délai reçoit un `409`.

## 8. Points à aligner avec le back

À traiter avec l'équipe back avant d'implémenter les écrans concernés :

| # | Point | Pourquoi |
|---|---|---|
| A1 | Exposer l'en-tête `Date` par CORS (`Access-Control-Expose-Headers`), comme `X-Request-Id`, ou fournir l'heure du serveur autrement | En développement, front et back sont sur deux origines ; `Date` ne fait pas partie des en-têtes lisibles par défaut en CORS, le décompte ne pourrait pas le lire. En production (même origine), la question ne se pose pas. |
| A2 | Préciser le fuseau d'`echeance` (exemple du back : `2026-11-12T14:05:20`, sans décalage) | Sans décalage, le navigateur l'interprète dans le fuseau de l'appareil, alors que `Date` est en temps universel ; une échéance avec décalage (`Z` ou `+01:00`) lève l'ambiguïté. |
| A3 | Forme du corps de `GET /api/auth/csrf` | Le front doit savoir où lire le jeton à renvoyer dans `X-XSRF-TOKEN`. |
| A4 | Format du `lien` renvoyé au lancement d'une séance | Il doit pointer vers la route de E7 du front ([ARCHITECTURE.md](ARCHITECTURE.md) §4). |
| A5 | Accès étudiant au PDF (`.../fichier` avec `X-Jeton-Participant`) | Utile seulement si le mode « cours visible sur les appareils étudiants » est retenu (point ouvert du cahier des charges). |
| A6 | Codes d'erreur de l'UC8 dans `ReponseErreur` : `SESSION_INTROUVABLE`, `SESSION_CLOSE`, `CONNEXION_IUT_REQUISE`, `PSEUDONYME_INVALIDE`, `PSEUDONYME_DEJA_PRIS`, `ERREUR_SERVEUR`, `REQUETE_INVALIDE` (noms proposés), et champ `suggestion` | Sans `code`, un `409` sans `suggestion` est ambigu (séance close, quiz noté, doublon) : le front affiche alors le message `error` du back (plan UC8, questions K1, K2, K5). |
| A7 | Façon de compter les 2 à 20 caractères du pseudonyme et espaces retirés | Le front compte en points de code et nettoie avec `trim()` et `\s+` (plan UC8, question K3) ; il doit suivre le back. |
| A8 | ~~Écrire `GET /api/cours` et fixer sa forme~~ **Réglé** : écrite côté back (branche `feature/uc2-importer-un-cours`) avec la forme supposée, ainsi que `GET /api/cours/{idCours}` (mêmes champs plus `idVersion`, 404 `COURS_INTROUVABLE`). Reste à fusionner dans `develop` du back | Tant que le back déployé n'a pas la route (404 ou 405), E2 l'indique et ne montre que les cours importés depuis l'ouverture de l'écran. |
| A9 | Diffuser `/topic/sessions/{codeAcces}/classement` après la clôture de chaque question (le back : « pas encore diffusé »), avec `titre` (le `ClassementMessage` du dossier de l'UC12 n'en liste pas) | Sans diffusion, E6 se met à jour par relecture REST déclenchée par `…/etat`, soit dans les 2 secondes visées par le cahier des charges, mais avec une requête de plus par question (plan UC11, K6). |
| A10 | Livrer `GET /api/classements` (UC10) | Le dialogue d'insertion d'une page de classement (E3) lit les classements de l'enseignant ; sans la route il affiche une erreur avec « Réessayer » (plan UC11, K1). |
| A11 | Détail des réponses d'un participant (E10-3) : `…/resultats` ne donne que les points par question. Route à part (`GET …/participants/{id}`) ou ajout dans la réponse ? Contenu lisible de la réponse, points calculés et finaux, statut de correction | Le tableau des participants n'affiche que les points de chaque question (plan UC17, K5). |
| A12 | Appliquer dans `Pseudonyme.de` la règle de QUIZZARD-82 : lettres (accents compris) et chiffres seulement, au moins une lettre, sans espace ni caractère spécial | Le front refuse ces pseudonymes avant l'envoi, mais le back les accepte encore (un client qui appelle l'API directement passe) ; son `422` garde le message de l'UC8. |
| A12 | Routes de l'UC20 (E12) : le `docs/API.md` du back (§3.8) n'a que `GET /api/admin/fichiers/orphelins` sans format et `DELETE /api/admin/versions/{idVersion}/fichier`. Le front utilise un **contrat proposé** (§5, ligne E12 ; plan UC20, Q1 et Q2) : liste des contenus, format des fichiers orphelins, `DELETE` d'un cours, d'un quiz et d'un fichier orphelin avec l'espace libéré, codes d'erreur | Sans ces routes, E12 affiche une erreur avec « Réessayer » ; le contrat est rassemblé dans `features/administration/api/administrationApi.ts` pour être ajusté en un seul endroit. |
