# Cas d'utilisation : Intégrer le classement au cours (UC11)

> **Mise à jour du 08/12/2026.** Le dossier de conception intégré (`Cahier des charges + dossier de conception.pdf`, §4.14,
> 5.1.14 et 5.2.14) contient désormais l'UC11 et fait foi ; cette fiche reste la version détaillée. Écarts à connaître :
> le corps invalide répond « Certaines valeurs sont invalides. » (et « La requête est mal formée. » pour un JSON
> illisible), et non le message de l'UC3 ; la requête porte un `repereTexte` (300 caractères au plus) ; le back a livré
> `POST …/versions/{idVersion}/pages` et `GET /api/sessions/{idSession}/classement` (champs `nombreParticipants`,
> `scoreTotal`, `position`). Voir `docs/plans/UC11-integrer-classement-cours.md` (« Mise à jour du 08/12/2026 »).

> Fiche rédigée sur le modèle de l'UC8 (dossier de conception, parties 4.3, 5.1.3 et 5.2.3) : définition, cas
> d'erreur, trois diagrammes, services API, services fonctionnels, écrans, points à valider.
>
> **Le dossier de conception V1.2 ne contient pas de fiche pour l'UC11** (il décrit les UC2, UC3, UC7, UC8 et UC9).
> Cette fiche est donc une **proposition**, construite à partir de trois sources :
>
> - le **cahier des charges V1.1** : §3.3.2 (fiche UC11), §5.2.4 (écran E4), §5.2.6 (écran E6), §2.3 (priorités),
>   figure 18 ; les tableaux d'écrans et l'annexe sont repris mot pour mot ;
> - le **`docs/API.md` du back** (branche `develop`, §3.2 et §3.6) et le **schéma Flyway** (`page_inseree`,
>   `classement`) ;
> - le **code réel de l'UC3** (`InsererPageQuizUseCase`, `PageQuizController`, `PageInsereeRepository`, `Cours`,
>   `VersionCours`) : l'UC11 insère une page de la même manière, donc les noms, les exceptions et les messages
>   d'erreur de l'UC3 sont repris tels quels.
>
> Ce qui n'existe ni dans l'UC3 ni dans le cahier est marqué **(nouveau)** ou **(proposé)** : classes à créer, code
> `CLASSEMENT_INTROUVABLE`, forme de la réponse, tout l'affichage en séance (E6). La feature `classement` du back est
> vide au 2 décembre 2026 : ce qui la concerne est la **cible**, à confirmer avec l'équipe back.

## Définition

En tant qu'enseignant,
Je souhaite intégrer un classement à mon cours, à l'emplacement de mon choix et de la même manière qu'une page de quiz,
Afin d'afficher le classement des étudiants, avec son podium animé, à ce moment précis de ma présentation.

**Objets métier :** Cours, VersionCours, Classement (créé par l'UC10), PageInseree (PageClassement).

Le cas utilise aussi des structures techniques, visibles dans le diagramme de classes : les données reçues
(InsererPageClassementRequete, InsererPageClassementDto), le résultat du cas d'usage (PageClassementInseree), les
informations lues sur le classement (InfosClassement) et la réponse envoyée au navigateur (PageClassementResponse).
L'enseignant est lu dans la session, jamais dans la requête.

**Écrans :** E3 « Éditeur cours + quiz » (choix de l'emplacement et du classement, point d'entrée retenu par l'équipe
le 2 décembre 2026) et E6 « Classement » (écran projeté, affichage de la page pendant la séance). Le cahier prévoit
aussi l'élément 6 « Intégrer au cours » de E4 comme point de départ : l'UC11 ne l'implémente pas, E4 relève de l'UC10.

**Hors périmètre :** créer, renommer ou supprimer un classement (UC10, E4), consultation du classement par les
étudiants (UC12), retrait et déplacement d'une page de classement (déjà couverts par les routes `DELETE` et `PATCH
/api/pages/{idPage}` de l'UC3, qui valent pour tous les types de page), réapplication des pages à une nouvelle
version du PDF (UC6), résultats d'une séance (UC17).

**Priorité :** SHOULD (cahier §2.3 : « Intégration du classement au cours » et « Animation du podium »). L'UC11 inclut
l'UC10 : une page de classement affiche un classement existant (dossier §2, « Relations entre cas »).

Une page de classement est une page insérée dans une version du cours, comme une page de quiz, mais elle porte un
classement à la place d'une question (la table `page_inseree` impose exactement l'un des deux : `id_question` ou
`id_classement`). Elle est placée par un emplacement : la page du PDF après laquelle elle s'insère (`numeroPage`,
0 = avant la première) et son rang parmi les pages déjà insérées au même endroit (`ordre`, 0 = juste après la page du
PDF) ; les pages de rang supérieur ou égal au même endroit sont décalées de 1. L'enseignant choisit un classement
parmi les siens : un classement d'un autre enseignant répond comme un classement inexistant. Le même classement peut
être intégré plusieurs fois dans un cours (par exemple après chaque quiz) : aucune contrainte ne l'interdit (point à
valider 3). Un cours archivé ou une version qui n'est plus la dernière refuse l'insertion.

Pendant la séance, la page affiche le classement courant : pseudonymes et scores seulement, jamais une identité. Le
podium des trois premiers s'anime à chaque changement de rang (moins d'une seconde) ; chaque ligne porte son
évolution (places gagnées ou perdues) en symbole et en nombre, pas seulement en couleur. Le classement est mis à jour
dans les 2 secondes qui suivent la clôture d'une question. L'insertion et l'affichage ne mettent aucune donnée
personnelle dans les logs ni dans les messages d'erreur.

## Cas d'erreur

### Insertion de la page (POST)

| Cas | Exception levée (couche) | HTTP | Code | Message affiché |
|---|---|---|---|---|
| Session absente ou expirée | Filtre Spring Security (infrastructure) | 401 | — | Retour à l'écran de connexion. |
| Rôle autre qu'enseignant | Filtre Spring Security (infrastructure) | 403 | — | « Action non autorisée. » |
| Corps incomplet ou mal formé (page, rang ou classement absents, page ou rang négatifs) | Validation du controller (@NotNull, @PositiveOrZero) : MethodArgumentNotValidException (Spring) | 400 | `REQUETE_INVALIDE` | « Requête invalide, rechargez l'éditeur. » |
| Cours inexistant ou d'un autre enseignant | CoursIntrouvableException (domaine), levée par le cas d'usage | 404 | `COURS_INTROUVABLE` | « Cours introuvable. » |
| Cours archivé | CoursArchiveException (domaine), levée par Cours | 409 | `COURS_ARCHIVE` | « Ce cours est archivé : il n'est plus modifiable. » |
| Version qui n'est plus la dernière | VersionPerimeeException (domaine), levée par Cours | 409 | `VERSION_PERIMEE` | « Une nouvelle version du cours a été importée : rechargez l'éditeur. » |
| Emplacement hors du cours | EmplacementInvalideException (domaine), levée par VersionCours | 422 | `EMPLACEMENT_INVALIDE` | « Emplacement invalide : rechargez l'éditeur. » |
| Classement inexistant ou d'un autre enseignant | ClassementIntrouvableException (domaine, **nouvelle**), levée par le cas d'usage | 404 | `CLASSEMENT_INTROUVABLE` (**proposé**) | « Classement introuvable. » (**proposé**) |
| Erreur de base de données | Erreur d'accès aux données (Spring) | 500 | `ERREUR_SERVEUR` | « L'insertion a échoué, réessayez. » Rien n'est créé. |

> Les huit premières lignes reprennent le tableau de l'UC3 (dossier, partie 4.2) : mêmes exceptions, mêmes codes,
> mêmes messages. Seule la ligne « Classement inexistant » est nouvelle : elle remplace « Quiz inexistant » et
> « Quiz en cours de séance » (`QUIZ_INTROUVABLE`, `QUIZ_EN_SEANCE`), qui n'ont pas de sens pour un classement. Pour
> 401, « Retour à l'écran de connexion. » décrit un comportement, pas un message. Dans la dernière ligne, « Rien n'est
> créé. » est une précision sur le comportement, pas une partie du message.

Un gestionnaire global, GestionnaireErreurs (shared), traduit chaque exception en code HTTP et en corps au format
commun (`error`, `request_id`, `champs`). Un cours ou un classement d'un autre enseignant reçoit la même réponse 404
qu'un cours ou un classement inexistant, pour ne pas révéler son existence.

### Lecture du classement en séance (E6) (cible)

| Cas | Exception levée (couche) | HTTP | Code | Message affiché |
|---|---|---|---|---|
| Session absente ou expirée | Filtre Spring Security (infrastructure) | 401 | — | Retour à l'écran de connexion. |
| Séance inexistante ou d'un autre enseignant | SeanceIntrouvableException (domaine), levée par le cas d'usage | 404 | `SEANCE_INTROUVABLE` | « Cette séance n'existe pas ou a été supprimée. » |
| Erreur de base de données | Erreur d'accès aux données (Spring) | 500 | `ERREUR_SERVEUR` | Message générique du back. |

> Le message de `SEANCE_INTROUVABLE` est celui déjà défini par le back. Une séance d'un autre enseignant reçoit la même
> réponse qu'une séance inexistante. Le cas « la séance n'a pas encore de classement » n'est pas une erreur : la route
> répond 200 avec une liste vide (point à valider 6).

## Diagrammes

Le cas d'utilisation est décrit par trois diagrammes : les étapes fonctionnelles, la séquence des appels et, en
complément, les classes du back-end utilisées. L'affichage de la page pendant la séance (E6) a son propre diagramme de
séquence, plus court.

### Diagramme des étapes fonctionnelles du CU

Le diagramme répartit les étapes entre l'enseignant, le navigateur et le serveur. Les contrôles du navigateur évitent
un envoi inutile, ceux du serveur font foi. Côté serveur, chaque contrôle en échec lève une exception nommée, que le
gestionnaire global des erreurs traduit en code HTTP ; toutes les erreurs aboutissent au même affichage dans le
navigateur (flèches pointillées). Les losanges jaunes sont des contrôles de l'application ; les boutons cliqués par
l'enseignant sont en bleu foncé ; côté serveur, chaque étape indique la méthode appelée.

*Figure : Intégrer le classement au cours : étapes fonctionnelles*

```mermaid
flowchart TB
    classDef etape fill:#dbeafe,stroke:#1e40af,color:#0f172a
    classDef decision fill:#fef08a,stroke:#a16207,color:#0f172a
    classDef bouton fill:#1e3a8a,stroke:#1e3a8a,color:#ffffff
    classDef erreur fill:#fed7aa,stroke:#c2410c,color:#0f172a
    classDef fin fill:#bbf7d0,stroke:#15803d,color:#0f172a

    subgraph ENS["Enseignant"]
        direction TB
        E0(["Début"])
        E1["Ouvrir l'éditeur E3 du cours"]
        E2["Cliquer sur « + » à l'emplacement voulu"]
        E3["Choisir un classement dans la liste"]
        E4["Cliquer sur « Insérer »"]
        E5["Créer un classement depuis E4 (UC10)"]
        E6["Recharger l'éditeur"]
        E7["Voir la page de classement dans la liste des pages"]
    end

    subgraph NAV["Navigateur (React)"]
        direction TB
        N1["Ouvrir le dialogue d'insertion"]
        N2["Demander les classements : GET /api/classements"]
        N3{"Aucun classement ?"}
        N4["Afficher « Aucun classement »"]
        N5["Afficher la liste des classements"]
        N6{"Classement choisi ?"}
        N7["Laisser « Insérer » inactif"]
        N8["Envoyer : POST /api/cours/{idCours}/versions/{idVersion}/pages"]
        N9["Afficher l'erreur dans le bandeau de l'éditeur"]
        N10["Remplacer la liste des pages, sélectionner la nouvelle page"]
    end

    subgraph SRV["Serveur (Spring Boot)"]
        direction TB
        S1["ListerClassementsUseCase.executer() (UC10) : 200 OK"]
        S2{"Corps invalide ? (@Valid)"}
        S3["400 MethodArgumentNotValidException"]
        S4["PageClassementController.inserer(…)"]
        S5["InsererPageClassementUseCase.executer(dto)"]
        S6["CoursRepository.trouverPourModification(idCours, idEnseignant)"]
        S7{"Cours inconnu ?"}
        S8["404 CoursIntrouvableException"]
        S9["Cours.versionModifiable(idVersion)"]
        S10{"Cours archivé ou version périmée ?"}
        S11["409 CoursArchiveException ou VersionPerimeeException"]
        S12["PageInsereeRepository.compterAuMemeEndroit(idVersion, numeroPage)"]
        S13["VersionCours.verifierEmplacement(numeroPage, ordre, nb)"]
        S14{"Emplacement hors du cours ?"}
        S15["422 EmplacementInvalideException"]
        S16["InformationsClassement.trouverDeLEnseignant(idClassement, idEnseignant)"]
        S17{"Classement inconnu ?"}
        S18["404 ClassementIntrouvableException"]
        S19["PageInsereeRepository.decalerOrdres(idVersion, numeroPage, ordre)"]
        S20["PageClassement.creer(idVersion, numeroPage, ordre, idClassement)"]
        S21["PageInsereeRepository.enregistrer(page)"]
        S22["CoursRepository.marquerModifie(idCours, maintenant)"]
        S23["JournalEvenements.evenement(page_classement_inseree, …)"]
        S24["PageInsereeRepository.listerParVersion(idVersion)"]
        S25{"Écritures réussies ?"}
        S26["500 (rollback : rien n'est créé)"]
        S27["PageClassementResponse.de(…) : 201 Created"]
    end

    E0 --> E1 --> E2 --> N1 --> N2 --> S1 --> N3
    N3 -- oui --> N4 --> E5
    N3 -- non --> N5 --> E3 --> N6
    N6 -- non --> N7 --> E3
    N6 -- oui --> E4 --> N8 --> S2
    S2 -- oui --> S3
    S2 -- non --> S4 --> S5 --> S6 --> S7
    S7 -- oui --> S8
    S7 -- non --> S9 --> S10
    S10 -- oui --> S11
    S10 -- non --> S12 --> S13 --> S14
    S14 -- oui --> S15
    S14 -- non --> S16 --> S17
    S17 -- oui --> S18
    S17 -- non --> S19 --> S20 --> S21 --> S22 --> S23 --> S24 --> S25
    S25 -- non --> S26
    S25 -- oui --> S27 --> N10 --> E7

    S3 -.-> N9
    S8 -.-> N9
    S11 -.-> N9
    S15 -.-> N9
    S18 -.-> N9
    S26 -.-> N9
    N9 -. version périmée ou emplacement invalide .-> E6

    class E1,E3,E5,E6,N1,N2,N4,N5,N7,N8,N9,S1,S4,S5,S6,S9,S12,S13,S16,S19,S20,S21,S22,S23,S24,S27 etape
    class N3,N6,S2,S7,S10,S14,S17,S25 decision
    class E2,E4 bouton
    class S3,S8,S11,S15,S18,S26 erreur
    class N10,E7 fin
```

Les étapes S1 à S3 et S6 à S27 se lisent dans l'ordre des appels du cas d'usage. Le classement est contrôlé après
l'emplacement, comme le quiz dans l'UC3, et avant tout décalage : aucune écriture n'a lieu tant qu'un contrôle échoue.
L'étape S1 appartient à l'UC10 (liste des classements de E4) : l'UC11 la réutilise pour remplir le dialogue.

### Diagramme de séquence

Le diagramme de séquence montre l'ordre des appels entre les classes du back-end, de l'enseignant jusqu'à la base de
données. Dans les blocs ALT, la partie verte est le scénario nominal et la partie rouge le cas d'erreur.

*Figure : Intégrer le classement au cours : diagramme de séquence (flèche pleine : appel ; pointillée : retour)*

```mermaid
sequenceDiagram
    actor ENS as Enseignant
    participant NAV as Navigateur (React)
    participant SPR as Spring (MVC)
    participant CTL as PageClassementController
    participant UC as InsererPageClassementUseCase
    participant CR as CoursRepository
    participant DOM as Cours / VersionCours / PageClassement
    participant IC as InformationsClassement
    participant PR as PageInsereeRepository
    participant JRN as JournalEvenements

    ENS->>NAV: clique sur « + », choisit un classement puis « Insérer »
    NAV->>SPR: POST /api/cours/{idCours}/versions/{idVersion}/pages (numeroPage, ordre, idClassement)
    alt Session absente, rôle autre qu'enseignant ou corps invalide
        rect rgb(254, 226, 226)
            SPR-->>NAV: 401 / 403 / 400 REQUETE_INVALIDE
            NAV-->>ENS: message d'erreur
        end
    else Requête valide
        rect rgb(220, 252, 231)
            SPR->>CTL: inserer(idCours, idVersion, requete)
        end
    end
    CTL->>CTL: construire InsererPageClassementDto
    CTL->>UC: executer(dto)
    UC->>CR: trouverPourModification(idCours, idEnseignant)
    CR-->>UC: cours (ligne verrouillée), ou vide
    alt Cours inconnu ou d'un autre enseignant
        rect rgb(254, 226, 226)
            UC-->>NAV: 404 COURS_INTROUVABLE
        end
    else Cours trouvé
        rect rgb(220, 252, 231)
            UC->>DOM: Cours.versionModifiable(idVersion)
        end
    end
    alt Cours archivé ou version périmée
        rect rgb(254, 226, 226)
            DOM-->>NAV: 409 COURS_ARCHIVE / VERSION_PERIMEE
        end
    else Version modifiable
        rect rgb(220, 252, 231)
            UC->>PR: compterAuMemeEndroit(idVersion, numeroPage)
            PR-->>UC: nombre de pages au même endroit
            UC->>DOM: VersionCours.verifierEmplacement(numeroPage, ordre, nombre)
        end
    end
    alt Emplacement hors du cours
        rect rgb(254, 226, 226)
            DOM-->>NAV: 422 EMPLACEMENT_INVALIDE
        end
    else Emplacement valide
        rect rgb(220, 252, 231)
            UC->>IC: trouverDeLEnseignant(idClassement, idEnseignant)
            IC-->>UC: infos du classement (idClassement, nom), ou vide
        end
    end
    alt Classement inconnu ou d'un autre enseignant
        rect rgb(254, 226, 226)
            UC-->>NAV: 404 CLASSEMENT_INTROUVABLE
            NAV-->>ENS: message d'erreur
        end
    else Classement trouvé
        rect rgb(220, 252, 231)
            UC->>PR: decalerOrdres(idVersion, numeroPage, ordre)
            UC->>DOM: PageClassement.creer(idVersion, numeroPage, ordre, idClassement)
            DOM-->>UC: page (non enregistrée)
        end
    end
    alt Écritures réussies
        rect rgb(220, 252, 231)
            UC->>PR: enregistrer(page) avec flush
            PR-->>UC: page (avec identifiant)
            UC->>CR: marquerModifie(idCours, maintenant)
            UC->>JRN: evenement("page_classement_inseree", champs)
            UC->>PR: listerParVersion(idVersion)
            PR-->>UC: pages à jour de la version
            UC-->>CTL: PageClassementInseree
            CTL->>CTL: PageClassementResponse.de(…)
            CTL-->>NAV: 201 Created + PageClassementResponse
            NAV-->>ENS: page de classement dans la liste, sélectionnée
        end
    else Erreur de base de données
        rect rgb(254, 226, 226)
            Note over UC,PR: Rollback : rien n'est créé, les rangs décalés reprennent leur place
            UC-->>NAV: 500 ERREUR_SERVEUR
            NAV-->>ENS: « L'insertion a échoué, réessayez. »
        end
    end
```

Légende : vert = scénario nominal ; rouge = cas d'erreur. Les erreurs sont traduites par GestionnaireErreurs en code
HTTP et en réponse au format commun (`error`, `request_id`, `champs`).

**Transaction et concurrence.** L'insertion est tout ou rien : le décalage des rangs, la page et la date de
modification du cours sont écrits dans une seule transaction. Le cours est verrouillé (`SELECT … FOR UPDATE`) pendant
la transaction : deux insertions simultanées dans le même cours (deux onglets) s'exécutent l'une après l'autre et ne
peuvent pas obtenir le même rang. La contrainte `UNIQUE (id_version, numero_page, ordre)` de `page_inseree` est
déclarée `DEFERRABLE INITIALLY DEFERRED` (migration V2) : le décalage `ordre = ordre + 1` ne se heurte pas à un doublon
temporaire. Le classement n'est pas verrouillé : il peut être renommé pendant l'insertion sans conséquence, la page ne
porte que son identifiant. L'insertion réussie (`page_classement_inseree`) est tracée dans les logs seulement, comme
`page_quiz_inseree` : ce n'est pas une action sensible (le retrait d'une page, lui, l'est).

**Ce que contient la page en base.** Ligne de `page_inseree` avec `id_version`, `numero_page`, `ordre`,
`id_classement` renseigné, `id_question` nul (contrainte `ck_page_inseree_contenu`), `valide` vrai (position
confirmée) et `repere_texte` nul (point à valider 4).

### Affichage de la page de classement en séance (E6) (cible)

Quand la séance arrive sur une page de classement, l'écran projeté E6 lit d'abord le classement par REST, puis le
reçoit à chaque clôture de question par STOMP. Le classement est calculé par le domaine déjà présent dans le back
(`ClassementDeSeance`) : score décroissant, puis somme des temps de réponse la plus faible, puis ordre d'arrivée
(règle à valider avec le client, voir `docs/DESIGN.md` du back) ; l'évolution est le nombre de places gagnées
(positif) ou perdues (négatif) depuis la question précédente, et vaut 0 pour la première question.

*Figure : Affichage du classement en séance : diagramme de séquence*

```mermaid
sequenceDiagram
    actor ENS as Enseignant
    participant NAV as Navigateur (E6)
    participant CTL as ClassementSeanceController
    participant UC as ConsulterClassementSeanceUseCase
    participant SR as SessionQuizRepository
    participant SC as ScoreParticipantRepository
    participant CDS as ClassementDeSeance
    participant DIF as DiffuseurTempsReel

    ENS->>NAV: la séance arrive sur une page de classement
    NAV->>CTL: GET /api/sessions/{idSession}/classement
    CTL->>UC: executer(idSession)
    UC->>SR: trouverPourEnseignant(idSession, idEnseignant)
    alt Séance inconnue ou d'un autre enseignant
        rect rgb(254, 226, 226)
            UC-->>NAV: 404 SEANCE_INTROUVABLE
        end
    else Séance trouvée
        rect rgb(220, 252, 231)
            UC->>SC: scoresDeLaSeance(idSession)
            SC-->>UC: scores des participants
            UC->>CDS: apresQuestion(scores, premiereQuestion)
            CDS-->>UC: rang et évolution de chaque participant
            UC-->>CTL: ClassementAffiche
            CTL-->>NAV: 200 OK + ClassementSeanceResponse
            NAV-->>ENS: podium et suite du classement
        end
    end
    Note over NAV,DIF: Après la clôture de chaque question
    DIF-->>NAV: STOMP /topic/sessions/{codeAcces}/classement (même corps)
    NAV-->>ENS: animation de montée et de descente (moins d'une seconde)
```

Les noms de cette partie (`ClassementSeanceController`, `ConsulterClassementSeanceUseCase`,
`ScoreParticipantRepository`, `ClassementAffiche`, `ClassementSeanceResponse`) sont **proposés** : seuls
`ClassementDeSeance` et `DiffuseurTempsReel` existent dans le back. Le message STOMP n'est envoyé qu'une fois la
transaction de clôture validée, pour ne jamais annoncer un classement qui serait annulé. Il ne contient que des
pseudonymes, des scores, des rangs et des évolutions.

### Autre diagramme : diagramme de classes

Le diagramme de classes montre les classes du back-end utilisées pour intégrer un classement, avec leurs attributs,
leurs méthodes et leurs liens. Le back-end suit une clean architecture en trois couches : domaine, application et
infrastructure. Le code est rangé par fonctionnalité : l'insertion se range dans `features/cours/` (comme l'UC3,
parce que la page appartient au cours), et `shared/` regroupe ce qui sert à plusieurs fonctionnalités (journal des
événements, enseignant connecté, catégories d'erreurs, gestionnaire global des erreurs). Les dépendances vont vers le
domaine : le cas d'usage ne connaît que le domaine et des interfaces, implémentées en infrastructure.

La feature `cours` n'importe jamais l'infrastructure de la feature `classement` : le nom et la propriété du classement
sont lus par l'interface **InformationsClassement**, propre à `cours` (même principe que `InformationsQuiz` dans l'UC8).
Côté front, la feature `cours` ne connaît pas non plus la feature `classement` : la liste des classements lui est
fournie par l'assemblage de l'application (`app/`), sous la forme d'une fonction.

*Figure : Intégrer le classement au cours : diagramme de classes*

```mermaid
classDiagram
    direction LR

    namespace Infrastructure {
        class PageClassementController {
            <<controller REST>>
            -InsererPageClassementUseCase insererPageClassement
            +inserer(idCours, idVersion, requete) ResponseEntity~PageClassementResponse~
        }
        class InsererPageClassementRequete {
            <<record>>
            -Integer numeroPage
            -Integer ordre
            -Long idClassement
        }
        class PageClassementResponse {
            <<record>>
            -Long idPage
            -Long idClassement
            -String nomClassement
            -int numeroPage
            -int ordre
            -List~PageResponse~ pages
            +de(r) PageClassementResponse
        }
        class PageResponse {
            <<record>>
            -Long idPage
            -int numeroPage
            -int ordre
            -String type
            -Long idQuestion
            -Long idQuiz
            -String titreQuiz
        }
        class PostgresPageInsereeRepository
        class PostgresCoursRepository
        class PostgresInformationsClassement
        class PostgresJournalEvenements
        class GestionnaireErreurs {
            <<RestControllerAdvice>>
        }
    }

    namespace Application {
        class InsererPageClassementUseCase {
            -CoursRepository cours
            -PageInsereeRepository pages
            -InformationsClassement classements
            -EnseignantConnecte enseignant
            -JournalEvenements journal
            -Clock horloge
            +executer(dto) PageClassementInseree
        }
        class InsererPageClassementDto {
            <<record>>
            -Long idCours
            -Long idVersion
            -int numeroPage
            -int ordre
            -Long idClassement
        }
        class PageClassementInseree {
            <<record>>
            -PageClassement page
            -InfosClassement classement
            -List~PageInseree~ pages
        }
        class InfosClassement {
            <<record>>
            -Long idClassement
            -String nom
        }
        class CoursRepository {
            <<interface>>
            +trouverPourModification(idCours, idEnseignant) Optional~Cours~
            +marquerModifie(idCours, quand) void
        }
        class PageInsereeRepository {
            <<interface>>
            +compterAuMemeEndroit(idVersion, numeroPage) int
            +decalerOrdres(idVersion, numeroPage, aPartirDe) void
            +enregistrer(page) PageClassement
            +listerParVersion(idVersion) List~PageInseree~
        }
        class InformationsClassement {
            <<interface>>
            +trouverDeLEnseignant(idClassement, idEnseignant) Optional~InfosClassement~
        }
        class EnseignantConnecte {
            <<interface>>
            +idEnseignant() Long
        }
        class JournalEvenements {
            <<interface>>
            +evenement(nom, champs) void
        }
    }

    namespace Domaine {
        class Cours {
            <<agrégat>>
            -Long idCours
            -Long idEnseignant
            -boolean archive
            -VersionCours derniereVersion
            +versionModifiable(idVersion) VersionCours
        }
        class VersionCours {
            -Long idVersion
            -int numero
            -int nbPages
            +verifierEmplacement(numeroPage, ordre, nbAuMemeEndroit) void
        }
        class PageClassement {
            -Long idPage
            -Long idVersion
            -int numeroPage
            -int ordre
            -Long idClassement
            +creer(idVersion, numeroPage, ordre, idClassement) PageClassement
        }
        class PageInseree {
            <<record>>
            -Long idPage
            -int numeroPage
            -int ordre
            -TypePage type
            -Long idQuestion
            -Long idQuiz
            -String titreQuiz
        }
        class TypePage {
            <<enumeration>>
            QUIZ
            CLASSEMENT
        }
        class CoursIntrouvableException
        class CoursArchiveException
        class VersionPerimeeException
        class EmplacementInvalideException
        class ClassementIntrouvableException
    }

    namespace Shared {
        class ExceptionIntrouvable
        class ExceptionConflit
        class ExceptionDonneesInvalides
    }

    PageClassementController ..> InsererPageClassementUseCase : utilise
    PageClassementController ..> InsererPageClassementRequete : reçoit
    PageClassementController ..> PageClassementResponse : crée
    PageClassementResponse o-- PageResponse
    InsererPageClassementUseCase ..> InsererPageClassementDto : reçoit
    InsererPageClassementUseCase ..> PageClassementInseree : crée
    InsererPageClassementUseCase ..> Cours : utilise
    InsererPageClassementUseCase ..> PageClassement : crée
    InsererPageClassementUseCase ..> CoursRepository
    InsererPageClassementUseCase ..> PageInsereeRepository
    InsererPageClassementUseCase ..> InformationsClassement
    InsererPageClassementUseCase ..> EnseignantConnecte
    InsererPageClassementUseCase ..> JournalEvenements
    PageClassementInseree --> InfosClassement
    PostgresCoursRepository ..|> CoursRepository
    PostgresPageInsereeRepository ..|> PageInsereeRepository
    PostgresInformationsClassement ..|> InformationsClassement
    PostgresJournalEvenements ..|> JournalEvenements
    Cours *-- VersionCours : 1..*
    VersionCours "1" --> "*" PageInseree : placée dans
    PageInseree --> TypePage
    PageClassement ..> PageInseree : devient une page insérée
    CoursIntrouvableException --|> ExceptionIntrouvable
    ClassementIntrouvableException --|> ExceptionIntrouvable
    CoursArchiveException --|> ExceptionConflit
    VersionPerimeeException --|> ExceptionConflit
    EmplacementInvalideException --|> ExceptionDonneesInvalides
    GestionnaireErreurs ..> ExceptionIntrouvable : traduit
    GestionnaireErreurs ..> ExceptionConflit : traduit
    GestionnaireErreurs ..> ExceptionDonneesInvalides : traduit
```

**Légende** : les classes sont rangées par couche (Infrastructure, Application, Domaine, Shared) ; flèche pointillée à
pointe ouverte = dépendance ; pointillée à triangle creux = implémentation ; trait plein à losange plein =
composition ; trait plein à triangle creux = héritage. Les méthodes `creer` et `de` sont statiques.

**Ce qui existe déjà (UC3)** : CoursRepository, PageInsereeRepository (sauf la surcharge `enregistrer(PageClassement)`),
Cours, VersionCours, PageInseree et TypePage (`CLASSEMENT` y figure déjà), PageResponse, EnseignantConnecte,
JournalEvenements, les quatre exceptions du cours et GestionnaireErreurs. **Ce qui est à créer** :
InsererPageClassementUseCase, InsererPageClassementDto, PageClassementInseree, InfosClassement,
InformationsClassement et son implémentation, PageClassement, ClassementIntrouvableException,
PageClassementController, InsererPageClassementRequete, PageClassementResponse.

## Services API

L'insertion d'une page de classement utilise une route d'écriture ; le choix du classement et l'affichage utilisent
des routes de lecture. Leur liste est tenue à jour dans `docs/API.md` du dépôt back-end.

### Contrat de la route POST /api/cours/{idCours}/versions/{idVersion}/pages

| | |
|---|---|
| Route | POST /api/cours/{idCours}/versions/{idVersion}/pages ; PageClassementController.inserer (**nouveau**), qui appelle InsererPageClassementUseCase. Route prévue par `docs/API.md` du back (§3.2, UC11) ; elle diffère de celle de l'UC3 (voir le point à valider 1). |
| Accès | Enseignant connecté et propriétaire du cours ; idEnseignant lu dans la session, jamais dans la requête ; en-tête `X-XSRF-TOKEN` (protection CSRF, comme les autres routes d'écriture) |
| Requête | application/json : `numeroPage` (entier positif ou nul, obligatoire), `ordre` (entier positif ou nul, obligatoire), `idClassement` (obligatoire) ; `idCours` et `idVersion` dans le chemin |
| Réponse | 201 Created, en-tête `Location: /api/cours/{idCours}/pages/{idPage}`, corps PageClassementResponse en JSON (**proposé**, calqué sur PageQuizResponse) : `idPage`, `idClassement`, `nomClassement`, `numeroPage`, `ordre` et `pages` (liste à jour des pages insérées de la version, dans l'ordre, pour que l'éditeur E3 recalcule sa numérotation sans relire le cours) |
| Erreurs | 400 corps incomplet ou mal formé, 401, 403, 404 cours ou classement introuvable, 409 cours archivé ou version périmée, 422 emplacement invalide, 500 échec d'écriture. Corps au format commun (error, request_id, champs, code) ; détail dans le tableau « Insertion de la page » ci-dessus. |
| Appelée par | Front : `features/cours/api`, par le client HTTP commun (`shared/http`), au clic sur « Insérer » du dialogue d'insertion de E3 |

Exemple de requête :

```json
{ "numeroPage": 6, "ordre": 0, "idClassement": 2 }
```

Exemple de réponse `201` (**forme proposée** ; les champs `idClassement` et `nomClassement` des éléments de `pages`
sont une addition à discuter, point à valider 2) :

```json
{
  "idPage": 13, "idClassement": 2, "nomClassement": "Cumul des quiz 1 et 2",
  "numeroPage": 6, "ordre": 0,
  "pages": [
    { "idPage": 9,  "numeroPage": 2, "ordre": 0, "type": "QUIZ",       "idQuestion": 31, "idQuiz": 3,
      "titreQuiz": "Quiz 1", "idClassement": null, "nomClassement": null },
    { "idPage": 13, "numeroPage": 6, "ordre": 0, "type": "CLASSEMENT", "idQuestion": null, "idQuiz": null,
      "titreQuiz": null, "idClassement": 2, "nomClassement": "Cumul des quiz 1 et 2" }
  ]
}
```

### Contrat de la route GET /api/classements (UC10, utilisée par l'UC11)

| | |
|---|---|
| Route | GET /api/classements ; liste des classements de l'enseignant (écran E4, UC10) |
| Accès | Enseignant connecté ; seuls ses classements sont renvoyés |
| Requête | Aucune ; pas de corps |
| Réponse | 200 OK, tableau JSON de `{idClassement, nom, nombreQuiz, nombreCours}` (champs de `docs/API.md` du back, §3.6) ; l'UC11 n'utilise que `idClassement` et `nom` |
| Erreurs | 401 ; corps au format commun |
| Appelée par | Front : fonction `chargerClassements` fournie à la feature `cours` par l'assemblage de l'application (`app/`), à l'ouverture du dialogue d'insertion de E3 |

### Contrat de la route GET /api/cours/{idCours}/versions/{idVersion}/pages (UC3, déjà livrée)

| | |
|---|---|
| Route | GET /api/cours/{idCours}/versions/{idVersion}/pages ; ListerPagesUseCase |
| Accès | Enseignant connecté et propriétaire du cours |
| Requête | `idCours` et `idVersion` dans le chemin |
| Réponse | 200 OK, tableau JSON dans l'ordre (page du PDF, puis rang) de `{idPage, numeroPage, ordre, type, idQuestion, idQuiz, titreQuiz}` ; `type` vaut `QUIZ` ou `CLASSEMENT`, `idQuestion`, `idQuiz` et `titreQuiz` sont nuls pour une page de classement. **Proposé** : ajouter `idClassement` et `nomClassement` (nuls pour une page de quiz) pour que E3 affiche le nom du classement. |
| Erreurs | 401, 404 `COURS_INTROUVABLE`, 404 `VERSION_INTROUVABLE` |
| Appelée par | Front : `features/cours/api`, à l'ouverture de l'éditeur E3 |

### Contrat de la route GET /api/sessions/{idSession}/classement (cible)

| | |
|---|---|
| Route | GET /api/sessions/{idSession}/classement ; ClassementSeanceController.consulter (**proposé**), qui appelle ConsulterClassementSeanceUseCase. Route prévue par `docs/API.md` du back (§3.6). |
| Accès | Enseignant connecté et propriétaire de la séance |
| Requête | `idSession` dans le chemin ; pas de corps |
| Réponse | 200 OK, corps JSON (**forme proposée**, `docs/API.md` n'en définit pas) : `idSession`, `titre` (quiz ou ensemble de quiz classés), `cumule` (vrai si plusieurs quiz), `nbParticipants` et `lignes` : tableau de `{rang, pseudonyme, score, evolution}`, trié par rang ; `evolution` positive pour les places gagnées, négative pour les places perdues, nulle sans changement. Liste vide tant qu'aucune question n'est close. **Aucun champ d'identité.** |
| Erreurs | 401, 404 `SEANCE_INTROUVABLE`, 500 ; corps au format commun |
| Appelée par | Front : `features/classement/api`, à l'ouverture de E6 et pour relire le classement si la connexion temps réel est perdue |

Exemple de réponse (**forme proposée**) :

```json
{ "idSession": 12, "titre": "Quiz 1 + Quiz 2", "cumule": true, "nbParticipants": 32,
  "lignes": [ { "rang": 1, "pseudonyme": "Alice", "score": 3820, "evolution": 0 },
              { "rang": 2, "pseudonyme": "Bob",   "score": 3610, "evolution": 3 },
              { "rang": 3, "pseudonyme": "Chloé", "score": 3540, "evolution": -1 } ] }
```

### Destination STOMP /topic/sessions/{codeAcces}/classement (cible)

| | |
|---|---|
| Destination | /topic/sessions/{codeAcces}/classement, d'après `docs/API.md` du back (§4) |
| Accès | Enseignant de la séance (abonnement avec la session) |
| Message | Classement complet (pseudonymes, scores, évolution), même corps que la réponse de la route GET ci-dessus (**à confirmer**) |
| Émission | Après la clôture de chaque question, une fois la transaction validée (DiffuseurTempsReel) ; le classement est donc à jour moins de 2 secondes après la clôture |
| Reçu par | Front : `features/classement`, via le client temps réel commun (`shared/tempsReel`) ; réception seulement, aucune commande ne passe par STOMP |

## Services fonctionnels

Chaque fiche décrit une méthode appelée par le cas d'utilisation « Intégrer le classement au cours » : les méthodes du
controller et du cas d'usage, les méthodes du domaine et les méthodes des interfaces dont dépend le cas d'usage. Les
fiches suivent l'ordre des appels : d'abord l'insertion de la page (POST), puis l'affichage en séance (E6). Les
signatures sont en Java ; les exceptions sont celles du tableau des cas d'erreur (partie « Cas d'erreur »). La ligne
« API qui expose le service » indique la route REST ou la destination STOMP concernée. La mention **(existant)** désigne
une méthode déjà écrite pour l'UC3 ; **(nouveau)** une méthode à écrire.

### Interface de la méthode inserer (PageClassementController) (nouveau)

| | |
|---|---|
| Nom de la méthode | inserer |
| Rôle | Reçoit la demande d'insertion, vérifie la forme du corps (annotation Valid), construit InsererPageClassementDto avec les identifiants de l'adresse, appelle le cas d'usage et renvoie la page créée avec la liste des pages à jour. |
| Classe ou interface | PageClassementController : controller REST de la couche infrastructure ; appelle InsererPageClassementUseCase puis PageClassementResponse.de |
| Données renvoyées | ResponseEntity<PageClassementResponse> : 201 Created, en-tête Location /api/cours/{idCours}/pages/{idPage} |
| Paramètres d'entrée | Long idCours, Long idVersion (chemin), InsererPageClassementRequete requete (corps JSON) |
| Exceptions levées | MethodArgumentNotValidException si le corps est invalide ; les exceptions du cas d'usage sont traduites en code HTTP par GestionnaireErreurs |
| API qui expose le service | POST /api/cours/{idCours}/versions/{idVersion}/pages (PageClassementController.inserer) : voir « Services API » |
| Signature | `ResponseEntity<PageClassementResponse> inserer(Long idCours, Long idVersion, InsererPageClassementRequete requete)` |

### Interface de la méthode executer (InsererPageClassementUseCase) (nouveau)

| | |
|---|---|
| Nom de la méthode | executer |
| Rôle | Mène l'insertion : retrouve et verrouille le cours de l'enseignant connecté, vérifie qu'il est modifiable, que l'emplacement existe et que le classement est un des siens, décale les pages suivantes, enregistre la page de classement, date la modification du cours et relit les pages, dans une seule transaction. |
| Classe ou interface | InsererPageClassementUseCase : classe du cas d'usage, couche application ; reçoit CoursRepository, PageInsereeRepository, InformationsClassement, EnseignantConnecte, JournalEvenements et Clock par son constructeur ; appelée par PageClassementController |
| Données renvoyées | PageClassementInseree : la page créée, les informations du classement (identifiant et nom) et la liste à jour des pages insérées de la version |
| Paramètres d'entrée | InsererPageClassementDto dto (idCours, idVersion, numeroPage, ordre, idClassement) |
| Exceptions levées | CoursIntrouvableException, CoursArchiveException, VersionPerimeeException, EmplacementInvalideException, ClassementIntrouvableException |
| API qui expose le service | POST /api/cours/{idCours}/versions/{idVersion}/pages (PageClassementController.inserer) : voir « Services API » |
| Signature | `@Transactional public PageClassementInseree executer(InsererPageClassementDto dto)` |

### Interface de la méthode trouverPourModification (CoursRepository) (existant)

| | |
|---|---|
| Nom de la méthode | trouverPourModification |
| Rôle | Cherche le cours de cet enseignant et verrouille sa ligne jusqu'à la fin de la transaction, pour qu'aucune autre modification du cours ne s'exécute en même temps. |
| Classe ou interface | CoursRepository : interface de la couche application, implémentée par PostgresCoursRepository (verrou `SELECT … FOR UPDATE`, filtré sur l'enseignant, entités JPA converties vers le domaine) |
| Données renvoyées | Optional<Cours> : vide si le cours n'existe pas ou appartient à un autre enseignant |
| Paramètres d'entrée | Long idCours, Long idEnseignant |
| Exceptions levées | Aucune : le cas d'usage lève CoursIntrouvableException si le résultat est vide |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `Optional<Cours> trouverPourModification(Long idCours, Long idEnseignant)` |

### Interface de la méthode versionModifiable (Cours) (existant)

| | |
|---|---|
| Nom de la méthode | versionModifiable |
| Rôle | Vérifie que le cours accepte une modification et que la version visée est bien la dernière, puis renvoie cette version. |
| Classe ou interface | Cours : agrégat du domaine |
| Données renvoyées | VersionCours : la version modifiable (identifiant, numéro, nombre de pages du PDF) |
| Paramètres d'entrée | Long idVersion |
| Exceptions levées | CoursArchiveException si le cours est archivé ; VersionPerimeeException si la version visée n'est pas la dernière du cours |
| API qui expose le service | Aucune : méthode du domaine, appelée par InsererPageClassementUseCase.executer |
| Signature | `public VersionCours versionModifiable(Long idVersion)` |

### Interface de la méthode compterAuMemeEndroit (PageInsereeRepository) (existant)

| | |
|---|---|
| Nom de la méthode | compterAuMemeEndroit |
| Rôle | Compte les pages déjà insérées après cette page du PDF, pour contrôler le rang demandé. |
| Classe ou interface | PageInsereeRepository : interface de la couche application, implémentée par PostgresPageInsereeRepository (une requête COUNT) |
| Données renvoyées | int : le nombre de pages insérées après cette page du PDF dans la version |
| Paramètres d'entrée | Long idVersion, int numeroPage |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `int compterAuMemeEndroit(Long idVersion, int numeroPage)` |

### Interface de la méthode verifierEmplacement (VersionCours) (existant)

| | |
|---|---|
| Nom de la méthode | verifierEmplacement |
| Rôle | Vérifie que l'emplacement (numeroPage, ordre) existe dans la version : une page du PDF, puis un rang entre le premier et le suivant le dernier. |
| Classe ou interface | VersionCours : entité de l'agrégat Cours (domaine) |
| Données renvoyées | Aucune (void) |
| Paramètres d'entrée | int numeroPage, int ordre, int nbAuMemeEndroit |
| Exceptions levées | EmplacementInvalideException si numeroPage est hors de 0..nbPages ou si ordre est hors de 0..nbAuMemeEndroit |
| API qui expose le service | Aucune : méthode du domaine, appelée par InsererPageClassementUseCase.executer |
| Signature | `public void verifierEmplacement(int numeroPage, int ordre, int nbAuMemeEndroit)` |

### Interface de la méthode trouverDeLEnseignant (InformationsClassement) (nouveau)

| | |
|---|---|
| Nom de la méthode | trouverDeLEnseignant |
| Rôle | Cherche le classement parmi ceux de l'enseignant connecté et renvoie son nom, sans que la feature cours dépende de l'infrastructure de la feature classement. |
| Classe ou interface | InformationsClassement : interface de la couche application de la fonctionnalité cours, implémentée par PostgresInformationsClassement (lecture seule de la table `classement`, filtrée sur `id_enseignant`) |
| Données renvoyées | Optional<InfosClassement> : identifiant et nom ; vide si le classement n'existe pas ou appartient à un autre enseignant |
| Paramètres d'entrée | Long idClassement, Long idEnseignant |
| Exceptions levées | Aucune : le cas d'usage lève ClassementIntrouvableException si le résultat est vide |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `Optional<InfosClassement> trouverDeLEnseignant(Long idClassement, Long idEnseignant)` |

### Interface de la méthode decalerOrdres (PageInsereeRepository) (existant)

| | |
|---|---|
| Nom de la méthode | decalerOrdres |
| Rôle | Fait de la place : décale d'un rang les pages de la version au même endroit et de rang supérieur ou égal à celui demandé. |
| Classe ou interface | PageInsereeRepository : interface de la couche application, implémentée par PostgresPageInsereeRepository (une seule requête UPDATE `ordre = ordre + 1`, rendue possible par la contrainte d'unicité différée) |
| Données renvoyées | Aucune (void) |
| Paramètres d'entrée | Long idVersion, int numeroPage, int aPartirDe |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `void decalerOrdres(Long idVersion, int numeroPage, int aPartirDe)` |

### Interface de la méthode creer (PageClassement) (nouveau)

| | |
|---|---|
| Nom de la méthode | creer |
| Rôle | Fabrique la page de classement à insérer, position confirmée. |
| Classe ou interface | PageClassement : entité du domaine, méthode statique de fabrication (équivalent de PageQuiz.creer, sans repère de texte) |
| Données renvoyées | PageClassement : la nouvelle page, non encore enregistrée (`valide` vrai) |
| Paramètres d'entrée | Long idVersion, int numeroPage, int ordre, Long idClassement |
| Exceptions levées | IllegalArgumentException si idVersion ou idClassement est nul : erreur de programmation, car les valeurs viennent du cas d'usage |
| API qui expose le service | Aucune : méthode du domaine, appelée par InsererPageClassementUseCase.executer |
| Signature | `public static PageClassement creer(Long idVersion, int numeroPage, int ordre, Long idClassement)` |

### Interface de la méthode enregistrer (PageInsereeRepository) (nouveau : surcharge pour PageClassement)

| | |
|---|---|
| Nom de la méthode | enregistrer |
| Rôle | Enregistre la page de classement en base, en forçant l'écriture pour qu'une erreur soit détectée avant la fin du cas d'usage, et renseigne son identifiant. |
| Classe ou interface | PageInsereeRepository : interface de la couche application, implémentée par PostgresPageInsereeRepository (entité JPA de `page_inseree`, avec `id_classement` renseigné et `id_question` nul) |
| Données renvoyées | PageClassement : la page avec son identifiant |
| Paramètres d'entrée | PageClassement page |
| Exceptions levées | Aucune du domaine : une erreur de base (dont une violation de contrainte) remonte en exception Spring non contrôlée, la transaction est annulée et l'erreur est traduite en 500 |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `PageClassement enregistrer(PageClassement page)` |

### Interface de la méthode marquerModifie (CoursRepository) (existant)

| | |
|---|---|
| Nom de la méthode | marquerModifie |
| Rôle | Met à jour la date de dernière modification du cours, affichée dans la liste « Mes cours » (E2). |
| Classe ou interface | CoursRepository : interface de la couche application, implémentée par PostgresCoursRepository |
| Données renvoyées | Aucune (void) |
| Paramètres d'entrée | Long idCours, LocalDateTime quand (lue sur l'horloge du serveur) |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `void marquerModifie(Long idCours, LocalDateTime quand)` |

### Interface de la méthode evenement (JournalEvenements) (existant)

| | |
|---|---|
| Nom de la méthode | evenement |
| Rôle | Trace l'insertion réussie dans les logs. |
| Classe ou interface | JournalEvenements : interface partagée (shared/application/port), implémentée par PostgresJournalEvenements ; écrit dans les logs au niveau INFO, sans ligne dans JOURNAL_EVENEMENT (ce n'est pas une action sensible). Appelée avec « page_classement_inseree » et les champs idCours, idVersion, idPage et idClassement, sans donnée personnelle. |
| Données renvoyées | Aucune (void) |
| Paramètres d'entrée | String nom, Map<String, Object> champs |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer |
| Signature | `void evenement(String nom, Map<String, Object> champs)` |

### Interface de la méthode listerParVersion (PageInsereeRepository) (existant)

| | |
|---|---|
| Nom de la méthode | listerParVersion |
| Rôle | Relit les pages insérées de la version après l'écriture, pour que l'éditeur E3 recalcule sa numérotation sans relire le cours. |
| Classe ou interface | PageInsereeRepository : interface de la couche application, implémentée par PostgresPageInsereeRepository |
| Données renvoyées | List<PageInseree> : les pages de la version dans l'ordre d'affichage (page du PDF, puis rang), quiz et classements mélangés |
| Paramètres d'entrée | Long idVersion |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par InsererPageClassementUseCase.executer ; la même lecture sert à GET /api/cours/{idCours}/versions/{idVersion}/pages (ListerPagesUseCase) |
| Signature | `List<PageInseree> listerParVersion(Long idVersion)` |

### Interface de la méthode de (PageClassementResponse) (nouveau)

| | |
|---|---|
| Nom de la méthode | de |
| Rôle | Convertit le résultat du cas d'usage en réponse JSON pour le navigateur. |
| Classe ou interface | PageClassementResponse : record de la couche infrastructure, méthode statique de fabrication (même principe que PageQuizResponse.de) ; convertit les pages avec PageResponse.de |
| Données renvoyées | PageClassementResponse : idPage, idClassement, nomClassement, numeroPage, ordre et pages |
| Paramètres d'entrée | PageClassementInseree resultat |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode interne, appelée par PageClassementController.inserer |
| Signature | `static PageClassementResponse de(PageClassementInseree resultat)` |

### Interface de la méthode consulter (ClassementSeanceController) (nouveau, proposé)

| | |
|---|---|
| Nom de la méthode | consulter |
| Rôle | Reçoit la demande de lecture du classement de la séance (ouverture de E6 ou relecture après une coupure), appelle le cas d'usage et renvoie le classement à afficher. |
| Classe ou interface | ClassementSeanceController : controller REST de la couche infrastructure ; appelle ConsulterClassementSeanceUseCase |
| Données renvoyées | ResponseEntity<ClassementSeanceResponse> : 200 OK |
| Paramètres d'entrée | Long idSession (chemin) |
| Exceptions levées | Aucune directement : les exceptions du cas d'usage sont traduites en code HTTP par GestionnaireErreurs |
| API qui expose le service | GET /api/sessions/{idSession}/classement (ClassementSeanceController.consulter) : voir « Services API » |
| Signature | `ResponseEntity<ClassementSeanceResponse> consulter(Long idSession)` |

### Interface de la méthode executer (ConsulterClassementSeanceUseCase) (nouveau, proposé)

| | |
|---|---|
| Nom de la méthode | executer |
| Rôle | Renvoie le classement courant d'une séance de l'enseignant connecté : pseudonymes, scores, rangs et évolutions. Ne modifie rien. |
| Classe ou interface | ConsulterClassementSeanceUseCase : classe du cas d'usage, couche application de la fonctionnalité classement ; reçoit SessionQuizRepository, ScoreParticipantRepository et EnseignantConnecte par son constructeur ; appelée par ClassementSeanceController |
| Données renvoyées | ClassementAffiche : titre, cumule, nbParticipants et lignes (rang, pseudonyme, score, evolution), sans identité |
| Paramètres d'entrée | Long idSession |
| Exceptions levées | SeanceIntrouvableException |
| API qui expose le service | GET /api/sessions/{idSession}/classement (ClassementSeanceController.consulter) : voir « Services API » |
| Signature | `@Transactional(readOnly = true) public ClassementAffiche executer(Long idSession)` |

### Interface de la méthode apresQuestion (ClassementDeSeance) (existant)

| | |
|---|---|
| Nom de la méthode | apresQuestion |
| Rôle | Calcule le rang de chaque participant après la clôture d'une question et son évolution depuis la question précédente. |
| Classe ou interface | ClassementDeSeance : classe utilitaire du domaine de la fonctionnalité seance (`features/seance/domain`), sans état |
| Données renvoyées | Map<Long, Rang> : par identifiant de participant, `Rang(rang, evolution)` ; rang 1 pour le premier, évolution positive pour les places gagnées, négative pour les places perdues, nulle pour la première question |
| Paramètres d'entrée | List<ScoreParticipant> scores, boolean premiereQuestion |
| Exceptions levées | Aucune |
| API qui expose le service | Aucune : méthode du domaine, appelée par ConsulterClassementSeanceUseCase.executer et par la clôture d'une question (qui diffuse ensuite le classement) |
| Signature | `public static Map<Long, Rang> apresQuestion(List<ScoreParticipant> scores, boolean premiereQuestion)` |

### Interface de la méthode diffuserClassement (DiffuseurTempsReel) (nouveau, proposé)

| | |
|---|---|
| Nom de la méthode | diffuserClassement |
| Rôle | Pousse le classement complet vers l'écran projeté E6, une fois la transaction de clôture de la question validée. |
| Classe ou interface | DiffuseurTempsReel : interface de la couche application, implémentée par StompDiffuseurTempsReel (SimpMessagingTemplate, envoi après le commit) |
| Données renvoyées | Aucune (void) |
| Paramètres d'entrée | String codeAcces, ClassementAffiche classement |
| Exceptions levées | Aucune : un écran E6 rechargé relit le classement par GET /api/sessions/{idSession}/classement |
| API qui expose le service | Destination STOMP /topic/sessions/{codeAcces}/classement, vers l'écran E6 |
| Signature | `void diffuserClassement(String codeAcces, ClassementAffiche classement)` |

## Écrans

### Écran E3 « Éditeur cours + quiz » : dialogue d'insertion (proposé)

Le cahier décrit le choix du cours et de l'emplacement dans l'élément 6 de E4 ; l'équipe a retenu E3 comme point
d'entrée, dans le dialogue qui sert déjà à insérer une page de quiz (UC3). Les libellés ci-dessous ne figurent pas
dans le cahier : ils sont **provisoires**.

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| E3-a | « + » à un emplacement | Bouton entre deux pages (UC3) | Ouvre le dialogue d'insertion à cet emplacement ; désactivé si l'insertion est bloquée (cours archivé, version périmée) |
| E3-b | Contenu à insérer | Deux sections : un quiz (UC3) ou un classement (UC11) | Une seule sélection à la fois |
| E3-c | Liste des classements | Liste : nom du classement | Chargée à l'ouverture du dialogue (`GET /api/classements`) ; texte « Aucun classement » et renvoi vers E4 (UC10) si la liste est vide ; « Réessayer » en cas d'échec de chargement |
| E3-d | Insérer | Bouton | Inactif tant qu'aucun classement n'est choisi ; désactivé pendant l'envoi ; ferme le dialogue au succès et sélectionne la nouvelle page |
| E3-e | Bandeau d'erreur | Texte | Message du tableau « Insertion de la page » ; « Recharger » pour une version périmée ou un emplacement invalide |

### Écran E4 « Classements » (cahier des charges §5.2.4, figure 32)

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Mes classements | Liste : nom, nombre de quiz, nombre de cours | Sélectionner un élément affiche son détail |
| 2 | Nouveau classement | Bouton | Crée un classement vide (UC10) |
| 3 | Nom | Champ texte | Obligatoire, unique pour l'enseignant |
| 4 | Quiz reliés | Cases à cocher, quiz regroupés par cours | Plusieurs cours possibles ; les scores des quiz cochés sont additionnés |
| 5 | Enregistrer | Bouton | Recalcule le classement |
| 6 | Intégrer au cours | Bouton ; choix du cours et de l'emplacement | Insère une page de classement animée (UC11) |

> Seul l'élément 6 relève de l'UC11 ; les éléments 1 à 5 sont l'UC10. Dans la maquette (`docs/maquettes/E4.png`), le
> bouton « Intégrer au cours » est suivi du texte « Choisissez le cours et l'emplacement de la page de classement. »
> L'équipe a retenu E3 pour ce choix (voir ci-dessus) : l'élément 6 reste à décider avec l'UC10.

### Écran E6 « Classement », écran projeté (cahier des charges §5.2.6, figure 35)

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Titre | Texte : quiz ou ensemble de quiz classés | Indique si le classement est simple ou cumulé |
| 2 | Podium animé | Trois premiers : pseudonyme, score | Animation de montée et de descente lors des changements de rang |
| 3 | Évolution | Symbole et nombre de places gagnées ou perdues | Doublé d'un symbole (hausse, baisse, égalité) pour ne pas dépendre de la couleur |
| 4 | Suite du classement | Tableau : rang, pseudonyme, score | Défilement si plus de 8 participants |
| 5 | Page suivante du cours | Bouton | Reprend la présentation du cours |

> Dans la maquette (`docs/maquettes/E6.png`) : titre « Classement cumulé », sous-titre « Quiz 1 + Quiz 2 · 32
> participants », podium des trois premiers avec une pastille portant l'initiale du pseudonyme, puis une liste du 4ᵉ
> rang au 10ᵉ avec le score et l'évolution (« = », « ⌃ 3 » en vert, « ⌄ 2 » en rouge), logo de l'IUT en bas à gauche.

**Exigences qui s'appliquent à E6** (cahier §3.3.2, §3.3.3, §4.5, §5.3) : seuls des pseudonymes et des scores (jamais une
identité) ; montée et descente du podium en moins d'une seconde, réduites pour qui le demande (`prefers-reduced-motion`) ;
vert et rouge toujours doublés d'un symbole ; texte d'au moins 24 px et contraste d'au moins 4,5 : 1 ; mise à jour en
moins de 2 secondes après la clôture d'une question, jusqu'à 300 participants ; aucune ressource externe (hébergement
interne à l'IUT).

## Annexe : UC11 dans le cahier des charges (§3.3.2)

**UC11 – Intégrer le classement au cours.** Acteur : Enseignant · Écrans : E4, E6

- **Informations nécessaires :** Classement et cours choisis ; emplacement dans le cours.
- **Traitements et calculs (figure 18) :**

  | Acteur | Étape | Écran |
  |---|---|---|
  | Enseignant | Choisir le classement, le cours et l'emplacement | E4 |
  | Application | Insérer une page « classement » dynamique, comme une page de quiz | |
  | Application | Afficher le classement courant (pseudonymes et scores) | |
  | Application | Animer la montée et la descente du podium | |
  | Enseignant | Voir la page de classement dans le cours | E6 |

- **Résultats attendus :** Page de classement dans le cours (E6).
- **Règles de contrôle interne :** Seul l'enseignant propriétaire intègre un classement. La page n'affiche que des
  pseudonymes et des scores.
- **Volumes impliqués :** Une page de classement par classement intégré.
- **Interface avec d'autres systèmes :** Aucune.

Exigences associées : « Intégration du classement au cours » (SHOULD) et « Animation du podium » (SHOULD). Relation
entre cas : UC11 inclut UC10 (une page de classement affiche un classement existant) ; UC12 (étudiant) partage l'écran
E6.

## Points à valider avec le client et avec l'équipe

Le cahier des charges ne contient aucun point à clarifier propre à l'UC11. Les points ci-dessous sont ceux que cette
proposition laisse ouverts ; aucun n'est une règle définitive.

| N° | Point | Proposition de cette fiche |
|---|---|---|
| 1 | **Route d'insertion.** `docs/API.md` du back prévoit `POST /api/cours/{idCours}/versions/{idVersion}/pages` pour le classement, alors que l'UC3 livrée est `POST /api/cours/{idCours}/pages-quiz` avec `idVersion` dans le corps. | Garder la route de `docs/API.md` ; l'équipe back confirme, ou aligne les deux routes. |
| 2 | **Nom du classement dans la liste des pages.** `PageResponse` n'a ni `idClassement` ni `nomClassement` : E3 ne pourrait afficher qu'un libellé générique. | Ajouter ces deux champs, nuls pour une page de quiz, aux réponses de l'insertion, de la lecture et du déplacement. |
| 3 | **Même classement plusieurs fois dans un cours.** Le schéma l'autorise (pas d'unicité sur `id_classement`) ; « Une page de classement par classement intégré » le suppose. | Autorisé (classement après chaque quiz) ; pas d'erreur « déjà intégré ». |
| 4 | **Repère de texte.** L'UC3 garde 300 caractères de la page précédente pour replacer la page après une nouvelle version du PDF (UC6) ; `docs/API.md` n'en prévoit pas pour le classement. | Sans repère pour l'instant ; à décider avec l'UC6 (sinon une page de classement ne se replace pas seule). |
| 5 | **Code et message d'erreur du classement introuvable.** Aucune fiche. | `CLASSEMENT_INTROUVABLE` (404), « Classement introuvable. » |
| 6 | **Forme du classement de séance** (E6) : aucune forme n'est définie, ni pour REST ni pour STOMP ; que renvoie-t-on avant la première question close ? | Forme de la partie « Services API » ; liste vide avant la première question ; même corps pour REST et STOMP. |
| 7 | **Insertion pendant une séance du cours.** L'UC3 refuse un quiz « en cours de séance » ; une page de classement n'a pas de quiz, donc aucun contrôle ne s'applique. | Aucun contrôle ; à confirmer. |
| 8 | **Classement sans quiz relié ou sans participant.** E4 permet de créer un classement vide (UC10). | Insertion permise ; E6 affiche « Aucun participant pour l'instant ». |
| 9 | **Égalité de score.** Score, puis somme des temps de réponse la plus faible, puis ordre d'arrivée : déjà « à valider » dans le back. | Règle du back inchangée. |
| 10 | **Défilement au-delà de 8 participants** (E6-4) et affichage jusqu'à 300 participants. | Seule la suite du classement défile ; le podium et le titre restent fixes. |
| 11 | **Point d'entrée.** Le cahier place « Intégrer au cours » dans E4 (élément 6) ; l'équipe a choisi E3. | E3 pour l'UC11 ; l'élément 6 de E4 est laissé à l'UC10. |
| 12 | **Libellés du dialogue d'insertion** (titre, sections, « Insérer », « Aucun classement », « Réessayer »). | Provisoires, regroupés dans un seul fichier de libellés côté front. |
