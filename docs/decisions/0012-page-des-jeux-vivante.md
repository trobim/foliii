# 0012 : une page des jeux vivante

**Date** : 25 décembre 2026. **Décidé par** : Fabio, sur rendus. Les détails marqués (C) sont des choix de Claude.

## Choix

- **Tout en haut, une ligne** : le logo à gauche, puis avis, champions, menu.
- **Sur chaque carte** : le niveau du joueur dans une petite pastille ronde, discrète, en haut à gauche, sans le mot « niveau ». Rien pour un jeu pas commencé (C). Popcorn Metal compte ses niveaux finis, comme les autres, pas ses mondes (C).
- **« Nouveau ! »** quand un jeu a du neuf : `nouveau` dans `JEUX`. Le bandeau s'en va dès qu'on entre dans le jeu ; changer le mot le remontre. C'est retenu par appareil, pas par joueur (C).
- **La bande du jour** : cadeau, puzzle de Pop, mission de Metal, avec une coche quand c'est fait. Manquer un jour ne perd rien. Sans réseau, la case d'un jeu pas encore gardé sur l'appareil est grisée. Metal ne donne une mission qu'après un premier niveau fini.
- **La prairie** : fond peint selon la saison et l'heure de l'appareil ; Popcorn et Chocolat s'y promènent et sautent quand on les touche.
- **Les nouvelles des copains** : une phrase dans la bulle de Popcorn, seulement sur des amis acceptés (C). L'appareil compare avec sa dernière visite (la première fois, il présente le copain le plus avancé) : aucune nouvelle table, aucun journal d'activité gardé sur le serveur. Se déconnecter les efface de l'appareil.
- **Plus de carte « Bientôt »**, pas de bandeau « Continuer ».

## Technique

- `GET /api/jour` donne les deux coches ; les niveaux viennent de `GET /api/champions`.
- Essayer un décor : `/?saison=ete&moment=nuit` (hiver, printemps, ete, automne ; jour, nuit).
- Fonds et cochons d'Inde : `apps/web/src/ui/images/prairie/`, environ 1 Mo gardé hors ligne.
