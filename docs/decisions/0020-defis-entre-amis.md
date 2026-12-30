# 0020 : les défis entre amis

Date : 27 décembre 2026. Décision de Fabio, sur deux planches : le même chemin dans tous les jeux, et **un défi fait pour chaque jeu**. Popcorn Tricycle et Popcorn Pop d'abord, puis Popcorn Machine, Popcorn Steam, Popcorn Farm, Popcorn Guard et Popcorn Metal. Popcorn Cannon garde ses duels (0017).

## Ce que vit le joueur

1. Il gagne un niveau : « Défier un ami » envoie ce résultat. Depuis le menu, « Défis » permet aussi d'en lancer un : il joue d'abord son dernier niveau gagné, puis ça part.
2. Son ami voit « Mila te défie ! » sur la page des jeux, « À toi ! » sur la carte du jeu (« Résultat ! » quand le défi est fini), et reçoit une notification s'il en veut.
   Une croix ferme la bannière (30 décembre 2026) : elle ne revient que pour un défi arrivé ensuite (`depuis`), retenu sur l'appareil pour chaque joueur.
3. Il joue **le même niveau, avec les mêmes chances**. Tricycle : l'ami roule à côté, transparent, comme il a joué ; qui sert le plus ? Pop : même plateau, mêmes coups ; le score de l'ami monte coup après coup.
4. Le résultat, le même pour les deux, puis « Revanche » sur le niveau d'après.

### Popcorn Machine : un casse-tête inventé

Choisi par Fabio sur planche (27 décembre 2026) : de la lumière seulement, rien qui tombe. Il n'y a pas de score à battre.

1. Depuis « Défis », le joueur touche « Inventer » et construit sur un plateau vide : torche, grains, obstacles, et ce que l'ami devra reposer (miroirs, prismes, verres), **solution en place**. La lumière répond aussitôt. Ce qu'il commence se garde sur l'appareil.
2. « Envoyer » s'ouvre quand tous les grains brillent : le casse-tête a donc une solution. Il refuse aussi celui qui brille sans rien poser, et plus de six objets à reposer.
3. L'ami le reçoit, ses objets revenus dans le tiroir. **Il trouve : le point est pour lui.** N'importe quelle solution compte. **Il demande la solution** (l'ampoule, après une question) : il la voit, et le point va à l'inventeur.
4. « En faire un » : à son tour d'inventer.

### Popcorn Steam : qui tient le plus longtemps

Choisi par Fabio sur planche (28 décembre 2026). Un niveau gagné ne se compare pas : on joue autre chose.

1. Même route (celle du niveau du défi), même colonne, qui ne finit jamais : plus de zombies à chaque vague, plus solides à chaque demi-minute (`SIEGE`), un bonus par minute. L'usine finit toujours par tomber, au bout de quatre minutes environ.
2. Les deux temps se lisent en haut, entre la poche et la pause. Dépasser l'ami se dit en bas de l'écran, et on continue pour creuser l'écart.
3. Le plus long temps gagne ; la revanche prend la route suivante.

### Popcorn Farm : la course de cochons d'Inde

Choisi par Fabio sur planche (28 décembre 2026).

1. Depuis l'arche de départ, « Défier un ami ». On choisit son coureur parmi les cochons d'Inde de sa ferme : tous courent à la même vitesse.
2. L'ami court à côté, avec le sien, son nom au-dessus : il refait exactement sa course. Personne d'autre sur la piste. En haut, les deux têtes avancent vers l'arrivée.
3. **Le plus petit temps gagne** (`batDefi`) ; la revanche se court sur la piste suivante. Une course de défi ne rapporte ni pièces ni prix du jour.

### Popcorn Guard : envoie tes attaquants

Choisi par Fabio sur planche (28 décembre 2026). Un défi en trois fois.

1. **J'attaque** : vingt points pour poser ses attaquants sur le jardin de l'ami (`ATTAQUE`, dans `reglages.ts`). Ceux de la colonne de gauche arrivent en premier. Toucher quelqu'un le reprend.
2. **L'ami défend**, avec les six gardes de base, puis pose les siens. Sa défense se garde sur l'appareil : s'il s'arrête là, il ne lui reste qu'à attaquer.
3. **Je défends** à mon tour, le foin de l'ami affiché à côté du mien. **Qui garde le plus de bottes gagne.**

Pendant un défi, un attaquant qui entre par un rang déjà vidé emporte la botte d'un autre rang, et la partie va jusqu'à la dernière botte : sans cela, tout envoyer sur un seul rang ne coûterait qu'une botte. Toujours au jardin ; seule la lumière change avec la revanche.

### Popcorn Metal : deux héros sur la même scène

Choisi par Fabio sur planche (28 décembre 2026).

1. Le héros de l'ami joue à côté, transparent, comme il a joué. Même niveau, même chance, même arme de départ (comme si tous les niveaux d'avant étaient finis), toujours en moyen. Chacun prend le héros de sa partie.
2. **Une seule vie chacun**, sans point de reprise. Là où l'ami est tombé, sa guitare reste plantée.
3. **Finir le niveau rapporte un bonus** : jusqu'à 2 000 points pour la vie qui reste, et 10 points par seconde gagnée sur cinq minutes (`DEFI_AMI`, dans `reglages.ts`). Mesuré avec le robot : sans cela, tous ceux qui finissent un niveau ont presque le même score.
4. Le meilleur score gagne. Un niveau gagné dans une partie se rejoue avec une seule vie avant de partir.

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
- Machine : un casse-tête est une grille de lettres (`apps/machine/src/regles/atelier.ts`), solution comprise. Le serveur vérifie qu'il a une solution, puis que la réponse éclaire tout sans déplacer ce qui est fixé. L'ami reçoit la solution avec le casse-tête, pour la montrer dès qu'il la demande : un curieux qui sait lire les échanges du navigateur la trouverait, il n'y gagnerait qu'un point entre amis.
- Steam : le jeu envoie le popcorn qui reste à chaque seconde. La partie n'est pas rejouée (les calculs diffèrent un peu d'un navigateur à l'autre, et tout change ensuite) : `lireSiege` vérifie que rien n'est mangé avant que des zombies aient pu arriver, et que l'usine tombe bien à la fin.
- Farm : la course avance par pas fixes d'un soixantième de seconde (`packages/game-core/src/piste.ts`, `CourseDefi`). Le jeu envoie le coureur (sa race et sa graine de robe, jamais son nom, qui est libre) et ses gestes, chacun avec le numéro de son pas. Le serveur rejoue la course et mesure le temps lui-même ; le téléphone de l'ami rejoue les mêmes gestes à côté de lui.
- Guard : le jeu envoie les attaquants et chaque geste de la défense (ramasser, poser, rappeler), avec le numéro de son pas ; le serveur rejoue la partie (`rejouerDefense`, dans `apps/guard/src/regles/defi.ts`) et compte le foin lui-même. Le hasard vient du numéro du niveau, et les règles n'emploient que des calculs identiques dans tous les navigateurs (pas de `Math.hypot` ni de sinus).
- Metal : le jeu envoie un relevé tous les dix pas (déplacement, pose, points gagnés), la vie qui reste et la durée ; l'ami est redessiné d'après lui. La partie n'est pas rejouée, comme dans Steam : `lirePassage` (`apps/metal/src/regles/defi.ts`) vérifie la vitesse, la durée, l'arrivée et un plafond de points, puis ajoute lui-même le bonus.
- **Un défi peut continuer** : quand un juge rend une `suite`, la réponse ne finit pas le défi. Le score est gardé, la nouvelle trace part chez l'autre, et c'est à lui de jouer, avec trois jours devant lui.
- La ferme est en React et a son propre client d'API : elle le prête à `Defis` (son dernier paramètre), pour qu'une session ne se rafraîchisse qu'à un seul endroit (`apps/web/src/ui/DefisFerme.tsx`).
- Changer les règles ou les niveaux d'un jeu : augmenter sa `version` dans `juges.ts`, ce qui arrête les défis en cours sans perdant. Un test le rappelle.
- Relire coûte du calcul : douze envois par minute et par joueur au plus.
- **Le point vert** : tant qu'un jeu est à l'écran, il redemande la liste toutes les 30 secondes, et le serveur note qu'il est là (`defis_presents`, seule la dernière fois existe). On ne prévient pas par notification un ami déjà dans le jeu.

## Un jeu de plus

1. Une ligne dans `DEFIS` (`packages/protocol/src/defis.ts`) : ce que le jeu envoie, ce que l'ami en voit.
2. Un juge dans `apps/api/src/juges.ts`, et l'unité de son score dans `packages/content/src/defis.ts`. Si répondre n'est pas refaire la même chose, le juge a aussi un `repondre`, et le jeu ses propres phrases (`casseTete`). Des mots à lui pour le but et le résultat : `siege`, dans le même fichier. S'il se joue en plus de deux fois, `repondre` rend une `suite`.
3. Dans son `main.ts`, un `Defis` et une fonction `lancerDefi` ; `defis.finir` à la fin. Importer `@foliii/navigateur/defis.css` avant son style.
4. Pas de migration.
