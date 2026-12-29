# 0017 : Popcorn Cannon

Date : 26 décembre 2026. Décidé avec Fabio, sur images puis sur un premier aperçu.

## Le jeu

Deux bases face à face, une montagne entre les deux. Chacun tire à son tour, par-dessus ou à travers la montagne. Le premier qui fait sonner la cloche dorée de l'autre gagne.

- **Choisi par Fabio** : un jeu de balistique proche de « Castle Wars » ; seul contre l'ordinateur d'abord, à deux ensuite (en direct ou chacun quand il veut, bases égales) ; des obus « plus balistiques », à peine déguisés en légumes ; les renards comme adversaires ; seul le début de la courbe se voit en visant ; on choisit qui est avec soi ; pixel art 2D fin et coloré, différent de Popcorn Metal ; des mondes et des montagnes qui se mélangent sans fin ; des bases en blocs qui tombent pour de vrai.
- **Choisi par Claude, montré à Fabio** : le nom, le vent qui change, deux amis à la fois, deux niveaux par monde, les pièces même quand on perd, les renards qui s'envolent sous leur parapluie.

## Comment c'est fait

- `apps/cannon`, sur le modèle de Popcorn Steam : règles pures dans `src/regles`, combat sur un `canvas` de 480 × 270 pixels agrandi sans lissage. Un écran plus large ou plus haut montre plus de décor, jamais moins de combat.
- Le relief est une grille de pixels : une explosion en enlève, un morceau détaché tombe. Chaque monde a son tour (sable qui se creuse plus, glace qui fait rebondir, plafond, air chaud du volcan, gravité de la lune).
- Les renards calculent leurs tirs avec les mêmes règles que le joueur, puis se trompent un peu ; de moins en moins au fil des tirs et des niveaux. Deux robots, un bon joueur et un débutant, vérifient les niveaux.
- Compte : étoiles, pièces gagnées depuis toujours et achats vont dans `cannon_joueurs` ; les pièces restantes se déduisent. Entre deux appareils, le meilleur de chacun gagne : des pièces gagnées sur deux appareils hors ligne en même temps ne s’additionnent pas. Le numéro du dernier cadeau reçu est dans le compte, il ne se donne qu’une fois.
- Un niveau gagné vaut 3 points de Champions ; le cadeau du jour donne de 20 à 100 pièces.
- Les obus se rangent sur la terre, sous les bases, pour ne jamais cacher le jeu.
- Liens d'essai, sans sauvegarde : `/cannon/?tout`, `/cannon/?niveau=9`, `/cannon/?niveau=9&robot`.

## Les duels entre amis

Première mise à jour, montrée à Fabio en images puis construite (26 décembre 2026).

- **Règles** : entre amis seulement ; un tir chacun, tout de suite ou demain ; celui qui défie commence ; les deux châteaux sont exactement pareils depuis le 29 décembre (voir plus bas). Trois jours sans tir : le duel s'arrête et personne ne perd. Une ligne par paire d'amis garde le score.
- **Un duel est une graine et une liste de tirs.** Chaque appareil et le serveur le rejouent (`src/regles/duel.ts`) et arrivent au même point. Pour ça, les règles n'emploient que des calculs identiques dans tous les navigateurs (`src/regles/exact.ts` : pas de `Math.sin`, `Math.hypot` ni `**`, un test le vérifie). **Changer une règle qui change un tir oblige à augmenter `VERSION_DUEL`** : un test le rappelle ; les duels en cours s'arrêtent alors, sans perdant.
- **Le serveur fait foi** : il rejoue le duel à chaque tir (environ 5 ms par tir) et dit si le tir est permis, à qui c'est et qui a gagné. D'où la dépendance de `apps/api` vers `@foliii/cannon/regles`. Les étoiles et les achats, eux, viennent toujours du navigateur comme dans les autres jeux (voir 0006).
- **En direct quand l'ami est là, plus tard sinon** (choix de Fabio, 27 décembre 2026). Tant que le jeu est à l'écran, il envoie son « pouls » (`src/pouls.ts`, `POST /api/cannon/pouls`) : où il est, avec quel ami, sa visée. La réponse apporte l'invitation d'un ami, sa visée et son tir. Toutes les 0,8 seconde dans la salle et en direct, 3 secondes devant un duel en différé, 4 dans les menus, 10 pendant un niveau ; rien quand la page est cachée. Pas de canal Realtime : même adresse, mêmes droits, et tout se teste avec le serveur en mémoire. Une seule ligne par joueur (`cannon_presents`), réécrite, visible de ses amis seulement ; la visée ne se montre qu'à l'ami du duel.
- **Salle d'attente** : point vert dans la liste, puis invitation (jamais au milieu d'un niveau : à la fin), 3, 2, 1. « Plus tard » ou personne : « Commencer sans attendre », et c'est un duel en différé.
- **Vingt secondes par tour, en direct seulement.** Ensuite le tir part comme il est visé : c'est un tir comme un autre, le serveur n'a rien à savoir du chrono. L'ami s'en va (7 secondes sans nouvelles) : plus de chrono, le duel continue plus tard. Qui a le duel sous les yeux ne reçoit pas de notification.
- **`VERSION_DUEL` 2** : sur certains terrains (île, rochers), une ligne prolongée trop loin enterrait la base de droite dans la roche, dans environ un duel sur vingt et quelques niveaux.
- **Chacun se voit à gauche** : le joueur du camp 1 a tout l'écran en miroir, les règles ne changent pas.
- Un tir part dès qu'on lâche et reste sur l'appareil jusqu'à la réponse : fermer le jeu ne permet pas de recommencer un tir raté. Seul le piment attend d'avoir été guidé.
- La fin d'un duel se montre à celui qui ne l'a pas encore vue, même si l'autre a déjà lancé la revanche (`fin`).

## La grande boutique

Demandée par Fabio (« les améliorations s'arrêtent et il reste des pièces »), choisie sur image puis construite (27 décembre 2026).

- **Cinq rayons** : château (murs, taille, bouclier, cave, réparations, ventilateur), canons (puissance, nombre, réserve, vigie), obus (sept, dix niveaux chacun), équipe (quatre amis, dix niveaux chacun), style. **Murs et puissance n'ont pas de dernier niveau** : il reste toujours quelque chose à acheter. Tous les prix sont dans `src/regles/progression.ts`. Un premier toucher explique, le suivant achète. **Chaque achat change quelque chose** (un test le vérifie) : un agrandissement déjà donné par les canons épaissit les murs, et passé le cristal chaque niveau de murs ajoute de la solidité.
- **Plusieurs canons** : chacun tire une fois par tour, le joueur vise chacun. Un canon coincé ou gelé passe son tour, les autres tirent. Un canon par terre reste perdu.
- **Au niveau 5, chaque obus change** : la cosse lâche sept pois, le vent ne pousse plus la fusée, le piment se guide deux fois… Le niveau affiché est celui de la sauvegarde plus un.
- **Les renards suivent** (`RENARDS` dans `src/regles/niveaux.ts`) : or au niveau 20 (un seul bloc sur la cloche, tout autour au 40), bouclier au 25, deuxième canon au 35, cave au 45, puis encore au-delà. Une fenêtre présente chaque nouveauté la première fois. Des robots ont joué jusqu'au niveau 140 ; les tests gardent les niveaux 30, 45 et 70.
- **En duel**, rien de tout ça ne compte (voir plus bas). L'habillage (`styles`) ne change que le dessin.
- **Sauvegarde** : les nouveaux achats valent zéro quand ils manquent, les anciens gardent leur valeur. Les couleurs achetées sont dans `styles`, celles portées dans `style`. L'équipe et l'habillage suivent le dernier appareil où on les a choisis.
- Les images de la boutique, de l'or et du cristal sortent de `tools/cannon/boutique.mjs` ; drapeau, dôme, ventilateur et couleurs se dessinent en code (`src/jeu/chateau.ts`).

## Des duels 100 % équitables (29 décembre 2026)

Fabio : « les duels doivent être 100 % équitables », puis « exactement les mêmes châteaux pour chaque joueur » et « des châteaux simples ». Ça remplace « chacun son château » (28 décembre), où chacun amenait ses achats et où le plus petit recevait du renfort.

- **Le même château** (`CHATEAU_DUEL`, `src/regles/duel.ts`), tout simple : celui du premier niveau, un canon, sans bouclier ni cave. Tous les obus sont là. Rien de ce qui s'achète n'y compte, sauf l'habillage, qui ne change que le dessin.
- **Les mêmes amis** : deux, tirés au sort par la graine, les mêmes des deux côtés (`equipeDuel`). Dans la salle d'attente, chacun garde les siens.
- **Le même terrain** : la moitié droite est le reflet de la gauche, au pixel près ; un test vérifie que le même tir fait le même effet des deux côtés.
- **Le même vent** : pendant une manche (un tour chacun), il pousse autant l'un que l'autre. Il change à la manche suivante.
- **Autant de tours** : celui qui défie commence, mais s'il fait sonner la cloche, l'autre finit la manche (`riposte`). S'il réussit aussi : égalité, le score ne bouge pas.
- **Tout change au même moment** (`nouvelleManche`) : un canon coincé ou gelé tire encore pendant cette manche et passe la suivante ; les réparations se font pour les deux au début d'une manche. Sans ça, qui commence coinçait l'autre un tour plus tôt et gagnait 473 duels de robots contre 382.
- **Mesuré** avec des robots de même adresse, avec la porte et la pluie, sur 2015 duels : 955 victoires pour qui commence, 896 pour l'autre, 164 égalités (un écart qui tient du hasard). Environ 11 tirs par duel. Un canon qui vient de passer son tour est à l'abri toute la manche suivante : quand il perdait l'abri en tirant, seul le second en profitait (638 victoires contre 487).
- **Ne pas riposter n'efface rien** : la victoire compte dès que la cloche sonne, et une riposte réussie la reprend. Après trois jours sans riposte, elle reste.
- **Un duel finit toujours** : après six tours (`DUEL_LONG`), plus de réparations et des tirs plus forts à chaque tour ; à la fin de la manche où l'on atteint 120 tirs, la cloche du château le plus abîmé perd, et deux châteaux aussi abîmés font une égalité.
- En direct, vingt secondes par tir.
- **La porte rare et la pluie de carottes** : une seule porte, au milieu, une fois chacun ; la jauge de pluie part de zéro pour les deux, et les carottes tombent aux mêmes endroits.
- `VERSION_DUEL` 6 : les duels en cours s'arrêtent, sans perdant. Les données d'un duel ne gardent que la graine, les tirs et l'habillage.
- **L'écran reste allumé** (`src/eveil.ts`) en duel direct, et cinq minutes au plus seul dans la salle d'attente : sinon le téléphone s'éteint pendant que l'autre vise.

## Qui joue, et les messages (28 décembre 2026)

Le 27 décembre, Fabio a choisi « le projecteur » : le côté de celui qui ne joue pas s'assombrit ; moi toujours à gauche et en doré (`--moi`), l'autre à droite et en violet (`--lui`). Mais la banderole, les bulles et les messages passaient devant les tirs. Désormais :

- **Un seul endroit pour tout dire** : la pastille `#tour`, en haut à gauche, derrière mes canons, là où aucun de mes tirs ne passe. Elle dit qui joue, le temps qui reste en direct, et le dernier message en quelques mots. Plus rien au-dessus des châteaux ni au milieu.
- **Un cadre tout autour de l'écran** : doré quand c'est à moi, violet quand c'est à l'autre. Il s'élargit un instant à chaque tir à faire, même deux fois de suite.
- Les obus ne cachent jamais la cave de l'autre, ni ma cloche : avec deux caves, ils passent sur le devant de la mienne pour garder de grands boutons.

## Plus c'est cher, plus c'est dur (29 décembre 2026)

Fabio : l'or et le diamant protégeaient presque pareil ; le plus cher doit être beaucoup plus solide.

- **Coups encaissés** (`PV` dans `src/regles/reglages.ts`) : foin 1, bois 2, pierre 3, acier 5, or 9, cristal 16 (avant : 1, 1, 2, 3, 4, 5). L'écart grandit à chaque matière, un test le garde. Passé le cristal, chaque niveau de murs ajoute une part de cette solidité. La boutique montre ces nombres quand on touche « Murs ».
- **Une réparation** rend un quart de la solidité du bloc (`REPARE_PART`), sinon réparer du cristal ne servait plus à rien.
- **Les renards** ont les mêmes blocs. Pour que les combats ne traînent pas, leurs murs montent moins vite et leur or arrive petit à petit. Des robots, bons et débutants, gagnent toujours les niveaux 2 à 90 ; les combats durent un peu plus longtemps.
- **En duel**, passé six tours, les tirs se renforcent deux fois plus vite. `VERSION_DUEL` 4 : les duels en cours s'arrêtent, sans perdant.

## Portes, pluie de carottes et fêtes d'hiver (29 décembre 2026)

Huit idées choisies par Fabio sur image, en trois mises à jour. La première :

- **Portes x2, x5 et x10** (`src/regles/portes.ts`) : un obus qui passe à travers en ressort multiplié. **Elles sont rares** (demande de Fabio après l'essai) : une seule, dans un niveau sur quatre tiré au sort (`PORTE_UN_SUR`), la première au niveau 3. **Elle ne sert qu'une fois**, puis disparaît. Contre l'ordinateur elle est fermée aux renards ; en duel, aussi rare, elle est au milieu et sert une fois à chacun.
- **La courbe parfaite** : une porte sur trois (hors grotte) est une x10 au ras d'un pic seul.
- **Pluie de carottes** : la jauge se remplit en tirant, en cassant et en passant les portes (`PLUIE` dans `reglages.ts`) ; pleine, le bouton fait tomber 22 carottes, à la place du tir du canon qui joue. Les portes ne la multiplient pas. Elle abîme, use le bouclier et découvre la cloche, mais ne gagne jamais seule. Contre l'ordinateur la jauge passe d'un niveau à l'autre, sur l'appareil ; en duel elle part de zéro et le serveur la vérifie en rejouant.
- **Fêtes d'hiver** (`src/jeu/fete.ts`), du 1er décembre au 10 janvier, selon l'heure de l'appareil : bonnets, renards lutins, canons en sucre d'orge, boules de Noël, guirlandes ; neige et sapins en prairie et en montagne. Rien que du dessin : les règles ne changent pas, et une couleur achetée se garde.
- **`VERSION_DUEL` 5** : les duels en cours s'arrêtent, sans perdant.

## Tour géante et grande casse (29 décembre 2026)

La deuxième des trois mises à jour :

- **Tour géante** : tous les cinq niveaux à partir du dixième (`aUneTour`), environ 70 blocs, un canon de plus que d'habitude, pas de bouclier. Sa forme est dans `TOUR_COLONNES` et ne dépend pas des achats du joueur.
- **Ce qu'on casse reste cassé** (`src/regles/tour.ts`) : si on perd ou si on quitte, l'appareil garde ce que chaque bloc encaisse encore, et la tour reprend là. Chaque tour entamée est gardée, et effacée quand on la bat. Des robots gagnent toujours : du premier coup pour un bon joueur, en trois essais au plus pour un débutant.
- **Grande casse** (`src/jeu/ravage.ts`) : la caméra suit l'obus et s'approche du château touché, deux blocs sur trois s'envolent entiers, les murs brûlent quelques secondes (jamais sous un personnage), et un gros coup passe un instant au ralenti. Le côté sombre s'éclaire pendant le tir. Rien que du dessin : les règles des duels ne changent pas. La caméra ne bouge pas quand on guide le piment, ni si l'appareil demande moins de mouvement.

## Châteaux sur roues et sur la falaise (30 décembre 2026)

La troisième et dernière mise à jour des huit idées. `src/regles/socle.ts` dit sur quoi repose un château : le sol, un chariot ou une falaise (`special` dans le niveau). Contre l'ordinateur seulement : en duel rien ne change, `VERSION_DUEL` reste à 6.

- **Sur roues** : aux niveaux 4, 14, 24… Avant chaque tir, on pousse le chariot au doigt, ou on touche une des deux flèches au sol (touches A et D au clavier). Il roule de 10 pixels en arrière à 30 en avant (`ROUES`), un peu moins si le château est très large. Les renards changent de place environ un tour sur deux, avant de viser. La route est plate et ne se creuse pas, le chariot ne se casse pas.
- **Sur la falaise** : aux niveaux 8, 18, 38…, sauf dans une grotte. Les deux châteaux sont couchés, leur base contre la roche, et tirent par-dessus le sommet. « Le bas » d'un château, c'est la roche : un bloc qui n'est plus tenu glisse vers elle. Pas de ventilateur, faute de sol, et un tir raté n'abîme pas son propre château. S'il y a une porte, c'est toujours une x10, au ras du sommet.
- **La cave** n'a pas de terre où se creuser : sur un chariot elle épaissit les murs, sur une falaise elle s'empile contre les planches.
- Des robots gagnent ces niveaux : un bon joueur presque toujours du premier coup, un débutant en quelques essais.
- Chariots, planches, ferrures et cordes se dessinent en code (`src/jeu/socles.ts`). Les deux images de présentation (`images/socles`) sont prises dans le jeu.
