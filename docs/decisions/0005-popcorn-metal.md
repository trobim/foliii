# 0005 : Popcorn Metal, un second jeu dans le même site

Date : 25 décembre 2026.

**Décidé par Fabio** : un jeu à part, « Popcorn Metal », à côté de la ferme « Popcorn Farm ». Pixel art, un seul joueur qui choisit son héros, des légumes maléfiques comme ennemis, un effet de parallaxe à chaque niveau. Tout est original (personnages, images, musique).

**Choix techniques**

- `apps/metal` est construit dans `apps/web/dist/metal` et servi sous `/metal/` : même site, mais chaque jeu ne charge que ses fichiers. Seul `packages/protocol` est partagé (messages des sauvegardes).
- Pas de moteur de jeu : une toile 2D de 360 pixels de haut, agrandie sans flou. Le jeu pèse environ 1 Mo, images des menus comprises, et tourne sans carte graphique. À revoir si un niveau demande des effets qu'une toile 2D ne sait pas faire.
- Les règles (`src/regles`) sont pures : 60 pas par seconde, hasard à graine, commandes en entrée. Un robot finit chaque niveau dans les tests avec les quatre héros.
- **La visée suit le stick au degré près** (demande de Fabio), au doigt comme à la manette ; la croix et le clavier gardent huit directions. Le corps du héros et son arme sont deux images : l'arme tourne autour de l'épaule (`ARME_TENUE`), et le tir part du bout du canon (`bouche`).
- Éclats en purée orange, verte ou jaune, jamais rouge sombre. Une chute fait repartir du dernier point de reprise, score gardé.
- Les planches d'origine (Gemini) sont dans les fichiers du projet, `popcorn-metal/planches` ; `tools/metal/decouper.py` en fait l'atlas commun, `tools/metal/serre.py` celui de la serre, `tools/metal/grotte.py` celui de la mine, `tools/metal/frigo.py` celui du supermarché, `tools/metal/volcan.py` celui du volcan, `tools/metal/train.py` celui du train, `tools/metal/pirates.py` celui des pirates, `tools/metal/marais.py` celui du marais, `tools/metal/usine.py` celui de l'usine, `tools/metal/forteresse.py` celui du ciel (l'atlas s'appelle `forteresse`), `tools/metal/espace.py` celui de l'espace (outils partagés : `tools/metal/planches.py`).
- `tools/metal/menus.py` prépare les images des menus, à partir des rendus validés par Fabio (PM-7c à PM-12) et des planches MS7 et NS7.

**Mimou et Poupi** (looks choisis par Fabio, 25 décembre 2026)

- Mimou (le feu) rejoint le joueur quand le volcan est fini, Poupi (la glace) quand la station de l'Empereur l'est : `HEROS_A_GAGNER` et `herosOuvert` dans `progression.ts`. Une victoire dans n'importe quelle partie ouvre le héros pour toutes, et l'appareil s'en souvient (`popcorn-metal.heros`). Avant, la page des héros montre leur ombre, et la toucher dit comment les gagner.
- Lance-piment de Mimou (`brasier`) : de près seulement, traverse les légumes et les laisse en feu. Canon à neige de Poupi (`boule`) : le premier coup gèle sans écraser, et Poupi seul peut monter sur un légume gelé. Les boss brûlent mais ne gèlent jamais.
- Un seul geste de plus, le même pour les deux : « saut » une deuxième fois en l'air. Mimou fonce à travers les légumes sans se blesser, Poupi pique au sol et glisse sous les tirs (`FONCE`, `GLISSE`).
- Mimou, plus fragile et de courte portée, frappe plus fort ; Poupi tire lentement mais arrête tout. Au robot, les quatre héros finissent les onze niveaux dans des temps proches.
- `/metal/?heros` ouvre tous les héros pour essayer, et n'écrit rien.

**Parties sauvegardées** (demande de Fabio : plusieurs parties, plusieurs héros)

- Trois emplacements par joueur, table `metal_parties`, routes `/api/metal/parties`. Le jeu lit la session ouverte sur la page des jeux (`foliii.compte.v1`) ; sans compte, les parties restent sur l'appareil, et rejoignent le premier compte qui s'y connecte.
- Tout s'écrit d'abord sur l'appareil, puis part dans le compte : une coupure de réseau n'arrête jamais le jeu. Chaque écriture porte la révision connue ; en cas de conflit, les citrouilles et le meilleur score des deux appareils sont gardés, le dernier appareil qui a joué décide du héros et du niveau en cours, et une partie effacée ne revient pas. Une partie jouée hors ligne quand les trois places sont prises attend qu'une se libère.
- Une partie se note à chaque point de reprise et à la fin du niveau. Trois citrouilles par niveau : le finir, sans chute, en écrasant assez de légumes (30 au potager, 38 dans la serre, 45 dans la mine, 46 au supermarché, 48 au volcan, 46 dans le train, 46 chez les pirates, 46 au marais, 46 à l'usine, 46 dans le ciel, 46 dans l'espace).
- Le serveur vérifie la forme et les bornes d'une partie, pas la vérité du score.

**Records** (demande de Fabio, 25 décembre 2026 : un classement)

- Entre amis seulement, comme à la ferme (décision 0004) : moi et mes amis acceptés, avec le pseudo, le héros et le score. Un onglet par niveau, et un total qui additionne le meilleur score de chaque niveau.
- Table `metal_records`, un record par joueur et par niveau, mise à jour par la fonction qui enregistre une partie. Effacer une partie ne fait pas perdre un record.
- Un enfant malin peut envoyer un faux score : entre amis, on l'accepte. `RECORD_METAL_MAX` évite seulement les nombres absurdes. Pour un classement ouvert à tous, il faudrait que le serveur rejoue la partie.

**Facile, moyen, difficile, et les notes** (demandes de Fabio, 25 décembre 2026)

- Le choix se fait dans le menu, ou d'un toucher à côté de JOUER ; il est gardé dans la partie (`difficulte`, absent = moyen). Tous les niveaux s'ouvrent pareil dans les trois.
- **On ne règle un niveau qu'en moyen** : facile et difficile s'en déduisent par un seul tableau, `DIFFICULTES` dans `reglages.ts` (vie des légumes et des boss, dégâts, vitesse des tirs, temps de pause, carottes, renforts dans les vagues, points). Un nouveau niveau n'a rien à faire, s'il passe par `ajouterEnnemi`, `ajouterTir`, `blesser` et `marquer`. `difficulte.test.ts` fait finir chaque niveau au robot en facile et en difficile (`BILAN=1` affiche temps, chutes et scores).
- Un tir plus rapide garde sa trajectoire : il tombe toujours sur son repère. Les boss ne se pressent jamais, leurs coups sont comptés pour qu'on puisse les éviter.
- Un niveau commencé attend dans sa difficulté : en changer fait repartir du début, et y jouer remplace l'ancien point de reprise.
- Points : la moitié en facile, une fois et demie en difficile. Dans la course des champions, un niveau vaut 20, 30 ou 45 (`POINTS_METAL`), au tarif de la plus dure où il a été fini. `metal_records.difficulte` la retient ; tout ce qui a été gagné avant compte en moyen.
- Notes : C, B, A pour une, deux, trois citrouilles ; S pour les trois et une victoire en difficile. Un monde affiche ce qui est fini, puis la moyenne de ses niveaux. L'écran de victoire note la partie jouée, la carte garde le meilleur de toutes.
- Après une victoire, on revient à la carte, le niveau d'après déjà choisi, même en rejouant un ancien niveau.

**Revenir chaque jour** (« Yes » de Fabio, 25 décembre 2026) : la part de Metal dans le cadeau du jour (décision 0007) et une mission par jour, tirée parmi les niveaux déjà finis (zéro chute, assez de légumes, garder la moitié de sa vie, refaire 90 % de son record). Les deux donnent une arme pour le début du prochain niveau, six en attente au plus. Cette arme survit à une chute et reprend après une arme ramassée. Rangé dans le champ facultatif `jour` de la partie.

## Ajouter un niveau

1. Règles : un `Niveau` (voir `regles/serre.ts`), ses légumes dans `reglages.ts` et `ennemis.ts`, son boss dans `boss.ts` ; l'inscrire dans `NIVEAUX` (`progression.ts`). Les tests font finir chaque niveau par le robot, avec les quatre héros et trois tailles d'écran.
2. Dessin : un script de découpe, un atlas à part chargé à l'entrée du niveau (`EN_PLUS` dans `rendu/sprites.ts`), un `Theme` inscrit dans `themes.ts`, une musique dans `sons.ts`.
3. Menus : phrase et citrouille dans `menus/index.ts`, vignette `vue-<niveau>.webp` et sa ligne `.rond` dans `style.css`.

La difficulté monte à chaque niveau (nouveaux légumes, nouveaux pièges, boss plus solide) et l'arme aussi : chaque boss battu la renforce pour de bon (`forceArme`, `GROS_TIR`), sans rien stocker de plus, car elle se déduit des niveaux finis.

**Deux mondes** (Fabio, 25 décembre 2026 : « I like them all », les six idées du monde 2) : la carte a une page par monde (`MONDES`), avec le train, puis les pirates, le marais, l'usine, le ciel et l'espace. Un niveau pas encore fait est marqué « Bientôt ».

**Le monde 3, la mer** (Fabio, 25 décembre 2026 : « more levels and more worlds », puis les six idées proposées, l'une après l'autre) : huit niveaux au lieu de six, et la carte tourne ses mondes avec deux flèches. Les nouveaux niveaux s'écrivent en quelques lignes avec `regles/plan.ts` (étages, trous, troupes, vagues, antre) ; leurs décors se montent avec la fabrique `sousLEau` de `rendu/decorMer.ts`.

**Le monde 4, les dinosaures** : huit niveaux, trois boss (Tricéra-Chou, la Reine Ptéro, le Cornichon-Rex, qui garde un corps de cornichon : Fabio veut que les légumes se reconnaissent). L'idée nouvelle est la monture (`monture: { de, a }`) : le petit dinosaure galope tout seul, casse les barrages d'un coup de corne et rebondit sur les légumes ; on saute et on tire. Les pointes du stégo tombent autour du héros, jamais dessus : il faut oser ne pas bouger. Dans ce monde, le geyser bleu porte et le geyser orange brûle (`prehistoire` dans le thème).

- **Nager** (`nage: true`) : chaque appui sur SAUT est une brasse, sans limite, et on coule doucement. Le nageur s'arrête sous la guitare et le score. Les trous sont des failles, qui coûtent une vie et nous rendent sur leurs bulles.
- **Les grands boss** : le Roi Crabe-Betterave, le Commandant Courgette et le Kraken-Fenouil. Chacun montre son coup avant de le donner ; quand le Kraken ouvre la gueule, nos tirs lui font plus mal.
- **Le petit sous-marin jaune** reprend le vol de l'avion (`vol.engin`).
- **Un niveau ajouté au milieu d'un monde** ne ferme rien : un niveau plus loin déjà fini ouvre ceux d'avant (`estOuvert`).

**Le monde 5, la ville néon** : huit niveaux, huit boss, un par niveau (Maître Asperge, l'Hélichou, l'Oignon Sumo, le Métro-Cosse, le Dragster-Carotte, l'Araignée-Radis, DJ Chou-Fleur, Robo-Chou). Chacun a une attaque à lui, écrite dans `bossNeon.ts` ; le reste vient de la boîte à outils. La monture revient en moto (`monture: { de, a, engin: 'moto' }`). Les plateformes hautes flottent sur de petits réacteurs (`flotte`), sinon elles dessinaient de grands murs sombres. Quand l'hélichou traverse l'écran, il passe juste au-dessus des têtes : il faut oser ne pas sauter.

**Le monde 6, les pyramides** (dessins montrés à Fabio avant : « Nice renders ») : huit niveaux, huit boss (Scorpion-Céleri, Crocodile-Courgette, Génie-Fenouil, Sphinx-Patate, la Momie géante, Cobra-Haricot, le Scarabée d'or, Pharaon-Butternut), écrits dans `bossPyramides.ts`. Chacun demande un geste à lui : courir sur la bonne dalle de l'énigme (le Sphinx), sauter la bandelette comme une corde (la Momie), se glisser entre deux gouttes (le Cobra), sauter la boule à l'aller et au retour (le Scarabée), se baisser puis sauter la cuillère (le Pharaon). La monture est un tapis volant (`engin: 'tapis'`), les boules à pics sont les `balanciers`. Le temple, le tombeau et le trésor sont dedans (`DEDANS` dans `decorPyramides.ts`) : pas de dunes au loin.

**Le monde 7, le château** (dessins acceptés par Fabio avant le code) : huit niveaux, huit boss (Chevalier-Panais, Archer-Poireau, Chef-Tomate, Geôlier-Radis noir, Sorcière-Champignon, Catapulte-Chou, Roi Romanesco, Dragon-Piment), écrits dans `bossChateau.ts`. Chacun demande un geste à lui : changer de place entre les herses, suivre la trouée de la pluie de flèches, monter sur un croûton quand la soupe déborde, sortir de l'ombre de la cage, passer sous le sortilège ou le sauter, renvoyer les gros choux en tirant dessus, éviter la couronne qui rebondit, trouver l'ouverture du mur de feu. La monture est un petit dragon bleu (`engin: 'dragon'`). La gargouille est en pierre tant qu'elle dort : rien ne l'abîme. Le coffre-radis ne bouge que si l'on s'approche. Dedans (`DEDANS` dans `decorChateau.ts`), les plateformes pendent à des chaînes.

**Un boss à chaque niveau** (Fabio, 25 décembre 2026) : chaque niveau de chaque monde finit devant son propre boss, jamais le même repeint. Dix sont arrivés après coup dans la mer et chez les dinosaures.

- Un boss s'écrit en une fiche (`FICHES` dans `regles/bossEnPlus.ts`) : sa place, l'ordre de ses attaques, et ses attaques prises dans la boîte à outils `regles/attaques.ts` (ondes, pluie, jets, charge, bonds, souffle) ou faites pour lui. Un signal vient toujours avant. Ses poses vont dans `POSES_FICHES` (`rendu/bossEnPlus.ts`), et le robot doit savoir l'éviter.
- **Un monde s'ouvre quand tous les boss des mondes d'avant sont battus** (demande de Fabio le même jour), même ceux ajoutés plus tard. Un niveau fini avant l'arrivée de son boss (`BOSS_ARRIVES_APRES` dans `progression.ts`) garde ses citrouilles, sa note et ses points, reste rejouable, et porte « BOSS » sur la carte ; la partie retient `boss: true` quand il est battu. À remplir pour chaque boss ajouté à un niveau déjà en ligne. Le niveau commencé plus loin attend de côté (`enPause`) pendant qu'on revient battre un boss.

**Le train fou** : le train est immobile dans les règles, c'est le paysage qui file (`Theme.file`), bien plus doucement si les secousses sont coupées. Entre deux wagons on rebondit sur les tampons (`Niveau.trou`), comme sur la lave. Une poutre de signal siffle avant de passer au-dessus du toit : là, il ne faut pas sauter. Le bout du train qui se décroche reprend le mur de lave (`coulee`).

**Le volcan** finit le monde 1. Sa lave brûle mais fait rebondir (jamais de chute sans retour), les dalles fendues s'effondrent, et tout ce qui tombe ou jaillit s'annonce par un repère au sol. Le mur de lave (`coulee`) avance moins vite que le plus lent des héros : il presse, il ne punit que si l'on s'arrête.

**Les pirates** : des navires bord à bord, la mer entre eux (`trou: 'mer'`), des radeaux (`wagons` avec leur propre hauteur). Trois idées nouvelles : la bordée d'en face (les pierres en feu du volcan, en boulets : `pluie`), les tonneaux qui dévalent le pont et que l'on peut casser (`tonneaux`), les matelots pendus à leur corde. Le Capitaine Poireau envoie son crochet au ras du pont, aller et retour. À partir de ce niveau, chaque niveau a ses légumes et son boss dans `regles/legumes<Niveau>.ts` et leurs poses dans `rendu/poses.ts`.

**Le butin (demande de Fabio)** : pendant un niveau, les légumes écrasés lâchent des écrous d'or. Ils remplissent la jauge d'arme, qui se vide toute seule (`ECROUS`). Certains légumes lâchent aussi leur arme, pour quelques secondes comme le maïs doré (`FUSILS`) : le pois sa pois-trailleuse, la tomate et le piment un lance-flammes, l'oignon un lance-bulbes, l'aubergine et la chourave un couvercle-scie, le radis ses pioches, le poireau et le pois glacé un lance-givre qui fige les légumes (jamais un boss), le navet batteur une guitare-tonnerre dont les ondes traversent tout, la patate douce du train un canon à vapeur qui repousse les légumes, l'oignon canonnier un canon de poche dont le boulet roule à travers toute une file. Rien de tout cela n'est sauvegardé.

**Le marais hanté** : on y voit mal (`nuits` dans le thème : la nuit noire est percée par le héros, les lampes, les tirs et les légumes, qui restent donc toujours visibles). Les champignons `ressorts` montent là où aucun saut n'arrive (`CIME`). Les citrouilles zombies sortent de terre (`cote: 'terre'`), les navets follets crachent une flammèche qui suit le héros et qu'un tir éteint, et le Spectre d'Ail s'efface pour retomber en boule là où son ombre s'arrête. Nouvelle arme : le lance-follets, qui vise tout seul.

**L'usine à soupe** : le sol roule (`tapis`), le plafond tape (`presses` : elles tremblent, tombent, barrent la route, remontent) et la soupe bout dans ses cuves (`lave: 'soupe'`). Les tapis emportent aussi les légumes, moins vite que leur pas : sinon une arène ne finirait jamais. L'oignon en conserve renvoie les tirs quand sa boîte est fermée, la carotte batteur lâche son fouet sur un repère, et le Méga-Mixeur appelle les presses, éclabousse et aspire ; sans couvercle, il a plus mal. Nouvelle arme : le lance-conserves, dont la boîte rebondit d'un légume à l'autre.

**La forteresse du ciel** : entre les ponts, des nuages qui rendent le héros (`trou: 'ciel'`), des drones qui le portent, des bouches d'air qui le soulèvent (`souffles` ; « bas » pour rester dessus) et un vent qui pousse surtout les sauts (`ventEnLair`). Au milieu, `vol: { de, a }` : on monte dans l'avion rouge, l'écran avance tout seul, le stick mène l'avion, le saut le fait monter et l'arme tire droit devant (`vol.ts`). Le parachutiste ne blesse pas tant qu'il descend, le haricot-fusée montre la ligne qu'il va suivre, la clé du mécano revient. Le Baron Artichaut largue ses bombes sur des repères, pique puis reste planté dans le pont (c'est là qu'on tire), ouvre sa trappe et bat des ailes ; seul son piqué blesse au contact. Nouvelle arme : le lance-fusées, trois petites fusées qui font boum.

**La station de l'Empereur** : on y pèse deux fois moins lourd (`gravite`, pour le héros, les légumes et le butin), avec un plafond où l'on se cogne doucement. Entre les ponts, un champ de force rend le héros (`trou: 'espace'`) ; des barrières d'énergie vont du sol au plafond (`barrieres`, au rythme des jets de gaz). Les rayons ne sont pas des tirs : `rayon()` dit celui qu'un légume prépare ou tire, les règles et le dessin lisent la même chose, et il s'éteint avec son légume. L'astronaute saute au jetpack, la soucoupe s'arrête puis brûle tout droit sous elle, le robot tire à plat. L'Empereur Chou lance des orbes qu'un tir éteint, tire un laser en bas puis un en haut, appelle les météorites, et roule en boule : rien ne l'abîme alors, mais il finit avec le tournis et a plus mal. Nouvelle arme : le canon laser, qui traverse tout. Les onglets des records tiennent sur deux rangées de six.

**Le défi entre amis** (28 décembre 2026) : le héros de l'ami joue à côté, transparent, une seule vie chacun, le meilleur score gagne. Règles et vérification : `0020-defis-entre-amis.md`. Un pouvoir, une arme ou un légume qui change ce qu'un niveau peut rapporter se vérifie avec `defi.test.ts` (le robot finit tous les niveaux et le serveur accepte sa partie).

**Essayer vite** : `/metal/?niveau=serre&reprise=5` commence devant Brocolosse, `/metal/?niveau=grotte&reprise=5` devant le Baron Betterave, `/metal/?niveau=frigo&reprise=5` devant le Grand Frigo, `/metal/?niveau=volcan&reprise=5` devant le Roi Citrouille, `/metal/?niveau=train&reprise=5` devant la Loco-Patate, `/metal/?niveau=pirates&reprise=5` devant le Capitaine Poireau, `/metal/?niveau=marais&reprise=5` devant le Spectre d'Ail, `/metal/?niveau=usine&reprise=5` devant le Méga-Mixeur, `/metal/?niveau=ciel&reprise=3` devant l'avion, `/metal/?niveau=ciel&reprise=5` devant le Baron Artichaut, `/metal/?niveau=espace&reprise=5` devant l'Empereur Chou, `/metal/?reprise=4` devant le tank, `/metal/?difficulte=difficile` choisit la difficulté, `/metal/?robot` laisse le robot jouer. Rien n'est sauvegardé dans ces modes.
