# Plan d'implémentation – UC17 « Consulter les résultats d'une séance » (front)

Périmètre : **front React uniquement** : écran E10 « Résultats de la séance » (éléments 1 à 3 et cartes de synthèse),
route `/cours/:idCours/resultats`. Spécification : le **dossier de conception intégré** (`Cahier des charges + dossier de
conception.pdf`, §4.13, 5.1.13 et 5.2.8, mis à jour le 07/12/2026) fait foi ; la fiche détaillée
[`docs/uc/UC17-consulter-resultats-seance.md`](../uc/UC17-consulter-resultats-seance.md) en reste la version longue (voir
« Mise à jour du 08/12/2026 »). Contrat : `docs/API.md` du back (branche `release`, `0a9afe6`), §3.7. Branche front :
`feature/uc17-front`, créée depuis `origin/develop` (`e3993ca`), indépendante de `feature/uc11-front`.

## Mise à jour du 08/12/2026

Le back a livré l'UC17 (branche `feature/uc17-consulter-resultats-seance`, fusionnée dans `release`) et le dossier de
conception intégré contient désormais l'UC17. Ce qui change par rapport au plan du 03/12/2026 (les décisions
ci-dessous sont corrigées en conséquence) :

| Sujet | Avant (03/12) | Maintenant (08/12) |
|---|---|---|
| `GET /api/cours/{idCours}/sessions` et `GET /api/sessions/{idSession}/resultats` | Cible | **Livrées** (K1 réglée) ; `Cache-Control: no-store` ; dates avec décalage horaire |
| Clés de `repartition` d'une réponse libre | `ACCEPTEE`, `A_EXAMINER`, `REFUSEE` | **`ACCEPTEES`**, `A_EXAMINER`, **`REFUSEES`** ; le back envoie aussi le `libelle` (« Acceptées », « À examiner », « Refusées », « Toutes les paires », « Partiel », « Aucune ») |
| Participant | pas d'identifiant | **`idParticipant`** envoyé : clé de ligne, jamais affiché ni mis dans l'URL |
| `identite` | « Camille R. » (forme inconnue, K6) | « Prénom Nom (identifiant) », présente seulement pour un quiz noté et une identité connue (K6 réglée) |
| `identiteVerifiee` | vrai ou faux | Le back met **`false` pour tous les participants d'un quiz non noté** (entrée sans compte) : le signalement « identité non vérifiée » ne s'affiche que si `estNote` (D9) |
| Valeurs nulles | non précisé | `tauxReussite` nul sans participant, `tempsMoyenMs` nul sans réponse, chaque valeur de `synthese` nulle s'il n'y a rien à moyenner : « — » dans les tableaux, carte masquée (D7, K3 et K4 réglées) |
| Erreurs | provisoires | Messages du dossier : `400` « La requête est mal formée. », `403` « Action non autorisée. » (séance d'un autre enseignant), `404` `COURS_INTROUVABLE` « Cours introuvable. », `404` `SEANCE_INTROUVABLE` « Cette séance n'existe pas ou a été supprimée. », `409` `SEANCE_NON_TERMINEE` « Cette séance n'est pas encore terminée. », `500` « Les résultats n'ont pas pu être chargés, réessayez. » (K8 réglée) |
| `GET /api/cours/{idCours}` | pas d'`archive` | **`archive`** (booléen) livré : l'étiquette « Cours archivé » (D15) est possible |
| Détail des réponses d'un participant | question K5 | Toujours **absent** : le back ne donne que les points par question (K5 reste ouverte) |

Hors périmètre : correction des réponses libres, écran E11 (**UC16**) ; export CSV (**UC18**) ; tout ce qui modifie un
résultat. E10 porte les éléments 4 et 5 (boutons) **désactivés**, « emplacement prévu seulement » comme E3 l'a fait pour
ses éléments 5 à 18 (D6).

Calendrier (cahier des charges §2.4) : sprint 2 du 26/11 au 10/12/2026, sprint 3 du 10/12/2026 au 06/01/2027. Priorité
de l'UC17 : **MUST** pour l'historique des séances, **SHOULD** pour le détail par question et par étudiant.

## 1. État de départ

- **Front** (`origin/develop`, `e3993ca`) :
  - E2 (UC2) : `TableauCours` a déjà le lien « Résultats » vers `/cours/:idCours/resultats`.
  - `app/main.tsx` : cette route affiche `PageAVenir titre="Résultats"`. `features/resultat` : dossiers vides.
  - Socle : `shared/http` (`requete`, `ErreurHttp` avec `code`, CSRF), `shared/config`, `shared/styles`
    (`tokens.css`, Rubik), `shared/ui` (`Icone`, `LogoIut`), `react-router` 7, Vitest + RTL, démos en développement
    (`/demo/editeur`, `/demo/rejoindre`, `/demo/question`).
  - `features/cours` : `GET /api/cours/{idCours}` (`ouvrirCours`) livré, utilisable par l'assemblage pour le titre.
- **Back** (vérifié le 02/12/2026, `origin/develop` `bcc7429`) :
  - `features/resultat` : dossiers vides. **Aucune** route `/api/cours/{idCours}/sessions` ni
    `/api/sessions/{idSession}/resultats`. Priorité « S » dans son `docs/API.md`.
  - Schéma prêt : `session_quiz`, `participant` (`identite_verifiee`, identité en quiz noté seulement), `reponse`
    (`points_calcules`, `points_finaux`, `statut_correction`), `correction`.
  - Règles du back (`docs/DESIGN.md` §8) : par question, taux de réussite, répartition des réponses, temps moyen ; par
    participant, rang, pseudonyme (ou identité en quiz noté, visible du seul enseignant propriétaire), score, détail
    des réponses, marque « identité non vérifiée » ; un quiz noté qui a encore des réponses `A_EXAMINER` ne doit pas
    servir à l'évaluation, « les résultats l'indiquent ».
  - `GET /api/cours/{idCours}` ouvre un cours archivé (signalé par `archive`).
- **Maquette** : E10 (figure 38) dans `docs/maquettes/E10.png`.

## 2. Décisions prises

| # | Décision |
|---|---|
| D1 | **Route** `/cours/:idCours/resultats` (proposition de `docs/ARCHITECTURE.md` §4), en `lazy` comme E3 et E5. Une séance précise s'ouvre par `?seance={idSession}` (lien direct) ; sinon la plus récente. L'URL ne porte jamais d'identité d'étudiant. |
| D2 | **Frontière des features** (CLAUDE.md, règle 1) : `app/RouteResultats.tsx` lit le titre du cours par `cours/api` et le donne à l'écran de `resultat` par prop (`titreCours`, `archive`). `resultat` n'importe rien de `cours`. |
| D3 | **Liste des séances** : `GET /api/cours/{idCours}/sessions` (séances terminées, de la plus récente à la plus ancienne, cours archivé accepté) ; le front retrie par date décroissante par prudence. Sélecteur de séance (élément 1) : « Séance du 6 oct. » ; la séance sélectionnée est relue par `GET /api/sessions/{idSession}/resultats`. |
| D4 | **Filtres** (élément 1) : « Noté » (toutes, notées, non notées) et « Date » (jours qui ont une séance, plus « toutes les dates ») sont appliqués **côté front** à la liste lue (quelques dizaines d'éléments) ; paramètres de filtre au back : K2. « Étudiant » : question Q1 ; valeur provisoire = champ de recherche qui filtre les lignes du **tableau des participants** de la séance affichée (pseudonyme, et identité en quiz noté), sans appel réseau. |
| D5 | **Détail d'une séance** : chargé au choix, annulable (`AbortController`) quand l'enseignant change vite de séance ; pas de cache (un score peut changer avec l'UC16) ; une réponse d'une séance périmée est ignorée. Aucune modification (lecture seule, cahier §4.3). Pas de temps réel : l'historique est REST seul. |
| D6 | **Éléments 4 et 5** : « Réponses libres à corriger » (avec le nombre) visible seulement si `nbReponsesAExaminer > 0`, « Exporter en CSV » toujours visible ; **tous deux désactivés** avec l'infobulle « À venir (UC16) » et « À venir (UC18) » (précédent : « Nouvelle version » de E2, « À venir (UC6) »). Ils s'activeront avec les UC16 et UC18, sans changer le reste de l'écran. |
| D7 | **Cartes de synthèse** (maquette) : seulement les valeurs données par le back dans `synthese` (moyennes simples, nulles quand il n'y a rien à moyenner). Une carte sans valeur est **masquée** : le front n'invente aucune règle de calcul (CLAUDE.md), ni moyenne ni pondération. La carte « Participants » vient de `nbParticipants`. |
| D8 | **Par question** (élément 2) : une ligne par question : numéro, énoncé (une ligne, coupé en CSS, texte complet en `title`), type (« QCM », « Libre », « Relier »), barre segmentée de la répartition, taux de réussite, temps moyen. Segments (clés du back) : QCM `A`, `B`… (couleurs A à D de la charte, lettre écrite) ; libre `ACCEPTEES` (vert d'eau), `A_EXAMINER` (ambre), `REFUSEES` (lavande) ; relier `TOUTES` (vert d'eau), `PARTIEL` (ambre), `AUCUNE` (lavande). Le libellé écrit est celui du back. **Jamais la couleur seule** : la légende écrit chaque segment avec son nombre, et la ligne a un texte pour lecteur d'écran (« 14 acceptées, 6 à examiner, 2 refusées »). |
| D9 | **Par participant** (élément 3) : tableau `rang`, `identité` (colonne présente **seulement** pour un quiz noté), `pseudo`, un score par question, `total`. Participant à identité non vérifiée (`estNote` et `identiteVerifiee` faux) : étiquette **icône + texte** « identité non vérifiée » (jamais la couleur seule) ; jamais en quiz non noté, où le back met `identiteVerifiee` à faux pour tous. Détail des réponses : bouton « Détail » par ligne qui déplie la ligne (question, réponse donnée, points, statut : acceptée par un motif, validée, refusée, à examiner) ; tant que le back n'a pas fixé la forme (K5), la ligne n'affiche que les points par question. |
| D10 | **Quiz noté à corriger** : si `estNote` et `nbReponsesAExaminer > 0`, un bandeau en tête de séance dit que le quiz n'est pas utilisable pour l'évaluation tant que des réponses restent à examiner (règle du back, `DESIGN.md` §5). Texte provisoire (U1). |
| D11 | **Confidentialité** (CLAUDE.md, règle 6) : l'identité n'est lue que si `estNote` ; dans le DOM seulement ; aucun `console.log` de donnée d'étudiant, ni dans l'URL, ni dans un `title` de page. Les logs d'erreur ne portent que `request_id` et le code. |
| D12 | **États** (DESIGN, « États communs ») : chargement, erreur (message du dossier choisi par code, `request_id` pour un incident, « Réessayer »), vide (« Aucune séance terminée pour ce cours. », provisoire), filtres sans résultat (« Aucune séance ne correspond aux filtres. », provisoire). `401` : redirection `/connexion?retour=…`. |
| D13 | **Tableau de 300 lignes sur 20 questions** : défilement horizontal dans la carte, en-têtes et colonnes « rang » et « pseudo » collantes (`position: sticky`), sans virtualisation ni bibliothèque. Nombres formatés à la française (`1 000`, espace insécable), pourcentages entiers, temps en secondes. |
| D14 | **Accessibilité** : `<caption>` masquée visuellement sur chaque tableau, `scope` des en-têtes, filtres avec `<label>`, zone `aria-live="polite"` qui annonce « Résultats de la séance du … » au changement de séance, focus renvoyé au titre de la séance après un choix. |
| D15 | **Cours archivé** : E10 s'ouvre quand même (l'historique est conservé, cahier §3.4.2.3) ; une étiquette « Cours archivé » rappelle l'état (`archive` de `GET /api/cours/{idCours}`). Le titre et l'état du cours sont facultatifs : si cette lecture échoue, l'écran s'ouvre avec le seul titre « Résultats ». |
| D16 | **Développement sans back** : `/demo/resultats` (développement seulement) avec une fausse API : séance notée avec une identité non vérifiée et des réponses à examiner, séance non notée, 300 participants, cours sans séance, panne réseau, `404`. |
| D17 | **Libellés absents de la spec** (en-têtes de cartes repris de la maquette, textes d'états, du bandeau D10, des infobulles D6, étiquettes des segments) : provisoires, regroupés dans `resultat/presentation/libellesResultats.ts`, à valider (U1). |

## 3. Contrats des routes

Formes du `docs/API.md` du back (branche `release`, 08/12/2026), lues et vérifiées dans `resultat/api`
(`convertirResultat.ts`), seul endroit à changer si le back les modifie. Une réponse mal formée est une erreur.

| Route | Statut | Requête | Réponse utilisée par le front |
|---|---|---|---|
| `GET /api/cours/{idCours}/sessions` | **Livrée** (UC17) | cookie de session | `[{idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants}]` ; `dateCloture` : ISO 8601 avec décalage |
| `GET /api/sessions/{idSession}/resultats` | **Livrée** (UC17) | cookie de session | voir ci-dessous |
| `GET /api/cours/{idCours}` | **Livrée** (UC2) | — | `{titre, archive, …}` : seuls `titre` et `archive` sont utilisés (facultatifs pour E10) |

Corps de `…/resultats` :

```json
{
  "idSession": 31, "titreQuiz": "Quiz 1", "dateCloture": "2026-10-06T10:15:00+02:00", "estNote": true,
  "nbQuestions": 3, "nbParticipants": 32, "nbReponsesAExaminer": 12,
  "synthese": { "reussiteMoyenne": 0.53, "scoreMoyen": 3214, "tempsMoyenMs": 31000 },
  "questions": [
    { "idQuestion": 12, "position": 1, "enonce": "Quel port pour HTTP ?", "type": "QCM", "tauxReussite": 0.66,
      "tempsMoyenMs": 14000, "repartition": [ { "cle": "A", "libelle": "80", "nombre": 21 } ] }
  ],
  "participants": [
    { "rang": 1, "idParticipant": 304, "pseudonyme": "Capybara", "identite": "Camille Roux (croux)",
      "identiteVerifiee": true, "points": [ { "idQuestion": 12, "points": 1000 } ], "total": 4820 }
  ]
}
```

`type` : `QCM`, `REPONSE_LIBRE` ou `POINTS_A_RELIER`. `repartition` : `A`, `B`… pour un QCM ; `ACCEPTEES`, `A_EXAMINER`,
`REFUSEES` pour une réponse libre ; `TOUTES`, `PARTIEL`, `AUCUNE` pour des points à relier. `identite` : absent hors
quiz noté. `tauxReussite` : entre 0 et 1, nul sans participant. `points` : une entrée par question, dans l'ordre de
`questions`, 0 sans réponse. `participants` : du premier au dernier. Le détail des réponses n'existe pas (K5).

Erreurs : `{error, request_id, champs?, code?}` (`ErreurHttp`).

## 4. Tableau des erreurs

Messages du dossier de conception intégré (§4.13.1, « Cas d'erreur »), choisis par `code` puis par statut, jamais par le
`error` du back pour un code connu.

| Code | Statut | Message | Affichage | Action |
|---|---|---|---|---|
| — | 401 | Aucun (redirection) | — | `/connexion?retour=/cours/{idCours}/resultats` |
| — | 400 | « La requête est mal formée. » | Écran (liste) ou zone de détail | « Réessayer » |
| — | 403 | « Action non autorisée. » (séance d'un autre enseignant) | Écran ou zone de détail | — |
| `COURS_INTROUVABLE` | 404 | « Cours introuvable. » | Écran | « Retour à mes cours » |
| `SEANCE_INTROUVABLE` | 404 | « Cette séance n'existe pas ou a été supprimée. » | Zone de détail | La séance est retirée de la liste, la suivante est sélectionnée |
| `SEANCE_NON_TERMINEE` | 409 | « Cette séance n'est pas encore terminée. » | Zone de détail | « Réessayer » |
| `ERREUR_SERVEUR` | 500 | « Les résultats n'ont pas pu être chargés, réessayez. » | Écran ou zone de détail | « Réessayer » |
| autre statut ou code inconnu | — | `error` du back, sinon le texte du 500 | Écran ou zone de détail | « Réessayer » |
| réseau | — | « Les résultats n'ont pas pu être chargés, réessayez. » (provisoire pour une panne réseau) | Écran ou zone de détail | « Réessayer » |

Une erreur de la **liste** remplace l'écran ; une erreur du **détail** laisse la liste et les filtres utilisables.

## 5. Domaine `resultat`

- **Types** : `SeanceResumee {idSession, dateCloture, idQuiz, titreQuiz, estNote, nbParticipants}`,
  `ResultatsSeance {…, synthese?, questions, participants}`, `QuestionResultat {idQuestion, position, enonce, type,
  tauxReussite, tempsMoyenMs, repartition}`, `SegmentRepartition {cle, libelle, nombre}`, `ParticipantResultat {rang,
  pseudonyme, identite?, identiteVerifiee, points, total}`.
- **Fonctions pures** : `trierSeances`, `joursDesSeances`, `filtrerSeances({note, jour})`, `filtrerParticipants(
  texte)`, `utilisablePourEvaluation(resultats)` (D10), `segmentsAffiches(question)` (largeurs en pourcentage, un
  segment vide est omis, somme = 100), `formaterTaux`, `formaterTemps`, `formaterScore`, `formaterDateSeance`.
- **Erreurs** : `erreursResultat.ts` (§4), `(statut, code) → {message, affichage, action}`.

## 6. États

```text
E10 ouvert ──401──▶ redirection E1
E10 ouvert ──GET sessions──▶ LISTE_PRETE (vide : « Aucune séance… »)
E10 ouvert ──GET sessions en échec──▶ ERREUR_LISTE (« Réessayer »)
LISTE_PRETE ──séance choisie (ou ?seance=, ou la plus récente)──▶ DETAIL_CHARGEMENT
DETAIL_CHARGEMENT ──GET resultats──▶ DETAIL_PRET ; ──échec──▶ DETAIL_ERREUR (« Réessayer ») ; ──404──▶ séance retirée
DETAIL_* ──autre séance choisie──▶ DETAIL_CHARGEMENT (requête précédente annulée, réponse tardive ignorée)
LISTE_PRETE ──filtres changés──▶ liste filtrée ; la séance choisie reste affichée si elle est encore listée,
                                 sinon la première de la liste filtrée ; liste filtrée vide : « Aucune séance ne correspond… »
```

## 7. Étapes (un bloc = une session de travail)

- [x] **B0 Préparation** : fiche UC17 (`docs/uc/UC17-consulter-resultats-seance.md`), maquette E10
  (`docs/maquettes/E10.png`), ce plan.
- [x] **B1 Domaine** : `resultat/domain` (`resultat.ts` : types, tri, filtres, segments, règles ; `formats.ts` ;
  `erreursResultat.ts`). Tests.
- [x] **B2 API** : `resultat/api` (`resultatApi.ts`, `convertirResultat.ts`). Tests de lecture vérifiée (corps mal
  formé, identité ignorée hors quiz noté, valeurs nulles, 300 participants).
- [x] **B3 Application** : `useResultatsCours` (liste, filtres, séance choisie, détail annulable, séance purgée, D5).
- [x] **B4 Présentation** : `EcranResultats`, `EnteteResultats`, `CartesSynthese`, `TableauQuestions`,
  `BarreRepartition`, `TableauParticipants`, `ActionsSeance`, `resultats.css`, `libellesResultats.ts` ; trois icônes
  ajoutées à `shared/ui/Icone` (crayon, télécharger, drapeau).
- [x] **B5 Assemblage et démo** : route `/cours/:idCours/resultats` (`RouteResultats`, `lazy`, titre et état du cours par
  `cours/api`), `/demo/resultats`.
- [x] **B6 Tests** : domaine et lecture (B1, B2), hook (B3), écran (états, filtres, séance notée avec identité non
  vérifiée, bandeau D10, boutons désactivés, 300 participants, annulation d'une requête périmée, `401`), route.
- [x] **B7 Documentation** : `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN.md` (E10), `TODO.md`.

## 8. Questions ouvertes

### Au back (équipe back)

| # | Question | Valeur provisoire du front |
|---|---|---|
| K1 | ~~La feature `resultat` est vide~~ **Réglé le 08/12/2026** : les deux routes sont livrées, formes au §3 | — |
| K2 | ~~Seulement les séances terminées ? triées ? `estNote` et `dateCloture` ? cours archivé ?~~ **Réglé** (terminées, plus récente d'abord, archivé accepté). Reste : des paramètres de filtre (`du`, `au`, `note`, `etudiant`) : le back dit que **le front filtre** | Tri et filtres côté front |
| K3 | ~~Cartes de synthèse~~ **Réglé** : `synthese`, moyennes simples, nulle sans valeur | Carte masquée (D7) |
| K4 | ~~`repartition` et `tauxReussite`~~ **Réglé** : clés au §3, taux défini par le dossier | — |
| K5 | Détail des réponses d'un participant : le back ne donne que les points par question. Route à part (`GET …/participants/{id}`) ? contenu lisible de la réponse, points calculés et finaux, statut de correction | Points par question seulement (D9) |
| K6 | ~~Forme de l'identité~~ **Réglé** : « Prénom Nom (identifiant) », quiz noté seulement | Chaîne affichée telle quelle |
| K7 | ~~Filtre « étudiant » côté back~~ Sans objet : le back ne filtre pas | Filtre des lignes du tableau (D4) |
| K8 | ~~Séance non terminée ou d'un autre enseignant~~ **Réglé** : `409` `SEANCE_NON_TERMINEE`, `403` | — |

### À l'équipe

| # | Question | Valeur provisoire |
|---|---|---|
| Q1 | Que filtre « Étudiant… » (E10-1) : les **séances** où l'étudiant a participé, ou les **lignes** du tableau de la séance affichée ? Le cahier dit « historique des séances (par cours, par date, par étudiant) » | Lignes du tableau (D4) |
| Q2 | Boutons « Réponses libres à corriger » et « Exporter en CSV » : visibles et désactivés en attendant les UC16 et UC18, ou absents ? | Visibles, désactivés (D6) |
| Q3 | Conservation d'une séance notée : **24 mois** dans le cahier (§4.4), **12 mois** dans `docs/DATABASE.md` du back (§5) : à aligner (hors UC17) | 12 mois, comme le back (QUIZZARD-79) |
| Q4 | Filtre « Date » (E10-1) : liste des jours qui ont une séance, ou sélecteur de date et de plage ? | Liste des jours (D4) |

### Libellés à faire valider (D17)

| # | Question | Valeur provisoire |
|---|---|---|
| U1 | Textes absents de la spec : états (chargement, vide, filtres sans résultat), bandeau « non utilisable pour l'évaluation », infobulles des boutons désactivés, libellés des filtres, titres des tableaux | `libellesResultats.ts` |
