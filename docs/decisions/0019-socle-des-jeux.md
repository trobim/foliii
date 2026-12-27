# 0019 : un socle commun pour les jeux

Date : 27 décembre 2026. Fabio veut une seule base pour tous les jeux, sans arrêter les jeux ni les nouveautés pendant les travaux (« I want to do everything. I just don't want the game to be paused »).

## Décision

- **Un jeu décrit, le socle fait.** Un jeu à niveaux donne la forme de sa sauvegarde, comment réunir deux appareils, combien de niveaux et de points elle vaut (`SAUVEGARDES`, `packages/protocol/src/sauvegardes.ts`). La route `/api/<jeu>`, le classement entre amis, la sauvegarde sur l'appareil et la synchro sont écrits une seule fois.
- **Par petites étapes, invisibles.** Les adresses de l'API, les clés sur l'appareil et les tables ne changent pas : une page gardée hors ligne avec l'ancien code continue de marcher avec le nouveau serveur, et rien n'est déplacé dans la base.
- **Guard, Tricycle, Steam et Cannon d'abord**, parce qu'ils avaient quatre copies du même code. Farm et Metal gardent leur sauvegarde, plus riche.
- Un jeu qui a quelque chose en plus l'ajoute à côté : Cannon prolonge la route commune avec ses duels et `CompteJeu` avec son équipe.

## Une progression faite d'étoiles

La plupart des jeux ne gardent que 1 à 3 étoiles par niveau : `SAUVEGARDE_ETOILES` suffit, sans rien écrire de plus.

## Les nouveaux jeux : une table pour tous

Un nouveau jeu n'a plus besoin de migration : sa progression va dans `jeux_joueurs` (une ligne par joueur et par jeu), écrite par `enregistrer_progression_jeu`. Guard, Tricycle, Steam et Cannon gardent leur table : déplacer des progressions ferait courir un risque aux joueurs sans rien leur apporter.

## La fenêtre, le menu, la pause et le classement

`Fenetre` (`packages/navigateur/src/fenetre.ts`) tient la fenêtre d'un jeu : ouvrir, fermer, croix, flèche, Échap, téléphone debout, volumes, et le contenu commun du menu et de la pause (modèle de `0011-menus-et-navigation.md`). Le jeu donne ses mots, ses boutons et son style. `ClassementAmis` (`ecranClassement.ts`) dessine l'écran du classement entre amis. Guard, Steam, Cannon, Tricycle et Pop ont la même fenêtre (dans Tricycle et Pop, celles des défis aussi) ; Guard, Steam, Cannon, Tricycle et Machine ont le même classement (Pop garde le sien, avec le puzzle du jour). La fenêtre de Machine reste à part : elle est construite autrement, la refaire n'apporterait rien aux joueurs.

Deux petits défauts disparaissent au passage : le toucher qui ouvre une fenêtre ne peut plus appuyer sur un de ses boutons (déjà vrai dans Steam), et deux Échap de suite ne laissent plus le jeu figé (déjà vrai dans Cannon).

## Ajouter un jeu

Le socle s'occupe de la sauvegarde, de la synchro, de la route `/api/<jeu>`, du classement entre amis, de l'heure de la dernière partie, du démarrage (jeu fermé, langue) et de la prise du cadeau du jour. Il reste à décrire le jeu. `apps/tricycle` et `apps/steam` sont de bons points de départ.

1. **Le catalogue** : `packages/content/src/jeux.ts` (nom, adresse, nouveautés), `champions.ts` (points par niveau), `cadeauJour.ts` (sa part du cadeau) et `autocollants.ts` (sa page de l'album, voir la décision 0021). L'identifiant n'a que des lettres minuscules, 20 au plus : la base refuse le reste.
2. **La sauvegarde** : une ligne dans `SAUVEGARDES` (`packages/protocol/src/sauvegardes.ts`), avec `SAUVEGARDE_ETOILES` si le jeu garde des étoiles par niveau, puis `JeuANiveauxSchema` et `NIVEAUX_MAX` dans `statistiques.ts`. Rien à écrire dans l'API ni dans la base.
3. **Le jeu** : `apps/<jeu>` avec `depart.ts` (`demarrer`), `compte.ts` (une classe qui prolonge `CompteJeu`), `cadeau.ts` (ce que le cadeau donne dans ce jeu), `classement.ts` (`ClassementAmis`) et les liens de l'icône dans `index.html`. `main.ts` branche `garderAJour`, `garderHorsLigne`, `Fenetre`, `Nouveautes` et `CarnetParties` (sans lui, le jeu manque aux statistiques de l'admin). Les défis entre amis : `0020-defis-entre-amis.md`. Il appelle aussi `suivreTemps` et `temps.fini` (temps de jeu et limites des parents, décision 0022).
4. **La page des jeux** : images et textes dans `ChoixJeu.tsx`, `IconeJeu.tsx`, `CadeauJour.tsx`, couleur du bouton dans `portail.css`, icône `apps/web/public/icones/jeu-<jeu>-192.png` (notifications).
5. **Les langues** : `packages/langues/src/textes/{en,de,pt,tr}/<jeu>.json` et le nom du jeu dans `couverture.test.ts`.
6. **Le workspace** : script `build` de `package.json` (avant `tools/hors-ligne.mjs`), `pnpm-lock.yaml` (`pnpm install`), `eslint.config.js` (règles pures), `tools/territoires.json`.
7. **Les tests** : `e2e/<jeu>.spec.ts` ; le jeu dans les listes de `derniere-version`, `icone`, `langues`, `sans-internet` et `cadeau-du-jour` ; les totaux de `apps/api/src/champions.test.ts` et `apps/web/src/ui/portail/course.test.ts`.
8. **La documentation** : une décision `00xx-popcorn-<jeu>.md`, `CLAUDE.md` (jeux et territoires), `docs/architecture.md`, `docs/carte-du-code.md`.

`pnpm typecheck` montre les oublis des étapes 1, 2 et 4 (sauf la couleur et l'icône de notification), pas ceux des étapes 5 à 8. `sans-internet` et `derniere-version` ne disent rien si le jeu manque à leur liste.
