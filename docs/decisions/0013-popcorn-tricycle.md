# 0013 : Popcorn Tricycle

Date : 26 décembre 2026. Décidé avec Fabio, sur images.

## Le jeu

Popcorn livre du popcorn en tricycle dans un village. On glisse le pouce à gauche et à droite, il pédale tout seul. Passer dans le rond jaune d'un client le sert. Flaques et pigeons coûtent un popcorn. Zigzaguer trop vite renverse la carriole : Popcorn rit, et on repart un peu en arrière.

- **Choisi par Fabio** : un tricycle, des niveaux sans fin, vu du haut en 2D, le look feutrine de Popcorn Pop. L'idée vient d'un vieux jeu de livraison de journaux ; rien n'en est repris (ni vélo, ni rue en biais, ni lancer, ni vitres cassées).
- **Choisi par Claude, montré à Fabio** : le nom, servir en passant tout près plutôt qu'en lançant, une étoile dès 60 % des clients servis, deux dès 80 %, trois quand tout le monde est servi.

## Comment c'est fait

- `apps/tricycle`, sur le modèle de Popcorn Pop : règles pures, dessin sur un `canvas`, fenêtres en HTML.
- Un parcours est une suite de lettres (`niveau.ts`). La route est une fonction de la distance et le décor sort d'une graine, rangée par rangée : tous deux peuvent continuer sans fin. La carte des niveaux utilise le même décor, elle remplit donc tous les écrans.
- Un bon robot doit servir tout le monde à chaque niveau, un robot débutant (réflexes lents, il oublie des choses) doit gagner presque toujours, et rouler au milieu sans rien faire doit perdre.
- Essayer : `/tricycle/?niveau=4` (n'enregistre rien), `&robot` pour le regarder jouer, `/tricycle/?carte=5` pour la carte.

## Pas encore fait

Première version : cinq niveaux du village. Avant de mettre le jeu sur la page des jeux, il lui faut les autres mondes (port, neige, nuit, fête foraine) et les niveaux sans fin, la sauvegarde dans le compte, le classement entre copains, les Champions, le cadeau du jour, et sa scène sur la page des jeux.
