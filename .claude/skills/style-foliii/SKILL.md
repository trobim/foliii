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

## Interface (rappel)

- On touche l'objet lui-même ; pas de panneau permanent ; pas de smileys au-dessus des cochons.
- Barres de santé : pilule épaisse, contour blanc, remplissage brillant, vert → jaune → orange, jamais rouge.

## Modèles Meshy

- **Prioritaire sur les skills `meshyai` et `game-3d-assets`** : ne jamais demander ni écrire de clé (ni `.env`, ni conversation) ; générer uniquement via le workflow « Modèles Meshy » (ajouter une entrée dans `tools/meshy/modeles.json`, image dans `tools/meshy/images/`, pousser une branche `claude/modeles-*`) ; pas de modèles tiers téléchargés sans validation de Fabio.

- Générer à partir des rendus Gemini (jamais des photos des vrais cochons de la famille) avec `tools/meshy/` (voir `tools/meshy/LISEZMOI.md`).
- Prompt de texture : « soft felt plush toy, matte, rounded, pastel, kawaii, no harsh edges ».
- Polycount cible : 5 000 à 15 000 triangles par cochon, textures 1024 max, `.glb` optimisés.
