# 0015 : Popcorn Steam

Date : 26 décembre 2026. Décidé avec Fabio, sur images. Agrandi le même jour, avant la mise en ligne, à sa demande (« more choice of towers, layouts and stuff, it has to be more engaging »).

## Le jeu

Popcorn, en inventeur, défend son usine à popcorn contre une très longue colonne de légumes zombies. On touche un endroit et il y court (un rond doré le montre ; en gardant le doigt posé, il le suit), il tire tout seul sur le plus proche. Pas de manette : Fabio l'a essayée et refusée le 26 décembre 2026. Chaque zombie a une clé de ressort dans le dos : touché, il perd sa clé et finit en soupe orange ou verte. Il laisse des rouages, à ramasser. On touche un carré libre et on choisit sa machine, autant de fois la même qu'on veut : la tour de Chocolat, la théière à vapeur, la boule à éclairs, l'atelier des copains qui ramassent les rouages, la catapulte (un groupe entier d'un coup), le caramel (il colle à la route) et le ventilo (il fait reculer). Les trois dernières arrivent aux niveaux 2, 3 et 4. Chaque machine a trois tailles, très différentes à l'œil : trois petits rouages disent sa taille, le prix de la suivante est dessous, une flèche verte saute quand on peut la payer, et chaque agrandissement est une fête (rayons, éclat, popcorn, fanfare). On touche la machine encore une fois pour la faire grandir. Un géant ferme chaque niveau : un légume ordinaire en énorme, ou la citrouille au premier niveau et tous les cinq niveaux.

- **Trois tracés par monde** : la route d'origine, une boucle, et deux routes qui se rejoignent. Jamais deux fois de suite le même.
- **Deux fois par niveau**, dès le niveau 2, le jeu s'arrête et propose trois bonus : on en prend un.
- **Le radis doré** (dès le niveau 5) se sauve avec un sac de rouages et ne mange rien ; **le gros chou** (dès le niveau 6) éclate en trois petits choux.
- **Choisi par Fabio** : un jeu proche de Kingshot « dans notre univers », ni pixels ni rock, steampunk, des légumes zombies, des niveaux sans fin, trois mondes qui changent au fil des niveaux (village, îles du ciel, serre de nuit).
- **Choisi par Claude, montré à Fabio** : le nom, la clé dans le dos, les machines, les bonus, trois rouages dorés à gagner, le téléphone tenu debout.
- Pas de royaume à gérer, pas d'alliances, rien à acheter. Différent de Popcorn Guard : pas de rangées ni de cartes, on court et on construit pendant l'action.

## Comment c'est fait

- `apps/steam`, sur le modèle de Popcorn Tricycle : règles pures dans `src/regles`, dessin sur un `canvas`, fenêtres en HTML.
- Un seul grand dessin en largeur (2752 × 1536) par monde : la route passe dans la bande du milieu, qui suffit à un téléphone debout ; une tablette ou un écran couché voit aussi les maisons. Chaque dessin a sa route et ses carrés (`terrains.ts`), lus sur le plan donné à Gemini. Il y en a neuf : on ne charge que celui du niveau, sinon la mémoire d'un téléphone n'y suffit pas. Le premier dessin du ciel est le tracé du village retourné, image comprise.
- On lui résiste un moment après chaque souffle : deux ventilos ne bloquent jamais la route pour toujours. Un géant est lourd, caramel et vent le gênent moins.
- Choisir met le jeu en pause : on a le temps de lire les prix.
- Popcorn monte jusqu'en haut de la route, sous les boutons, et tire dès là-haut (demande de Fabio, 26 décembre 2026). Les machines, elles, ne touchent un zombie qu'une fois bien entré (`LISIERE`) : la colonne se voit toujours, et la difficulté reste la même. Un rouage tombe toujours à portée de Popcorn.
- Deux robots vérifient chaque niveau : un bon joueur gagne trois rouages dorés, un débutant (réflexes lents, il épargne, il n'ose pas s'approcher) gagne aussi. Ne rien faire perd.
- Le niveau 1 est fait à la main ; les suivants sortent de leur numéro (`creerNiveau`), toujours les mêmes. La force de la colonne (points de vie par seconde, `COLONNE`) monte vite puis se stabilise : aucun niveau ne devient impossible. Cinq niveaux par monde, puis le monde suivant, en boucle.
- La carte est peinte : trois mondes et leurs passages, fondus par `tools/steam/carte.py`, étroits pour le téléphone debout et larges au-delà de 600 pixels.
- Compte, classement et Champions : mêmes règles que Popcorn Guard. Les rouages dorés de chaque niveau vont dans le compte (table `steam_joueurs`), le meilleur des deux gagne entre l'appareil et le serveur ; le classement des copains compte les rouages dorés, de la semaine ou depuis toujours ; un niveau gagné vaut 3 points de Champions.
- Cadeau du jour : de 5 à 20 rouages en poche au début du premier niveau lancé (jamais au niveau 1, qui apprend à les ramasser).
- Page des jeux : à partir de sept jeux, quatre cartes par rangée sur un écran couché, pour tout voir sans défiler (`tools/steam/portail.py` coupe la scène).
- Images : `tools/steam/decouper.py`, planches dans les fichiers du projet (`popcorn-steam/planches`) ; `tools/steam/bords.py` prolonge ensuite chaque paysage.
- **La vue** (demande de Fabio, 26 décembre 2026 : « voir toute la carte d'un coup ») : l'écran montre tout le champ de bataille (`CHAMP`, dans `jeu/scene.ts`), sous les boutons si l'écran est debout. Chaque paysage est prolongé en haut et en bas (`-debout`), à gauche et à droite (`-couche`) pour remplir tous les écrans. Un champ plus grand que l'écran ferait glisser la vue vers Popcorn : c'est prévu pour de futures cartes plus grandes.
- **Défis entre amis** (28 décembre 2026) : qui tient le plus longtemps contre une colonne sans fin (`creerSiege`, `regles/siege.ts`), voir `0020-defis-entre-amis.md`.
- Liens d'essai : `/steam/?robot` joue tout seul, `/steam/?rouages=200` remplit la poche, `/steam/?niveau=7` ouvre un niveau, `/steam/?carte=12` montre la carte plus loin. Aucun ne sauvegarde.
