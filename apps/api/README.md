# API de Guinea Pig Foliii (`apps/api`)

API Hono servie par Vercel Functions (`api/index.ts` importe `apps/api/dist/app.js`, construit
par `pnpm build:api`). Le jeu lit et écrit tout par ici ; le navigateur ne parle jamais à
Supabase directement (pas de clé Supabase dans le jeu pour J4).

Messages : `packages/protocol/src/compte.ts`. Toute erreur a la forme `{ erreur: CodeErreur }`.
Les réponses portent `Cache-Control: no-store`. Corps limité à 300 Ko (sinon 413).

## Routes

| Route                                         | Jeton | Réponse                                    | Erreurs                                                                                                  |
| --------------------------------------------- | ----- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                             | non   | 200 `Sante`                                | (marche même sans variables Supabase)                                                                    |
| `POST /api/compte/creer`                      | non   | 201 `{ session, joueur, ferme, revision }` | 400 `pseudoInvalide` / `codeSecretCourt` / `invitationInvalide` / `fermeInvalide`, 409 `pseudoPris`, 500 |
| `POST /api/compte/entrer`                     | non   | 200 `{ session, joueur }`                  | 401 `identifiantsFaux` (aussi après 10 échecs en 15 min pour ce pseudo)                                  |
| `POST /api/compte/rafraichir`                 | non   | 200 `{ session }`                          | 401 `nonConnecte`                                                                                        |
| `GET /api/compte/moi`                         | oui   | 200 `{ joueur }`                           | 401 `nonConnecte`                                                                                        |
| `GET /api/ferme`                              | oui   | 200 `{ ferme \| null, revision }`          | 401                                                                                                      |
| `PUT /api/ferme`                              | oui   | 200 `{ revision }`                         | 400 `fermeInvalide`, 409 `{ erreur: 'conflit', ferme, revision }`, 401                                   |
| `POST /api/avis`                              | oui   | 200 `{ ok: true }`                         | 400 `interne` (avis mal formé), 429 `tropDAvis` (5 par 24 h), 401                                        |
| `POST /api/admin/invitations`                 | admin | 201 `{ code }` (montré une seule fois)     | 401, 403 `pasAdmin`                                                                                      |
| `GET /api/admin/invitations`                  | admin | 200 `{ invitations }` (200 dernières)      | 401, 403                                                                                                 |
| `GET /api/admin/avis`                         | admin | 200 `{ avis }` (200 derniers)              | 401, 403                                                                                                 |
| `POST /api/admin/avis/:id/lu`                 | admin | 200 `{ ok: true }`                         | 404 `interne` (avis inconnu), 401, 403                                                                   |
| `POST /api/admin/joueurs/:pseudo/code-secret` | admin | 200 `{ codeTemporaire }` (8 caractères)    | 404 `pseudoInvalide` (joueur inconnu), 401, 403                                                          |

Sans `SUPABASE_URL` ou `SUPABASE_SECRET_KEY`, toutes les routes sauf `/api/health` répondent
503 `{ erreur: 'interne' }`. Route inconnue : 404 `{ erreur: 'interne' }`.

## Règles appliquées

- **Comptes** : créés seulement avec un code d'invitation. L'invitation est réservée d'un seul
  coup (fonction SQL) avant de créer l'utilisateur Auth, et rendue si la suite échoue. E-mail
  technique `j-<id du joueur>@joueurs.foliii.invalid`, confirmé d'office ; mot de passe Supabase
  = code secret. Le pseudo vit seulement dans `joueurs` (unicité sur `pseudo_cle` : minuscules
  sans accents ; mots interdits de `PSEUDOS_INTERDITS`). Un code d'invitation `admin` (le code
  fondateur) donne un compte admin.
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
- Base : `supabase/migrations/20261212150000_comptes.sql` (RLS activée sans politique, fonctions
  `security definer` réservées à `service_role`).

## Variables d'environnement (serveur seulement)

| Variable              | Rôle                                                       |
| --------------------- | ---------------------------------------------------------- |
| `SUPABASE_URL`        | URL du projet Supabase (test pour les aperçus, prod sinon) |
| `SUPABASE_SECRET_KEY` | Clé secrète (`sb_secret_…`) : jamais dans le navigateur    |

## Commandes

`pnpm --filter @foliii/api test` (routes avec faux dépôt), `pnpm build:api` (empaquetage esbuild).
