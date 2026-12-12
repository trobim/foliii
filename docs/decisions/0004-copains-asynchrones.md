# 0004 : les copains (J5), asynchrones et vérifiés par le serveur

Date : 2026-12-12. Contrat complet : jalon J5 (fil « Jouer avec les copains »).

## Décision

- **Asynchrone** : visite de la ferme sauvée d'un ami, cadeaux qui attendent dans la boîte aux lettres, classement entre amis. Le jeu à plusieurs en même temps viendra avec les mini-jeux.
- **Relève par l'API, pas de Realtime** (`GET /api/amis/nouvelles` à l'ouverture, au retour au premier plan, toutes les 60 s) : pas de clé Supabase dans le navigateur, aucune politique RLS, « le serveur fait foi ».
- **Ce qui passe d'un joueur à l'autre est recalculé par le serveur** : offrir et ouvrir un cadeau appliquent les règles pures de game-core à la ferme du serveur, à l'heure du serveur, et écrivent ferme + cadeau dans une seule transaction SQL (révision, amitié, un cadeau par jour de Zurich). Popcorn, Chocolat et les adultes ne partent jamais.
- **Plafonds de progression pour le classement seulement** : la sauvegarde n'est jamais refusée (un enfant ne perd pas sa partie), mais le classement retient au plus `AMIS.plafonds` par heure écoulée (réglés par le simulateur, ≥ 2,9 × le meilleur joueur honnête).
- **Classement entre amis seulement**, amitié à deux sens, recherches de pseudo limitées (20 par jour), pseudos de tiers retirés des fermes visitées.

## Limite connue

La ferme reste un instantané envoyé par l'appareil (J4) : un tricheur peut s'ajouter un bébé puis l'offrir (1 par jour). `recevoirCadeau` borne les dégâts (type obtenable, âge et besoins bornés, noms réservés remplacés) et le classement reste plafonné. Vérifier chaque action de soin côté serveur coûterait une réécriture : à rouvrir si un vrai problème apparaît.
