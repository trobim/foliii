---
name: style-foliii
description: Style visuel de Guinea Pig Foliii (look « jouet en feutrine » des rendus Gemini choisis par Fabio). À lire avant toute génération de modèle 3D (Meshy), tout réglage de lumière, matière ou palette, et toute relecture visuelle de la scène.
---

# Style Foliii : le look « jouet en feutrine »

Cible choisie par Fabio : les rendus Gemini `docs/propositions/rendus/B-rendu-3D.png`, `B-menu-radial-telephone.png`,
`D1-coins-telephone.png`, `D1-coins-tablette.png` (branche `claude/propositions-rendus`, copies dans `/mnt/project-files/propositions/`).
Conseils détaillés de Gemini : `docs/propositions/consultation/reponse.md` (même branche).

## Règles de forme

- Tout est rond, dodu, sans arête vive : cochons d'Inde en « pain » très rond, grosse tête, grands yeux noirs brillants avec un reflet blanc, petites oreilles en pétale, joues roses.
- Piquou : cactus kawaii vert dans un pot en terre cuite, fleur rose, grands yeux.
- Ferme sur une île carrée : dalles d'herbe en damier aux bords arrondis, tranche de terre visible dessous, clôture en bois clair arrondie, cabane en planches avec toit terracotta arrondi.
- Jamais de facettes visibles (normales lisses, assez de segments).

## Palette (hex)

- Herbe : `#9dc44d` (clair) / `#8ab933` (foncé) ; terre : `#7d5232` ; bois : `#d19c60` ; toit : `#d35b45`.
- Cochon orange : `#e27a24` ; blanc cassé `#faf5ee` (jamais `#ffffff`).
- Ciel : dégradé `#a1cff5` (haut) vers `#fdf0d5` (bas).
- Popcorn : blanc, taches gris-bleu sur le haut de la tête et autour des yeux, oreilles rosées. Chocolat : abyssine à rosettes, écaille de tortue, surtout foncée avec des taches roux-orangé.

## Matières et lumière

- Matières mates (rugosité ~0,9, métal 0). Pelage : velours (`sheen` 1, teinte de sheen plus claire et chaude que la couleur).
- Lumière : hémisphérique ciel `#7fb6f5` / sol `#c88647` (~1,5), soleil pêche `#ffd9b3` (~2,5) venant de l'avant-gauche, ombres douces.
- Ombres de contact douces sous chaque objet (blob ou `ContactShadows` rendu une fois).
- Caméra perspective à focale étroite (~30°), vue plongeante 35-45°.

## Interface (même direction artistique que la 3D)

Fabio veut un tout cohérent : l'interface prolonge le look « jouet en feutrine ». À appliquer avec `game-ui-ux-kids` et `threejs-game-ui-designer`.

- Rappels : on touche l'objet lui-même ; pas de panneau permanent ; pas de smileys au-dessus des cochons ; disposition D1 (Piquou et aide en haut à gauche, réglages en haut à droite, Recentrer en bas à gauche, gros « + » en bas à droite qui s'ouvre en éventail).
- Formes : tout est rond et dodu, rayons généreux (pilules, cercles, cartes à coins ≥ 20 px), jamais d'angle vif.
- Matière : boutons « jouet » avec épaisseur (ombre portée douce + liseré plus foncé en bas, 3-4 px), léger dégradé haut clair / bas plus soutenu, contour blanc de 3 px, reflet doux en haut. Appui : le bouton s'enfonce (translateY 2-3 px, ombre réduite).
- Couleurs : crème `#fdf0d5` pour les fonds de cartes, texte brun chaud `#4a3b2c` (jamais noir pur), accents tirés de la 3D : vert herbe `#8ab933`, terracotta `#d35b45`, orange cochon `#e27a24`, bleu ciel `#7fb6f5`, bois `#d19c60`.
- Typo : arrondie et grasse (Nunito ou Baloo 2 en 800 pour les titres, 700 pour le texte), au moins 16 px, jamais de capitales partout.
- Icônes : dessinées comme des objets du jeu (petites illustrations rondes et colorées), pas d'émojis système ni de pictogrammes plats gris.
- Barres (santé, propreté) : pilule épaisse, contour blanc, fond brun doux translucide, remplissage brillant en dégradé avec reflet, petit cœur à gauche ; vert → jaune → orange, jamais rouge.
- Menu en cercle : boutons ronds « jouet » de 64 px avec libellé en pastille crème dessous ; fiche du cochon = carte crème arrondie avec ombre douce et petite pointe vers le cochon.
- Bulle de Piquou : bulle crème arrondie avec queue vers l'avatar, apparition en rebond doux (coupé en mouvement réduit).
- Contraste AA, cibles ≥ 48 px (64 px pour les actions principales).
- **Boutons de coin (règle de Fabio, 11 décembre 2026)** : les quatre boutons de coin (Piquou, Réglages, Recentrer, « + ») ont exactement la même taille (jeton `--taille-coin`, 64 px) et la même marge aux quatre bords, zones sûres comprises ; ils sont alignés deux à deux (même haut en haut, même bas en bas, mêmes colonnes) et rien n'est coupé au bord. Un menu qui s'ouvre depuis un coin (éventail du « + », icônes seules sans libellé écrit, choix de Fabio du 12 décembre 2026) ne décale jamais son bouton. Le parcours `e2e/refonte.spec.ts` le vérifie.
- **Messages toujours en haut (règle de Fabio, 12 décembre 2026)** : tout message du jeu (bulle de Piquou, réaction à un geste, annonce de naissance, future notification) s'affiche en haut de l'écran, sous les boutons de coin, jamais en bas. Les messages s'empilent dans la zone `zone-messages` (dans le flux, pas en position absolue) pour ne jamais se chevaucher ni chevaucher un coin. Le parcours « Messages en haut » de `e2e/refonte.spec.ts` le vérifie.
- **Mode concentration (règle de Fabio, 12 décembre 2026)** : dès qu'un menu ou panneau s'ouvre (fiche d'un cochon d'Inde, nid, Réglages, « + », aide de Piquou, et tout nouveau menu), tout le reste de l'interface s'efface en douceur et revient en ressort à la fermeture. Mécanisme unique dans `Ecran.tsx` : classe `concentration` sur `main.ecran` (booléen `menuOuvert`, où s'ajoute tout nouveau menu) ; le coin qui porte le menu garde `.zone-active`. Pour un menu posé dans la scène (fiche, nid : `concentration-scene`), les messages restent, sur toute la ligne du haut, deux lignes au plus.
- **Avant chaque envoi de captures** : vérifier sur la capture téléphone et tablette que les coins respectent la règle ci-dessus, que la ferme entière tient à l'écran (rien de coupé à gauche ni à droite) et qu'aucun panneau ne masque un contrôle. Sur un aperçu Vercel, le rond sombre au bord droit est la barre d'outils de Vercel, pas le jeu.

## Modèles Meshy

- **Prioritaire sur les skills `meshyai` et `game-3d-assets`** : ne jamais demander ni écrire de clé (ni `.env`, ni conversation) ; générer uniquement via le workflow « Modèles Meshy » (ajouter une entrée dans `tools/meshy/modeles.json`, image dans `tools/meshy/images/`, pousser une branche `claude/modeles-*`) ; pas de modèles tiers téléchargés sans validation de Fabio.

- Générer à partir des rendus Gemini (jamais des photos des vrais cochons de la famille) avec `tools/meshy/` (voir `tools/meshy/LISEZMOI.md`).
- Prompt de texture : « soft felt plush toy, matte, rounded, pastel, kawaii, no harsh edges ».
- Polycount cible : 5 000 à 15 000 triangles par cochon, textures 1024 max, `.glb` optimisés.
