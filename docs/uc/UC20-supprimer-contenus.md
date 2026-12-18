# Cas d'utilisation : Supprimer des contenus volumineux ou orphelins (UC20)

Conversion Markdown des parties du **cahier des charges** utiles au front (§3.5.2, figure 26 ; écran E12 §5.2.10,
maquette figure 40 ; règles de l'administrateur §4.2 et §4.3). Le **dossier de conception n'a pas encore de section
UC20** (sous-tâche Jira QUIZZARD-219) : les codes d'erreur, les messages et les routes ne sont pas fixés. Ticket :
QUIZZARD-27 (épopée QUIZZARD-6 « Administrer l'application »).

## Définition

En tant qu'administrateur de l'application, je souhaite supprimer les cours, les quiz et les fichiers volumineux ou
sans quiz associé, afin de libérer l'espace de stockage sans jamais toucher à l'historique des quiz.

**Acteur** : administrateur (rôle lu dans l'annuaire LDAP). **Écran** : E12 « Administration ».

**Informations nécessaires** : contenu choisi dans E12 (cours, quiz ou fichier orphelin) ; confirmation explicite de
l'administrateur.

**Relation** : l'UC20 étend l'UC19 « Suivre l'espace de stockage » (lancé depuis E12) et n'atteint jamais
l'historique consulté par l'UC17.

## Traitements et calculs (figure 26)

1. **Administrateur** : choisir un contenu (cours, quiz ou fichier orphelin) dans E12.
2. **Application** : calculer l'impact (espace libéré et séances conservées).
3. **Administrateur** : confirmer après lecture de l'impact (E12).
4. **Application** : supprimer les fichiers ; **archiver le cours ou le quiz s'il a des séances, sinon le supprimer**.
5. **Application** : journaliser (qui, quoi, quand, espace libéré).
6. **Administrateur** : espace libéré affiché ; l'enseignant est averti à sa prochaine connexion.

L'historique des séances (questions, réponses, scores) est conservé intact ; aucune séance n'est supprimée avant
l'échéance de conservation (§4.4).

## Résultats attendus

Espace libéré et contenu supprimé ou archivé ; l'historique des séances reste intact et consultable (UC17).

## Règles de contrôle interne

- Aucune suppression d'une séance ni de ses résultats avant l'échéance de conservation (§4.4), qu'elle soit notée ou
  non.
- L'administrateur ne peut modifier aucun résultat.
- Toute suppression est journalisée (qui, quoi, quand, espace libéré) et irréversible hors sauvegarde quotidienne.
- (UC19, §3.5.1.4) Seul le rôle administrateur accède à E12. L'administrateur voit des titres de cours, des tailles et
  des dates, jamais les réponses, les scores ni l'identité des participants.

**Volumes** : quelques suppressions par mois (hypothèse).

## Modèle de données (dossier de conception, §3)

- Un cours ou un quiz qui a des séances n'est **jamais supprimé de la base** : l'administrateur l'archive (colonne
  `archive`) et supprime seulement ses fichiers volumineux. Un cours ou un quiz sans séance peut être supprimé
  entièrement.
- Un **fichier orphelin** est un fichier du dossier de stockage sans ligne `VERSION_COURS` ni `IMAGE` correspondante
  (import interrompu, suppression partielle) ; une image dont `idQuestion` est `NULL` est aussi orpheline. Il est
  repéré en comparant le disque à la table, sans table dédiée.
- Archivage, suppression de fichier et suppression de contenu sont écrits dans `JOURNAL_EVENEMENT`.

## Éléments de l'écran E12 (maquette, figure 40)

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Se déconnecter | Bouton | Ferme la session de l'administrateur |
| 2 | Occupation globale | Jauge : espace utilisé et disponible sur le serveur | Alerte visible au-delà du seuil réglé (UC19) |
| 3 | Contenus | Tableau : enseignant, cours ou quiz, taille, nombre de séances conservées, date de la dernière séance | Triable par taille ; aucune réponse ni identité d'étudiant affichée |
| 4 | Fichiers orphelins | Tableau : nom, taille, date | Fichiers sans cours ni quiz associé (UC19) |
| 5 | Supprimer | Bouton par ligne ; fenêtre de confirmation | Affiche l'espace libéré et rappelle que l'historique des séances est conservé (UC20) |
| 6 | Journal des actions | Liste : date, action, contenu, espace libéré | Lecture seule |

Texte de la maquette sous le tableau des contenus : « Supprimer retire les fichiers volumineux : l'historique des
séances (questions, réponses, scores) est toujours conservé. »

## Contrat avec le back

Le `docs/API.md` du back (§3.8, branche `develop`) ne donne que :

| Méthode | Route | Description |
|---|---|---|
| `GET` | `/api/admin/fichiers/orphelins` | Images sans question, fichiers de versions anciennes (format non documenté) |
| `DELETE` | `/api/admin/versions/{idVersion}/fichier` | Supprimer le fichier d'une version (la ligne reste) |

Aucune des deux n'est codée (seul le contrôle du rôle sur `/api/admin/**` l'est). Le front utilise un **contrat
proposé** : voir le plan [`docs/plans/UC20-supprimer-contenus.md`](../plans/UC20-supprimer-contenus.md), questions Q1 et
Q2.

## Messages

Le cahier ne donne **aucun message d'erreur** pour l'UC20, ni le texte de la fenêtre de confirmation ni celui de
l'espace libéré : les textes du front sont provisoires (plan UC20, Q3).
