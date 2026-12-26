# 0011 : un seul modèle de menu et de navigation

**Décision de Fabio (25 décembre 2026)** : le menu et la navigation sont les mêmes partout, habillés au style de chaque jeu. Le modèle est le menu de Popcorn Pop, qu'il a validé.

**Le menu n'enlève et n'ajoute aucune fonction** (Fabio, le même jour) : il range pareil ce que chaque jeu sait déjà faire. Avant de refaire un menu, comparer l'ancien et le nouveau, bouton par bouton.

**Le modèle**

- **Ouvrir** : la même roue dentée, en haut à droite, sur la page des jeux comme dans chaque jeu. Sur la page des jeux, le menu montre l'avatar et le pseudo, et tout en bas à droite une petite note : prêt hors ligne, synchro ou pas prêt.
- **Fenêtre** : au centre, titre au milieu. La croix, en haut à droite, ferme tout. La flèche, en haut à gauche, n'apparaît que s'il y a une fenêtre avant.
- **Menu** : le son et la musique, puis ce que le jeu propose (Aide dans Pop, Classement, Tuto et Avis dans la ferme), et Changer de jeu en dernier, chacun avec son icône.
- **Pause** : le nom du niveau, le but à atteindre, le son et la musique, puis Reprendre (le plus visible), Rejouer si le jeu le proposait déjà, Carte, et Changer de jeu. Après une défaite dans Metal, Carte aussi.
- **Son et musique** (Fabio, le même jour) : dans tous les jeux, un curseur pour la force et un interrupteur pour couper (`volumes.ts`). Curseur à zéro = coupé ; rallumer remet la force d’avant. « Son » ne coupe que les bruitages. Quand un jeu a plusieurs morceaux, on choisit dans une liste déroulante.
- **Aide** (Pop) : une image par sujet, on touche l'image pour lire deux lignes.
- **Sortir** : « Changer de jeu » est la seule sortie d'un jeu ; « Se déconnecter » n'existe que sur la page des jeux. Dans Metal, Guard et Pop, une flèche en haut à gauche du premier écran y mène aussi (Fabio, même soir). Metal et Guard, en plein écran, cachent les boutons du téléphone : le geste retour y ouvre la pause ou le menu, et la page « Tourne ton téléphone » a son bouton « Changer de jeu », seulement une fois le jeu vu couché : à l’arrivée, elle demande juste de tourner (Fabio, 26 décembre 2026).

**Les nouveautés** (Fabio, 26 décembre 2026) : chaque mise à jour d'un jeu s'annonce, dans tous les jeux pareil. Changer le mot `nouveau` du jeu dans `packages/content/src/jeux.ts` rallume « Nouveau ! » sur sa carte et remontre une fois, à qui y jouait déjà, la fenêtre « Du nouveau ! » : trois images avec leur titre, une phrase, et un bouton « Essayer » qui mène droit à la nouveauté. Le jeu récrit ses images et sa phrase, dans les cinq langues ; `Nouveautes` et `pageNouveautes` (`packages/navigateur/src/nouveautes.ts`) font le reste. Un nouveau joueur ne la voit pas. Premier exemple : `direLesNouveautes` dans `apps/guard/src/main.ts`. Une simple correction de bug ne s'annonce pas.

**Les mesures communes** : boutons d'angle et croix de 56 px, à 12 px des bords ; titre de 26 px à la hauteur de la croix ; une icône au trait devant chaque mot (`icones.ts`) ; le même mot partout pour la même chose (Son, Musique, Classement, Carte).

**Ce qui change d'un jeu à l'autre** : les couleurs, la police, la matière des boutons. La ferme garde son choix de musique et son mode calme. Metal garde son écran titre (parties, héros), le jeu à la manette ses secousses et le rappel des commandes, dans le menu comme en pause.
