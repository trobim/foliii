# 0019 : Amis et groupes sur la page des jeux

Date : 27 décembre 2026. Fabio : « How do I find friends? How do I add them? », « It's not very scalable either », « It should be in the main page. It should not be by game. » Il a choisi les dessins 1 (bouton Amis) et 2 (groupes). Le dessin 3 (les joueurs invitent eux-mêmes de nouvelles personnes) n'est pas retenu pour l'instant.

## Ce que voit le joueur

- **Amis** est une ligne du menu de la page des jeux (la roue), un seul endroit pour tous les jeux. Le nombre de demandes reçues est dessus et sur la roue. Il a d'abord eu son bouton à côté de la roue ; Fabio, le même soir : « The friends part should be in the gear menu, not a new icon. »
- **Ajouter un ami** de trois façons :
  - un **numéro** de cinq chiffres à dire à son ami, bon dix minutes : amis tout de suite, sur les deux écrans, car celui qui donne son numéro est d'accord ;
  - le **pseudo** exact : une demande part, l'autre dit Oui ou Non ;
  - **« Tu les connais ? »** : des amis de ses amis. Appuyer envoie une demande.
- Ses amis sont rangés par **groupe**, puis « Autres amis ».
- Le « + » du courrier de la ferme mène ici. Les demandes s'acceptent toujours aussi dans le courrier.

## Les groupes

- L'admin les fait dans Admin > Joueurs > Inviter : un nom, et qui est dedans. **Dans un groupe, tout le monde est ami avec tout le monde.**
- « Inviter » donne le lien du groupe (10 personnes, 30 jours, sans cadeau ; le reste est derrière « Autres choix »). Tant qu'il est ouvert, c'est le même lien. Qui arrive avec lui entre dans le groupe et voit ses amis dès la fenêtre de bienvenue.
- Sortir quelqu'un d'un groupe, ou effacer le groupe, ne défait aucune amitié. Effacer le groupe éteint ses liens.
- Un joueur ne voit d'un groupe que ceux qui sont encore ses amis.
- 100 amis au plus (30 avant), 30 joueurs par groupe au plus (`AMIS`, `packages/content/src/amis.ts`).

## Pour que ça reste sûr

- Un numéro essayé compte dans les 20 recherches du jour, comme un pseudo : on n'en devine pas en rafale.
- « Tu les connais ? » ne passe jamais par un admin : il est ami avec presque tout le monde, et chaque enfant verrait sinon tous les autres. Ni un admin ni un compte en pause n'est proposé.

## Comment c'est fait

- Base : `supabase/migrations/20261227220000_groupes_amis.sql` (tables `groupes`, `groupes_membres`, `numeros_amis`, colonne `invitations.groupe`).
- Serveur : `POST /api/amis/numero`, `POST /api/amis/ajouter`, `GET /api/amis/suggestions`, `/api/admin/groupes`, et `accueillir.ts` à la création du compte.
- Écrans : `apps/web/src/ui/portail/Amis.tsx`, `apps/web/src/ui/AdminGroupes.tsx`. Une notification de demande ouvre `/#amis`.
- `e2e/amis-portail.spec.ts` fait jouer plusieurs joueurs ensemble avec la vraie API sur la fausse base de ses tests.
