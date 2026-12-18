# Cas d'utilisation : S'authentifier (UC1)

> **Dossier de conception de l'UC1, rédigé par l'équipe (QUIZZARD-199).** Le dossier `Sae Kahoot` V1.1 ne détaille
> pas l'UC1 (partie 1.5 : « les autres (UC1, UC6, UC15 et UC18 à UC20) seront complétés dans une version
> ultérieure »). Cette fiche part de ce que le cahier des charges fixe déjà : fiche UC1 (§3.1.1, Figure 3), écran E1
> (§5.2.1, Figure 28, maquette), contraintes de sécurité (§4.3), de protection des données (§4.4) et de service (§4.8),
> table `ENSEIGNANT` du MLD, routes `/api/auth/**` du `docs/API.md` du back (§3.1). Les textes repris de ces sources le
> sont mot pour mot. Le reste est une **proposition de l'équipe**, signalée « (proposé) », à valider avec le client
> (A. Bossard), M. Groff (annuaire) et le Dev Back (QUIZZARD-198).

## Définition

En tant qu'enseignant ou administrateur,
Je souhaite me connecter avec mon identifiant et mon mot de passe de l'annuaire de l'IUT,
Afin d'accéder à mon espace enseignant (E2 « Mes cours ») ou, pour l'administrateur, à l'écran d'administration
(E12).

**Acteurs :** Enseignant, administrateur, annuaire LDAP de l'IUT (système externe, lecture seule).

**Objets métier :** Enseignant (table `enseignant` : `identifiant_ldap` unique, `nom`, `prenom`, `origine_compte`
`LDAP` ou `LOCAL`, `role` `ENSEIGNANT` ou `ADMINISTRATEUR`, `mot_de_passe_hash` seulement pour un compte `LOCAL`) et
JournalEvenement (connexions et actions sensibles).

**Écrans :** E1 « Connexion », éléments 1 « Identifiant », 2 « Mot de passe », 3 « Se connecter » et 4 « Message
d'erreur » ; puis E2 « Mes cours » (enseignant) ou E12 « Administration » (administrateur). Sur E2 et E12, « Se
déconnecter » ferme la session et revient à E1.

**Hors périmètre :** connexion des étudiants à un quiz noté (UC15, élément E7-4), contenu de l'écran E12 (UC19,
UC20), création des comptes provisoires (faite par le back, au déploiement).

## Informations nécessaires

Identifiant et mot de passe de l'annuaire LDAP de l'IUT (en attendant l'intégration du LDAP, comptes provisoires de
l'application, « Points à clarifier », point 4).

## Règles

Reprises de la fiche UC1 (§3.1.1.4), du §4.3 et du §4.8 :

1. Seuls les comptes de l'annuaire ayant le rôle enseignant accèdent à l'espace enseignant ; ce rôle est lu dans
   l'annuaire (attribut ou groupe, à obtenir auprès de M. Groff, « Points à clarifier », point 5) et un compte
   étudiant n'ouvre jamais cet espace.
2. Le rôle d'administrateur, lu lui aussi dans l'annuaire, n'ouvre que l'écran d'administration (E12), jamais
   l'espace enseignant.
3. Le nombre de tentatives successives est limité. La session expire après une période d'inactivité.
4. Aucun mot de passe conservé par l'application pour un compte de l'annuaire ; liaison chiffrée (LDAPS ou
   équivalent).
5. En cas d'échec, un message d'erreur générique s'affiche (E1), sans préciser le champ erroné.
6. Annuaire LDAP indisponible : les enseignants déjà connectés poursuivent leur séance (jeton de session) ; les
   nouvelles connexions enseignant sont refusées avec un message explicite.
7. Journalisation des connexions (enseignants).
8. Mention d'information affichée à la connexion enseignant (E1) : finalité, base légale, durée de conservation,
   contact.

Précisions de l'équipe (proposé) :

- **Profil créé à la première connexion** (Figure 3 : « créer le profil à la 1re connexion ») : une ligne
  `enseignant` (`origine_compte` = `LDAP`) avec l'identifiant, le nom, le prénom et le rôle lus dans l'annuaire. Le
  nom, le prénom et le rôle sont relus à chaque connexion : un changement dans l'annuaire est repris.
- **Comptes provisoires** (`origine_compte` = `LOCAL`) : créés par le back au déploiement, mot de passe haché en
  BCrypt ; ils disparaissent quand l'annuaire est intégré.
- **Session** : session HTTP côté serveur, cookie `HttpOnly` (`docs/API.md` du back) ; nouvel identifiant de session
  à la connexion (protection contre la fixation de session) et nouveau jeton CSRF. Durée d'inactivité : 2 heures,
  comme la fermeture d'une séance sans activité (« Points à clarifier », proposition de l'équipe), à valider.
- **Limite des tentatives** : 5 échecs successifs pour un même identifiant bloquent cet identifiant 15 minutes ; un
  succès remet le compteur à zéro. Le blocage ne révèle pas si le compte existe : il s'applique aussi à un
  identifiant inconnu.
- **Écran d'arrivée** : un enseignant renvoyé vers E1 par une session expirée retrouve l'écran qu'il avait demandé
  (paramètre `retour`, chemin interne à l'application seulement) ; sinon E2. Un administrateur arrive toujours sur
  E12.

## Cas d'erreur

| Cas | Exception levée (couche) (proposé) | HTTP | Code | Message affiché | Source du message |
|---|---|---|---|---|---|
| Identifiant inconnu, mot de passe faux, ou compte sans rôle enseignant ni administrateur (compte étudiant) | `IdentifiantsInvalidesException` (domaine), levée par le cas d'usage | 401 | `IDENTIFIANTS_INVALIDES` | « Identifiant ou mot de passe incorrect. Vérifiez vos informations et réessayez. » | Maquette E1, élément 4 |
| Identifiant ou mot de passe absent | Validation du controller (`@NotBlank`) | 400 | `REQUETE_INVALIDE` | « Certaines valeurs sont invalides. » | `docs/API.md` du back (codes de statut) |
| Trop de tentatives successives | `TentativesDepasseesException` (domaine), levée par le limiteur | 429 | `TENTATIVES_DEPASSEES` | « Trop de tentatives de connexion. Réessayez dans quelques minutes. » | Proposé |
| Annuaire LDAP indisponible | `AnnuaireIndisponibleException` (infrastructure), levée par l'adaptateur LDAP | 503 | `ANNUAIRE_INDISPONIBLE` | « L'annuaire de l'IUT ne répond pas. Réessayez plus tard. » | Proposé (le cahier §4.8 demande « un message explicite ») |
| Erreur imprévue (base de données…) | Erreur d'accès aux données (Spring) | 500 | `ERREUR_SERVEUR` | « Une erreur est survenue. Réessayez dans un instant. » | `docs/API.md` du back |
| Serveur injoignable (panne réseau, côté navigateur) | — (aucune réponse) | — | — | « Le serveur ne répond pas. Vérifiez votre connexion et réessayez. » | Proposé |
| Session expirée ou absente sur un écran enseignant ou administrateur | Filtre Spring Security | 401 | — | Aucun message : retour à E1, puis à l'écran demandé après la connexion | `docs/API.md` du front (§2) |
| Administrateur sur une route enseignant, enseignant sur `/api/admin/**` | Filtre Spring Security | 403 | — | Aucun message : le front ouvre l'écran du rôle (E12 ou E2) | `docs/API.md` du back (codes de statut) |

Le `401` ne dit jamais lequel des deux champs est faux, ni si le compte existe. Le code `IDENTIFIANTS_INVALIDES` sert
aux tests et aux journaux ; le front ne s'en sert pas pour choisir le message (tout `401` de la connexion affiche le
message de la maquette).

## Diagrammes

### Diagramme des étapes fonctionnelles du CU

Repris de la Figure 3 du cahier (UC1 – S'authentifier : traitements et calculs), précisé par l'équipe. Trois couloirs :
**Enseignant ou administrateur**, **Navigateur (React)**, **Serveur (Spring Boot)** ; l'annuaire LDAP est appelé par le
serveur.

1. *Utilisateur* — « Saisir identifiant et mot de passe (E1) ».
2. *Navigateur* — Décision « Les deux champs sont remplis ? »
   - **[non]** : « Se connecter » reste désactivé, retour à l'étape 1.
   - **[oui]** : « Se connecter » devient actif.
3. *Utilisateur* — « Cliquer sur « Se connecter » (E1-3) » ou appuyer sur Entrée.
4. *Navigateur* — « Demander le jeton CSRF : GET /api/auth/csrf » (une fois, gardé en mémoire), puis « Envoyer :
   POST /api/auth/connexion {identifiant, motDePasse} ». Le bouton est désactivé pendant l'envoi.
5. *Serveur* — « ConnexionController.connecter(requete) ».
6. *Serveur* — Décision « Requête valide ? (@Valid) »
   - **[non]** : « 400 REQUETE_INVALIDE », puis fin.
7. *Serveur* — « SeConnecterUseCase.executer(identifiant, motDePasse) ».
8. *Serveur* — Décision « Trop de tentatives pour cet identifiant ? (LimiteurTentatives) »
   - **[oui]** : « 429 TENTATIVES_DEPASSEES », journalisé, puis fin.
9. *Serveur* — « Transmettre à l'annuaire (mot de passe non conservé) » : `AnnuaireComptes.authentifier(…)`
   (adaptateur LDAP, ou comptes provisoires `LOCAL` tant que l'annuaire n'est pas intégré).
10. *Serveur* — Décision « Annuaire joignable ? »
    - **[non]** : « 503 ANNUAIRE_INDISPONIBLE », journalisé, puis fin.
11. *Serveur* — Décision « Compte valide, rôle enseignant ou administrateur ? »
    - **[non]** : échec compté par le limiteur, « 401 IDENTIFIANTS_INVALIDES », journalisé ; *Navigateur* : « Message
      d'erreur générique (E1-4) », retour à l'étape 1.
12. *Serveur* — « Ouvrir la session ; créer le profil à la 1re connexion » : `EnseignantRepository` (lecture, création
    ou mise à jour du nom, du prénom et du rôle), nouvel identifiant de session, compteur d'échecs remis à zéro,
    `JournalEvenements.evenement(CONNEXION)`.
13. *Serveur* — « 200 OK + profil {idEnseignant, nom, prenom, role} », cookie de session.
14. *Navigateur* — « Oublier le jeton CSRF (il change avec la session) », puis décision « Rôle ? »
    - **[ADMINISTRATEUR]** : « Accéder à E12 », fin.
    - **[ENSEIGNANT]** : « Accéder à l'écran demandé (`retour`), sinon à E2 », fin.

### Diagramme de séquence

**Participants :** Utilisateur, Navigateur (React), Spring (Security + MVC), ConnexionController, SeConnecterUseCase,
LimiteurTentatives, AnnuaireComptes (LDAP ou comptes provisoires), EnseignantRepository, JournalEvenements.

1. Utilisateur → Navigateur : « saisit identifiant et mot de passe, clique sur « Se connecter » ».
2. Navigateur → Spring : « GET /api/auth/csrf » (premier besoin seulement) ; retour « jeton ».
3. Navigateur → Spring : « POST /api/auth/connexion {identifiant, motDePasse} » (en-tête `X-XSRF-TOKEN`).
4. Spring → ConnexionController : « connecter(requete) » ; ConnexionController → SeConnecterUseCase :
   « executer(identifiant, motDePasse) ».
5. SeConnecterUseCase → LimiteurTentatives : « verifier(identifiant) ».
6. **alt** *[bloqué]* (rouge) : ⇢ Navigateur « 429 » ; Navigateur ⇢ Utilisateur « message ».
7. SeConnecterUseCase → AnnuaireComptes : « authentifier(identifiant, motDePasse) » ; retour « CompteAnnuaire
   {identifiant, nom, prenom, role} » ou échec.
8. **alt**
   - *[annuaire injoignable]* (rouge) : ⇢ Navigateur « 503 » ; Navigateur ⇢ Utilisateur « message ».
   - *[échec ou rôle étudiant]* (rouge) : SeConnecterUseCase → LimiteurTentatives « echec(identifiant) » ;
     → JournalEvenements « evenement(CONNEXION_REFUSEE) » ; ⇢ Navigateur « 401 » ; Navigateur ⇢ Utilisateur « message
     générique (E1-4) ».
   - *[succès]* (vert) : SeConnecterUseCase → EnseignantRepository « trouverParIdentifiant(identifiant) » puis
     « enregistrer(enseignant) » (création ou mise à jour) ; → LimiteurTentatives « reussite(identifiant) » ;
     → JournalEvenements « evenement(CONNEXION) » ; ConnexionController → Spring « ouvrir la session (nouvel
     identifiant) » ; ⇢ Navigateur « 200 + ProfilResponse + cookie ».
9. Navigateur → lui-même : « oublier le jeton CSRF » ; Navigateur ⇢ Utilisateur « E2, écran demandé ou E12 ».

**Déconnexion** : Navigateur → Spring « POST /api/auth/deconnexion » (CSRF) ; Spring invalide la session ⇢ « 204 » ;
Navigateur → Spring « GET /api/auth/csrf » (nouveau jeton) ; Navigateur ⇢ Utilisateur « E1 ».

**Garde des écrans** : à l'ouverture d'un écran enseignant ou de E12, Navigateur → Spring « GET /api/auth/moi » ;
`401` ⇢ E1 (avec `retour` pour un écran enseignant) ; rôle qui ne correspond pas à l'écran ⇢ écran du rôle.

## Services API

Contrat des routes du `docs/API.md` du back (§3.1), précisé par l'équipe :

| Méthode | Route | Accès | Corps envoyé | Réponse |
|---|---|---|---|---|
| `GET` | `/api/auth/csrf` | Public | — | `200` jeton CSRF (forme du corps à fixer par le back, question A3 du `docs/API.md` du front) |
| `POST` | `/api/auth/connexion` | Public, CSRF | `{identifiant, motDePasse}` (chaînes non vides) | `200` `{idEnseignant, nom, prenom, role}` + cookie de session ; erreurs du tableau ci-dessus |
| `GET` | `/api/auth/moi` | Ens. ou Admin | — | `200` `{idEnseignant, nom, prenom, role}` ; `401` si non connecté |
| `POST` | `/api/auth/deconnexion` | Ens. ou Admin, CSRF | — | `204` ; `401` si la session est déjà fermée |

`role` vaut `ENSEIGNANT` ou `ADMINISTRATEUR`. Les erreurs suivent le format commun `{error, request_id, code}`. Le mot
de passe n'apparaît dans aucun journal, aucun message d'erreur ni aucune réponse.

## Écran E1 – Connexion

Repris du cahier (§5.2.1) et de la maquette (Figure 28) :

| N° | Élément | Type et contenu | Règles et comportement |
|---|---|---|---|
| 1 | Identifiant | Champ texte ; identifiant de l'annuaire LDAP | Obligatoire |
| 2 | Mot de passe | Champ masqué | Obligatoire |
| 3 | Se connecter | Bouton | Actif quand les deux champs sont remplis ; interroge l'annuaire ; succès : accès à E2 (enseignant) ou à E12 (administrateur) |
| 4 | Message d'erreur | Texte rouge | Affiché après un échec ; message générique, sans préciser le champ erroné |

Textes de la maquette : titre « Connexion enseignant », libellés « Identifiant » et « Mot de passe », bouton « Se
connecter », note « Compte de l'annuaire de l'IUT. Le mot de passe n'est pas conservé. », panneau de gauche « Des
cours qui répondent. » et « Importez votre cours, glissez-y des quiz, animez-les en séance. », logo de l'IUT et
touches A, B, C, D. La mention d'information (règle 8) s'ajoute sous la note (proposé : lien vers la page
`/mention-information`).

## Points à valider

| # | Point | Proposition |
|---|---|---|
| V1 | Attribut ou groupe de l'annuaire qui porte les rôles enseignant et administrateur (M. Groff, point 5) | Aucune : en attendant, `role` des comptes provisoires |
| V2 | Seuil et durée du blocage après des échecs successifs | 5 échecs, 15 minutes, par identifiant |
| V3 | Durée d'inactivité avant l'expiration de la session | 2 heures |
| V4 | Messages proposés (429, 503, panne réseau) | Ceux du tableau des cas d'erreur |
| V5 | Message sur E1 après une session expirée | Aucun (le cahier n'en prévoit pas) |
| V6 | Titre « Connexion enseignant » aussi pour l'administrateur | Gardé (maquette) |
