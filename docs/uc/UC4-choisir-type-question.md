# Cas d'utilisation : Choisir le type de question (UC4)

Conversion Markdown de la fiche du dossier de conception (« UC4 – Choisir le type de question », § 4.3, 5.1.3 et 5.2.3 du
dossier intégré, auteur du back : Teddy Ausousseau). Seules les parties utiles au **front** sont reprises ; le détail du
back (classes, transactions, signatures Java) reste dans le PDF d'origine. Le contrat à jour est le `docs/API.md` du back
(§ 3.3, branche `release`).

## Définition

En tant qu'enseignant, je souhaite choisir le type d'une question de mon quiz (QCM, points à relier ou réponse libre),
saisir son énoncé, ses réponses attendues et, si je le veux, une image, afin que mes étudiants puissent y répondre
pendant la séance et que leurs réponses soient corrigées automatiquement.

**Écran** : E3 « Éditeur cours + quiz », élément 5 « Type de question », élément 6 « Énoncé », élément 7 « Réponses »,
élément 13 « Motifs de réponse libre » et élément 18 « Image de la question » ; le résultat s'affiche dans l'élément 4
« Aperçu de la page », et l'élément 11 « Lancer la présentation » reste désactivé tant qu'une question est incomplète.

**Pré-condition** : l'enseignant est connecté ; la question a été créée par le cas « Insérer une page de quiz dans le
cours » (type QCM, énoncé vide) ; elle appartient à un quiz non archivé de l'un de ses cours ; ce quiz n'est pas en
cours de séance.

**Hors périmètre** : création de la page de quiz (UC3), barème et durée (UC13, UC5), écrans intermédiaires (UC14),
correspondance des réponses pendant la séance (UC9), correction manuelle (UC16), suppression des images orphelines
(UC20).

## Principe

- Le contenu d'une question est envoyé **en une seule requête** au clic sur « Enregistrer » : type, énoncé, liste des
  réponses attendues propre au type, image éventuelle. Le serveur remplace tout le contenu précédent (route
  idempotente, tout ou rien).
- Changer de type supprime le contenu de l'ancien type ; l'énoncé et l'image sont conservés. Le navigateur demande une
  confirmation avant ce changement.
- Une question incomplète est enregistrée comme **brouillon** : la réponse indique ce qui manque (`manques`), l'aperçu
  affiche une alerte et le lancement du quiz est refusé (UC7 : `422` `QUIZ_INCOMPLET`).
- **Image en deux temps** : l'enseignant la téléverse (`POST /api/images`) ; l'enregistrement du contenu la rattache
  ensuite (`idImage`). Une image remplacée ou retirée redevient orpheline (UC19, UC20).
- **Question verrouillée** (déjà jouée) : modifier son contenu en crée une copie ; la réponse donne le nouvel
  `idQuestion` et l'ancien (`idQuestionRemplacee`), et E3 recharge la page. E3 prévient avant la modification : « Cette
  question a déjà été jouée : vos modifications créeront une nouvelle version, les résultats passés restent
  inchangés. »
- Les bonnes réponses sont dans la réponse de la route : seul l'enseignant propriétaire l'appelle. Les étudiants ne les
  reçoivent jamais avant la clôture de la question.

## Règles de valeur (bornes proposées par le dossier, à valider avec le client)

Énoncé : 1 000 caractères au plus ; vide accepté pour un brouillon, obligatoire pour qu'une question soit complète.

| Type | Contenu envoyé | Bornes | Complète si |
|---|---|---|---|
| `QCM` | `propositions` : `{libelle, estCorrecte}`, rang = ordre de la liste | 0 à 10 propositions ; libellé de 1 à 500 caractères, sans doublon | 2 propositions au moins, dont 1 bonne |
| `POINTS_A_RELIER` | `paires` : `{elementGauche, elementDroit}` | 0 à 10 paires ; éléments de 1 à 300 caractères ; aucun élément gauche ni droit en double | 2 paires au moins |
| `REPONSE_LIBRE` | `motifs` : `{motif, modeMotif}` | 0 à 20 motifs ; motif de 1 à 500 caractères ; `modeMotif` `SIMPLE` ou `REGEX` ; une expression régulière doit compiler | 1 motif au moins |

Seule la liste du type choisi est acceptée. Une réponse libre n'a pas de points partiels : quand le type devient
`REPONSE_LIBRE`, le serveur remet `pointsPartiels` à faux (`pointsPartielsDesactives` dans la réponse). Un motif
`SIMPLE` est comparé au texte normalisé (espaces de début et de fin retirés, espaces multiples réduits, minuscules).

Image : PNG, JPEG ou WebP selon le type réel du fichier (SVG, GIF et autres refusés), 2 Mo au plus, redimensionnée à
1 920 px de large au plus, stockée hors de l'espace public ; une image par question.

## Cas d'erreur

`PUT /api/questions/{idQuestion}/contenu` :

| Cas | HTTP | Code | Message affiché |
|---|---|---|---|
| Session de connexion absente ou expirée | 401 | — | Retour à l'écran de connexion. |
| Rôle autre qu'enseignant | 403 | — | « Action non autorisée. » |
| Corps mal formé (JSON illisible, type absent ou inconnu) | 400 | `REQUETE_INVALIDE` | « Certaines valeurs sont invalides. » |
| Question inexistante, archivée, d'un quiz archivé ou d'un autre enseignant | 404 | `QUESTION_INTROUVABLE` | « Question introuvable : rechargez l'éditeur. » |
| Quiz en cours de séance | 409 | `QUIZ_EN_SEANCE` | « Ce quiz est en cours de séance : réessayez après sa clôture. » |
| Énoncé, libellé ou élément trop long ou vide, trop d'éléments, doublon, liste d'un autre type | 422 | `CONTENU_INVALIDE` | Message propre à la règle, par exemple « 10 propositions au plus. » |
| Expression régulière qui ne compile pas | 422 | `MOTIF_INVALIDE` | « Ce motif n'est pas une expression régulière valide. » |
| Image inexistante, d'un autre enseignant ou dont le fichier a été supprimé | 404 | `IMAGE_INTROUVABLE` | « Image introuvable : ajoutez-la à nouveau. » |
| Image déjà rattachée à une autre question | 409 | `IMAGE_DEJA_RATTACHEE` | « Cette image illustre déjà une autre question. » |
| Erreur de base de données | 500 | `ERREUR_SERVEUR` | « L'enregistrement a échoué, réessayez. » Le contenu reste inchangé. |

`POST /api/images` :

| Cas | HTTP | Code | Message affiché |
|---|---|---|---|
| Fichier de plus de 2 Mo | 413 | `IMAGE_TROP_VOLUMINEUSE` | « L'image dépasse 2 Mo. » |
| Type réel autre que PNG, JPEG ou WebP | 415 | `IMAGE_TYPE_INVALIDE` | « Formats acceptés : PNG, JPEG ou WebP. » |
| Fichier corrompu, illisible ou sans dimensions | 422 | `IMAGE_ILLISIBLE` | « L'image est illisible. » |
| Erreur d'écriture sur le disque ou en base | 500 | `ERREUR_SERVEUR` | « L'envoi de l'image a échoué, réessayez. » Rien n'est créé. |

Pour une erreur `422`, `champs` désigne la valeur fautive (par exemple `propositions[3].libelle` ou `motifs[0].motif`) :
E3 l'affiche sous l'élément concerné. Une question ou une image d'un autre enseignant reçoit la même réponse `404`
qu'une question ou une image inexistante.

## Services API utilisés par le front

| Route | Rôle |
|---|---|
| `GET /api/questions/{idQuestion}/contenu` | Lit le contenu actuel (remplit l'éditeur) ; `verrouillee` permet d'avertir avant une modification. |
| `PUT /api/questions/{idQuestion}/contenu` | Choisit le type et enregistre le contenu (corps ci-dessus) ; `200` avec `Cache-Control: no-store`. |
| `POST /api/images` | `multipart/form-data`, champ `fichier` ; `201` `{idImage, typeMime, tailleOctets, largeur, hauteur, url}`. |
| `GET /api/images/{idImage}` | Fichier de l'image, pour l'aperçu de E3 (propriétaire seulement). |
| `POST /api/motifs/test` | `{motif, modeMotif, exemple}` → `{correspond}` ; « test d'un exemple » de l'élément 13 ; aucune écriture. |

Réponse de la lecture et de l'enregistrement :

```json
{ "idQuestion": 40, "idQuestionRemplacee": null, "type": "QCM", "enonce": "…", "verrouillee": false,
  "propositions": [ { "idProposition": 91, "libelle": "LDAP", "estCorrecte": true, "rang": 1 } ],
  "paires": [], "motifs": [],
  "image": { "idImage": 31, "url": "/api/images/31", "largeur": 1200, "hauteur": 800 },
  "complete": true, "manques": [], "pointsPartielsDesactives": false }
```

`manques` est une liste de phrases en français à afficher telles quelles (« Ajoutez au moins 2 propositions. », « Cochez
au moins une bonne réponse. », « Ajoutez au moins 2 paires. », « Ajoutez au moins un motif de réponse. », « Saisissez
l'énoncé de la question. » ; phrases lues dans le code du back, `Completude` et `ContenuQuestion`).

## Points à valider

- Libellés absents du dossier : confirmation du changement de type, mode d'un motif, test d'un exemple, état de
  l'image, alerte de question incomplète (provisoires, voir le plan).
- Nombre maximal de propositions : 10 pour le back, 4 pour la charte (quatre couleurs A à D).
