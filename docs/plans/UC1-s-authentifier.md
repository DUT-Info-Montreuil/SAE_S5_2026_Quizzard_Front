# Plan d'implémentation – UC1 « S'authentifier » (front)

Ticket : QUIZZARD-8 « Enseignant, Admin : Authentification », sous-tâches QUIZZARD-199 (dossier de conception) et
QUIZZARD-192 (Dev Front). Spécification : [`docs/uc/UC1-s-authentifier.md`](../uc/UC1-s-authentifier.md), rédigée
pour ce ticket (le dossier V1.1 ne détaille pas l'UC1). Contrat : `docs/API.md` du back, §3.1 (routes documentées,
**pas encore codées** côté back : QUIZZARD-198). Branche : `FEAT/uc1-authentification`, créée depuis `develop`.

Périmètre : écran E1 « Connexion », arrivée sur E2 ou E12 selon le rôle, garde des écrans enseignant et de E12,
déconnexion (déjà en place sur E2 et E4). Hors périmètre : contenu de E12 (UC19, UC20), connexion d'un étudiant à un
quiz noté (UC15).

## 1. Décisions prises

| # | Décision |
|---|---|
| D1 | **Route** `/connexion` (déjà ciblée par les `401` de E2 à E11) : `app/RouteConnexion.tsx` remplace la page vide `ConnexionProvisoire.tsx`. L'écran à rouvrir arrive par `?retour=` (E3, E5, E6, E10, E11) ou par l'état de navigation `{retour}` (E2, E4) : les deux sont lus. |
| D2 | **`retour` filtré** (`app/retourConnexion.ts`) : seul un chemin interne est suivi (commence par une seule `/`, ni `//` ni `/\`, pas `/connexion`) ; sinon E2. Évite qu'un lien piégé envoie l'enseignant sur un autre site après sa connexion. |
| D3 | **Écran d'arrivée selon le rôle** : `ADMINISTRATEUR` → `/administration` (E12, toujours, `retour` ignoré) ; `ENSEIGNANT` → `retour`, sinon `/cours`. Navigation `replace` : le bouton Retour ne ramène pas au formulaire. |
| D4 | **E12 provisoire** : `/administration` affiche « Administration » et « Écran à venir. » avec « Se déconnecter » (élément 1 de E12) ; le contenu viendra avec l'UC19 et l'UC20. |
| D5 | **Garde** (`app/GardeCompte.tsx`, route parente dans `main.tsx`) : à l'ouverture d'un écran enseignant ou de E12, `GET /api/auth/moi`. `401` → `/connexion?retour=…` (écran enseignant) ; rôle qui ne correspond pas → écran du rôle ; profil lu → écran affiché, profil fourni par un contexte (`compte/application/contexteProfil.ts`) pour que l'en-tête ne relise pas `/moi`. Route absente, panne ou `5xx` (back en `SECURITE_OUVERTE=true`) → écran affiché quand même, comme avant : chaque écran garde son propre traitement du `401`. |
| D6 | **E1 déjà connecté** : à l'ouverture de E1, `GET /api/auth/moi` ; un profil lu mène directement à l'écran d'arrivée (D3). Le formulaire reste utilisable pendant la lecture. |
| D7 | **Messages** : `401` → celui de la maquette E1 (« Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez. »), quel que soit le corps. Autre statut avec un corps du back → son `error` (en français, sans donnée personnelle). Sans corps : `429`, `503`, `5xx` et panne réseau → messages proposés du dossier (`compte/domain/connexion.ts`, seul endroit). Le message disparaît dès que l'un des champs change. |
| D8 | **CSRF** : la connexion est un `POST` hors `/api/public/**`, elle part avec `X-XSRF-TOKEN` (client commun). Après une connexion réussie, le jeton est oublié : Spring en crée un nouveau avec la session ; le suivant sera redemandé au premier besoin. |
| D9 | **Mot de passe** : jamais journalisé, jamais dans l'adresse (formulaire `method="post"`, envoi en JavaScript), champ `autocomplete="current-password"` ; identifiant `autocomplete="username"`, envoyé sans espaces autour. Le mot de passe est gardé après un échec (maquette). |
| D10 | **Bouton « Se connecter »** : désactivé tant qu'un champ est vide (identifiant sans espaces autour) et pendant l'envoi ; Entrée envoie le formulaire. |
| D11 | **Mise en page** d'après la maquette E1 : panneau violet à gauche (logo, « Des cours qui répondent. », touches A à D), carte « Connexion enseignant » à droite ; sous 900 px, le panneau se réduit à un bandeau au-dessus de la carte. Couleurs : variables de `tokens.css` uniquement. Mention d'information (cahier §4.4) sous la note, avec un lien vers `/mention-information`. |

## 2. Étapes

- [x] B0 Dossier de conception `docs/uc/UC1-s-authentifier.md` (QUIZZARD-199) et ce plan.
- [x] B1 Domaine : `profil.ts` (rôle, `estRole`), `connexion.ts` (champs remplis, message d'un échec).
- [x] B2 API : `compteApi.ts` (`connecter`, profil complet avec `idEnseignant` et `role`, jeton CSRF oublié après la
  connexion).
- [x] B3 Application : `useConnexion` (formulaire E1), `useGarde` et `contexteProfil` (garde des écrans), `useCompte`
  qui lit le profil de la garde.
- [x] B4 Présentation : `EcranConnexion.tsx`, `connexion.css`, libellés dans `libellesConnexion.ts`.
- [x] B5 Assemblage : `RouteConnexion`, `retourConnexion.ts`, `GardeCompte`, `RouteAdministration` (E12 provisoire),
  routes de `main.tsx` ; suppression de `ConnexionProvisoire.tsx`.
- [x] B6 Tests : domaine (`connexion.test.ts`, `profil.test.ts`), API (`compteApi.test.ts`), E1
  (`EcranConnexion.test.tsx`), `retour` (`retourConnexion.test.ts`), parcours et garde (`RouteConnexion.test.tsx`,
  `GardeCompte.test.tsx`).
- [x] B7 Documentation : `API.md`, `ARCHITECTURE.md`, `DESIGN.md`, `TODO.md`.

## 3. Questions ouvertes

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Le back renverra-t-il `429` et `503` (avec les codes `TENTATIVES_DEPASSEES` et `ANNUAIRE_INDISPONIBLE`) ? Messages ? | Proposés dans le dossier (V2, V4) ; le front affiche l'`error` du back s'il y en a un. |
| Q2 | Forme du corps de `GET /api/auth/csrf` (A3 de `docs/API.md`). | Champ `token`, inchangé. |
| Q3 | Chemin de E12. | `/administration` (proposition). |
| Q4 | Message sur E1 après une session expirée (V5). | Aucun. |
| Q5 | Titre « Connexion enseignant » aussi pour l'administrateur (V6). | Gardé (maquette). |
| U1 | Libellés absents de la spec : texte du lien de la mention, « Écran à venir. » de E12, texte du bouton pendant l'envoi. | `compte/presentation/libellesConnexion.ts` ; le bouton garde « Se connecter ». |
