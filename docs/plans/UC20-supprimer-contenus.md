# Plan d'implémentation – UC20 « Supprimer des contenus volumineux ou orphelins » (front)

Périmètre : **front React uniquement**, ticket QUIZZARD-27 (sous-tâche « Dev front » QUIZZARD-197) : écran E12
« Administration », éléments 3, 4 et 5 réduits à ce qu'il faut à l'UC20 (tableau des contenus, liste des fichiers
orphelins, « Supprimer » avec fenêtre de confirmation, espace libéré). Spécification : le **cahier des charges** (§3.5.2,
figure 26 ; §5.2.10, maquette figure 40) ; la fiche [`docs/uc/UC20-supprimer-contenus.md`](../uc/UC20-supprimer-contenus.md)
en reprend la partie utile au front. Le dossier de conception n'a pas de section UC20 (QUIZZARD-219). Branche front :
`FEAT/uc20-supprimer-contenus`, **créée depuis `develop`** (`6aa3e44`, choix de l'utilisateur le 15/12/2026).

Hors périmètre : jauge d'occupation et seuil d'alerte (élément 2), journal des actions (élément 6), tri au choix et
consultation journalisée (UC19, QUIZZARD-26) ; garde du rôle administrateur (UC1, QUIZZARD-8) ; avertissement de
l'enseignant à sa prochaine connexion (figure 26, côté back et E2).

## 1. État de départ

- **Front** (`develop`) : `features/administration` vide ; pas de route `/administration`. `shared/http` (CSRF sur
  `DELETE`, `ErreurHttp`), `shared/ui` (`LogoIut`), `features/compte/presentation/CompteConnecte` (nom et
  « Se déconnecter »). La route `/administration`, la garde `GardeCompte role="ADMINISTRATEUR"` et un E12 provisoire
  existent sur `FEAT/uc1-authentification` (`e748cc6`), pas encore fusionnée.
- **Back** (`origin/develop`, `39279e2`) : `docs/API.md` §3.8 ne documente que `GET /api/admin/fichiers/orphelins`
  (sans format) et `DELETE /api/admin/versions/{idVersion}/fichier` ; **aucune route d'administration n'est codée**
  (seul le contrôle du rôle sur `/api/admin/**`, QUIZZARD-152). Aucune route pour lister les contenus, archiver ou
  supprimer un cours ou un quiz côté administrateur, ni pour le journal.
- **Maquette** : E12 (figure 40), éléments 1 à 6.

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Route** `/administration` (chemin de l'UC1, Q3 de son plan), en `lazy` ; `app/RouteAdministration.tsx` assemble `EcranAdministration` et `CompteConnecte`. Sur `develop` il n'y a pas encore de garde : **à la fusion avec l'UC1**, garder sa route sous `<GardeCompte role="ADMINISTRATEUR" />` et remplacer son `RouteAdministration` (page « à venir ») par celui-ci (`TODO(UC1)` dans `main.tsx`). Un `401` de E12 mène à `/connexion` avec le retour. |
| D2 | **Contrat proposé** (choix de l'utilisateur, faute de routes au back) : rassemblé dans `administration/api/administrationApi.ts` et décrit dans `docs/API.md` (§5, ligne E12 ; §8, A12). Réponses vérifiées champ par champ ; seuls les champs utiles sont lus (aucune donnée d'étudiant recopiée). |
| D3 | **Impact avant confirmation** (figure 26) : calculé avec les valeurs de la liste, sans route de plus. Cours ou quiz avec séances → « sera archivé et ses fichiers volumineux supprimés » ; sans séance → « supprimé entièrement » ; fichier orphelin → « supprimé ». Taille de la ligne = espace annoncé (« environ »). La décision finale et l'espace réellement libéré viennent du serveur. |
| D4 | **Suppression** : un seul `DELETE` (verrou synchrone contre le double clic), jamais de renvoi automatique. Succès : ligne retirée (supprimée) ou passée « Archivé » avec sa taille diminuée de l'espace libéré, message « « nom » archivé (ou supprimé) : X libérés. L'historique des séances est conservé (N séances). » dans une zone `role="status"`, puis relecture des deux listes. |
| D5 | **Erreurs** (messages provisoires, `erreursAdministration.ts`) : `401` → connexion ; `403` → « Cette action est réservée à l'administrateur. » ; `404` → fenêtre fermée, « Ce contenu n'existe plus : la liste a été mise à jour. », listes relues ; `409`, `422` → `error` du back dans la fenêtre ; `500` → « La suppression a échoué, réessayez. » ; panne réseau ou réponse illisible → « Le serveur ne répond pas… » et listes relues (la suppression a pu avoir lieu). Référence `request_id` affichée. |
| D6 | **Listes** : lues à l'ouverture, indépendamment (l'une peut échouer sans l'autre, « Réessayer » propre à chacune) ; triées du plus volumineux au plus léger (titre de la maquette), à taille égale par nom. Tri au choix de l'utilisateur : UC19. |
| D7 | **Formats** (affichage seulement) : tailles « 1,8 Go », « 640 Mo », « 3,4 Mo » (une décimale sous 10, base 1 024, Q5) ; dates « 12 sept. », année ajoutée si elle n'est pas l'année en cours ; « – » sans séance. |
| D8 | **Accessibilité et confidentialité** : `<table>` avec `<caption>` masquée et `scope`, titre du contenu en en-tête de ligne, « Supprimer » nommé avec le contenu (« Supprimer « CM 2 Réseaux (v4) » »), `<dialog>` modal (focus sur « Annuler », Échap = « Annuler » sauf pendant l'envoi). Aucune réponse, aucun score, aucune identité d'étudiant ; aucun nom de contenu dans la console. |
| D9 | **Développement sans back** : `/demo/administration` (développement seulement) avec une fausse API : données de la maquette, liste vide, 404, 409, 500, liste en panne, panne réseau, 401, lenteur. |

## 3. Questions ouvertes

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | **Routes du back** (à demander à l'équipe back, Dev back QUIZZARD-218) : liste des contenus (`GET /api/admin/contenus` ?), suppression ou archivage d'un cours, d'un quiz et d'un fichier orphelin, avec l'espace libéré dans la réponse. La route documentée `DELETE /api/admin/versions/{idVersion}/fichier` (fichier d'une ancienne version) doit-elle apparaître dans E12, et comment (une ligne par version ?) | Contrat proposé de D2 : `GET /api/admin/contenus`, `DELETE /api/admin/cours/{idCours}`, `DELETE /api/admin/quiz/{idQuiz}`, `DELETE /api/admin/fichiers/orphelins/{idFichier}` → `{resultat, espaceLibere, nombreSeancesConservees}`. La route des versions n'est pas utilisée. |
| Q2 | **Format** de `GET /api/admin/fichiers/orphelins` et **identifiant** d'un fichier orphelin (un fichier du disque n'a pas de ligne en base). | `[{idFichier (texte opaque), nom, taille (octets), date}]`. |
| Q3 | **Messages** absents du cahier : texte de la fenêtre de confirmation, espace libéré, listes vides, erreurs (et leurs codes). À fixer dans le dossier de conception UC20 (QUIZZARD-219). | Textes marqués « provisoire » dans `libellesAdministration.ts` et `erreursAdministration.ts`. |
| Q4 | Faut-il interdire la suppression pendant une **séance en cours** du contenu ? | Rien côté front : le back refuse s'il le faut (`409`, message du back affiché). |
| Q5 | Unités des tailles : base 1 000 ou 1 024 ? | 1 024. |
| Q6 | Un contenu **déjà archivé** garde-t-il le bouton « Supprimer » (la maquette le montre pour « Quiz révision S3 ») ? | Oui : le serveur décide (fichiers restants). |

## 4. Blocs

- [x] **B0 – Préparation** : branche, fiche `docs/uc/UC20-supprimer-contenus.md`, plan, maquette (figure 40) et état du
  back vérifiés.
- [x] **B1 – Domaine** : `contenus.ts` (types, impact, tri, mise à jour après suppression, formats),
  `erreursAdministration.ts`, et leurs tests.
- [x] **B2 – API** : `administrationApi.ts` (contrat proposé : lecture des listes, suppression) et ses tests.
- [x] **B3 – Hook** : `useSuppressionContenus` (listes, confirmation, envoi unique, erreurs, relecture).
- [x] **B4 – Présentation** : `EcranAdministration`, `DialogueSuppressionContenu`, libellés, styles ; tests de l'écran
  (qui couvrent le hook).
- [x] **B5 – Route** : `app/RouteAdministration.tsx`, route `/administration` en `lazy` dans `main.tsx`.
- [x] **B6 – Démo** : `/demo/administration`.
- [x] **B7 – Documentation** : `docs/API.md` (§5 E12, §8 A12), `ARCHITECTURE.md`, `DESIGN.md` (E12), `TODO.md`.
- [x] **B8 – Vérification** : lint, types, build, tests, essai de la démo dans le navigateur.
- [ ] **B9 – Après le back** : aligner `administrationApi.ts` et les messages sur les routes et le dossier UC20 validés
  (Q1 à Q3), puis brancher sur le vrai back.
- [ ] **B10 – Après l'UC1** : fusion avec `FEAT/uc1-authentification` (garde du rôle, D1).

## 5. Risques

- **Contrat inventé par le front** : tout est provisoire et rassemblé dans un seul fichier d'API ; à revoir dès que le
  back documente ses routes. Ne pas présenter ces routes comme définitives.
- **Conflit à la fusion avec l'UC1** : les deux branches créent `src/app/RouteAdministration.tsx` et une route
  `/administration` dans `main.tsx` ; garder la garde de l'UC1 et l'écran de l'UC20.
- **Suppression irréversible** : confirmation obligatoire, envoi unique, aucun renvoi automatique après une panne
  (relecture des listes à la place).
