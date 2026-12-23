# Plan – QUIZZARD-181 « Présenter le cours en séance » (front seul, écran projeté)

« Lancer » ouvre un nouvel écran projeté **E13 « Présentation du cours »** : les pages du PDF défilent dans
l'application et chaque question se lance à sa place. Branche `FIX/181-presenter-cours`, depuis `develop`. Contrat du
back inchangé (`docs/API.md` du back, §3.2 et §3.4). Maquettes : images du ticket QUIZZARD-181.

Hors périmètre (demandent le back) : pages du PDF sur les téléphones, événement « page courante », réglage « Cours en
séance » par page. Les écrans étudiants ne changent pas.

## 1. Décisions

| # | Décision |
|---|---|
| D1 | **Route** `/cours/:idCours/presentation/:idSession?etape=N`, en `lazy` : l'état de séance donne `idQuiz` mais pas `idCours`. `etape` = rang (à partir de 1) dans l'ordre de l'éditeur (`listeAffichee`) : un rechargement garde la page. Sans `etape` (lancement, reprise) : première page, ou page qui suit la dernière question posée. |
| D2 | **E5 et E6 ouverts depuis E13** portent `?cours=…&etape=…` dans leur adresse (et non dans l'état de navigation, perdu après une reconnexion). Sans ces paramètres, ils gardent leur comportement actuel. `depuis=question` sur E6 : ouvert depuis E5, il y revient. |
| D3 | **Une seule entrée d'historique** pour E13, E5 et E6 (`replace`) : « Précédent » du navigateur ramène à l'éditeur, jamais à une page déjà passée. |
| D4 | **État d'une page de quiz** : fonction pure `cours/domain/presentationCours.ts` (à lancer, déjà posée, autre quiz, précédente non posée), à partir du rang de la question dans le quiz et de `position`. |
| D5 | **Lancer une question** : la séance est relue juste avant `POST …/questions/suivante`, envoyé seulement si la question de la page est bien la prochaine. La commande ne part donc jamais après la dernière question : elle terminerait la séance. |
| D6 | **Question ouverte** (lancée, rechargement, retour, autre onglet) : E13 mène à E5. C'est aussi le seul passage de E13 à E5 après « Lancer la question ». |
| D7 | **« Lancer »** : quiz non noté et passage manuel (`GET /api/quiz/{idQuiz}/deroule`) → E13. Quiz noté, passage automatique, quiz d'un autre cours, ou déroulé illisible → E5, inchangé. |
| D8 | **PDF** : un seul téléchargement et un seul document ouvert pour toute la présentation. Une route parente de E13, E5 et E6 (`app/PresentationEnSeance.tsx`) garde le document pendant les questions et les classements ; il est fermé à la fin de la séance, en sortant de ces écrans, et pour un autre cours ou une nouvelle version. E5 seul ne lit pas le PDF. Au retour sur E13, les pages insérées sont relues sans bloquer l'affichage. Page ajustée à la place disponible (largeur et hauteur) et nette en haute densité. |
| D9 | **PDF illisible** : message, « Réessayer », et « Continuer sans le cours » vers E5 : une séance ouverte n'est jamais bloquée. |
| D10 | **Clavier** : flèches gauche et droite, et Page préc. / Page suiv. (télécommandes de présentation). |
| D11 | **Assemblage** dans `src/app/EcranPresentationCours.tsx` : `cours` et `seance` ne s'importent pas. Ce que E5 et E13 partagent (messages, connectés, confirmation, erreur) devient de petits composants de `seance`. |

## 2. Étapes

- [x] Domaine : ordre des étapes, état d'une page de quiz, étape de reprise, tests
- [x] `usePresentationCours` : lecture du cours, des pages et du PDF
- [x] Composants : page du PDF ajustée, page de quiz, page de classement, bande des repères
- [x] `useSeanceEnDirect` : `lancerQuestion(rang)` avec relecture (D5)
- [x] E13 : assemblage, route, clavier
- [x] E5 « Retour au cours », E6 « Page suivante du cours »
- [x] « Lancer » et reprise : choix entre E13 et E5
- [x] Tests des écrans et des routes
- [x] Documentation : `ARCHITECTURE.md`, `DESIGN.md`, `API.md`, `TODO.md`
- [x] Parcours complet avec le vrai back
- [x] PDF gardé ouvert entre E13, E5 et E6 (D8), tests du nombre de téléchargements et de la libération
- [x] Nouvelle mesure de « Retour au cours » avec un PDF de 48 Mo à 50 Mbit/s : 0,2 à 0,6 s (7,8 s avant), un seul téléchargement

## 3. À faire valider

- Libellés nouveaux (`cours/presentation/libellesPresentation.ts`, « Retour au cours », « Page suivante du cours »).
- Cahier des charges et dossier de conception : E13, UC21 « Présenter le cours en séance », révision de l'UC7.
