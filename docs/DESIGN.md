# Conception du front-end : charte, écrans et conventions

Ce document décrit l'interface de Quizzard : charte graphique, règles pour l'écran projeté et le smartphone,
accessibilité, écrans E1 à E12 et conventions de code du front. L'organisation technique est dans
[ARCHITECTURE.md](ARCHITECTURE.md), les échanges avec le back dans [API.md](API.md).

Les éléments marqués **(à valider)** attendent une réponse du client (A. Bossard), de M. Groff ou du délégué à la
protection des données de l'IUT. La référence reste le cahier des charges (§5 « Description des IHM ») et ses
maquettes.

---

## 1. Charte graphique

Le client n'impose pas de charte : seul le **logo officiel de l'IUT** est demandé (cahier des charges §2.7 point 17).
Tout le reste est une **proposition de l'équipe** (cahier des charges §5.3), illustrée par les maquettes.

### 1.1 Couleurs

| Rôle | Couleur | Usage |
|---|---|---|
| Rouge IUT | `#F5403D` | Logo, pages de quiz (miniatures et repères dans E3, présentation) |
| Rouge action | `#DD2E2B` | Bouton d'action principale, texte blanc |
| Violet | `#6C4DF0` | Structure, actions secondaires |
| Vert d'eau | `#0E9F8E` | Validations, bonne réponse |
| Ambre | `#FFB020` | Alertes, classements |
| Fond | `#F4F2FB` | Fond lavande très clair |
| Texte | `#231F3A` | Texte bleu nuit |
| Cartes | Blanc | Cartes blanches à fine bordure |
| Lignes | `#E0DCF1` | Bordures, séparateurs, arête basse des cartes et des boutons blancs |
| Texte doux | `#5A5578` | Textes secondaires |

Couleurs des réponses A à D :

| Réponse | Couleur |
|---|---|
| A | Rose `#E8478C` |
| B | Violet `#6C4DF0` |
| C | Vert d'eau `#0E9F8E` |
| D | Orange `#E58A00` |

La lettre de la réponse est **toujours** affichée : la couleur ne porte jamais seule le sens.

Les couleurs sont définies une seule fois, en variables CSS (`:root`) dans la feuille de style globale, et utilisées
partout par leur nom (`var(--couleur-action)`), jamais en dur. Chaque couleur d'état a aussi, relevées sur les maquettes
(QUIZZARD-224), une teinte d'arête (`--couleur-action-arete`), un fond clair (`--couleur-alerte-claire`) et un texte
foncé (`--couleur-alerte-foncee`) : les utiliser plutôt qu'un `color-mix` (`shared/styles/tokens.css`).

### 1.2 Contrastes à surveiller

Rapports de contraste calculés selon la formule WCAG 2.1 (seuils : 4,5:1 pour le texte courant, 3:1 pour le grand
texte, soit 24 px, ou 18,66 px en gras) :

| Couple texte / fond | Rapport | Conséquence |
|---|---|---|
| `#231F3A` sur `#F4F2FB` | 14,3:1 | Correct partout |
| Blanc sur `#DD2E2B` | 4,7:1 | Correct pour le bouton principal |
| Blanc sur `#6C4DF0` | 5,3:1 | Correct |
| Blanc sur `#F5403D` | 3,7:1 | Grand texte seulement |
| Blanc sur `#E8478C` | 3,7:1 | Grand texte seulement |
| Blanc sur `#0E9F8E` | 3,3:1 | Grand texte seulement |
| Blanc sur `#E58A00` | 2,6:1 | Insuffisant : texte bleu nuit (6,0:1) sur l'orange |
| Blanc sur `#FFB020` | 1,8:1 | Insuffisant : texte bleu nuit (8,6:1) sur l'ambre |

Les boutons de réponse colorés doivent donc utiliser un texte assez grand, ou un texte bleu nuit, ou une teinte plus
foncée ; le choix final se vérifie avec un outil de contraste avant la validation de la charte.

### 1.3 Police

- **Rubik** (licence libre SIL OFL), **fournie avec l'application** : fichiers de police dans le dépôt, déclarés par
  `@font-face` et intégrés au build par Vite. Jamais chargée depuis un service externe (Google Fonts ou autre).
- Repli sur la police sans empattement du système (`system-ui, sans-serif`).
- Fichier embarqué : `src/shared/styles/polices/Rubik-VariableFont_wght.ttf` (Google Fonts, un seul fichier variable
  pour les graisses 300 à 900, environ 360 Ko), licence OFL jointe (`polices/OFL.txt`), déclaré dans
  `shared/styles/police.css`. Vite le copie dans `dist/assets/` avec une adresse absolue, valable sur toutes les
  routes (`/cours/1/editeur`, `/rejoindre/…`).
- `src/index.css` ne fait que retirer la marge du `body`.

### 1.4 Logo

- Logo officiel de l'IUT en en-tête de **toutes les pages publiques** de l'application.
- Fichier officiel (PNG transparent, QUIZZARD-90) : `src/shared/ui/logo-iut-montreuil.png`, affiché par `shared/ui/LogoIut`
  et embarqué dans le build. Il est posé sur un cartouche blanc : son texte noir reste lisible sur les fonds colorés.
- Texte alternatif : « IUT de Montreuil ».

### 1.5 Formes

- Coins arrondis (`--rayon` 14 px pour les boutons et les champs, `--rayon-carte` 20 px, `--rayon-grand` 28 px), cartes
  blanches à bordure lavande de 2 px (`--bordure`).
- Boutons à arête basse qui s'enfoncent à l'appui.
- Une seule action principale par écran sur smartphone.

## 2. Supports

### 2.1 Écran projeté (E5, E6, E13)

- Texte d'au moins **24 px**, **28 px et plus** pour les réponses ; lisible depuis le fond de la salle.
- Contraste d'au moins 4,5:1 pour le texte courant.
- Mise en page plein écran, sans barre de défilement pendant une question ; le classement défile au-delà de
  8 participants (E6-4).
- Aucune identité d'étudiant : pseudonyme et score uniquement.

### 2.2 Smartphone (E7, E8, E9)

- Touches de réponse d'au moins **44 px** de haut (environ 62 px dans les maquettes).
- Une seule action principale par écran.
- Rejoindre un quiz en **trois actions au plus** : scanner, saisir un pseudonyme, entrer (quiz noté : scanner, se
  connecter avec son compte IUT, entrer).
- Page chargée en moins de 3 s en Wi-Fi : écran léger, pas de ressource inutile.
- Vérifié en portrait sur les navigateurs récents d'iOS et d'Android.
- Responsive (QUIZZARD-166, remplace les colonnes élargies de QUIZZARD-144 et 163) : colonne de 480 px sur téléphone,
  inchangée. Dès 768 px, E7, E8 et E9 suivent la même règle que les écrans enseignant (E2, E3, E10) : page en plein
  écran sans largeur maximale, en-tête blanc sur toute la largeur, marges `--espace`. Seuls les textes longs (énoncé,
  formulaire et mention de E7, rang à venir) sont limités à `--longueur-ligne-max` (45rem, environ 80 caractères) ;
  « Valider » garde 480 px, centré. E8 : propositions du QCM en deux colonnes ; sur ordinateur (≥ 1024 px), une question
  avec image place énoncé et image à gauche, réponses à droite. E7 : informations du quiz à gauche, formulaire à droite
  (≥ 1024 px). E9 : score et rang côte à côte. Les conteneurs de mise en page sont en `display: contents` sous 768 px.

### 2.3 Ordinateur de l'enseignant et de l'administrateur (E1 à E4, E10 à E12)

- Navigateurs récents (Chrome, Firefox, Edge, Safari).
- L'éditeur (E3) est pensé pour un écran d'ordinateur ; son usage sur smartphone n'est pas demandé.

## 3. Accessibilité

- Information **jamais portée par la couleur seule** : lettre sur chaque réponse, symbole (hausse, baisse, égalité)
  à côté des couleurs vert et rouge des évolutions du classement, icône en plus de la couleur pour les pages de quiz
  dans E3.
- Contrastes suffisants (§1.2).
- Navigation complète au clavier, focus visible ; ordre de tabulation logique.
- Éléments de formulaire avec une étiquette (`<label>`) ; erreurs de validation (`422`, `champs`) affichées à côté du
  champ concerné et annoncées aux lecteurs d'écran.
- Décompte et changements de rang : annonces discrètes pour les lecteurs d'écran (zone `aria-live` polie), sans
  annoncer chaque seconde.
- Langue de la page déclarée en français (`<html lang="fr">` ; `index.html` a encore `lang="en"`).
- Images avec texte alternatif ; images décoratives ignorées (`alt=""`).

## 4. Animations

- **Podium** (E6-2) : montée et descente des participants lors des changements de rang, en **moins d'une seconde**.
- Évolution des rangs (E6-3, E9-3) : symbole et nombre de places gagnées ou perdues.
- **Animations réduites** pour les utilisateurs qui le demandent (`prefers-reduced-motion`) : changement de rang sans
  déplacement animé, ou fondu court.
- Animations en CSS (transitions, `transform`, `opacity`) de préférence, pour rester fluides avec 300 participants
  et sans bibliothèque supplémentaire.
- Bouton qui s'enfonce à l'appui : retour visuel immédiat sur smartphone.

## 5. Écrans

Treize écrans : six pour l'enseignant, un pour l'administrateur, trois projetés en salle (E5, E6, E13), trois pour l'étudiant. Les chemins sont une proposition
(voir [ARCHITECTURE.md](ARCHITECTURE.md) §4) ; les numéros d'éléments renvoient aux tableaux du cahier des charges
(§5.2). Les routes du back utilisées sont détaillées dans [API.md](API.md). Maquettes : `docs/maquettes/`.

### Écarts gardés avec les maquettes (QUIZZARD-224)

Chaque écran a été comparé à sa maquette (figures 28 à 40, à la taille de la maquette : 1280 px de large, téléphone
étroit pour E7 à E9). Ce qui n'est pas listé ici a été aligné.

| Écran | Écart | Raison |
|---|---|---|
| E1 | « Quizzard » au lieu de « Des cours qui répondent. » | Choix de l'équipe (21/12/2026) |
| E1 | Lien vers la mention d'information | RGPD (QUIZZARD-79) |
| E2 | « Mes classements » au lieu de « Mes leaderboards » ; « Nouvelle version » grisé | Libellé du tableau §5.2.2 ; UC6 à venir |
| E3 | Bouton « ← Mes cours », « Temps par question » (QUIZZARD-190), « Durée maximale », image d'une réponse, « Déplacer » / « Supprimer la question » (« Retirer » pour un classement), poignée des pages insérées | Fonctions ajoutées après la maquette (QUIZZARD-142, UC5, UC13, QUIZZARD-147, 143, 183, 185) ; la barre du quiz passe sur deux lignes à 1280 px |
| E3 | Titre d'une miniature sur trois lignes au plus, puis « … » | Un titre long débordait (QUIZZARD-175) |
| E3 | Mode et test par motif, au lieu d'un seul test | UC4 |
| E3 | « Réappliquer » absent | UC6 à venir |
| E4 | Séances closes en plus du nombre de participants, pour un quiz relié ; « (archivé) » | QUIZZARD-164 et 168 |
| E4 | « Supprimer le classement », « Voir les résultats » ; « Intégrer au cours » absent | QUIZZARD-165 et 223 ; l'insertion se fait depuis E3 (UC11) |
| E5 | Logo, « Réponses reçues », « Clore le quiz » | Charte §1.4 ; utiles pour animer |
| E5 | Les commandes restent affichées, grisées quand elles ne s'appliquent pas | Aucun bouton ne prend la place d'un autre : pas d'action involontaire sur un double clic |
| E5 | Lien complet au lieu d'un code court | Le code d'accès du back fait 22 caractères |
| E5 | Pourcentage après le nombre d'étudiants par réponse | QUIZZARD-173 |
| E5 | Question close : lien d'accès gardé sans QR code | On peut rejoindre à tout moment ; la place manque pour le QR code |
| E5, E8 | Lettre D en bleu nuit sur l'orange ; réponses fausses moins estompées sur E5 | Contraste (§1.2) |
| E6 | « Retour au quiz » au lieu de « Page suivante du cours » quand E6 est ouvert depuis E5 | QUIZZARD-187 et 181 |
| E13 | « Clore le quiz » au lieu de « Terminer la séance » ; pas de rappel « Visible seulement sur votre écran » ni de « Quiz non noté » | Même bouton que E5 ; pages sur les téléphones hors périmètre ; E13 ne sert qu'aux quiz non notés |
| E6 | Évolution aussi sur le podium | Élément 3 du tableau §5.2.6 |
| E7 | « Entrer dans le quiz » au lieu de « Rejoindre » ; compteur de caractères | Libellé du tableau §5.2.7 (E7-3) |
| E7 | Formulaire du compte IUT absent | UC15 |
| E8 | Logo ; « Question 1 » sans le total ; rond ou carré de choix | Charte §1.4 ; donnée absente du message ; distingue choix unique et multiple |
| E9 | « Bonne réponse », temps de réponse et voisins de classement absents | Données non envoyées ; l'étudiant ne voit que son propre rang |
| E7 à E9 | Plein écran sur ordinateur | Choix de l'équipe (QUIZZARD-166) |
| E10 | Légende chiffrée sous chaque barre, bouton « ← Séances », bandeau « non utilisable » | Jamais la couleur seule (§3) ; UC17 |
| E10 | « Exporter en CSV » grisé | UC18 à venir |
| E11 | « Tester un motif » au lieu de « + Ajouter un motif » ; score avant et après | Le back teste sans ajouter (UC16) ; il renvoie des scores, pas des rangs |
| E11 | « Refusée » au lieu de « Aucun motif » | Statut renvoyé par le back |
| E12 | Jauge d'occupation et journal absents | UC19 à venir |

### E1 – Connexion (enseignant, ordinateur) · UC1

- Identifiant et mot de passe obligatoires ; bouton « Se connecter » actif quand les deux champs sont remplis.
- Échec : message d'erreur générique en rouge, sans préciser le champ erroné.
- Succès : E2 (enseignant, ou l'écran demandé avant la connexion) ou E12 (administrateur). Mention d'information RGPD
  sur l'écran.
- Tant que le LDAP n'est pas intégré, les identifiants sont ceux des comptes locaux provisoires du back.
- **En place** (UC1, `compte/presentation/EcranConnexion.tsx`), d'après la maquette (cahier Figure 28) : panneau
  violet à gauche (logo, « Quizzard », accroche, touches A à D décoratives), carte « Connexion
  enseignant » à droite ; sous 900 px, le panneau devient un bandeau au-dessus de la carte, sans les touches.
  Message d'erreur (E1-4) dans un encadré rouge clair avec une croix, annoncé par une zone `role="alert"`, retiré
  dès qu'un champ change ; mot de passe gardé après un échec (maquette). Note « Compte de l'annuaire de l'IUT. Le mot
  de passe n'est pas conservé. » et lien vers la mention d'information (texte provisoire). Libellés dans
  `compte/presentation/libellesConnexion.ts`, messages d'échec dans `compte/domain/connexion.ts`.

### E2 – Mes cours (enseignant, ordinateur) · UC2, UC6

- En-tête : nom de l'utilisateur (lecture seule), lien « Se déconnecter » (retour à E1).
- Tableau des cours de l'enseignant : cours, version, nombre de quiz, dernière modification.
- « Importer un PDF » : PDF uniquement ; crée le cours en v1 ; titre proposé à partir du nom du fichier ; taille
  maximale **(à valider)** avec le client (le back propose 50 Mo).
- Par cours : « Ouvrir » (E3 sur la dernière version), « Nouvelle version » (UC6), « Résultats » (liste des séances du cours, puis E10).
- « Mes classements » : E4.
- Erreurs d'import affichées clairement : fichier non PDF, trop lourd, déjà importé.
- **Réalisé (UC2)** : `features/cours`, route `/cours`. Type et taille contrôlés avant l'envoi ; erreurs du fichier et
  du titre sous leur champ ; PDF déjà importé : « Importer quand même » ou « Ne pas importer ». « Nouvelle version »
  est désactivé (UC6) ; les écrans E4 (UC10) et E10 (UC17) sont en place.
- **Visuel (d'après la maquette E2)** : barre d'en-tête blanche (logo, « Mes cours », « Mes classements », nom
  « A. Nom » en pastille violette, « Se déconnecter ») ; sous le titre, nombre de cours et de quiz ; zone d'import
  toujours visible (bordure violette en pointillés, bouton rouge « Choisir un fichier ») qui déplie le titre et
  « Importer » une fois le fichier choisi ; un cours par carte : pastille colorée avec le sigle (« CM1 »), titre,
  « v3 · 6 pages, 2 quiz », état « Prêt » (vert) ou « Sans quiz » (ambre), « Modifié hier » / « Importé le 8 oct. »
  (date complète en infobulle), boutons « Nouvelle version », « Résultats », « Ouvrir ». Les cartes restent un
  tableau HTML pour les lecteurs d'écran ; elles passent sur plusieurs lignes sous 860 px.

### E3 – Éditeur cours + quiz (enseignant, ordinateur) · UC3, UC4, UC5, UC6, UC13, UC14

En place pour l'UC3 (éléments 1 à 4) sur `/cours/:idCours/editeur` : `EditeurCours` (présentation) branché par le
hook `useEditeurCours`. Aperçu et zone des éléments 5 à 18 côte à côte, bande des pages en bas (Figure 30), toujours
visible au-delà de 900 px de large (l'éditeur tient dans la fenêtre, l'aperçu défile). Page de quiz sélectionnée :
« Déplacer » et « Supprimer la question » sous l'aperçu, aussi sous l'aperçu de la question de l'UC4 (déplacement par les
boutons « Insérer une page », « Annuler » pour sortir). « Retirer », qui enlève la page et garde la question, n'est proposé
que sur une page de classement (ou de quiz sans question connue) : à côté de « Supprimer la question », les enseignants le
prenaient pour un doublon (QUIZZARD-183). « Supprimer la question » (QUIZZARD-143) archive la question et retire
sa page, après une confirmation qui dit que c'est définitif (textes **provisoires**, `cours/presentation/libelles.ts`) ;
grisé quand le quiz a une séance préparée ou en cours (infobulle : message du `409`). Un `401`
mène à `/connexion` ; « Recharger » relit cours, pages, quiz et PDF. Démo sans back : `/demo/editeur` (développement).

**Glisser-déposer (QUIZZARD-185)** : une page insérée (quiz ou classement) se déplace aussi en la glissant vers un autre
espace de la bande (`useGlisserPage`, événements « pointer »). À la souris, toute la vignette se saisit ; au doigt ou au
stylet, seulement la poignée, pour que la bande continue de défiler. Une étiquette suit le pointeur, l'espace visé est mis
en évidence (« + » violet et trait vertical), la bande défile près de ses bords. Lâcher hors de la bande ou au même
endroit, ou Échap, ne change rien. Même route que « Déplacer », qui reste l'alternative au clavier.

**Numérotation (QUIZZARD-155)** : « Page n » est le numéro de la page du PDF, comme sur la maquette ; une page insérée n'a
pas de numéro et ne décale pas les suivantes. Cela remplace la formule de l'UC3.

**Ajout d'une page (QUIZZARD-228)** : le « + » (« Insérer une page ») ouvre un petit menu (`MenuAjout`), au-dessus du bouton
et hors de la bande, qui le couperait en défilant. « Question » s'ajoute **tout de suite**, sans dialogue, dans le quiz de la page
de quiz qui précède l'emplacement, sinon de celle qui suit (`quizDeLaQuestion`) ; sans quiz dans le cours, un quiz est
créé. « Classement » ouvre le dialogue de choix. « Question dans un nouveau quiz », en second plan, crée un autre quiz (autre
séance, quiz noté) ; elle est cachée tant que le cours n'a pas de quiz. Raison : pour le back, une séance correspond à un
quiz ; des questions réparties dans plusieurs quiz obligent les étudiants à se reconnecter. Remplace QUIZZARD-184 et
s'écarte volontairement de l'UC3, qui fait choisir le quiz. Clavier : flèches, Début, Fin, Entrée ; Échap ou Tab ferme ; un
clic à l'extérieur ou un défilement ferme aussi ; le focus revient au « + ». Libellés **provisoires**
(`cours/presentation/libelles.ts`).

**UC11 (en place)** : « Classement » du menu du « + » ouvre un dialogue avec les classements de l'enseignant, lus à l'ouverture (chargement,
erreur avec « Réessayer », « Aucun classement » avec renvoi vers « Mes classements », « Insérer » inactif tant qu'aucun
n'est choisi). La page de classement s'affiche dans la bande et l'aperçu avec le nom du classement (icône trophée,
couleur ambre et texte, jamais la couleur seule) ; « Retirer » et « Déplacer » valent pour les deux types.

Maquette : `docs/maquettes/Capture d'écran 2026-11-26 102631.png` (éléments 1 à 18) et règles de la « Charte Editeur »
(`docs/maquettes/Charte Editeur+ cours`). Mise en page : en-tête (titre, version, puis 9 « Réappliquer les quiz de la
vN », 10 « Enregistrer », 11 « Lancer »), colonne centrale (barre de la page de quiz : emplacement, 14 « Mode »
Non noté / Noté, 17 « Cours en séance » Mon écran / Aussi sur téléphones ; aperçu de la question avec 18 « Image de la
question »), panneau de droite sur fond lavande (5 type QCM / Relier / Libre, 6 énoncé, 7 réponses ; 12 « Barème » et 8
durées ; 15 « Après la question » Manuel / Auto et 16 écrans intermédiaires), bande des pages en bas (« Quiz 1 ·
QCM • 30 s », « Classement · cumulé »). L'éditeur tient dans l'écran ; la colonne centrale et le panneau défilent.
Les éléments 5 à 10 et 12 à 18 sont des composants de la feature `quiz` (`PanneauQuestion`, `ApercuQuestion`,
`BarreQuiz`, `BoutonEnregistrer`) et `BoutonReappliquer` (`cours`), assemblés dans `app` ; sur la route
réelle, `app/EcranEditeurCours` (avec le hook `app/useQuestionsEditeur`) branche l'élément 11 (UC7), pour l'UC4 les éléments 4, 5, 6, 7, 10, 13 et 18
(`ApercuContenu`, `PanneauContenu`, `CarteContenuQuestion`, `BoutonEnregistrer`), pour l'UC13 le barème et la durée de la question
(éléments 8 et 12, `CarteBareme`) pour l'UC14 le déroulé (éléments 14 à 17, hook `useDeroule`) et pour l'UC5 la durée par défaut du quiz (champ « Temps par question »,
`ChampDureeQuiz` dans `BarreQuiz`, hook `useDureeQuiz`, `/api/quiz/{idQuiz}/duree`, 10 s à 10 min) : quand une page de
quiz est sélectionnée, `BarreQuiz` (mode, cours en séance) et `PanneauDeroule` (passage manuel ou automatique avec son
délai, écrans de la question de la page avec leur délai, sous le barème) lisent `/api/quiz/{idQuiz}/deroule` ; le même
« Enregistrer » de l'en-tête enregistre la question, le déroulé et la durée par défaut, chacun s'il est modifié. Les
réglages valent pour tout le quiz, les écrans pour la question de la page. Les règles du back (délai de 3 à 60 s,
écrans de 0 à 30 s croissants, délai automatique ≥ dernier écran + 3 s) sont vérifiées avant l'envoi ; le back fait
foi. Un écran activé passe après les écrans actifs, 3 s après le dernier. « Réappliquer » (UC6) reste un emplacement. Libellés absents de la maquette : marqués « provisoire » dans
`quiz/presentation/libellesQuiz.ts`.

- Titre et version (lecture seule).
  **Réalisé** : en-tête `EnteteEditeur` : logo, retour « ← Mes cours » (vers E2, `app/LienRetourMesCours.tsx`,
  QUIZZARD-142), titre et version. Le retour reste affiché quand le cours ne se charge pas (cours introuvable, erreur).
  Avec des modifications non enregistrées, quitter E3 (« ← Mes cours », bouton précédent du navigateur, « Lancer ») demande
  une confirmation (QUIZZARD-149, `app/DialogueModificationsNonEnregistrees.tsx`) : « Des modifications ne sont pas
  enregistrées. Quitter quand même ? », « Rester » (focus) ou « Quitter » (textes **à valider**).
- Colonne des pages : miniatures des pages du PDF et des pages de quiz, distinguées par la couleur **et** une icône ;
  bouton « Insérer une page » entre deux pages ; un clic affiche la page dans l'aperçu.
- Aperçu de la page sélectionnée (rendu PDF.js, lecture seule).
- Question : type (QCM, Points à relier, Réponse libre), énoncé, réponses (QCM : 2 propositions et 1 bonne réponse au
  moins ; relier : 2 paires au moins ; réponse libre : au moins un motif, mode simple ou expression régulière, avec
  test sur un exemple).
  **Réalisé (UC4)** : le contenu de toutes les questions est lu à l'ouverture (complétude de chaque quiz) ; le panneau
  de droite édite la question de la page sélectionnée, l'aperçu la montre telle que les étudiants la verront, avec
  l'alerte « Question incomplète » (phrases du back : « Ajoutez au moins 2 propositions. »…) et le bandeau d'une question
  déjà jouée. Une saisie est gardée quand on change de page ; les lignes vides ne sont pas envoyées. Changer de type
  après avoir saisi des réponses demande une confirmation. Image (élément 18) : téléversée aussitôt, retirée par
  « Retirer », rattachée à « Enregistrer » ; messages du dossier UC4 pour chaque refus. Image d'une réponse
  (QUIZZARD-147) : bouton image au bout de chaque proposition et de chaque élément à relier (pas pour un motif), même
  envoi et mêmes contrôles que l'image de la question, vignette avec « × » pour la retirer, message d'un refus sous la
  réponse ; l'aperçu montre l'image dans la carte de la réponse, place réservée à ses proportions ; le texte devient
  facultatif. Motifs : mode « Texte » ou
  « Expression régulière » et test d'un exemple par le serveur (le navigateur n'exécute jamais un motif). Libellés absents
  du dossier : marqués « provisoire » dans `quiz/presentation/libellesQuiz.ts`.
- Durée maximale en secondes (bornes **(à valider)**, par exemple 10 s à 10 min).
- Barème : points maximum (1000 par défaut), « décroissance avec le temps », « points partiels ».
  **Réalisé (UC13)** : carte « Barème » du panneau de droite. Points maximum de 0 à 2 000 (affichés « 1 000 »), deux interrupteurs ;
  **points partiels désactivés pour une réponse libre** (tout ou rien, avec explication) ; durée de 10 à 600 s en champ numérique, avec
  les pastilles 10, 20, 30, 45 et 60 s de la maquette, **vide = durée du quiz** (« Durée du quiz (20 s) » quand le serveur l'a donnée).
  Un champ hors bornes affiche le message du dossier sous lui et désactive « Enregistrer » ; les refus du serveur (`422`) s'affichent
  sous le même champ. Quiz en séance : barème figé avec le message du dossier. L'aperçu montre la durée et « Réponse juste : de
  1 000 à 500 points, 20 s », calculées par le serveur (masquées tant que le barème est modifié) ; la bande des pages affiche « QCM · 30 s ».
  « Enregistrer » envoie le contenu puis le barème. Libellés absents du dossier : « provisoire » dans `libellesQuiz.ts`.
- Déroulé du quiz : noté ou non noté ; passage manuel (par défaut) ou automatique avec délai ; écrans intermédiaires
  par question (bonne réponse, répartition, classement) ; mode d'affichage du cours en séance **(à valider)**. Les
  écrans actifs se réordonnent à la poignée (glisser-déposer, ou flèches haut et bas au clavier, QUIZZARD-160) ; les
  délais restent attachés aux positions (croissants avec le rang) ; l'ordre part avec « Enregistrer » (`rang`). Pendant une
  séance du quiz (`modifiable` faux), les éléments 14 à 17 sont grisés dès l'ouverture (QUIZZARD-172).
- « Temps par question » enregistré : la durée affichée des questions sans durée propre suit aussitôt (QUIZZARD-171).
- « Réappliquer les quiz » visible après l'import d'une nouvelle version : aperçu des positions proposées, ajustement,
  validation (UC6).
- « Enregistrer » avec alerte en cas de modifications non enregistrées (**en place, UC4** : enregistre la question
  affichée ; la fermeture de l'onglet est signalée dès qu'un brouillon, de n'importe quelle page, n'est pas enregistré) ;
  « Lancer la présentation » désactivé si une question est incomplète (avec l'alerte correspondante ; **en place, UC4**). **En place (UC7)** : bouton dans l'en-tête, liste « Quiz à
  lancer » si le cours a plusieurs quiz (quiz de la page sélectionnée proposé) ; erreurs affichées sans quitter
  l'éditeur. Le bouton tient compte des questions **connues** incomplètes du quiz qu'il lance : celui de la page
  sélectionnée, sinon celui choisi dans la liste « Quiz à lancer » (QUIZZARD-61) ; une question dont la lecture a échoué
  ne bloque pas, le `422` `QUIZ_INCOMPLET` du back fait foi.
- Suppression d'un quiz : confirmation demandée.

### E4 – Classements (enseignant, ordinateur) · UC10, UC11

- Liste de mes classements : nom, nombre de quiz, nombre de cours ; sélection = détail.
- « Nouveau classement » ; nom obligatoire et unique pour l'enseignant.
- Quiz reliés : cases à cocher regroupées par cours, plusieurs cours possibles ; les scores sont additionnés.
- « Enregistrer » recalcule le classement ; « Intégrer au cours » : choix du cours et de l'emplacement, insère une page
  de classement animée.
- **Réalisé (UC10)** : `features/classement` (`EcranMesClassements`, hook `useMesClassements`), route `/classements`,
  d'après la maquette E4 (éléments 1 à 5). Les quiz par cours sont lus à la première ouverture du formulaire
  (`GET /api/classements/quiz`, QUIZZARD-168) : quiz et cours archivés compris, marqués « (archivé) » et reliables, avec le
  nombre de participants de chaque quiz. « Enregistrer »
  est désactivé tant que le nom (espaces retirés, 150 caractères au plus) est vide ou qu'aucun quiz n'est coché, et
  pendant l'envoi ; le bandeau indique « simple » ou le nombre de quiz additionnés. Le classement créé rejoint la liste
  (triée par nom) et devient la sélection. La sélection d'un classement affiche son nom, ses nombres de quiz, de cours
  et de participants, puis le même formulaire pré-rempli (QUIZZARD-165, « Modifier le classement ») : quiz reliés cochés,
  nombre de séances closes pour chacun ; un quiz relié absent de la liste lue est
  ajouté à son cours pour rester coché. « Enregistrer » (`PUT`) est désactivé tant que rien ne change ou qu'aucun quiz
  n'est coché ; le détail recalculé remplace l'ancien et la liste est mise à jour. « Supprimer le classement » ouvre une
  confirmation (`<dialog>` modal, focus sur « Annuler ») qui prévient que les pages de ce classement insérées dans les
  cours seront retirées. « Voir les résultats » ouvre E10Bis, où se trouve le classement total. Un quiz choisi qui n'existe
  plus (`404`) : la liste est relue, ce quiz n'est plus proposé et le nom est gardé (QUIZZARD-167). Nom déjà pris (`409`) :
  le message disparaît dès que le nom change (QUIZZARD-170). Le nom, champ du formulaire, sert de titre (maquette) ; le bandeau donne le nombre de
  participants tant que les quiz cochés sont ceux du classement enregistré. Textes du détail, de la modification et de la suppression provisoires (hors du
  dossier UC10). Écart avec la maquette : « Intégrer au
  cours » (6) relève de l'UC11.

### E5 – Quiz en cours (écran projeté) · UC7, UC9, UC14

En place pour l'UC7 sur `/seances/:idSession` : `EcranQuizEnCours` branché par le hook `useSeanceEnDirect`. Maquettes :
`docs/maquettes/E5-question.png` et `E5-correction.png` (figures 33 et 34). Avant la première question (aucune maquette),
QR code et lien en grand avec « Démarrer ». Pendant une question : pastilles « Quiz 1 · Question 1 sur 3 » et
« 32 connectés », anneau du temps restant (`DecompteProjete`), énoncé et image dans une carte, propositions en deux
colonnes avec la barre des réponses reçues sur leur bord bas, QR code et lien en bas à droite. Question close, selon les écrans choisis (voir plus bas) : « 21
étudiants sur 32 ont trouvé » (une seule bonne proposition ; sinon « Bonne réponse »), bonne réponse en vert avec une
coche, nombre d'étudiants par réponse. Commandes en bas, plus petites que le texte projeté car lues de près : « Clore
maintenant », « Afficher le classement », « Question suivante » (« Terminer » après la dernière question) et « Clore le
quiz » (avec confirmation). La question défile si elle dépasse la hauteur de l'écran. Libellés absents de la spec : `seance/presentation/libellesAnimation.ts` **(à valider)**. Écrans
intermédiaires (UC14, `…/ecran`, QUIZZARD-178, `domain/affichageCloture.ts`) : après la clôture, **seuls les écrans choisis
dans « Après la question » s'affichent**, dans leur ordre et à leur heure. « Bonne réponse » et « Répartition » se cumulent
sur la question (maquette, figure 34) ; la répartition donne le nombre d'étudiants et, si `afficherPourcentages` est vrai, le
pourcentage (QUIZZARD-173). Avant le premier écran, ou sans écran choisi, la question reste affichée sans rien révéler et
« Question suivante » est actif tout de suite. Après un rechargement ou une coupure, le dernier écran prévu s'affiche (déroulé
du quiz relu). Le titre de l'écran est lu par les lecteurs d'écran seulement (absent de la maquette) ; le classement
(`nbLignes` premières lignes de `…/classement` : rang, pseudonyme, score, évolution) remplace la question
projetée ; `prochainPassage` de `…/etat` affiche « Question suivante dans N s ».
Images (QUIZZARD-148) : image de la question à droite de l'énoncé, image d'une proposition
dans sa ligne de l'histogramme, image d'un élément à relier dans sa colonne et dans la correction (retrouvé par les
`id` de la correction) ; place réservée aux proportions reçues, image masquée si le serveur ne la sert pas.

- Énoncé en grand, dès l'ouverture de la question ; propositions avec leur lettre.
- QR code (image générée par le back) et lien d'accès ; invalides après la clôture.
- Temps restant synchronisé sur l'horloge du serveur ; clôture à 0.
- Compteur de connectés, mis à jour à chaque entrée.
- Histogramme des réponses reçues, mis à jour en moins de 1 s.
- Boutons « Clore maintenant » (arrête les réponses) et « Question suivante ».
- Question lancée depuis E13 (QUIZZARD-181) : « Retour au cours » remplace « Question suivante », actif une fois la question
  close, et mène à la page suivante du cours.
- Après la clôture : bonne réponse, nombre d'étudiants par réponse et classement, selon la configuration ; passage automatique si l'option est active.

### E6 – Classement (écran projeté) · UC11, UC12

En place pour l'UC11 sur `/seances/:idSession/classement` : `EcranClassement` (présentation) branché par le hook
`useClassementEnDirect` (`EcranClassementEnDirect`). Maquette : `docs/maquettes/E6.png` (figure 35) : panneau violet
(titre « Classement simple » ou « Classement cumulé », sous-titre « quiz · n participants », podium 2ᵉ, 1ᵉʳ, 3ᵉ avec
pastille d'initiale, pseudonyme et score), panneau clair à droite (suite du 4ᵉ rang au dernier, défilante au clavier et à
la molette, sans défilement automatique), logo de l'IUT et « Retour au quiz ». Texte d'au moins 24 px, plein
écran, couleurs par variables. Montée et descente en **700 ms** (`transform`, technique FLIP) ; avec
`prefers-reduced-motion`, aucun glissement, fondu de 150 ms. Évolution : chevron et nombre de places, ou signe égal, vert et rouge en plus (icônes `hausse`, `baisse`, `egalite`) ; texte
« n places gagnées » pour les lecteurs d'écran ; zone `aria-live` polie : trio de tête et nombre de participants. Avant la
première clôture : « Le classement s'affichera après la première question. » (provisoire). Libellés absents de la spec :
`classement/presentation/libellesClassement.ts` **(à valider)**. Démo : `/demo/classement` (développement).

- Titre : quiz ou ensemble de quiz classés ; indique si le classement est simple ou cumulé.
- Podium animé des trois premiers : pseudonyme, score.
- Évolution : symbole et nombre de places gagnées ou perdues.
- Suite du classement : rang, pseudonyme, score ; défilement au-delà de 8 participants.
- « Retour au quiz » : revient à E5 (QUIZZARD-187) ; « Page suivante du cours » quand E6 est ouvert depuis une page de
  classement de E13 : reprend la présentation (QUIZZARD-181).

### E7 – Rejoindre (étudiant, smartphone ou ordinateur) · UC8, UC15

- Titre : nom du cours et du quiz, reçus avec le lien.
- Quiz non noté : pseudonyme obligatoire, 2 à 20 lettres ou chiffres (au moins une lettre, sans espace ni caractère
  spécial, QUIZZARD-82), unique dans la séance **(à valider)** ; en cas de
  doublon, le pseudonyme proposé par le back est affiché.
- Quiz noté : identifiant et mot de passe de l'IUT à la place du pseudonyme ; un pseudonyme d'affichage est proposé ;
  message d'erreur générique en cas d'échec.
- « Entrer dans le quiz » : refusé si la séance est close ; sinon E8, sur la question en cours si le quiz a commencé.
- Mention d'information RGPD : finalité, base légale, durée de conservation, contact **(textes à valider)**.

En place pour le quiz non noté (UC8) : route `/rejoindre/:codeAcces`, composants `seance/presentation/PageRejoindre.tsx`
et `EcranRejoindre.tsx` ; démo `/demo/rejoindre?cas=…` en développement.

- E7-1 : « titreCours • titreQuiz », puis le titre **provisoire** « Choisis ton pseudo pour rejoindre » (maquette,
  absent de la spec).
- E7-2 : champ au libellé « Pseudonyme » caché à l'écran (lu par les lecteurs d'écran), compteur `x/20` sur le
  pseudonyme nettoyé, message d'erreur sous le champ relié par `aria-describedby` ; `autocomplete="nickname"`, sans
  majuscule forcée ni correction automatique, sans `maxLength`.
- E7-3 : « Entrer dans le quiz » (rouge `--couleur-action`), désactivé si le pseudonyme nettoyé est invalide ou
  pendant l'envoi ; Entrée valide le formulaire.
- Pseudonyme pris avec proposition : message, puis bouton secondaire portant le pseudonyme proposé ; un clic remplit
  le champ.
- E7-4 (quiz noté, UC15) **non fait** : titres et « Ce quiz est noté : connecte-toi avec ton compte IUT. » seulement.
- E7-5 : texte **provisoire** de la maquette, dans `seance/presentation/mentionInformation.ts` seulement ; ses derniers
  mots, « mention d'information », sont un lien vers la page `/mention-information` (QUIZZARD-79), ouverte dans un
  nouvel onglet pour garder le pseudonyme saisi.
- Lien rouvert après avoir fermé l'onglet ou le navigateur (QUIZZARD-80) : retour direct dans le quiz, même pseudonyme et
  même score, pendant 24 h au plus et tant que la séance est ouverte.
- Sans formulaire : « Chargement… », quiz inexistant, quiz terminé, échec du chargement (message et « Recharger »).

### E8 – Question (étudiant) · UC8, UC9

Route `/rejoindre/:codeAcces/question`, partagée avec E9 (composant `seance/presentation/PageQuestion.tsx`) ;
sans jeton de participant, retour à E7. Écran d'attente avec « Chargement… » (provisoire) tant que l'état n'est pas relu
par REST. Démo sans back en développement : `/demo/question`.

- Barre et décompte du temps restant, synchronisés sur le serveur ; « Valider » désactivé à 0.
- Énoncé en lecture seule.
- Zone de réponse selon le type : QCM, boutons avec lettre et couleur ; points à relier, deux colonnes ; réponse
  libre, zone de texte (1000 caractères au plus).
- Images (QUIZZARD-148) : image de la question sous l'énoncé (la moitié de la hauteur au plus, 65 % sur ordinateur),
  image d'une proposition ou d'un élément à relier sur toute la largeur de sa carte, sous le libellé (30 % de la hauteur au
  plus) ; bouton « Agrandir » (`BoutonAgrandir`, QUIZZARD-189) qui ouvre l'image en plein écran sans choisir la réponse ; place réservée aux proportions reçues ; masquée si le
  serveur ne la sert pas (`404` hors de la question courante). Une réponse à libellé vide n'a que son image : son nom
  lu est le texte de l'image (« Image de l'élément 2 à droite », **provisoire**, `libellesImagesSeance.ts`).
- « Valider » : une seule validation par question, non modifiable ensuite. **Réponse enregistrée (QUIZZARD-188)** : la
  question, la réponse et le décompte restent affichés, en lecture seule, jusqu'à la clôture ; un bandeau « Réponse
  enregistrée » confirme l'envoi, avec le score total de la dernière question close (QUIZZARD-84). Après un rechargement, la
  réponse est retrouvée (gardée sur l'appareil) ; si l'appareil ne la connaît pas, E9 confirme sans montrer la question.
- Bandeau d'arrivée en cours de route pour un retardataire.

### E9 – Résultat et classement (étudiant) · UC9, UC12

- Confirmation à l'expiration du temps (après une validation, elle s'affiche sur E8).
- Points de la question et score total. **QUIZZARD-84** : à l'expiration du temps, en attente et après la fin du
  quiz, E9 affiche le score total et le rang de la **dernière question close**, sans
  attendre la clôture de la question en cours ; les points de cette question n'arrivent qu'à sa clôture, sinon ils
  diraient si la réponse est juste. Rien avant la première question close.
- Rang sur le nombre de participants, avec l'évolution ; l'étudiant ne voit que son propre rang. **En place (UC12)** :
  le dernier rang connu reste affiché en attendant la question suivante et après la fin du quiz (« Le quiz est
  terminé. ») ; avant la première question close : « Ton rang s'affichera après la première question. » ; relu par
  `GET …/classement/moi` à chaque connexion STOMP.
- Message d'attente (« Prochaine question bientôt… », maquette) avec trois points animés ; retour automatique sur E8, saisie
  remise à zéro, à la question suivante.
- **Écran d'attente (QUIZZARD-179, `CarteAttente`)**, quand il n'y a rien d'autre à afficher : titre du quiz, « Tu participes
  sous le pseudo … », points animés et « En attente du lancement du quiz… » ou « En attente de la prochaine question… »
  (textes **à valider**). La question arrive toute seule, sans recharger.
- Session expirée : retour direct à E7 (`/rejoindre/:codeAcces`), avec « Ta session a expiré, rejoins le quiz à nouveau. »
  au-dessus du formulaire, le jeton étant supprimé (QUIZZARD-226). Si le quiz est terminé et qu'un rang est connu, E9 reste
  affiché avec ce rang.

### E10 – Résultats de la séance (enseignant, ordinateur) · UC17, UC18

- Séances du cours : date, quiz, nombre de participants ; sélection = détail.
- Résultats par question : taux de réussite, répartition des réponses, temps moyen.
- Résultats par participant : rang, pseudonyme ou identité (quiz noté), score, détail des réponses ; participants à
  identité non vérifiée signalés.
- « Réponses libres à corriger » avec le nombre de réponses à examiner : ouvre E11.
- Répartition d'un QCM : vignette de l'image d'une proposition dans la légende (QUIZZARD-147), « image » lu à la place
  d'un libellé vide.
- « Exporter en CSV » : télécharge les résultats de la séance choisie.
- Un quiz noté qui a encore des réponses à examiner est signalé comme non utilisable pour l'évaluation.

**Liste des séances (QUIZZARD-191)**, sur `/cours/:idCours/resultats` : `EcranSeances`, ouverte par « Résultats » (E2),
même avec une seule séance. Une ligne par séance terminée, de la plus récente à la plus ancienne : date et heure, quiz,
« Noté » ou « Non noté », participants ; un clic ouvre E10. Retour : « ← Mes cours ». États : chargement, erreur avec
« Réessayer », aucune séance terminée. Aucune maquette : textes et mise en page **à valider**.

En place pour l'UC17 (lecture seule) sur `/cours/:idCours/resultats?seance={idSession}` : `EcranResultats` branché par le hook
`useResultatsCours`. Maquette : `docs/maquettes/E10.png` (figure 38). En-tête blanc (logo, « ← Séances », « Résultats ·
titre du cours », étiquette « Cours archivé », filtres « Noté », « Étudiant… », « Date » et sélecteur de séance : date,
heure, quiz, noté ou non, participants) ; titre « Séance du 6 octobre » et résumé ; éléments 4 et 5 **désactivés** (« À
venir (UC16) » tant que E11 n'est pas branchée, « À venir (UC18) ») ; quatre cartes de synthèse (une carte sans valeur du back est masquée, aucune
moyenne n'est calculée par le front) ; une ligne par question (énoncé coupé sur une ligne, type, barre segmentée,
taux de réussite, temps moyen) ; tableau des participants (rang, identité en quiz noté seulement, pseudo, points par
question, total) avec en-têtes et colonnes d'identification collants, défilant dans sa carte, sans virtualisation
(300 participants sur 20 questions). **Jamais la couleur seule** : la barre de répartition est décrite aux lecteurs
d'écran et sa légende écrit chaque catégorie avec son nombre ; un participant à identité non vérifiée porte une icône
et le texte « identité non vérifiée », **en quiz noté seulement** (le back met `identiteVerifiee` à faux pour tous les
participants d'un quiz non noté). « Étudiant… » filtre les lignes du tableau de la séance affichée, sans appel réseau
(plan UC17, Q1). Le focus passe au titre de la séance après un choix, une zone polie annonce « Résultats de la séance du
… ». États : chargement, erreur (message du dossier, référence de la requête, « Réessayer »), aucune séance, filtres sans
résultat ; une erreur du détail laisse la liste et les filtres utilisables. Libellés absents de la spec :
`resultat/presentation/libellesResultats.ts` **(à valider)**. Démo : `/demo/resultats` (développement).

### E10Bis – Résultats d'un classement (enseignant, ordinateur) · QUIZZARD-223

Hors du cahier des charges, accepté par l'équipe et le client. Pas de maquette propre : même apparence que E10 (figure 38),
mêmes styles et composants ; textes **à valider**.
`/classements/:idClassement/resultats` : `EcranResultatsClassement`, hook `useResultatsClassement`, ouvert par « Voir les
résultats » (E4).

- En-tête : « ← Mes classements », « Résultats du classement », filtre « Étudiant… » et sélecteur de classement. Titre : nom
  du classement ; résumé : quiz, cours, participants, simple ou cumulé.
- Quatre cartes : participants, quiz reliés, séances jouées, meilleur score.
- Une ligne par séance (au lieu d'une ligne par question), de la plus ancienne à la plus récente : quiz (ouvre la séance dans
  E10), cours, date, noté ou non, participants, puis barre de réussite, réussite moyenne et temps moyen donnés par le serveur
  (tiret si la séance n'a pas pu être lue). Une séance terminée sans participant n'est pas listée : le classement ne la
  compte pas. Les quiz sans séance jouée sont cités dessous.
- Participants : rang, pseudonyme, nombre de séances, total ; ex aequo au même rang. Pseudonymes seulement. Une ligne par
  personne, scores additionnés : reconnue par le back à son identifiant LDAP (quiz noté) ou à son pseudonyme, sans tenir
  compte des majuscules (quiz non noté).
- Un clic sur un pseudonyme ouvre ses points par séance et par question (QUIZZARD-225). Si la personne ne peut pas être
  retrouvée à coup sûr dans les séances (homonymes, séance illisible), un message remplace le détail.
- États : chargement, erreur avec « Réessayer » (celle des séances laisse le tableau affiché), aucune séance jouée.
- Pas encore possible sans le back : réponses choisies par un étudiant (seuls ses points sont donnés, comme dans E10),
  identité des étudiants, export CSV.

### E11 – Correction des réponses libres (enseignant, ordinateur) · UC16

- Énoncé et motifs acceptés (lecture seule).
- Groupes de réponses identiques : réponse, nombre d'étudiants, statut (acceptée par les motifs, à examiner).
- « Valider » / « Refuser » par groupe ; la décision manuelle prime sur les motifs.
- « Ajouter un motif » : appliqué aux réponses de la séance.
- Effet sur les scores : participants et scores modifiés, mis à jour à chaque décision.
- « Enregistrer et recalculer » : recalcule scores et classements.

En place pour l'UC16 sur `/cours/:idCours/resultats/:idSession/corrections/:idQuestion` : `EcranCorrection` branché par le
hook `useCorrection`. Maquette : `docs/maquettes/E11.png` (figure 39). En-tête (logo, « Correction des réponses libres »,
« ← Résultats »), énoncé en titre de niveau 2 qui reçoit le focus à l'ouverture, motifs de la question en pastilles
(lecture seule), puis deux colonnes : tableau des groupes (réponse, nombre d'étudiants, statut **écrit**, « Valider » /
« Refuser » en bascule `aria-pressed`, marque « À enregistrer » sur les choix pas encore envoyés) et panneau violet
« Effet sur les scores ». **Rien n'est écrit avant « Enregistrer et recalculer »** : les choix sont locaux, un retour à
l'état enregistré annule le choix local, et l'écran prévient avant de quitter la page s'il reste des choix. Le back ne
donne l'effet qu'**après** l'enregistrement (ni simulation, ni route de recalcul) : avant, le panneau dit combien de
décisions sont à enregistrer ; après, il montre le total de points gagnés ou perdus et la liste des participants
modifiés (pseudonyme, ancien → nouveau score, jamais l'identité). Le champ « Motif à tester » (mode « Texte » ou
« Expression régulière ») **teste** un motif sur les groupes à examiner et propose « Valider » pour ceux qu'il accepte,
sans écraser un choix déjà fait ; le motif n'est pas ajouté à la question (verrouillée depuis la séance), les décisions
enregistrées font foi. La réponse d'un étudiant est affichée comme texte seulement, coupée en CSS avec le texte complet
en infobulle. Sur petit écran le tableau défile dans sa zone (région au clavier), pas la page. Erreurs : messages du
dossier (409 « La correction se fait après la séance : clôturez-la d'abord. », 422 « Les réponses ont changé : rechargez la
page. » avec « Recharger », etc.), référence de la requête, « Réessayer », « Retour aux résultats » ; les décisions locales
sont conservées. Libellés absents de la spec : `resultat/presentation/libellesCorrection.ts` et
`domain/erreursCorrection.ts` **(à valider)**, dont « Tester un motif » (la maquette dit « + Ajouter un motif »). Démo :
`/demo/correction` (développement).

### E12 – Administration (administrateur, ordinateur) · UC19, UC20

Écran réservé à l'administrateur ; il ne montre ni les réponses, ni les scores, ni l'identité des participants (cahier
§5.2.10, maquette figure 40).

- Élément 1 « Se déconnecter » ; alerte visible au-delà du seuil réglé (UC19).
- Élément 2 « Occupation du serveur » : jauge de l'espace utilisé et disponible, seuil d'alerte, part de l'historique
  des séances, fichiers orphelins (UC19).
- Élément 3 « Contenus, du plus volumineux au plus léger » : enseignant, cours ou quiz, taille, séances conservées,
  dernière séance.
- Élément 4 « Fichiers orphelins » : nom, taille, date (fichiers sans cours ni quiz associé).
- Élément 5 « Supprimer » : un bouton par ligne, fenêtre de confirmation ; affiche l'espace libéré et rappelle que
  l'historique des séances est conservé (UC20).
- Élément 6 « Journal des actions » : date, action, contenu, espace libéré, en lecture seule (UC19).

En place pour l'UC20 sur `/administration` : `EcranAdministration` branché par le hook `useSuppressionContenus`
(`features/administration`). En-tête (logo, « Administration • Stockage », nom et « Se déconnecter » fournis par
`app`), puis deux colonnes comme la maquette : tableau des contenus (éléments 3 et 5 ; titre et version d'un cours,
type écrit sous le titre, pastille « Archivé », « – » sans séance ; tailles « 1,8 Go », « 640 Mo », dates « 12 sept. »)
avec le rappel vert de la maquette (« Supprimer retire les fichiers volumineux : l'historique des séances (questions,
réponses, scores) est toujours conservé. »), et liste des fichiers orphelins (éléments 4 et 5). Chaque « Supprimer » a
un nom accessible qui cite le contenu. La **fenêtre de confirmation** (`<dialog>` modal, focus sur « Annuler », Échap =
« Annuler ») annonce l'**impact** avant tout envoi (cahier, figure 26) : un cours ou un quiz qui a des séances sera
**archivé** et ses fichiers volumineux supprimés, sans séance il sera supprimé entièrement ; un fichier orphelin est
supprimé ; l'action est irréversible hors sauvegarde quotidienne. Un seul envoi (verrou contre le double clic) ; après
le succès, l'espace libéré et le rappel de l'historique s'affichent dans une zone annoncée (`role="status"`), la ligne
disparaît ou passe « Archivé », puis les deux listes sont relues. La jauge (2) et le journal (6) viendront avec l'UC19.
Routes du back **proposées, à valider** ; libellés absents de la spec (fenêtre de confirmation, messages d'erreur et de
succès, listes vides) dans `administration/presentation/libellesAdministration.ts` et
`domain/erreursAdministration.ts` **(à valider)**. Démo : `/demo/administration` (développement).

### E13 – Présentation du cours (écran projeté) · QUIZZARD-181

En place sur `/cours/:idCours/presentation/:idSession` (`app/EcranPresentationCours.tsx`), d'après les maquettes du ticket ;
absent du cahier des charges et du dossier de conception **(à valider)**. Ouvert par « Lancer » pour un quiz non noté en
passage manuel ; un quiz noté ou en passage automatique garde E5. Libellés : `cours/presentation/libellesPresentation.ts`
**(provisoires)**.

- En-tête : titre du cours, « Page 2 / 5 » (ou « Question 1 / 2 », « Classement »), nombre de connectés en direct.
- Page du PDF en grand, entière et nette, selon la place disponible.
- QR code et lien dès la première page, en colonne à droite, avec le nombre de questions à poser. Un lien long réduit le QR
  code (128 px au moins).
- Page de quiz : rien ne démarre seul et l'énoncé n'est pas montré. « Lancer la question » ouvre E5. Sinon, un message :
  question déjà posée ; question d'un autre quiz, non lançable dans cette séance ; question précédente non posée, avec un
  bouton pour y aller.
- Page de classement : « Afficher le classement » ouvre E6.
- Bande des repères : pages, Q1, Q2, trophée ; « Q » en pointillés pour une question d'un autre quiz. Cliquable ; seul le
  repère courant prend le focus.
- « Précédent » et « Suivant », flèches gauche et droite, Page préc. et Page suiv. (télécommandes).
- « Clore le quiz », avec confirmation : la présentation se termine aussi. La séance n'est jamais terminée toute seule après
  la dernière question, pour finir le cours.
- PDF illisible : message, « Réessayer » et « Continuer sans le cours » (E5).

### États communs

Chaque écran prévoit un état chargement, un état erreur (message `error` du back, `request_id` pour un incident) et
un état vide (« Aucun cours pour l'instant », etc.).

## 6. Conventions de code

### Langue et nommage

- **Code métier en français** : composants, hooks, types, variables (`ListeCours`, `useSeanceEnDirect`,
  `tempsRestantMs`). Les termes techniques imposés restent en anglais (`props`, `ref`, `Provider`, `reducer`).
- Textes de l'interface en français, avec les accents.
- Composants et types : `PascalCase` ; fonctions et variables : `camelCase` ; constantes : `MAJUSCULES_AVEC_TIRETS_BAS`.
- Un composant par fichier, nommé comme le composant (`CarteCours.tsx`) ; hooks dans des fichiers `useXxx.ts`.
- Types des DTO du back : mêmes noms de champs que le JSON (`idCours`, `dureeParDefautSec`).

### Composants et couches

- Composants fonctionnels et hooks uniquement.
- Un composant de `presentation` reçoit ses données par ses props ou par un hook de `application` ; il n'appelle
  jamais `fetch` ni le client STOMP.
- La logique pure (calculs, validations, transformations) va dans `domain`, sans React, pour être testée seule.
- Composants réutilisables de la charte dans `shared/ui` ; un composant propre à une feature reste dans sa feature.
- TypeScript strict dans l'esprit : pas de `any` sans commentaire qui le justifie ; règles ESLint du dépôt respectées.

### Styles

- Variables CSS de la charte (§1) pour les couleurs, tailles et espacements.
- Méthode d'organisation des styles **à choisir** par l'équipe (par exemple les CSS Modules, pris en charge par Vite
  sans dépendance supplémentaire) ; une fois choisie, elle est notée ici.
- Aucune feuille de style, police ou icône chargée depuis l'extérieur.

### Erreurs et messages

- Les messages d'erreur du back (`error`) sont déjà en français et sans donnée personnelle : les afficher tels quels.
- Une seule apostrophe dans les textes : la droite (`'`), jamais la courbe (`’`), même quand le dossier de conception
  en met une (QUIZZARD-65). La règle ESLint `no-restricted-syntax` de `eslint.config.js` refuse `’` dans le code.
- Pour un `422`, afficher chaque message de `champs` sous le champ concerné.
- Notification ponctuelle (succès d'une action, refus d'une action, envoi en cours) : pop-in `PopIn` dans
  `ZonePopIns` (`shared/ui`), en haut à droite, hors du flux, pour ne pas décaler l'en-tête (QUIZZARD-64). Elle
  disparaît seule après 6 s, sauf si elle porte une action (« Recharger », « La reprendre », « Autoriser »), une
  référence d'erreur à noter, ou signale un envoi en cours (retirée à la fin de l'envoi) ; bouton « Fermer la
  notification ». Toutes les `ZonePopIns` d'une page se rassemblent dans un seul conteneur (portail) : les pop-ins
  s'empilent sans se superposer. Concernés : import et insertion de page (E2, E3), « Lancer » (question incomplète,
  refus, séance déjà ouverte, annuaire indisponible), échec de la déconnexion, erreur d'une commande sur E5. Les
  erreurs qui empêchent l'écran de s'afficher et les erreurs de champ restent dans la page.
- Pas de donnée personnelle dans `console.log` ; pas de `console.log` oublié dans le code fusionné.

### Tests

Vitest et React Testing Library (`npm test`), fichiers `*.test.ts(x)` à côté du code testé. Attendu : tests unitaires de `domain`, tests de composants des écrans (états chargement,
erreur, vide, nominal), noms de tests en français qui décrivent le comportement.
