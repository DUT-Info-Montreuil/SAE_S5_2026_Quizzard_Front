# Cas d'utilisation : Paramétrer le barème d'une question (UC13)

Conversion Markdown de la fiche du dossier de conception (§ 4.6 du dossier intégré, auteur du back : Jean-Christophe
Lay ; partage avec l'UC5, § 4.11). Seules les parties utiles au **front** sont reprises ; le contrat à jour est le
`docs/API.md` du back (§ 3.3, branche `release`).

## Définition

En tant qu'enseignant, je souhaite fixer, pour chaque question de mon quiz, les points maximum, la décroissance des
points avec le temps, les points partiels et la durée maximale de réponse, afin de récompenser la justesse et la
rapidité des réponses comme je l'entends, avant de lancer le quiz en séance.

**Écran** : E3 « Éditeur cours + quiz », élément 12 « Barème » (points maximum, case « décroissance avec le temps »,
case « points partiels ») et élément 8 « Durée maximale » ; le résultat s'affiche dans l'élément 4 « Aperçu de la page ».

**Pré-condition** : l'enseignant est connecté, la question appartient à un quiz de l'un de ses cours, n'est pas archivée
et son quiz n'est pas en cours de séance.

**Hors périmètre** : choix du type et contenu de la question (UC4), durée par défaut du quiz (UC5), mode noté et
déroulé (UC14), calcul des points d'une réponse (UC9, qui applique le barème enregistré ici).

## Principe

- Le barème est porté par la question : `points_max`, `decroissance_temps`, `points_partiels` et `duree_sec`. Les
  **quatre valeurs sont envoyées en une seule requête** au clic sur « Enregistrer » ; le serveur les contrôle, les
  enregistre et renvoie le barème avec la **durée effective** et `pointsMinimumJuste`, que l'aperçu affiche (« Réponse
  juste : de 1 000 à 500 points, 20 s ») **sans refaire le calcul dans le navigateur**.
- Le barème reste modifiable entre deux séances, même pour une question déjà jouée (seuls l'énoncé et les réponses
  attendues sont figés). Chaque séance garde une copie figée au lancement : une modification ne change jamais les
  points d'une séance lancée ou passée.
- Un quiz dont une séance est lancée et pas terminée ne se modifie pas : `modifiable: false` à la lecture, `409` à
  l'enregistrement.
- Durée appliquée en séance : celle de la question si elle en a une (`dureeSec`), sinon celle du quiz (UC5). Champ
  vide = durée du quiz (« Durée du quiz (30 s) »).

## Règles de valeur (bornes proposées, à valider avec le client)

| Valeur | Règle |
|---|---|
| Points maximum | Entier de 0 à 2 000, 1 000 par défaut ; 0 pour une question d'échauffement sans points |
| Décroissance avec le temps | Oui ou non, oui par défaut ; une réponse juste à la dernière milliseconde vaut la moitié des points |
| Points partiels | Oui ou non, non par défaut ; **sans objet pour une réponse libre** (tout ou rien) : case désactivée, valeur refusée par le serveur |
| Durée maximale | Entier de 10 à 600 secondes, ou vide pour reprendre la durée du quiz |

Passer une question en réponse libre (UC4) remet les points partiels à faux.

## Cas d'erreur

`PUT /api/questions/{idQuestion}/bareme` :

| Cas | HTTP | Code | Message affiché |
|---|---|---|---|
| Session de connexion absente ou expirée | 401 | — | Retour à l'écran de connexion. |
| Rôle autre qu'enseignant | 403 | — | « Action non autorisée. » |
| Corps mal formé (JSON illisible, champ absent ou non entier) | 400 | `REQUETE_INVALIDE` | « Certaines valeurs sont invalides. » |
| Question inexistante, archivée ou d'un autre enseignant | 404 | `QUESTION_INTROUVABLE` | « Question introuvable : rechargez l'éditeur. » |
| Quiz en cours de séance | 409 | `QUIZ_EN_SEANCE` | « Ce quiz est en cours de séance : réessayez après sa clôture. » |
| Points maximum hors bornes (`champs.pointsMax`) | 422 | `BAREME_INVALIDE` | « Les points maximum vont de 0 à 2 000. » |
| Points partiels pour une réponse libre (`champs.pointsPartiels`) | 422 | `BAREME_INVALIDE` | « Pas de points partiels pour une réponse libre. » |
| Durée hors bornes (`champs.dureeSec`) | 422 | `DUREE_INVALIDE` | « La durée va de 10 s à 10 min. » |
| Erreur de base de données | 500 | `ERREUR_SERVEUR` | « L'enregistrement a échoué, réessayez. » Le barème reste inchangé. |

Pour une erreur `422`, `champs` désigne la valeur fautive (`pointsMax`, `pointsPartiels` ou `dureeSec`) : E3 affiche le
message sous le champ concerné. Une question d'un autre enseignant reçoit la même réponse `404` qu'une question
inexistante.

## Services API utilisés par le front

| Route | Rôle |
|---|---|
| `GET /api/questions/{idQuestion}/bareme` | Lit le barème et la durée actuels, pour remplir le formulaire (même réponse que le `PUT`) ; une question d'un quiz en séance se lit (`modifiable: false`). |
| `PUT /api/questions/{idQuestion}/bareme` | Enregistre les quatre valeurs ; idempotent ; jeton CSRF. |

Corps du `PUT` et réponse (`GET` et `PUT`) :

```json
{ "pointsMax": 1000, "decroissanceTemps": true, "pointsPartiels": false, "dureeSec": 20 }
```

```json
{ "idQuestion": 12, "pointsMax": 1000, "decroissanceTemps": true, "pointsPartiels": false, "dureeSec": null,
  "dureeEffectiveSec": 20, "pointsMinimumJuste": 500, "modifiable": true }
```

`dureeSec` nul ou absent : la question reprend la durée du quiz. `dureeEffectiveSec` est la durée appliquée en séance ;
`pointsMinimumJuste` les points d'une réponse juste à la dernière milliseconde (`pointsMax / 2` avec décroissance,
`pointsMax` sans).

## Points à valider

- Libellés absents du dossier : champ de durée (« Durée du quiz (N s) » vient de l'UC5), phrase de l'aperçu sans
  décroissance, message d'un quiz en séance, explication des points partiels pour une réponse libre (provisoires,
  voir le plan).
- Bornes des points maximum (0 à 2 000) et de la durée (10 à 600 s) : « à valider avec le client ».
