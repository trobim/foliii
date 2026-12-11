# Guinea Pig Foliii : mode d'emploi des agents

Lis ce fichier en entier avant toute tâche.

## Le jeu en 5 lignes

Jeu de gestion de ferme de cochons d'Inde, imaginé par Fabio et son fils.
On commence avec une petite cabane et 2 cochons d'Inde (Mimou et Poupi), on les nourrit et on les fait se reproduire.
Des villageois achètent des cochons d'Inde : l'argent sert à améliorer la ferme. Des croisements donnent des raretés à collectionner dans un carnet.
4 mondes : Neige (Poupi, glace), Volcan (Mimou, feu), Espace (Popcorn, vol), Jungle (Chocolat, nature). Mascotte : un cactus kawaii.
Vue isométrique, 3D low-poly en blocs, couleurs vives, jeu tactile d'abord (tablette, téléphone), jouable au PC.
**Interactions (décision de Fabio, 11 décembre 2026)** : on agit en touchant l'objet lui-même dans la scène (la cabane pour la nettoyer, un cochon d'Inde pour le nourrir, plus tard les mangeoires, la boutique…). Pas de panneau d'état ni de barre d'actions affichés en permanence : l'état se lit sur les objets (barres au-dessus d'eux), les menus n'apparaissent qu'au toucher. Pas de smileys au-dessus des cochons.

**Public : des enfants de 10 à 13 ans** (décision de Fabio, 11 décembre 2026). Textes courts et vivants en français, un peu d'humour, jamais de punition dure (un cochon d'Inde malade part « en vacances au Pérou »), pas de chat libre (émojis seulement), aucune donnée personnelle réelle.
Les noms Mimou, Poupi, Popcorn, Chocolat, les mondes et le cactus ne se renomment jamais. Tout le contenu est 100 % original.

## Commandes

| But                      | Commande                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------- |
| Installer                | `pnpm install`                                                                        |
| Lancer le jeu + l'API    | `pnpm dev` (jeu sur http://localhost:5173, API sur :8787)                             |
| Tests unitaires          | `pnpm test` (ou `pnpm --filter @foliii/game-core test`)                               |
| Types                    | `pnpm typecheck`                                                                      |
| Lint                     | `pnpm lint`                                                                           |
| Tout vérifier            | `pnpm check`                                                                          |
| Parcours de bout en bout | `pnpm build && pnpm e2e`                                                              |
| Territoires              | `pnpm territoires` (avec `AGENT=gameplay BASE=origin/main` pour vérifier une branche) |

## Architecture

- `packages/content` : toutes les données chiffrées (races, nourritures, réglages). Aucun chiffre de jeu ailleurs.
- `packages/game-core` : les règles, **pures** : pas d'écran, de réseau, de base, d'heure système ni de `Math.random`. L'heure et la graine de hasard sont passées en paramètre (le lint l'impose).
- `packages/protocol` : les messages entre le jeu et le serveur, décrits avec Zod.
- `apps/web` : le jeu (Vite, React, Three.js via React Three Fiber). Formes 3D construites en code.
- `apps/api` : l'API Hono, servie par Vercel Functions via `api/index.ts`. **Le serveur fait foi** : tout ce que le jeu lit ou écrit passe par l'API.
- `supabase/` : migrations SQL et configuration. Supabase fournit Postgres, Auth, Realtime, Storage. RLS activée sur toutes les tables, en « tout interdit » par défaut.
- Détails : `docs/architecture.md`.

## Carte des territoires

Chaque agent constructeur ne modifie que son territoire (source de vérité : `tools/territoires.json`, vérifiée en CI).

| Agent          | Territoire                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| game-designer  | `docs/game-design.md`, `packages/content`, `tools/simulateur`                                        |
| gameplay       | `packages/game-core`, `packages/protocol`                                                            |
| artiste-3d     | `apps/web/src/scene`, `apps/web/public/modeles`, `tools/meshy`                                       |
| interface      | `apps/web/src/ui`, `App.tsx`, `style.css`, `index.html`                                              |
| mini-jeux      | `apps/web/src/minigames`                                                                             |
| backend        | `apps/api`, `api/`, `supabase/` (sauf `config.toml`)                                                 |
| devops         | `.github/`, `vercel.json`, fichiers racine du workspace, `supabase/config.toml`, `docs/exploitation` |
| testeur        | `e2e/`, `playwright.config.ts`                                                                       |
| chef-de-projet | `docs/roadmap.md`, `docs/decisions/`, `docs/architecture.md`                                         |

Contrôleurs (ne modifient pas le code) : relecteur, gardien-enfants, securite.

## Définition de « terminé »

- Tests ajoutés et verts, types et lint verts (`pnpm check`).
- Capture d'écran pour tout changement visible.
- Documentation à jour.
- Fiche de relais dans la description de la pull request (voir `.claude/agents/` et `.github/pull_request_template.md`).

## Conventions

- Une tâche = une branche = une pull request. Jamais de push direct sur `main`.
- Messages de commit et textes du jeu en français.
- Chaque pull request reçoit un aperçu Vercel branché sur la base **test**.
- **Merge** : l'agent qui a ouvert la PR la merge lui-même (squash) dès que toutes les vérifications sont vertes et que les contrôleurs ont accepté (décision de Fabio, 11 décembre 2026). Il donne ensuite le lien de l'aperçu à Fabio.
- **Mode rapide pour l'interface** (décision de Fabio, 11 décembre 2026) : un changement d'interface = un seul agent, une seule PR, un seul relecteur (relecture légère). Dès que la PR est poussée, envoyer à Fabio le lien d'aperçu Vercel pour qu'il teste sur son téléphone avant le merge. La suite Playwright complète tourne en CI, mais on ne la relance pas en local à chaque retouche : elle doit être verte avant la mise en ligne.

## Pièges connus

- `api/index.ts` est compilé par Vercel en ESM : tout import relatif doit finir par `.js` (ex. `../apps/api/src/app.js`), sinon la fonction plante au démarrage (`FUNCTION_INVOCATION_FAILED`).
- Les paquets du workspace exportent du `.ts` : avant que `apps/api` importe du code exécutable d'un paquet (pas seulement des types), il faudra empaqueter l'API (esbuild) au build. Tâche de l'agent devops.
- Les connexions à la base passent par le pooler partagé Supabase (IPv4) : port 6543 pour l'application, 5432 pour les migrations. La connexion directe est en IPv6 et ne marche ni depuis Vercel ni depuis GitHub Actions.

## Interdits

- Aucun secret dans le repo. Aucune clé serveur Supabase dans le code du navigateur.
- Aucune table sans RLS. Aucun changement de base sans migration versionnée.
- Ne jamais désactiver ou sauter un test pour faire passer les vérifications.
- Ne jamais modifier la base prod à la main.
