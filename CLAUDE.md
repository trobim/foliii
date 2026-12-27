# Guinea Pig Foliii : mode d'emploi des agents

Lis ce fichier en entier avant toute tâche.

## Le jeu en 5 lignes

**Foliii** est une collection de jeux (décision de Fabio, 25 décembre 2026) : la page `/` demande le compte puis fait choisir le jeu. **Popcorn Farm** (ce jeu, avant « Guinea Pig Foliii ») vit sur `/farm/`, **Popcorn Metal** sur `/metal/`, **Popcorn Pop** (aligner trois aliments) sur `/pop/`, **Popcorn Guard** (défendre le foin) sur `/guard/`, **Popcorn Tricycle** (livrer du popcorn) sur `/tricycle/`, **Popcorn Machine** (casse-têtes de lumière et de chute) sur `/machine/`, **Popcorn Steam** (défendre l'usine à popcorn contre les légumes zombies) sur `/steam/`, **Popcorn Cannon** (duel de canons contre les renards) sur `/cannon/`. Chaque jeu ne charge que ses fichiers.
Popcorn Farm : jeu de gestion de ferme de cochons d'Inde, imaginé par Fabio et son fils.
On commence avec une petite cabane et 2 cochons d'Inde (Mimou et Poupi), on les nourrit et on les fait se reproduire.
Des villageois achètent des cochons d'Inde : l'argent sert à améliorer la ferme. Des croisements donnent des raretés à collectionner dans un carnet.
4 mondes : Neige (Poupi, glace), Volcan (Mimou, feu), Espace (Popcorn, vol), Jungle (Chocolat, nature). Mascotte : un cactus kawaii.
Vue plongeante, 3D ronde au look « jouet en feutrine » (skill `style-foliii`), couleurs douces et vives, jeu tactile d'abord (téléphone, tablette), jouable au PC.
**Interactions (décision de Fabio, 11 décembre 2026)** : on agit en touchant l'objet lui-même dans la scène (la cabane pour la nettoyer, un cochon d'Inde pour le nourrir, plus tard les mangeoires, la boutique…). Pas de panneau d'état ni de barre d'actions affichés en permanence : l'état se lit sur les objets (barres au-dessus d'eux), les menus n'apparaissent qu'au toucher. Pas de smileys au-dessus des cochons.

**Public : des enfants de 10 à 13 ans** (décision de Fabio, 11 décembre 2026). Textes courts et vivants en français, un peu d'humour, jamais de punition dure (un cochon d'Inde malade part « en vacances au Pérou »), pas de chat libre (émojis seulement), aucune donnée personnelle réelle.
Les noms Mimou, Poupi, Popcorn, Chocolat, les mondes et le cactus ne se renomment jamais. Tout le contenu est 100 % original.

## Commandes

| But                      | Commande                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------- |
| Installer                | `pnpm install`                                                                        |
| Lancer le jeu + l'API    | `pnpm dev` (page des jeux sur http://localhost:5173, ferme sur /farm/, API sur :8787) |
| Tests unitaires          | `pnpm test` (ou `pnpm --filter @foliii/game-core test`)                               |
| Types                    | `pnpm typecheck`                                                                      |
| Lint                     | `pnpm lint`                                                                           |
| Tout vérifier            | `pnpm check`                                                                          |
| Parcours de bout en bout | `pnpm build && pnpm e2e`                                                              |
| Chercher dans le code    | `tools/codegraph/codegraph.sh node <nom>` (voir `docs/carte-du-code.md`)              |
| Territoires              | `pnpm territoires` (avec `AGENT=gameplay BASE=origin/main` pour vérifier une branche) |

## Architecture

- `packages/content` : toutes les données chiffrées (races, nourritures, réglages). Aucun chiffre de jeu ailleurs.
- `packages/game-core` : les règles, **pures** : pas d'écran, de réseau, de base, d'heure système ni de `Math.random`. L'heure et la graine de hasard sont passées en paramètre (le lint l'impose).
- `packages/protocol` : les messages entre le jeu et le serveur, décrits avec Zod.
- `packages/navigateur` : ce que toutes les pages font pareil dans le navigateur (se recharger quand une nouvelle version sort, `garderAJour` ; se garder sur l'appareil pour jouer sans Internet, `garderHorsLigne`). Il porte aussi les icônes des menus (`icone`) : **le menu et la navigation suivent le même modèle dans tous les jeux**, habillés au style de chacun (règle de Fabio, voir `docs/decisions/0011-menus-et-navigation.md`). **Chaque mise à jour d'un jeu s'annonce** (règle de Fabio) : mot `nouveau` dans `packages/content/src/jeux.ts` et fenêtre « Du nouveau ! » (`Nouveautes`), voir la même décision. Tout nouveau jeu appelle les deux premiers, et met dans son `index.html` les trois liens de l'icône Foliii.
- **Plantages** : `demarrer` (`packages/navigateur/src/depart.ts`) les signale à l’admin, tout nouveau jeu doit donc démarrer par lui (`docs/decisions/0020-plantages.md`).
- **Notifications** : une mise à jour (`nouveau`) s'annonce toute seule sur les appareils ; un nouveau jeu pose son icône `apps/web/public/icones/jeu-<id>-192.png` ; un nouvel événement appelle `prevenir` (`docs/decisions/0016-notifications.md`).
- **Défis entre amis** : un seul service pour tous les jeux (`/api/defis`, `packages/navigateur/src/defis.ts`) ; brancher un jeu : `docs/decisions/0020-defis-entre-amis.md`.
- `packages/langues` : les cinq langues (français, anglais, allemand, portugais, turc). La phrase française est la clé ; tout texte nouveau ou changé s'ajoute dans `src/textes/{en,de,pt,tr}/<jeu>.json`, sinon le test échoue et le cite. Un nouveau jeu démarre par un `depart.ts` qui appelle `renvoyerSiFerme` (l'admin peut fermer un jeu) puis `ouvrirEnLangue` (voir `docs/decisions/0010-langues.md`).
- **Temps de jeu et limites des parents** : un nouveau jeu appelle `suivreTemps` et `temps.fini` avant d'ouvrir un niveau (`docs/decisions/0022-page-des-parents.md`).
- `apps/web` : le jeu (Vite, React, Three.js via React Three Fiber). Modèles 3D `.glb` générés par Meshy à partir des rendus Gemini (`apps/web/public/modeles`), formes simples en code pour le décor ou en secours.
- `apps/api` : l'API Hono, servie par Vercel Functions via `api/index.ts`. **Le serveur fait foi** : tout ce que le jeu lit ou écrit passe par l'API.
- `supabase/` : migrations SQL et configuration. Supabase fournit Postgres, Auth, Realtime, Storage. RLS activée sur toutes les tables, en « tout interdit » par défaut.
- Détails : `docs/architecture.md`.

## Trouver le code sans tout relire

Avant de lire des fichiers entiers : `docs/carte-du-code.md` (sujet → fichiers), puis `tools/codegraph/codegraph.sh node <nom>`, `callers <nom>` ou `impact <nom>` pour le morceau exact et ce qui en dépend. Lui donner des noms du code, pas des phrases. Un fichier principal créé, renommé ou supprimé : corriger la carte dans la même PR.

## Carte des territoires

Chaque agent constructeur ne modifie que son territoire (source de vérité : `tools/territoires.json`, vérifiée en CI).

| Agent          | Territoire                                                                                                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| game-designer  | `docs/game-design.md`, `packages/content`, `tools/simulateur`                                                                                                                                                    |
| gameplay       | `packages/game-core`, `packages/protocol`                                                                                                                                                                        |
| artiste-3d     | `apps/web/src/scene`, `apps/web/public/modeles`, `tools/meshy`                                                                                                                                                   |
| interface      | `apps/web/src/ui`, `App.tsx`, `style.css`, `index.html`, `farm/`, `packages/navigateur`, `packages/langues`, icône et avatars (`apps/web/public/icones`, `avatars`), sons (`apps/web/public/sons`, `tools/sons`) |
| mini-jeux      | `apps/web/src/minigames`                                                                                                                                                                                         |
| backend        | `apps/api`, `api/`, `supabase/` (sauf `config.toml`)                                                                                                                                                             |
| metal          | `apps/metal`, `tools/metal` (le jeu Popcorn Metal, voir `docs/decisions/0005-popcorn-metal.md`)                                                                                                                  |
| pop            | `apps/pop`, `tools/pop` (le jeu Popcorn Pop, voir `docs/decisions/0006-popcorn-pop.md`)                                                                                                                          |
| guard          | `apps/guard`, `tools/guard` (le jeu Popcorn Guard, voir `docs/decisions/0008-popcorn-guard.md`)                                                                                                                  |
| tricycle       | `apps/tricycle`, `tools/tricycle` (le jeu Popcorn Tricycle, voir `docs/decisions/0013-popcorn-tricycle.md`)                                                                                                      |
| machine        | `apps/machine`, `tools/machine` (le jeu Popcorn Machine, voir `docs/decisions/0014-popcorn-machine.md`)                                                                                                          |
| steam          | `apps/steam`, `tools/steam` (le jeu Popcorn Steam, voir `docs/decisions/0015-popcorn-steam.md`)                                                                                                                  |
| cannon         | `apps/cannon`, `tools/cannon` (le jeu Popcorn Cannon, voir `docs/decisions/0017-popcorn-cannon.md`)                                                                                                              |
| devops         | `.github/`, `vercel.json`, fichiers racine du workspace, `supabase/config.toml`, `docs/exploitation`                                                                                                             |
| testeur        | `e2e/`, `playwright.config.ts`                                                                                                                                                                                   |
| chef-de-projet | `docs/roadmap.md`, `docs/decisions/`, `docs/architecture.md`                                                                                                                                                     |

Contrôleurs (ne modifient pas le code) : relecteur, gardien-enfants, securite.

## Skills : qui charge quoi

Avant de commencer, chaque agent charge les skills de sa fiche (`.claude/agents/`) ; un agent sans l'outil Skill lit directement `.claude/skills/<nom>/SKILL.md`. En cas de conflit : **CLAUDE.md > `style-foliii` > skills tiers**. Pour le look, `style-foliii` remplace la direction artistique « low-poly à facettes, isométrique » encore écrite dans `docs/game-design.md` (mise à jour à faire par game-designer).

| Skill                      | Pour quoi                                                  | Agents                                               |
| -------------------------- | ---------------------------------------------------------- | ---------------------------------------------------- |
| `style-foliii` (maison)    | Look « jouet en feutrine », palette, lumière, règles Meshy | artiste-3d, interface, mini-jeux, relecteur, testeur |
| `meshyai`                  | Générer un modèle 3D depuis un rendu Gemini                | artiste-3d                                           |
| `game-3d-assets`           | Intégrer et alléger les `.glb`                             | artiste-3d                                           |
| `threejs-game`             | Chargement, animation, boucle, entrées                     | artiste-3d, mini-jeux                                |
| `threejs-perf`             | Instanciation, appels de dessin                            | artiste-3d, mini-jeux, testeur                       |
| `game-ui-ux-kids` (compte) | Disposition et UX pour les 10-13 ans                       | interface, mini-jeux, gardien-enfants                |
| `threejs-game-ui-designer` | HUD et surcouches au-dessus de la 3D                       | interface                                            |
| `game-architecture`        | Découpage d'un système, principes d'état                   | chef-de-projet, gameplay                             |
| `review-game`              | Grille de relecture architecture et performance            | relecteur                                            |
| `ajouter-une-race`, …      | Enchaînements maison (race, mini-jeu, clôture de jalon)    | chef d'orchestre                                     |

Les skills tiers (game-creator, threejs-game-skills) visent du Three.js nu avec un EventBus et un GameState : chez nous, l'état vit dans `game-core` (pur), les chiffres dans `content`, et la scène en composants React Three Fiber. On prend leurs conseils techniques (chargement, performance, libération de la mémoire, delta de temps), pas leur structure de dossiers. Leurs consignes sur les clés (`.env`, demander une clé) ne s'appliquent jamais. Toute nouvelle skill ou script tiers est relu par `securite` avant d'entrer dans le repo.

## Chaîne 3D

1. Rendu Gemini de l'objet, validé par Fabio (workflow « Rendus Gemini », secret `GEMINI_API_KEY` ; il vit pour l'instant sur la branche `claude/propositions-rendus`, à installer sur `main` par devops). Jamais de photo des vrais cochons d'Inde de la famille.
2. Image dans `tools/meshy/images/`, entrée dans `tools/meshy/modeles.json`, push sur une branche `claude/modeles-*` (ou lancement manuel du workflow sur la branche de la tâche) : le workflow « Modèles Meshy » (secret `MESHY_API_KEY`) commite le `.glb` dans `apps/web/public/modeles/`. Récupérer ce commit (`git pull`) avant de pousser à nouveau.
3. artiste-3d l'intègre dans la scène selon `style-foliii`, avec captures comparées au rendu de référence.
4. Éléments du monde (règle de Fabio, 12 décembre 2026) : des briques sur la grille qui s'emboîtent sans couture, avec leur lumière cuite d'avance ; seul ce qui bouge porte une ombre en direct. Détails : `style-foliii`, section « Éléments du monde ».

Le conteneur des agents ne joint ni Google ni Meshy : ces appels passent toujours par GitHub Actions.

## Définition de « terminé »

- Tests ajoutés et verts, types et lint verts (`pnpm check`), test de fumée vert sur la PR, puis suite complète verte sur `main` après le merge.
- Capture d'écran (téléphone et tablette) pour tout changement visible, comparée au rendu de référence pour la scène.
- Documentation à jour.
- Fiche de relais dans la description de la pull request (voir `.claude/agents/` et `.github/pull_request_template.md`).

## Conventions

- Une tâche = une branche = une pull request. Jamais de push direct sur `main`.
- Messages de commit et textes du jeu en français.
- Chaque pull request reçoit un aperçu Vercel branché sur la base **test**.
- **Merge** : l'agent qui a ouvert la PR la merge lui-même dès que toutes les vérifications sont vertes et que les contrôleurs ont accepté (décision de Fabio, 11 décembre 2026), en merge commit et pas en squash (pratique depuis J1 : les branches empilées se mergent proprement). Il donne ensuite le lien de l'aperçu à Fabio.
- **Mode rapide pour l'interface** (décision de Fabio, 11 décembre 2026) : un changement d'interface = un seul agent, une seule PR, un seul relecteur (relecture légère). Dès que la PR est poussée, envoyer à Fabio le lien d'aperçu Vercel pour qu'il teste sur son téléphone avant le merge.
- **Contrôles en deux temps** (décision de Fabio, 11 décembre 2026) : la grosse relecture se fait au merge sur `main`, pas sur chaque PR.
  - **Sur la PR (rapide)** : lint, format, types, tests unitaires, territoires, build, test de fumée Playwright (`@fumee`, téléphone). Relecture légère : le relecteur regarde le diff (bugs, règles de CLAUDE.md, tests), securite si son périmètre est touché. On ne lance pas la suite Playwright complète en local.
  - **Après le merge sur `main` (complet)** : la CI lance tous les parcours Playwright (tablette et téléphone), en 8 parts jouées en même temps ; pour rejouer une part : `pnpm e2e:part 3/8`. Le chef d'orchestre lance la relecture complète sur `main` : relecteur avec la grille `review-game` et `style-foliii`, gardien-enfants sur ce qui se voit, testeur en séance « enfant » si l'écran a changé. Une fois par série de merges suffit.
  - **Si `main` casse** : la CI ouvre une issue « main est cassé ». L'agent qui a mergé corrige tout de suite par une PR, ou annule son merge (revert) ; rien d'autre ne se merge avant. Un point bloquant de la relecture complète suit la même règle.

## Travailler avec plusieurs agents

- Une session principale joue le chef d'orchestre : elle confie chaque morceau au bon agent, puis le fait contrôler.
- Pas d'isolation par worktree dans cet environnement : les agents constructeurs passent l'un après l'autre dans le même checkout ; les contrôleurs, en lecture seule, tournent en parallèle.
- Pas de force-push ni de rebase d'une branche poussée : pour se mettre à jour, merger la base dans la branche.
- Contrôles sur la PR : relecteur (léger) sur chaque PR ; securite sur `apps/api`, `supabase/`, `.github/`, `vercel.json` et tout ajout tiers. La relecture complète (grille `review-game`, gardien-enfants, séance « enfant ») se fait après le merge sur `main` (voir Conventions).

## Pièges connus

- `api/index.ts` est compilé par Vercel en ESM : tout import relatif doit finir par `.js` (ex. `../apps/api/src/app.js`), sinon la fonction plante au démarrage (`FUNCTION_INVOCATION_FAILED`).
- Les paquets du workspace exportent du `.ts` : l'API est empaquetée par esbuild (`pnpm build:api` → `apps/api/dist/app.js`, ignoré par git) et `api/index.ts` importe ce fichier. Le bundle est généré à l'installation et au build (`vercel.json`), car la doc Vercel ne garantit pas l'ordre build/fonctions. Après un changement de dépendance de l'API, relancer `pnpm build:api`.
- Une migration poussée sur une PR est appliquée tout de suite à la base test (workflow « Migrations Supabase ») : elle est figée, on corrige par une nouvelle migration.
- Le nom d'une migration commence par l'heure à la seconde près (`20261227224718_…`), jamais un compte rond : deux branches avec le même numéro, et la seconde n'est pas appliquée, sans aucune erreur.
- Le repo GitHub est **public** : rien de sensible dans les artefacts d'Actions (les sauvegardes sont chiffrées).
- Les connexions à la base passent par le pooler partagé Supabase (IPv4) : port 6543 pour l'application, 5432 pour les migrations. La connexion directe est en IPv6 et ne marche ni depuis Vercel ni depuis GitHub Actions.

- Jouer sans Internet : `apps/web/public/sw.js` garde ce que liste `dist/hors-ligne.json`, écrit par `tools/hors-ligne.mjs` tout à la fin de `pnpm build`. Un nouveau jeu se construit **avant** lui dans le script `build`, et y entre tout seul. Tout ce qui se joue doit marcher sans l'API ; ce qui en a besoin le dit gentiment (voir `docs/decisions/0009-jouer-sans-internet.md`).

## Interdits

- Aucun secret dans le repo. Aucune clé serveur Supabase dans le code du navigateur.
- Aucune table sans RLS. Aucun changement de base sans migration versionnée.
- Ne jamais désactiver ou sauter un test pour faire passer les vérifications.
- Ne jamais modifier la base prod à la main.
