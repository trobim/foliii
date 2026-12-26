# 0017 : Popcorn Cannon

Date : 26 décembre 2026. Décidé avec Fabio, sur images puis sur un premier aperçu.

## Le jeu

Deux bases face à face, une montagne entre les deux. Chacun tire à son tour, par-dessus ou à travers la montagne. Le premier qui fait sonner la cloche dorée de l'autre gagne.

- **Choisi par Fabio** : un jeu de balistique proche de « Castle Wars » ; seul contre l'ordinateur d'abord, à deux ensuite (en direct ou chacun quand il veut, bases égales) ; des obus « plus balistiques », à peine déguisés en légumes ; les renards comme adversaires ; seul le début de la courbe se voit en visant ; on choisit qui est avec soi ; pixel art 2D fin et coloré, différent de Popcorn Metal ; des mondes et des montagnes qui se mélangent sans fin ; des bases en blocs qui tombent pour de vrai.
- **Choisi par Claude, montré à Fabio** : le nom, le vent qui change, deux amis à la fois, deux niveaux par monde, les pièces même quand on perd, les renards qui s'envolent sous leur parapluie.

## Comment c'est fait

- `apps/cannon`, sur le modèle de Popcorn Steam : règles pures dans `src/regles`, combat sur un `canvas` de 480 × 270 pixels agrandi sans lissage. Un écran plus large ou plus haut montre plus de décor, jamais moins de combat.
- Le relief est une grille de pixels : une explosion en enlève, un morceau détaché tombe. Chaque monde a son tour (sable qui se creuse plus, glace qui fait rebondir, plafond, air chaud du volcan, gravité de la lune).
- Les renards calculent leurs tirs avec les mêmes règles que le joueur, puis se trompent un peu ; de moins en moins au fil des tirs et des niveaux. Deux robots, un bon joueur et un débutant, vérifient les niveaux.
- Compte : étoiles, pièces gagnées depuis toujours et achats vont dans `cannon_joueurs` ; les pièces restantes se déduisent. Entre deux appareils, le meilleur de chacun gagne : des pièces gagnées sur deux appareils hors ligne en même temps ne s’additionnent pas. Le numéro du dernier cadeau reçu est dans le compte, il ne se donne qu’une fois.
- Un niveau gagné vaut 3 points de Champions ; le cadeau du jour donne de 20 à 100 pièces.
- Les obus se rangent sur la terre, sous les bases, pour ne jamais cacher le jeu.
- Liens d'essai, sans sauvegarde : `/cannon/?tout`, `/cannon/?niveau=9`, `/cannon/?niveau=9&robot`.

## Pas encore

Les duels entre copains. Les étoiles et les achats viennent du navigateur, comme dans les autres jeux (voir 0006) : sans importance seul, à vérifier côté serveur avant les duels.
