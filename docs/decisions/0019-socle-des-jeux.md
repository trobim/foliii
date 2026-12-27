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

## Ajouter un jeu

Le socle s'occupe de la sauvegarde, de la synchro, de la route `/api/<jeu>`, du classement entre amis, de l'heure de la dernière partie, du démarrage, des langues et du cadeau du jour. Il reste à décrire le jeu. Le plus simple est de partir de `apps/steam`, le plus court.

1. **Le catalogue** : `packages/content/src/jeux.ts` (nom, adresse, nouveautés), `champions.ts` (points par niveau) et `cadeauJour.ts` (sa part du cadeau).
2. **La sauvegarde** : une ligne dans `SAUVEGARDES` (`packages/protocol/src/sauvegardes.ts`), avec `SAUVEGARDE_ETOILES` si le jeu garde des étoiles par niveau, et une ligne dans `statistiques.ts`. Rien à faire dans l'API ni dans la base.
3. **Le jeu** : `apps/<jeu>` avec `depart.ts` (`demarrer`), `compte.ts` (une classe qui prolonge `CompteJeu`), les liens de l'icône dans `index.html`, puis le script `build` de `package.json` (avant `tools/hors-ligne.mjs`), `eslint.config.js` (règles pures) et `tools/territoires.json`.
4. **La page des jeux** : images et textes dans `ChoixJeu.tsx`, `IconeJeu.tsx`, `CadeauJour.tsx`, couleur du bouton dans `portail.css`, icône `apps/web/public/icones/jeu-<jeu>-192.png` (notifications).
5. **Les langues** : `packages/langues/src/textes/{en,de,pt,tr}/<jeu>.json` et le nom du jeu dans `couverture.test.ts`.
6. **Les parcours** : `e2e/<jeu>.spec.ts`, et le jeu dans les listes de `derniere-version`, `icone` et `langues`.

Le compilateur refuse un jeu oublié dans la plupart de ces listes : `pnpm typecheck` montre ce qui manque.
