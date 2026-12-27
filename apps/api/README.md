# API de Guinea Pig Foliii (`apps/api`)

API Hono servie par Vercel Functions (`api/index.ts` importe `apps/api/dist/app.js`, construit
par `pnpm build:api`). Le jeu lit et écrit tout par ici ; le navigateur ne parle jamais à
Supabase directement (pas de clé Supabase dans le jeu pour J4).

Messages : `packages/protocol/src/compte.ts`. Toute erreur a la forme `{ erreur: CodeErreur }`.
Les réponses portent `Cache-Control: no-store`. Corps limité à 300 Ko (sinon 413).

## Routes

| Route                                                                      | Jeton  | Réponse                                                                                                                                                                                     | Erreurs                                                                                                                                                                                    |
| -------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/health`                                                          | non    | 200 `Sante`                                                                                                                                                                                 | (marche même sans variables Supabase)                                                                                                                                                      |
| `POST /api/compte/creer`                                                   | non    | 201 `{ session, joueur, ferme, revision }`                                                                                                                                                  | 400 `pseudoInvalide` / `pseudoRefuse` / `codeSecretCourt` / `codeSecretFacile` / `invitationInvalide` / `fermeInvalide`, 409 `pseudoPris` (seulement avec une invitation valide), 500, 503 |
| `POST /api/compte/entrer`                                                  | non    | 200 `{ session, joueur }`                                                                                                                                                                   | 401 `identifiantsFaux` (aussi au-delà de 10 essais ratés en 15 min pour ce pseudo, ou 30 pour cette IP), 503                                                                               |
| `POST /api/compte/rafraichir`                                              | non    | 200 `{ session }`                                                                                                                                                                           | 401 `nonConnecte`, 503                                                                                                                                                                     |
| `GET /api/compte/moi`                                                      | oui    | 200 `{ joueur }`                                                                                                                                                                            | 401 `nonConnecte`                                                                                                                                                                          |
| `GET /api/ferme`                                                           | oui    | 200 `{ ferme \| null, revision }`                                                                                                                                                           | 401                                                                                                                                                                                        |
| `PUT /api/ferme`                                                           | oui    | 200 `{ revision }`                                                                                                                                                                          | 400 `fermeInvalide`, 409 `{ erreur: 'conflit', ferme, revision }`, 401                                                                                                                     |
| `POST /api/avis`                                                           | oui    | 200 `{ ok: true }`                                                                                                                                                                          | 400 `interne` (avis mal formé), 429 `tropDAvis` (5 par 24 h), 401                                                                                                                          |
| `POST /api/admin/invitations`                                              | admin  | 201 `{ code, expireLe }` (`{ nom, places, jours, pieces, amis }` : pour qui, 1 à 10 personnes, 7 à 90 jours, cadeau de bienvenue, amis dès le départ ; les choix permis sont dans `COMPTE`) | 400 `interne` (nom trop long, autre choix), 401, 403 `pasAdmin`                                                                                                                            |
| `GET /api/admin/invitations`                                               | admin  | 200 `{ invitations }` (200 dernières ; le code entier seulement s'il peut encore servir)                                                                                                    | 401, 403                                                                                                                                                                                   |
| `DELETE /api/admin/invitations/:id`                                        | admin  | 200 `{ ok: true }` : son lien ne marche plus (à plusieurs : ceux qui sont arrivés restent)                                                                                                  | 404 `interne` (déjà utilisée, inconnue, ou un compte se crée avec elle), 401, 403                                                                                                          |
| `GET /api/admin/joueurs`                                                   | admin  | 200 `{ joueurs }` (200 derniers comptes)                                                                                                                                                    | 401, 403                                                                                                                                                                                   |
| `GET /api/admin/statistiques?jours=7`                                      | admin  | 200 : joueurs venus, niveaux gagnés, joueurs par jeu, niveaux où l'on bloque (7 ou 30 jours, aucun nom)                                                                                     | 400 `interne` (autre durée), 401, 403                                                                                                                                                      |
| `POST /api/parties`                                                        | joueur | 200 `{ ok: true }` : parties finies (jeu, niveau, gagné, jour), 50 au plus, oubliées après 31 jours                                                                                         | 400 `interne`, 401                                                                                                                                                                         |
| `GET /api/accueil`                                                         | joueur | 200 `{ annonce, fermes }` : la nouvelle du moment et les jeux fermés à ce joueur (`bientot`, `travaux`)                                                                                     | 401                                                                                                                                                                                        |
| `GET`, `POST`, `DELETE /api/admin/annonce`                                 | admin  | 200 ou 201 `{ annonce }`, 200 `{ ok: true }` (une seule nouvelle à la fois, 1, 3 ou 7 jours)                                                                                                | 400 `interne` (texte vide ou autre durée), 401, 403                                                                                                                                        |
| `GET /api/admin/jeux`, `PUT /api/admin/jeux/:jeu`                          | admin  | 200 `{ acces }`, 200 `{ ok: true }` (`tous`, `testeurs` ou `ferme`)                                                                                                                         | 400, 404 `interne` (jeu inconnu), 401, 403                                                                                                                                                 |
| `PUT /api/admin/joueurs/:id/testeur`                                       | admin  | 200 `{ ok: true }`                                                                                                                                                                          | 400, 404 `joueurInconnu`, 401, 403                                                                                                                                                         |
| `PUT /api/admin/joueurs/:id/pause`                                         | admin  | 200 `{ ok: true }` : en pause, toutes les routes du joueur répondent 403 `enPause` ; sa session reste                                                                                       | 400, 404 `joueurInconnu`, 401, 403 (aussi pour un compte admin)                                                                                                                            |
| `DELETE /api/admin/joueurs/:id`                                            | admin  | 200 `{ ok: true }` : corps `{ pseudo }` recopié ; compte et données effacés (cascade)                                                                                                       | 400 `pseudoInvalide`, 404 `joueurInconnu`, 401, 403 (aussi pour un compte admin)                                                                                                           |
| `GET /api/admin/joueurs/:id/sauvegardes`, `POST …/sauvegardes/:sauvegarde` | admin  | 200 la ferme des jours joués (14 au plus) et les parties de Metal effacées, 200 `{ ok: true }`                                                                                              | 400 `placesPrises` ou `fermeInvalide`, 404, 401, 403                                                                                                                                       |
| `GET /api/admin/joueurs/:id/amis`                                          | admin  | 200 `{ amis }` (demandes en attente comprises)                                                                                                                                              | 404 `joueurInconnu` (identifiant mal formé), 401, 403                                                                                                                                      |
| `PUT`, `DELETE /api/admin/joueurs/:id/amis/:autre`                         | admin  | 200 `{ ok: true }` (relie sans demande, ou sépare)                                                                                                                                          | 404 `joueurInconnu` ou `pasAmis`, 400 `tropDAmis`, 401, 403                                                                                                                                |
| `GET /api/admin/avis`                                                      | admin  | 200 `{ avis }` (200 derniers)                                                                                                                                                               | 401, 403                                                                                                                                                                                   |
| `POST /api/admin/avis/:id/fait`                                            | admin  | 200 `{ ok: true }`                                                                                                                                                                          | 404 `interne` (avis inconnu), 401, 403                                                                                                                                                     |
| `POST /api/admin/avis/:id/reponse`                                         | admin  | 200 `{ ok: true }` (une seule réponse par avis)                                                                                                                                             | 400 `interne` (texte vide ou trop long), 404 `interne` (avis inconnu ou déjà répondu autrement), 401, 403                                                                                  |
| `POST /api/admin/cadeaux`                                                  | admin  | 201 `{ joueurs }` (nombre de joueurs servis ; le même `envoi` répété ne donne rien de plus)                                                                                                 | 400 `interne` (cadeau mal formé ou objet hors de `OBJETS_CADEAU`), 404 `interne` (joueur inconnu), 401, 403                                                                                |
| `GET /api/lettres`                                                         | oui    | 200 `{ lettres }` (réponses et cadeaux du joueur)                                                                                                                                           | 401                                                                                                                                                                                        |
| `POST /api/lettres/indices`                                                | oui    | 200 `{ indices }` : ceux que l'appareil donné a pris (chaque cadeau va à un seul appareil)                                                                                                  | 400 `interne`, 401                                                                                                                                                                         |
| `POST /api/lettres/:id/lue`                                                | oui    | 200 `{ ok: true }`                                                                                                                                                                          | 404 `interne` (lettre inconnue ou d'un autre joueur), 401                                                                                                                                  |
| `POST /api/admin/joueurs/:pseudo/code-secret`                              | admin  | 200 `{ codeTemporaire }` (8 caractères)                                                                                                                                                     | 404 `pseudoInvalide` (joueur inconnu), 403 `pasAdmin` (aussi si le joueur visé est admin), 401, 503                                                                                        |

Sans `SUPABASE_URL` ou `SUPABASE_SECRET_KEY`, toutes les routes sauf `/api/health` répondent
503 `{ erreur: 'interne' }`. Route inconnue : 404 `{ erreur: 'interne' }`. Supabase Auth en
panne (réseau, 5xx, 429, JWKS injoignable) : 503 `{ erreur: 'interne' }` sur toute route ; seul
un vrai refus d'Auth (400/401/403, jeton mal formé ou expiré) donne `identifiantsFaux` ou
`nonConnecte`.

## Règles appliquées

- **Comptes** : créés seulement avec un code d'invitation. L'invitation est réservée d'un seul
  coup (fonction SQL) avant de créer l'utilisateur Auth, et rendue si la suite échoue. E-mail
  technique `j-<id du joueur>@joueurs.foliii.invalid`, confirmé d'office ; mot de passe Supabase
  = code secret. Le pseudo vit seulement dans `joueurs` (unicité sur `pseudo_cle` : minuscules
  sans accents). Mots interdits (`pseudoRefuse`) : clé sans tirets, chiffres « leet » ramenés en
  lettres, refusée si égale à un mot de `PSEUDOS_INTERDITS` ou si elle contient un mot de
  `PSEUDOS_INTERDITS_PARTOUT`. Code secret de `CODES_SECRETS_FACILES` : `codeSecretFacile`.
  « Pseudo déjà pris » n'est répondu qu'après la réservation de l'invitation (pas
  d'énumération sans code valide). Un code d'invitation `admin` (le code fondateur) donne un
  compte admin.
- **Connexion** : chaque essai est noté AVANT l'appel à Auth (fonction SQL
  `noter_tentative_connexion`, verrous par pseudo puis par IP) ; refus au-delà de 10 essais par
  pseudo ou 30 par IP sur 15 min. IP = premier élément de `x-forwarded-for`, sinon `x-real-ip`,
  gardée seulement en HMAC-SHA-256 (clé secrète du serveur), lignes effacées au bout d'un jour.
  Connexion réussie : essais du pseudo oubliés. Auth en panne : l'essai est retiré (503). Pseudo
  inconnu : Auth est appelé quand même avec un e-mail fantôme (même durée).
- **Code temporaire (admin)** : refusé pour un compte admin. Après le changement, les sessions
  du joueur sont fermées : connexion avec le code temporaire puis déconnexion « global » (Auth
  n'a pas de route d'administration pour fermer les sessions d'un utilisateur), ce qui révoque
  tous ses jetons de rafraîchissement ; les jetons d'accès déjà émis (valables encore jusqu'à
  1 h pour Supabase) sont refusés par l'API (`joueurs.sessions_depuis` comparé à `iat`).
  Realtime n'est pas concerné (aucune politique RLS : rien n'y est lisible). Les essais ratés
  du pseudo sont oubliés.
- **Ferme** : relue par `migrerFerme` (game-core), puis `FermeSchema`, Popcorn et Chocolat
  présents, ≤ 256 Ko. Concurrence par numéro de révision (fonction SQL `enregistrer_ferme`).
- **Codes** générés avec `crypto.getRandomValues`, alphabet sans 0/O/1/I/L ; seule l'empreinte
  SHA-256 (code en majuscules, espaces retirés) est gardée, avec les 4 premiers caractères.
- Jamais de mot de passe, de jeton ni de code dans les journaux.

## Code

- `app.ts` : `creerApp(deps)` ; l'export par défaut construit les dépendances réelles au premier
  appel.
- `depot.ts` (interface `Depot`), `depotSupabase.ts` (supabase-js, clé secrète).
- `auth.ts` (interface `Authentification` + implémentation supabase-js).
- `routes/` : `compte`, `ferme`, `avis`, `admin`. `faux.ts` : faux dépôt et fausse
  authentification pour les tests.
- Base : `supabase/migrations/20261212150000_comptes.sql` et
  `20261212170000_comptes_correctifs.sql` (RLS activée sans politique, fonctions
  `security definer` réservées à `service_role`).

## Variables d'environnement (serveur seulement)

| Variable              | Rôle                                                       |
| --------------------- | ---------------------------------------------------------- |
| `SUPABASE_URL`        | URL du projet Supabase (test pour les aperçus, prod sinon) |
| `SUPABASE_SECRET_KEY` | Clé secrète (`sb_secret_…`) : jamais dans le navigateur    |

## Commandes

`pnpm --filter @foliii/api test` (routes avec faux dépôt), `pnpm build:api` (empaquetage esbuild).
