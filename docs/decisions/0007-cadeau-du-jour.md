# 0007 : un cadeau du jour pour tous les jeux

**Date** : 25 décembre 2026. **Décidé par** : Fabio (« Yes » à « un cadeau par jour pour tous les jeux, et une mission du jour dans Metal »). Les choix ci-dessous sont ceux de Claude.

## Choix

- **Un seul cadeau, sur la page des jeux.** Il donne sa part dans chaque jeu : pièces à la ferme, arme au départ dans Metal, aliments spéciaux dans Pop.
- **On compte les cadeaux ouverts, pas les jours de suite.** Le cadeau grossit sur sept ouvertures, puis la série recommence. Manquer un jour ne fait rien perdre et n'affiche aucun reproche.
- **Le serveur ne garde qu'un nombre** (`cadeaux_jour.numero`) et le jour du dernier. Minuit est celui de Zurich, comme pour les quêtes. La fonction SQL `ouvrir_cadeau_jour` compte une seule fois, même si deux appareils ouvrent en même temps.
- **Chaque jeu retient le dernier numéro reçu** et se donne la différence. Une réponse perdue ou une vieille sauvegarde ne fait donc ni perdre ni doubler un cadeau. Plusieurs cadeaux en attente sont rattrapés : sept à la ferme, trois dans Metal, le dernier seulement dans Pop.
- **Pop lit le numéro noté par la page des jeux** (`CLE_CADEAU_JOUR`, stockage du navigateur) au lieu d'appeler le serveur : son cadeau est donc à ouvrir sur l'appareil où l'on joue, ou après un passage par cette page. Le puzzle du jour, le même pour tous, n'aura pas de cadeau.

## Ajouter un jeu

Une colonne dans `CADEAUX_JOUR`, une ligne dans `Contenu` (`CadeauJour.tsx`), et dans le jeu : lire le numéro, donner la différence, le retenir.

Depuis la décision 0012, le paquet vit dans la bande du jour ; une fois ouvert, il garde une coche.
