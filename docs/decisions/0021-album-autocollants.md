# 0021 : l'album d'autocollants, commun à tous les jeux

Date : 27 décembre 2026. Fabio veut quelque chose que tous les jeux remplissent, pour donner envie d'essayer les autres. Il a choisi l'album parmi trois idées, puis validé les 48 dessins.

## Décision

- **Six autocollants par jeu**, le dernier doré. Au moins un de chaque jeu donne la **couronne dorée**.
- **Rien de plus à sauvegarder.** Un autocollant se lit dans ce que le jeu garde déjà : une mesure (un nombre qui ne redescend jamais) atteint un but. Les joueurs reçoivent donc tout de suite ce qu'ils ont déjà gagné, et il n'y a ni table ni migration.
- **L'album est posé dans l'herbe**, juste derrière Popcorn et Chocolat, sans jamais cacher leur tête (Fabio, 28 décembre 2026), en bas de la page des jeux : pas de bouton de plus en haut. Une pastille compte ceux qu'on n'a pas encore regardés.
- **« Nouvel autocollant ! »** s'ouvre dans le jeu après une victoire ou en arrivant sur la carte, jamais pendant un niveau. Cette fenêtre fait connaître l'album : les huit cartes ne se rallument pas « Nouveau ! » pour lui.
- **Ce qu'on a fêté est retenu appareil par appareil** : sur une deuxième tablette, la fenêtre se montre une fois de plus. Et effacer une partie de Popcorn Metal retire du compte les autocollants qu'elle seule donnait ; l'appareil qui les a fêtés les garde.
- **À soi seulement** : l'API ne répond que pour le joueur connecté.

## Où c'est

- Liste, buts et textes : `packages/content/src/autocollants.ts`.
- Mesures : `packages/protocol/src/mesures.ts`, et `packages/game-core/src/autocollants.ts` pour la ferme (le carnet compte aussi les cochons d'Inde partis).
- API : `GET /api/autocollants` (`apps/api/src/routes/autocollants.ts`).
- Fenêtre dans les jeux et mémoire de l'appareil : `feterAutocollants` (`packages/navigateur/src/autocollants.ts`). Chaque jeu l'appelle dans sa fonction `feter`.
- Album : `apps/web/src/ui/portail/Album.tsx`, `useAlbum.ts`. Sans réseau, il montre ce que l'appareil a gagné.
- Images : `apps/web/public/autocollants/` (`<jeu>-<1 à 6>.webp`, `fond-<jeu>.webp`, `couronne.webp`, `album.webp`), gardées hors ligne par `sw.js` (le dossier est dans son `FICHIER`).

## Pour un nouveau jeu

Six dessins et un fond (choisis par Fabio), six lignes dans `LIGNES`, le fond dans `album.css`, les textes dans les cinq langues, et `feter` dans son `main.ts`. La couronne demande alors aussi ce jeu : qui l'avait déjà fêtée ne la voit pas une deuxième fois, mais la bande de l'album montre la place vide.
