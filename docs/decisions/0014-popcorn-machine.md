# 0014 : Popcorn Machine

Date : 26 décembre 2026. Décidé avec Fabio, sur images.

## Le jeu

Des casse-têtes de lumière et de chute. On pose les objets du tiroir (miroirs, prismes, loupes, ciseaux, poids) sur un plateau, puis on lance : la lumière fait sauter les grains, les grains tombent dans la marmite.

- **Choisi par Fabio** : un jeu où l'on réfléchit, dessin animé à l'encre, lumière d'abord, cordes et poulies mélangées, plateaux qui grandissent, niveaux sans fin, carte en chemin sinueux à travers les saisons, quatre décors qui changent en route.
- **Une seule vue par niveau** : du dessus pour la lumière, de face pour ce qui tombe, objets compris.
- **On choisit quoi et dans quel ordre, jamais à quelle vitesse.** Le décor ne montre jamais où vont les objets.

## Comment c'est fait

- Un niveau est un petit texte. `solutions` essaie tous les montages : chaque niveau n'a qu'une solution, un test le vérifie.
- Niveaux 1 à 20 choisis à la main ; ensuite 480 niveaux fabriqués et vérifiés d'avance (`tools/machine/generer.ts`), puis les mêmes en miroir, puis on recommence.
- La CSP du site refuse `style="…"` dans le HTML : les places se donnent par le code.
- Essayer : `/machine/?niveau=12` ouvre tout jusqu'à ce niveau, avec trois indices ; `?robot` résout chaque niveau. Ces liens n'enregistrent rien.

## Les défis

Inventer un casse-tête pour un ami, et résoudre le sien : voir `0020-defis-entre-amis.md`.

## Le compte, les copains, le cadeau

- Les niveaux se gagnent dans l'ordre : la progression est un seul nombre. Le serveur garde le plus grand, donc deux appareils ne se gênent jamais. Ce qui est joué sans compte rejoint le premier compte connecté.
- Le classement compte les casse-têtes résolus, de la semaine ou depuis toujours, entre copains seulement.
- Cadeau du jour : un indice, trois gardés au plus, un seul par niveau (Fabio : « pas trop d'indices »). Un indice pose un objet à sa place, ou enlève celui qui est de trop. L'ampoule n'apparaît que s'il en reste.
- Champions : 2 points par niveau gagné, comme Popcorn Guard.
- Page des jeux : la scène « des cordes dans le pré », choisie par Fabio (`tools/machine/portail.py`).
