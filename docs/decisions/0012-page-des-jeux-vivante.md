# 0012 : une page des jeux vivante

**Date** : 25 décembre 2026. **Décidé par** : Fabio, sur rendus. Les détails marqués (C) sont des choix de Claude.

## Choix

- **Tout en haut, une ligne** : le logo à gauche, puis avis, champions, menu. Le cadeau du jour s'y ajoute tant qu'il attend, comme avant (C).
- **La page défile** (26 décembre 2026), sans barre visible, pour accueillir toujours plus de jeux : deux par rangée sur téléphone debout, trois ailleurs, la dernière rangée centrée. S'il reste de la place, les cartes sont au milieu.
- **La ligne du haut reste fixe** ; les cartes se fondent dans le ciel avant d'atteindre le logo. Fabio a préféré ce fondu au verre dépoli et aux nuages.
- **Le niveau du joueur** dans chaque carte, en haut à gauche : un petit coin blanc qui suit l'arrondi de la carte, juste le nombre. Un rond entier cachait le nom du jeu. Rien pour un jeu pas commencé (C). Popcorn Metal compte ses niveaux, comme les autres, pas ses mondes (C).
- **« Nouveau ! »** quand un jeu a du neuf : `nouveau` dans `JEUX`. Le bandeau s'en va dès qu'on entre dans le jeu ; changer le mot le remontre. C'est retenu par appareil, pas par joueur (C).
- **La prairie** : fond peint selon la saison et l'heure de l'appareil ; Popcorn et Chocolat s'y promènent, en grand, tout en bas de la page, et sautent quand on les touche.
- **Plus de carte « Bientôt »**, pas de bandeau « Continuer ».
- **Essayés puis retirés par Fabio** : une bande du jour (cadeau, puzzle, mission) et les nouvelles des copains dans une bulle. Ne pas les remettre.

## Technique

- Les niveaux viennent de `GET /api/champions`, gardés sur l'appareil pour le hors ligne.
- Essayer un décor : `/?saison=ete&moment=nuit` (hiver, printemps, ete, automne ; jour, nuit).
- Fonds et cochons d'Inde : `apps/web/src/ui/images/prairie/`, environ 1 Mo gardé hors ligne.
