# 0018 : Avatars et changement de pseudo

Date : 27 décembre 2026. Demandé par Fabio : choisir son avatar à la création du compte et quand on veut ensuite, et changer de pseudo « sans toucher à qui est invité où ». Images approuvées : « For the avatar I want all of them », « organized in different styles ».

## Ce que voit le joueur

- 48 avatars : 16 personnages dans trois styles, un onglet chacun (**Feutrine**, **Dessin**, **Peinture**).
- À la création du compte, un avatar au hasard est déjà là ; le toucher ouvre les 48.
- Dans le menu de la page des jeux, sa ligne (avatar, pseudo, crayon) ouvre le **Profil** : un appui choisit l'avatar tout de suite, la ligne du haut change le pseudo.
- Ses amis voient son avatar dans le classement de chaque jeu, les Champions et le courrier de la ferme. Dans Popcorn Metal, il est à côté du héros du record. Les duels de Popcorn Cannon gardent leurs héros.

## Les règles du pseudo

- Tout tient à l'identifiant du joueur : amis, invitations, sauvegardes, classements et droit d'admin ne bougent pas. Seule la connexion lit le pseudo : le nouveau sert donc pour entrer, avec le même code secret. L'écran le dit.
- Mêmes règles et mêmes mots interdits qu'à la création.
- Un ancien pseudo reste réservé à son joueur (table `pseudos_anciens`) : personne ne peut se faire passer pour lui, et lui seul peut le reprendre. Il redevient libre quand le compte est effacé.
- Cinq essais par jour, même ratés : on ne devine pas les pseudos des autres en rafale.

## Comment c'est fait

- La liste et l'avatar par défaut (tiré de l'identifiant, en feutrine) : `packages/protocol/src/avatars.ts`. Un avatar inconnu devient Popcorn (`AvatarLuSchema`) : un appareil resté sur une vieille version ne casse pas quand la liste grandit.
- Les images : `apps/web/public/avatars/<style>-<personnage>.webp`, 256 px, gardées sur l'appareil pour jouer sans Internet. `imageAvatar` (`packages/navigateur`) pour les jeux, `AvatarJoueur` pour les écrans React.
- Le serveur : `PUT /api/compte/avatar`, `PUT /api/compte/pseudo` (fonction SQL `changer_pseudo`, `20261227174500_avatars_pseudos.sql`).
- **Un nouveau classement** passe par `moiEtMesAmis` (`apps/api/src/entreAmis.ts`), qui donne l'avatar avec le pseudo.
- **Ajouter un avatar** : son image dans les trois styles, son nom dans `PERSONNAGES_AVATARS` et dans les textes (`profil.personnages`, cinq langues).
