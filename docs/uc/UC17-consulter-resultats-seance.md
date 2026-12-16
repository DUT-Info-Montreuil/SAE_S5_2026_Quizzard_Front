# Cas d'utilisation : Consulter les résultats d'une séance (UC17)

> **Il n'existe pas de fiche détaillée de l'UC17.** Le dossier de conception V1.2 ne décrit que les UC2, UC3, UC7, UC8
> et UC9. Ce document est donc rédigé à partir du **cahier des charges V1.1** : §3.4.2 (fiche UC17), §5.2.8 (écran
> E10), §5.2.2 (élément 7 de E2), §2.3 (priorités), §4.3 et §4.4 (intégrité et données personnelles), figure 22
> (traitements) et maquette de la figure 38 (`docs/maquettes/E10.png`). Les textes entre guillemets et les tableaux
> d'écrans sont repris mot pour mot ; la définition en « En tant que… » est une reformulation du cahier, pas une
> citation.
>
> **Conséquence** : aucun message d'erreur n'est imposé par une fiche. Tous ceux de l'UC17 sont **provisoires**
> (voir le plan, §4 et la question U1). Ne pas les présenter comme validés.
>
> **Côté front**, la référence des routes est le `docs/API.md` du back (branche `develop`, §3.7). Ces routes y sont la
> **cible** : la feature `resultat` du back est vide (dossiers `.gitkeep`) au 2 décembre 2026.

## Définition

En tant qu'enseignant,
Je souhaite consulter, pour un de mes cours, l'historique de ses séances terminées et les résultats détaillés de la
séance de mon choix, par question et par participant,
Afin d'analyser ce que mes étudiants ont réussi et, pour un quiz noté, de disposer de la preuve de leur note.

**Acteur** : Enseignant.

**Écran** : E10 « Résultats de la séance », ouvert depuis E2 « Mes cours » (élément 7, bouton « Résultats » : « Ouvre
E10 sur les séances du cours (UC17) »).

**Priorité** : **MUST** pour l'historique des séances (cahier §2.3 : « Historique des quiz réalisés conservé » et
« Consultation de l'historique des séances (par cours, par date, par étudiant), y compris pour un cours ou un quiz
archivé ») ; **SHOULD** pour le détail par question et par étudiant (« Consultation des résultats (par question et
par étudiant) »).

**Relations** (dossier de conception, §2) : « UC16 et UC18 étendent UC17 (ils sont lancés depuis l'écran des
résultats) » ; UC20 « n'atteint jamais l'historique consulté par UC17 ». La correction des réponses libres (UC16, E11)
et l'export CSV (UC18) ne font pas partie de l'UC17 : E10 en porte seulement les boutons (éléments 4 et 5).

## Informations nécessaires

Séance terminée choisie dans l'historique des séances d'un cours (filtres : date, quiz noté ou non, étudiant).

## Traitements et calculs (figure 22)

| Acteur | Étape | Écran |
|---|---|---|
| Enseignant | Ouvrir l'historique des séances du cours | E10 |
| Application | Lister les séances terminées (même si le cours ou le quiz est archivé) | |
| Enseignant | Filtrer et choisir une séance : date, noté ou non, étudiant | E10 |
| Application | Calculer par question : taux de réussite, répartition, temps moyen | |
| Application | Calculer par participant : score, détail, identité LDAP (quiz noté) ou pseudonyme | |
| Enseignant | Consulter les résultats par question et par participant | E10 |

Encadré en pointillés de la figure : « Historique en lecture seule : seules les corrections UC16 modifient un score ».

## Résultats attendus

Résultats consultables par question et par participant (E10), y compris lorsque le cours ou le quiz a été archivé.
Pour un quiz noté, l'historique sert de preuve de la note : date de la séance, questions posées, réponses, points,
corrections manuelles et participants à identité non vérifiée.

## Règles de contrôle interne

Seul l'enseignant propriétaire accède aux résultats. L'historique d'une séance terminée est en lecture seule : seule la
correction des réponses libres (UC16), journalisée, peut faire évoluer un score. Il est conservé pendant la durée
prévue au §4.4, même si le cours ou le quiz est ensuite archivé ou ses fichiers supprimés (UC20).

## Volumes impliqués

Une séance par cours et par séance de cours ; jusqu'à 300 participants et une vingtaine de questions.

## Interface avec d'autres systèmes

Aucune.

## Écran E10 – Résultats de la séance (cahier des charges §5.2.8, figure 38)

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Séances du cours | Historique : date, quiz, noté ou non, nombre de participants ; filtres par date, mode noté et étudiant | Sélectionner une séance affiche son détail ; historique en lecture seule, conservé même si le cours ou le quiz est archivé (UC17, UC20) |
| 2 | Résultats par question | Tableau : taux de réussite, répartition des réponses, temps moyen | Lecture seule |
| 3 | Résultats par participant | Tableau : rang, pseudonyme ou identité (quiz noté), score, détail des réponses | Participants à identité non vérifiée signalés |
| 4 | Réponses libres à corriger | Bouton avec le nombre de réponses à examiner | Ouvre E11 (UC16) |
| 5 | Exporter en CSV | Bouton | Télécharge les résultats de la séance sélectionnée (UC18) |

Dans la maquette : barre d'en-tête « Résultats · CM 1 Programmation avancée » avec trois filtres (« Noté ▾ »,
« Étudiant… », « Date ▾ ») et le sélecteur de séance (« Séance du 6 oct. ») ; titre « Séance du 6 octobre » et
sous-titre « 3 questions · 32 participants · quiz noté » ; quatre cartes (« Réussite moyenne 53 % », « Participants
32 », « Score moyen 3 214 », « Temps moyen par réponse 31 s ») ; une ligne par question (numéro, énoncé, type —
« QCM », « Libre · acceptées, à examiner, refusées », « Relier · toutes les paires, partiel, aucune » —, barre
segmentée, taux de réussite, temps moyen) ; tableau des participants (« Rang », « Identité », « Pseudo », un
score par question « Q1 », « Q2 », « Q3 », « Total ») avec la marque « identité non vérifiée » sur la ligne
concernée ; boutons « 12 réponses libres à corriger » et « Exporter en CSV ». Les cartes de synthèse n'ont pas
d'élément numéroté dans le tableau du cahier.

## Exigences transverses qui s'appliquent

- **Confidentialité** (cahier §4.3) : seul l'enseignant propriétaire accède aux résultats ; l'identité d'un étudiant
  (quiz noté) n'apparaît que sur E10 et dans l'export, jamais à l'écran projeté ; pseudonyme sinon.
- **Intégrité de l'historique** (cahier §4.3) : une séance terminée est en lecture seule ; E10 n'offre aucune
  modification.
- **Conservation** (cahier §4.4) : quiz non notés 3 mois, quiz notés 24 mois, durées proposées à valider avec le
  délégué à la protection des données ; une séance reste consultable jusque-là, même si le cours est archivé.
- **Interface** (cahier §5.3 et §4.7) : ordinateur de l'enseignant ; contrastes suffisants ; information jamais portée
  par la couleur seule.

## Services API (côté front : `docs/API.md` du back, cible)

| Route | Rôle |
|---|---|
| `GET /api/cours/{idCours}/sessions` | Séances du cours : date, quiz, nombre de participants |
| `GET /api/sessions/{idSession}/resultats` | Résultats par question et par participant (E10) |
| `GET /api/cours/{idCours}` | Titre du cours (livrée avec l'UC2 ; ouvre aussi un cours archivé, signalé par `archive`) |

`GET …/questions/{idQuestion}/reponses-libres`, `PUT …/corrections`, `POST …/motifs`, `POST …/recalcul` (UC16) et
`GET …/export.csv` (UC18) ne sont pas utilisées par l'UC17. Aucune route de lecture n'a de corps de réponse défini ;
les formes proposées par le front sont dans le plan, §3.

## Cas d'erreur

Le cahier des charges et le dossier ne contiennent **aucun tableau de cas d'erreur** pour l'UC17. Codes déjà connus du
back : `COURS_INTROUVABLE` (404) et `SEANCE_INTROUVABLE` (404, « Cette séance n'existe pas ou a été supprimée. »).
Les autres cas (séance non terminée, séance d'un autre enseignant) sont des questions au back (plan K8).

## Points à valider avec le client

Le cahier des charges ne contient aucun point à clarifier propre à l'UC17. Les points ouverts sont ceux du plan
(`docs/plans/UC17-consulter-resultats-seance.md`, §7) : sens du filtre « étudiant », forme des routes du back, détail
des réponses d'un participant, cartes de synthèse.
