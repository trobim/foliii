# 0013 : Popcorn Tricycle

Date : 26 décembre 2026. Décidé avec Fabio, sur images.

## Le jeu

Popcorn livre du popcorn en tricycle dans un village. Il pédale tout seul. Un pouce tient la manette, en bas à gauche ; l'autre saute, en bas à droite. On ramasse le popcorn sur la route, un cornet en prend deux, et passer dans le rond jaune d'un client le sert. Les bûches se sautent, les flaques et les pigeons coûtent du popcorn, zigzaguer trop vite renverse la carriole. Trois chutes et le niveau est à refaire. Quatre clients servis de suite lancent le turbo : plus vite, et rien ne l'arrête.

- **Choisi par Fabio** : un tricycle, des niveaux sans fin, vu du haut en 2D, le look feutrine de Popcorn Pop. L'idée vient d'un vieux jeu de livraison de journaux ; rien n'en est repris (ni vélo, ni rue en biais, ni lancer, ni vitres cassées).
- **Après son premier essai** (« trop facile, rien de spécial à faire, trop lourd ») : saut et turbo, choisis par lui sur une carte ; la manette dans un coin, demandée par lui, parce que le doigt finissait au milieu de l'écran.
- **Choisi par Claude, montré à Fabio** : le nom, servir en passant tout près plutôt qu'en lançant, une étoile dès 75 % des clients servis, deux dès 90 %, trois quand tout le monde est servi.

## Comment c'est fait

- `apps/tricycle`, sur le modèle de Popcorn Pop : règles pures, dessin sur un `canvas`, fenêtres en HTML.
- Un parcours est une suite de lettres (`niveau.ts`). La route est une fonction de la distance et le décor sort d'une graine, rangée par rangée : tous deux peuvent continuer sans fin. La carte des niveaux utilise le même décor, elle remplit donc tous les écrans.
- Le décor est peint une seule fois, par bandes qui glissent ensuite (`Fond` dans `decor.ts`). Tout repeindre à chaque image demandait trois à quatre fois plus de travail. En pause, plus rien ne tourne.
- Un bon robot doit servir tout le monde à chaque niveau, un robot débutant (réflexes lents, il oublie des choses, saute trop tôt ou trop tard) gagne le premier niveau presque toujours, puis de moins en moins, et rouler au milieu sans rien faire doit perdre.
- Essayer : `/tricycle/?niveau=4` (n'enregistre rien), `&robot` pour le regarder jouer, `/tricycle/?carte=5` pour la carte.

## Pas encore fait

Première version : cinq niveaux du village. Avant de mettre le jeu sur la page des jeux, il lui faut les autres mondes (port, neige, nuit, fête foraine) et les niveaux sans fin, la sauvegarde dans le compte, le classement entre copains, les Champions, le cadeau du jour, et sa scène sur la page des jeux.
