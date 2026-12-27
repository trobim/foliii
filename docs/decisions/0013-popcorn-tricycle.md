# 0013 : Popcorn Tricycle

Date : 26 décembre 2026. Décidé avec Fabio, sur images.

## Le jeu

Popcorn livre du popcorn en tricycle dans un village. Il avance toujours et suit la route tout seul. Un pouce tient la manette, en bas à gauche : sur le côté il se déplace, en haut il fonce, en bas il freine. L'autre pouce lance un cornet, en bas à droite, du côté du client le plus proche. Le cornet part aussi un peu vers l'avant : il faut lancer au bon moment, et le rond du client devient vert quand c'est le moment. Un cornet coûte deux popcorns, même raté ; le popcorn se ramasse sur la route. Les bûches se contournent, les flaques et les pigeons coûtent du popcorn, zigzaguer en fonçant renverse la carriole. Quatre chutes et le niveau est à refaire. Quatre clients servis de suite lancent le turbo : plus vite, et rien ne l'arrête.

- **Choisi par Fabio** : un tricycle, des niveaux sans fin, vu du haut en 2D, le look feutrine de Popcorn Pop. L'idée vient d'un vieux jeu de livraison de journaux ; rien n'en est repris comme image (ni vélo, ni rue en biais, ni journaux, ni vitres cassées).
- **Après son premier essai** (« trop facile, rien de spécial à faire, trop lourd ») : saut et turbo, choisis par lui sur une carte ; la manette dans un coin, demandée par lui, parce que le doigt finissait au milieu de l'écran.
- **Après son deuxième essai** (« trop dur, je ne peux presque rien faire », puis « je préfère la mécanique de Paperboy ») : on règle son allure, on lance, on ramasse de quoi lancer, on a quatre vies, comme dans ce jeu. Le saut est parti : on contourne. Le tricycle suit les virages, les bûches laissent toujours un passage, les niveaux vont presque deux fois moins vite.
- **Choisi par Claude, montré à Fabio** : le nom, le côté du lancer choisi tout seul, le rond qui devient vert, une étoile dès 60 % des clients servis, deux dès 80 %, trois quand tout le monde est servi.

## Comment c'est fait

- `apps/tricycle`, sur le modèle de Popcorn Pop : règles pures, dessin sur un `canvas`, fenêtres en HTML.
- Un parcours est une suite de lettres (`niveau.ts`). La route est une fonction de la distance et le décor sort d'une graine, rangée par rangée : tous deux peuvent continuer sans fin.
- Les cinq premiers niveaux sont faits à la main. Les suivants se fabriquent à partir de leur numéro (`fabriquer` dans `niveau.ts`) : des bouts de parcours mis bout à bout, de plus en plus coquins, un grand défi tous les cinq niveaux puis un niveau plus calme. Le parcours garde toujours assez de popcorn. Vérifié du niveau 6 au niveau 1000 : le bon robot sert tout le monde partout.
- Le décor est peint une seule fois, par bandes qui glissent ensuite (`Fond` dans `decor.ts`). Tout repeindre à chaque image demandait trois à quatre fois plus de travail. En pause, plus rien ne tourne.
- Un bon robot doit servir tout le monde à chaque niveau. Un robot maladroit (réflexes lents, il oublie des choses, lance jusqu'à 0,36 seconde trop tôt ou trop tard) doit finir chaque niveau presque toujours, mais avec de moins en moins d'étoiles : finir est facile, tout servir est le défi. Rouler sans rien lancer doit perdre.
- Cinq mondes de cinq niveaux, en boucle : village, port, neige, nuit, fête foraine (`mondes.ts`). Un monde est un style de décor : deux sols, une route, des maisons, des arbres. Au port, la gauche est de l'eau, et le client y attend sur un ponton. Seul le décor change, pas les règles.
- La carte (Fabio : « pas très jolie », puis « oui, sans couture et sans fin » sur les nouveaux dessins) : un paysage peint par monde, qui se fond dans le suivant et boucle (`tools/tricycle/carte.py`). Dès 600 px de large, le même paysage avec ses côtés peints. Les niveaux et le tricycle sont posés à la main sur la route de chaque paysage (`PLACES` dans `carte.ts`). Seuls les mondes autour de l'écran sont dans la page. Ces places se posent par le code (`o.style.left`), jamais par `style="…"` dans le HTML : la CSP du site le refuse, et tous les niveaux partent dans un coin.
- Essayer : `/tricycle/?niveau=4` (n'enregistre rien), `&robot` pour le regarder jouer, `/tricycle/?carte=5` pour la carte.

## Le compte, les copains, le cadeau

- Comme Popcorn Guard : la progression (les étoiles de chaque niveau) se garde sur l'appareil, puis dans le compte dès qu'il y a Internet. Le serveur garde le meilleur des deux (`SAUVEGARDE_ETOILES.fusionner`), donc on ne perd jamais une étoile.
- Le classement compte les étoiles, de la semaine ou depuis toujours, entre copains seulement. Le podium est fait de boîtes de popcorn, les clients du jeu servent de portraits.
- Champions : 2 points par niveau gagné, comme Popcorn Guard.
- Cadeau du jour : 4 à 18 popcorns de plus dans la carriole, au premier niveau lancé après l'ouverture.
- Page des jeux à cinq : deux, deux et un sur un écran debout ; trois et deux sur un écran couché ; cinq sur une rangée quand l'écran est large et peu haut. Le jeu y entre en même temps que sa mise en ligne.
