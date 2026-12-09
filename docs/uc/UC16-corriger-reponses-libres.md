# Cas d'utilisation : Corriger les réponses libres (UC16)

Conversion Markdown de la fiche du dossier de conception (§ 4.7 et 5.2.9 du dossier intégré, auteur du back :
Jean-Christophe Lay). Seules les parties utiles au **front** sont reprises ; le contrat à jour est le `docs/API.md` du
back (§ 3.7, branche `release`). Maquette : `docs/maquettes/E11.png` (figure 39).

## Définition

En tant qu'enseignant, je souhaite valider ou refuser, après la séance, les réponses libres que les motifs n'ont pas
reconnues (ou ont reconnues à tort), afin que chaque étudiant obtienne les points qu'il mérite et que les scores et les
classements soient justes.

**Écran** : E11 « Correction des réponses libres », ouvert depuis les résultats de la séance (E10, élément 4 « Réponses
libres à corriger »). Il montre l'énoncé et les motifs de la question en lecture seule, les groupes de réponses de la
séance, les boutons « Valider » et « Refuser », l'effet sur les scores et le bouton « Enregistrer et recalculer ».

**Pré-condition** : la séance est terminée (`CLOTUREE`), elle appartient à l'enseignant connecté et la question est une
question à réponse libre du quiz joué.

**Hors périmètre** : saisie des motifs avant la séance (UC4), correspondance automatique pendant la séance (UC9),
consultation et export des résultats (UC17, UC18).

## Principe

- Pendant la séance, chaque réponse libre a reçu un statut provisoire : `ACCEPTEE_PAR_MOTIF` (un motif correspond, points
  calculés) ou `A_EXAMINER` (aucun motif, 0 point). Après la séance, les réponses de la question sont **regroupées par
  texte normalisé** (espaces de début et de fin retirés, espaces multiples réduits, minuscules) : 300 réponses se réduisent
  à quelques dizaines de groupes.
- L'enseignant **valide ou refuse chaque groupe** ; sa décision prime sur les motifs et s'applique à toutes les réponses du
  groupe. Il peut aussi **tester un motif supplémentaire**, qui propose « Valider » pour les groupes à examiner qu'il
  accepte. Le motif n'est pas ajouté à la question (verrouillée depuis la séance) : ce sont les décisions enregistrées
  ensuite qui font foi.
- **Rien n'est écrit avant « Enregistrer et recalculer »**, qui enregistre les décisions en une seule requête (tout ou
  rien), met à jour le statut et les points finaux des réponses et recalcule le score total des participants. Une
  décision peut être changée : un nouvel enregistrement remplace celle du groupe. Un groupe non tranché garde son statut.
- Une réponse validée reçoit les points d'une réponse juste avec le **barème figé au lancement** de la séance et son temps
  de réponse ; refusée, 0. Le serveur fait tous les calculs. Tant qu'il reste des réponses `A_EXAMINER`, les résultats d'un
  quiz noté l'indiquent (`resteAExaminer`) : ils ne doivent pas encore servir à l'évaluation.
- Les messages et les journaux ne contiennent jamais le texte d'une réponse ni le pseudonyme d'un étudiant.

## Éléments de l'écran E11 (maquette, figure 39)

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Question | Énoncé et motifs acceptés | Lecture seule |
| 2 | Groupes de réponses | Tableau : réponse, nombre d'étudiants, statut (acceptée par les motifs, à examiner) | Les réponses identiques sont regroupées |
| 3 | Valider / Refuser | Boutons par groupe | La décision manuelle prime sur les motifs (UC16) |
| 4 | Ajouter un motif | Champ texte et bouton | Applique le motif aux réponses de la séance |
| 5 | Effet sur les scores | Texte : participants et scores modifiés | Mis à jour à chaque décision |
| 6 | Enregistrer et recalculer | Bouton | Recalcule les scores et les classements |

## Cas d'erreur

| Cas | HTTP | Code | Message affiché |
|---|---|---|---|
| Session de connexion absente ou expirée | 401 | — | Retour à l'écran de connexion. |
| Corps mal formé (liste vide ou de plus de 300 décisions, décision autre que `VALIDEE` ou `REFUSEE`, texte en double) | 400 | `REQUETE_INVALIDE` | « Certaines valeurs sont invalides. » |
| Séance inexistante ou supprimée (purge) | 404 | `SEANCE_INTROUVABLE` | « Cette séance n'existe pas ou a été supprimée. » |
| Séance d'un autre enseignant | 403 | — | « Action non autorisée. » |
| Séance non terminée | 409 | `SEANCE_NON_TERMINEE` | « La correction se fait après la séance : clôturez-la d'abord. » |
| Question hors du quiz de la séance | 404 | `QUESTION_INTROUVABLE` | « Question introuvable. » |
| Question qui n'est pas à réponse libre | 422 | `QUESTION_NON_LIBRE` | « Seules les réponses libres se corrigent. » |
| Décision sur un groupe qui n'existe pas | 422 | `GROUPE_INCONNU` | « Les réponses ont changé : rechargez la page. » |
| Motif testé de plus de 500 caractères ou qui ne compile pas | 422 | `MOTIF_INVALIDE` | « Motif invalide : 500 caractères au plus, syntaxe correcte. » |
| Erreur de base de données | 500 | `ERREUR_SERVEUR` | « La correction a échoué, réessayez. » Aucune décision ni aucun score n'est modifié. |

## Services API utilisés par le front

| Route | Rôle |
|---|---|
| `GET /api/sessions/{idSession}/questions/{idQuestion}/reponses-libres` | Énoncé, motifs et groupes de réponses identiques avec leur statut (`no-store`). |
| `POST /api/sessions/{idSession}/questions/{idQuestion}/motifs/test` | Teste un motif sur les seuls groupes `A_EXAMINER` ; aucune écriture ; jeton CSRF. |
| `PUT /api/sessions/{idSession}/questions/{idQuestion}/corrections` | « Enregistrer et recalculer » : 1 à 300 décisions, une par groupe ; jeton CSRF. |

Lecture :

```json
{ "idSession": 4, "idQuestion": 12, "enonce": "Quel protocole sert à l'annuaire ?",
  "motifs": [{ "motif": "ldap", "mode": "SIMPLE" }],
  "groupes": [
    { "texteNormalise": "annuaire ldap", "exemple": "Annuaire LDAP", "nbReponses": 2, "statut": "A_EXAMINER" },
    { "texteNormalise": "ldap", "exemple": "LDAP", "nbReponses": 2, "statut": "VALIDEE", "decision": "VALIDEE" }
  ],
  "resteAExaminer": 2 }
```

Les groupes arrivent les plus nombreux d'abord ; `exemple` est un texte tel que saisi ; `decision` est absente tant que le
groupe n'est pas tranché. Statuts : `ACCEPTEE_PAR_MOTIF`, `A_EXAMINER`, `VALIDEE`, `REFUSEE`.

Test d'un motif : `{ "motif": "*ldap", "mode": "SIMPLE" }` → `{ "groupesAcceptes": ["annuaire ldap"] }`.

Enregistrement : `{ "decisions": [{ "texteNormalise": "annuaire ldap", "decision": "VALIDEE" }] }` →

```json
{ "idSession": 4, "idQuestion": 12, "nbGroupesCorriges": 2, "nbReponsesModifiees": 3, "resteAExaminer": 0,
  "participantsModifies": [{ "idParticipant": 31, "pseudonyme": "Chloé", "ancienScore": 0, "nouveauScore": 800 }] }
```

## Points à valider

- Élément 5 (maquette) : « mis à jour à chaque décision », alors que le back ne donne l'effet qu'**après** l'enregistrement.
- Élément 4 : « Ajouter un motif » (maquette), alors que le back ne fait que **tester** le motif.
- Libellés des statuts `VALIDEE` et `REFUSEE` (la maquette montre « Aucun motif »).
- Accès à E11 depuis E10 : un seul bouton pour toute la séance, alors que E11 corrige **une question**.
