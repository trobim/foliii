# 0006 : Popcorn Pop, un jeu où l'on aligne des aliments

Date : 25 décembre 2026.

**Décidé par Fabio** : un troisième jeu, « comme un Candy Crush mais avec des cochons d'Inde ». Niveaux sans fin fabriqués par le jeu, cadeaux chaque jour, une sorte de loto, un classement. Look « jardin en feutrine » (rendu A). Le nom Popcorn Pop est une proposition.

**En place** : le plateau, les pièces spéciales, les convives, les niveaux sans fin et la carte ; puis, chaque jour, le loto, la guirlande, le puzzle, et le classement entre amis. Tout est sauvegardé dans le compte.

**Choix techniques**

- `apps/pop` est construit dans `apps/web/dist/pop` et servi sous `/pop/`, comme Popcorn Metal. Une toile 2D, sans moteur de jeu.
- Les règles (`src/regles`) sont pures : `jouer(partie, a, b)` rend la partie suivante et la liste des étapes à montrer. Le rendu (`src/jeu/scene.ts`) suit chaque pièce par son `id` et anime la différence entre deux étapes. Tous les chiffres sont dans `reglages.ts` et les textes dans `textes.ts`, dans le jeu lui-même comme pour Popcorn Metal.
- **Un convive** a envie d'un aliment. Son ventre plein, il fait son grand pop (Popcorn un rond, Chocolat deux colonnes, Mimou un carré et toute la glace, Poupi trois coups gratuits), puis a envie d'autre chose. Le niveau est gagné quand tous ont assez mangé.
- **Niveaux sans fin** : `creerNiveau(numero)` tire une recette avec le numéro comme graine, donc le niveau 27 est le même pour tout le monde. Un robot le joue plusieurs fois ; le nombre de coups vient de ses parties, et un niveau qu'il ne gagne pas est jeté. Cela se fait dans un Worker (`avance.ts`), pendant la carte ou la partie, pour ne jamais figer l'écran. Changer un chiffre de `RECETTE` ou l'ordre des tirages change tous les niveaux.
- **Pour des enfants** : pas de vies à attendre, rien à acheter, quatre coups en plus après trois échecs. Les brins qui sautent ne sont jamais rouge sombre.
- **Compte** : tout s'écrit d'abord sur l'appareil, puis part vers `/api/pop` (`src/compte`). Le serveur garde le meilleur de chaque niveau des deux côtés (`fusionnerPop`), donc jamais de conflit. Sans compte, on joue, mais sans les cadeaux du jour.
- **Chaque jour** : le serveur dit le jour (Zurich) et tire le lot, une seule fois par jour. Toujours un cadeau, rien à acheter ; les lots et leurs chances sont dans `packages/content/src/pop.ts`. Une fleur par loto, un bouquet toutes les sept fleurs : manquer un jour ne fait rien perdre. Un goûter donne cinq coups quand il n'en reste plus (la victoire vaut alors une graine), sauf au puzzle, où tout le monde a les mêmes chances.
- **Puzzle du jour** : `creerNiveau(numeroPuzzle(jour))`, un niveau loin de la carte, le même pour tous. On rejoue autant qu'on veut, le meilleur score compte.
- **Classement** : seulement les amis acceptés dans Popcorn Farm. Les scores viennent du navigateur, comme pour Popcorn Metal : le plafond arrête les nombres absurdes, pas un tricheur appliqué. À revoir si le classement sort du cercle des amis.
- **La carte** (demande de Fabio, 25 décembre 2026 : toutes les saisons et tous les mondes, sans couture, en boucle) : printemps, été, automne, neige, volcan, jungle, espace, dix niveaux chacun, puis le printemps revient. Chaque paysage peint se fond dans le suivant : `decouper.py` y monte la moitié des « passages » (planches `POP-J-a-b`) qui le touchent. Les rendus suivent un guide de sentier ; les places des niveaux sont dans `SENTIER` (`ecrans/carte.ts`).
- **Une façon de jouer par monde** (même demande : le jeu va avec le décor). On nourrit toujours les convives, et chaque monde ajoute sa mission (`MISSIONS`) : casser les pots, faire sortir les pastèques par le bas, balayer les feuilles, casser la glace, faire chauffer le maïs (il éclate au troisième alignement voisin), couper les lianes (elles poussent si on n'en coupe pas, jamais plus de trois en trop), et dans l'espace la gravité se retourne à chaque coup. Le niveau est gagné quand les ventres sont pleins et la mission finie. En haut, ce qui reste à faire remplace le numéro du niveau, qui se lit en pause. Le puzzle du jour visite tous les mondes. Poupi arrive avec la neige (niveau 31).
- **Le plateau** : debout, le cageot entier prend toute la largeur et les convives s'assoient sur son bord (demandes de Fabio, 25 décembre 2026 : plus de place pour glisser, puis de l'air entre les choses : rien de coupé par l'écran, un vide entre les convives, autant de place au-dessus qu'en dessous). Ce qu'un convive a mangé se lit sur le tour de sa bulle, qui se remplit : pas de barre posée sur le bois, elle avait l'air collée sur le décor (Fabio, même jour).
- La musique et trois bruits viennent de la ferme (`apps/web/public/sons`).
- Les planches d'origine (Gemini) sont dans les fichiers du projet, `popcorn-pop/planches` ; `tools/pop/decouper.py` en fait toutes les images du jeu et de la page des jeux.

**Essayer vite** : `/pop/?niveau=20` ouvre ce niveau, `&robot` laisse le robot jouer, `/pop/?carte=25` montre la carte à ce niveau. Rien n’est sauvegardé avec `?niveau=`.
