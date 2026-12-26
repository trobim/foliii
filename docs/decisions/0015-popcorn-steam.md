# 0015 : Popcorn Steam

Date : 26 décembre 2026. Décidé avec Fabio, sur images. Premier niveau à l'essai, rien en ligne.

## Le jeu

Popcorn, en inventeur, défend son usine à popcorn contre une très longue colonne de légumes zombies. On touche un endroit et il y court (un rond doré le montre ; en gardant le doigt posé, il le suit), il tire tout seul sur le plus proche. Pas de manette : Fabio l'a essayée et refusée le 26 décembre 2026. Chaque zombie a une clé de ressort dans le dos : touché, il perd sa clé et finit en soupe orange ou verte. Il laisse des rouages, à ramasser puis à verser en s'arrêtant sur un carré : la tour de Chocolat, la théière à vapeur, la boule à éclairs, l'atelier des copains qui ramassent les rouages. Chaque machine a trois tailles, très différentes à l'œil : trois petits rouages disent sa taille, le prix de la suivante est dessous, une flèche verte saute quand on peut la payer, et chaque agrandissement est une fête (rayons, éclat, popcorn, fanfare). On touche la machine encore une fois pour la faire grandir. Une citrouille géante finit le niveau.

- **Choisi par Fabio** : un jeu proche de Kingshot « dans notre univers », ni pixels ni rock, steampunk, des légumes zombies, des niveaux sans fin, trois mondes qui changent au fil des niveaux (village, îles du ciel, serre de nuit).
- **Choisi par Claude, montré à Fabio** : le nom, la clé dans le dos, les quatre machines, trois rouages dorés à gagner, le téléphone tenu debout.
- Pas de royaume à gérer, pas d'alliances, rien à acheter. Différent de Popcorn Guard : pas de rangées ni de cartes, on court et on construit pendant l'action.

## Comment c'est fait

- `apps/steam`, sur le modèle de Popcorn Tricycle : règles pures dans `src/regles`, dessin sur un `canvas`, fenêtres en HTML.
- Un seul grand dessin en largeur (2752 × 1536) par village : la route passe dans la bande du milieu, qui suffit à un téléphone debout ; une tablette ou un écran couché voit aussi les maisons. Les points de la route (`ROUTE`) sont lus sur le plan donné à Gemini, ils tombent pile sur le dessin.
- On ne touche un zombie qu'une fois entré (`LISIERE`) et Popcorn ne monte pas jusqu'en haut : la colonne se voit toujours, et ses rouages se ramassent.
- Deux robots vérifient chaque niveau : un bon joueur gagne trois rouages dorés, un débutant (réflexes lents, il épargne, il n'ose pas s'approcher) gagne aussi. Ne rien faire perd.
- Images : `tools/steam/decouper.py`, planches dans les fichiers du projet (`popcorn-steam/planches`).
- Liens d'essai : `/steam/?robot` joue tout seul, `/steam/?rouages=200` remplit la poche.

## Pas encore fait

La carte, les niveaux suivants, les deux autres mondes, le compte, le classement, le cadeau du jour, la scène sur la page des jeux.
