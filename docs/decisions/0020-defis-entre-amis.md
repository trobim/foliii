# 0020 : les défis entre amis

Date : 27 décembre 2026. Décision de Fabio, sur deux planches : le même chemin dans tous les jeux, et **un défi fait pour chaque jeu**. Popcorn Tricycle et Popcorn Pop d'abord ; Machine, Steam, Farm, Guard et Metal suivront un par un. Popcorn Cannon garde ses duels (0017).

## Ce que vit le joueur

1. Il gagne un niveau : « Défier un ami » envoie ce résultat. Depuis le menu, « Défis » permet aussi d'en lancer un : il joue d'abord son dernier niveau gagné, puis ça part.
2. Son ami voit « Mila te défie ! » sur la page des jeux, « À toi ! » sur la carte du jeu, et reçoit une notification s'il en veut.
3. Il joue **le même niveau, avec les mêmes chances**. Tricycle : l'ami roule à côté, transparent, comme il a joué ; qui sert le plus ? Pop : même plateau, mêmes coups ; le score de l'ami monte coup après coup.
4. Le résultat, le même pour les deux, puis « Revanche » sur le niveau d'après.

## Les règles

- Entre amis seulement, sans message à écrire.
- Trois jours pour répondre. Sans réponse, le défi s'arrête et personne ne perd. À égalité, personne ne marque.
- **Aucune aide ne compte** : ni cadeau du jour, ni coups en plus, ni goûter. Un niveau gagné avec une aide se rejoue sans elle avant de partir.
- Un défi ne change pas la progression. En pause, on peut arrêter, pas recommencer.
- Un seul défi en cours par jeu entre deux amis.
- Hors ligne, la fenêtre le dit et garde le score joué tant qu'elle est ouverte.

## Comment c'est fait

- **Un seul service** (`/api/defis/<jeu>`, table `defis`) : une ligne par jeu et par paire d'amis, écrite avec une révision pour que deux joueurs au même instant ne s'effacent pas. Rejouer la même demande ne compte pas deux fois.
- **Le serveur relit chaque résultat** (`apps/api/src/juges.ts`). Pop : le jeu envoie ses échanges, le serveur rejoue la partie et compte les points lui-même. Tricycle : le trajet doit être possible (pas plus vite que le turbo, et on ne sert que des clients croisés) ; il n'est pas rejoué, car il dépend du rythme de l'écran.
- Changer les règles ou les niveaux d'un jeu : augmenter sa `version` dans `juges.ts`, ce qui arrête les défis en cours sans perdant. Un test le rappelle.
- Relire coûte du calcul : douze envois par minute et par joueur au plus.
- **Le point vert** : tant qu'un jeu est à l'écran, il redemande la liste toutes les 30 secondes, et le serveur note qu'il est là (`defis_presents`, seule la dernière fois existe). On ne prévient pas par notification un ami déjà dans le jeu.

## Un jeu de plus

1. Une ligne dans `DEFIS` (`packages/protocol/src/defis.ts`) : ce que le jeu envoie, ce que l'ami en voit.
2. Un juge dans `apps/api/src/juges.ts`, et l'unité de son score dans `packages/content/src/defis.ts`.
3. Dans son `main.ts`, un `Defis` et une fonction `lancerDefi` ; `defis.finir` à la fin. Importer `@foliii/navigateur/defis.css` avant son style.
4. Pas de migration.
