# 0019 : un socle commun pour les jeux

Date : 27 décembre 2026. Fabio veut une seule base pour tous les jeux, sans arrêter les jeux ni les nouveautés pendant les travaux (« I want to do everything. I just don't want the game to be paused »).

## Décision

- **Un jeu décrit, le socle fait.** Un jeu à niveaux donne la forme de sa sauvegarde, comment réunir deux appareils, combien de niveaux et de points elle vaut (`SAUVEGARDES`, `packages/protocol/src/sauvegardes.ts`). La route `/api/<jeu>`, le classement entre amis, la sauvegarde sur l'appareil et la synchro sont écrits une seule fois.
- **Par petites étapes, invisibles.** Les adresses de l'API, les clés sur l'appareil et les tables ne changent pas : une page gardée hors ligne avec l'ancien code continue de marcher avec le nouveau serveur, et rien n'est déplacé dans la base.
- **Guard, Tricycle, Steam et Cannon d'abord**, parce qu'ils avaient quatre copies du même code. Farm et Metal gardent leur sauvegarde, plus riche.
- Un jeu qui a quelque chose en plus l'ajoute à côté : Cannon prolonge la route commune avec ses duels et `CompteJeu` avec son équipe.

## Une progression faite d'étoiles

La plupart des jeux ne gardent que 1 à 3 étoiles par niveau : `SAUVEGARDE_ETOILES` suffit, sans rien écrire de plus.
