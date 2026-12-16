# Modèles 3D générés avec Meshy

Décision de Fabio (11 décembre 2026) : pour obtenir le look des rendus Gemini, les objets du jeu
deviennent de vrais modèles 3D (`.glb`) générés par Meshy à partir des images Gemini, puis chargés dans la scène.

- `meshy-generate.mjs` et `optimize-glb.mjs` viennent du pack de skills **game-creator**
  (https://github.com/opusgamelabs/game-creator, licence MIT, commit 53676bd). Relus avant import :
  ils n'appellent que l'API Meshy (`api.meshy.ai`), téléchargent les modèles produits, et lancent
  `@gltf-transform/cli` via npx pour les alléger.
- `modeles.json` liste les modèles à générer (image source, slug, réglages).
- La génération tourne dans GitHub Actions (workflow « Modèles Meshy ») avec le secret `MESHY_API_KEY`,
  car le conteneur des agents ne joint pas Meshy. Les `.glb` sont commités dans `apps/web/public/modeles/`.
- **Jamais** les photos des vrais cochons d'Inde de la famille : seulement les rendus Gemini ou du texte.

Skill `threejs-game-ui-designer` : https://github.com/majidmanzarpour/threejs-game-skills (MIT, commit def2d5b), relue (aucun script, aucun accès réseau).

Skills tiers (dossier `.claude/skills/`) : `meshyai`, `game-3d-assets`, `threejs-game`, `threejs-perf`, `review-game`, `game-architecture` viennent de game-creator (https://github.com/opusgamelabs/game-creator, MIT, commit 53676bd), relus avant import. `style-foliii` est notre skill de style maison.

## Règles de sécurité (relecture du 11 décembre 2026)

- Dans Foliii, un agent ne demande **jamais** de clé et n'en écrit jamais (ni `.env`, ni conversation) : les consignes contraires de `meshyai` et `game-3d-assets` ne s'appliquent pas. La génération passe uniquement par le workflow « Modèles Meshy ».
- Pas de téléchargement de modèles tiers (Sketchfab, Poly.pizza, CDN…) sans validation de Fabio.
- Images sources : uniquement dans `tools/meshy/images/` (le script refuse tout autre chemin).
- Correctif local : `meshy-generate.mjs` importait `fileURLToPath` depuis `node:path` (bug amont), corrigé en `node:url`.
- Les scripts tiers sont exclus de lint/prettier : toute modification locale passe par une relecture sécurité. `@gltf-transform/cli` est figé en 4.5.1.

## Cochon d'Inde : lissage

`popcorn.glb` (le seul modèle de cochon, recoloré par robe dans `apps/web/src/scene/Modele.tsx`) passe par `lisser.mjs` : lissage de Taubin (30 passes) puis allègement à 40 k triangles conscient des coutures, pour des joues, un nez et une bouche sans pointes. Il lit aussi les traits roses par sommet dans la texture (`echantillon.py`, Python avec Pillow et NumPy), les lisse sur le maillage et les range dans l'attribut `_TRAIT` : le shader dessine ces formes en aplats aux bords ronds. Le pelage est entièrement dessiné par le shader (robes de `scene/variation.ts`) : la texture ne sert plus qu'aux yeux et aux roses.

## Lissage du décor (11 décembre 2026)

Les modèles bruts de Meshy (100 k à 1 M triangles) sont gardés dans l'historique git (commit `009b815`, « Modèles Meshy générés ») : pas besoin de relancer Meshy pour les retravailler.
Le décor (cabane, Piquou, clôture, foin, gamelle, biberon) est relissé avec `lisser.mjs` (fil du cochon : écrêtage des pointes, Taubin, allègement conscient des coutures), puis `gltf-transform resize 1024 → webp (qualité 88) → meshopt` :

| Modèle   | Triangles | Passes de Taubin |
| -------- | --------- | ---------------- |
| piquou   | 16 000    | 8                |
| cabane   | 20 000    | 6                |
| cloture  | 2 648 (*) | 6                |
| foin     | 14 000    | 8                |
| gamelle  | 12 000    | 8                |
| biberon  | 9 000     | 6                |
| cabane-2 | 24 000    | 6                |
| cabane-3 | 28 000    | 6                |
| cabane-4 | 32 000    | 6                |

(*) La clôture est posée 31 fois ou plus (une section par côté de case) : à 8 000 triangles, elle faisait à elle seule 40 % des triangles de l'image. Allégée ensuite sans changer sa forme (écart sous 0,2 %, bords verrouillés) : `gltf-transform simplify cloture.glb cloture.glb --ratio 0.25 --error 0.002 --lock-border` (compression meshopt gardée). Captures avant/après identiques à l'œil. Le cochon ne passe pas par là : même allégé « conscient des UV », ses yeux et sa bouche bougeaient.

Exemple : `git show 009b815:apps/web/public/modeles/cabane.glb > cabane-brut.glb && CIBLE=20000 node lisser.mjs cabane-brut.glb cabane-lisse.glb 6`.

## Mangeoire et abreuvoir (jeu léger, 12 décembre 2026)

Meshy a rendu 955 k triangles (6,2 Mo) pour la mangeoire et 566 k (3,2 Mo) pour l'abreuvoir, malgré
`polycount`. Bruts dans l'historique : commit `b34b8fb` (« Modèles Meshy générés »). Allègement :

```sh
git show b34b8fb:apps/web/public/modeles/mangeoire.glb > mangeoire-brut.glb
TRAIT=0 ERREUR=0.2 FLAGS=Regularize,Permissive CIBLE=8500 node lisser.mjs mangeoire-brut.glb m1.glb 6
TRAIT=0 ERREUR=0.2 CIBLE=4000 node lisser.mjs abreuvoir-brut.glb a1.glb 6
# puis, pour chacun : gltf-transform resize --width 512 --height 512 → webp --quality 88 → prune → meshopt
```

- `TRAIT=0` retire l'attribut `_TRAIT` (il ne sert qu'au pelage du cochon d'Inde), `ERREUR` est l'écart de forme toléré (0,05 par défaut).
- La texture de la mangeoire est découpée en centaines d'îlots : sans `Permissive`, l'allègement bloque à 11 000 triangles (coutures). `Permissive` permet de traverser les coutures ; à 8 500 triangles, les granulés et le foin restent nets (à 6 000, des traînées de texture apparaissent sur le rebord).

| Modèle    | Triangles | Texture  | Fichier         |
| --------- | --------- | -------- | --------------- |
| mangeoire | 8 474     | 512 WebP | 6,2 Mo → 140 Ko |
| abreuvoir | 4 000     | 512 WebP | 3,2 Mo → 65 Ko  |

Pas de silhouette d'ombre : les objets déplaçables ne portent pas d'ombre en direct (ombre douce au sol seulement).

## Silhouettes d'ombre (jeu léger, 12 décembre 2026)

`ombre.mjs` fabrique `<slug>-ombre.glb` : le même modèle allégé (10 à 25 % des triangles, écart de forme sous 0,2 %), sans texture ni normales. Le soleil dessine ces silhouettes dans sa carte d'ombre (calque 1, `CALQUE_OMBRE` dans `apps/web/src/scene/Modele.tsx`) ; à l'écran, on voit toujours le modèle complet. Captures avant/après identiques au pixel près (hors cochons qui bougent).

| Silhouette     | Triangles      |
| -------------- | -------------- |
| popcorn-ombre  | 40 000 → 4 000 |
| cabane-ombre   | 20 000 → 5 116 |
| piquou-ombre   | 16 000 → 3 502 |
| cloture-ombre  | 8 000 → 1 408  |
| cabane-2-ombre | 24 000 → 3 135 |
| cabane-3-ombre | 28 000 → 4 710 |
| cabane-4-ombre | 32 000 → 5 305 |

À refaire après chaque nouveau modèle : `node tools/meshy/ombre.mjs apps/web/public/modeles/<slug>.glb apps/web/public/modeles/<slug>-ombre.glb 0.15`, puis ajouter le fichier dans `OMBRES`.

## La cabane qui grandit (12 décembre 2026)

Niveaux 2 à 4 (`cabane-2`, `cabane-3`, `cabane-4`, section 9.1 du game design) : bruts Meshy de 275 k à 410 k triangles (5 à 7 Mo, commit `aa18cd3`), passés par la même chaîne que la cabane : `CIBLE=24000|28000|32000 node lisser.mjs <brut> <lisse> 6`, attribut `_TRAIT` retiré (inutile hors cochon) puis `prune`, `gltf-transform resize 1024 → webp (qualité 88) → meshopt` ; silhouettes d'ombre avec `ombre.mjs … 0.2`. Résultat : 290 à 385 Ko par cabane, 25 à 41 Ko par silhouette. Lancer `lisser.mjs` un modèle à la fois (il écrit ses fichiers de travail dans `/tmp`).

Dans la scène (`apps/web/src/scene/cabaneScene.ts`) : porte devant à gauche sans rotation, plancher des niveaux 2 à 4 à la même largeur (`PLANCHER`). Ces trois modèles ne se téléchargent qu'au besoin : celui du niveau atteint et le suivant.

## Constructions J6 (12 décembre 2026)

Cachettes, tunnel, jouets, sol tout doux, aire de jeu et 2e enclos (rendus Gemini J6 ; l'enclos n'est pas en jeu : il deviendra une zone de terrain, choix de Fabio, contrat du jalon) : bruts Meshy de 460 k à 3,4 M triangles (2,9 à 20 Mo), gardés dans l'historique (commit `f5a08cd`, « Modèles Meshy générés »). Même chaîne que la mangeoire, **sans** `Permissive` : en traversant les coutures, l'allègement laissait des éclats de texture clairs sur le toit de la cachette et le bois de la caisse à ronger.

```sh
git show f5a08cd:apps/web/public/modeles/enclos.glb > enclos-brut.glb
TRAIT=0 ERREUR=0.2 FLAGS=Regularize CIBLE=10000 node lisser.mjs enclos-brut.glb e1.glb 6
gltf-transform resize e1.glb e2.glb --width 512 --height 512
gltf-transform webp e2.glb e3.glb --quality 88
gltf-transform prune e3.glb e4.glb
gltf-transform meshopt e4.glb enclos.glb
```

| Modèle          | Objet          | Emprise | Triangles           | Texture  | Fichier          |
| --------------- | -------------- | ------- | ------------------- | -------- | ---------------- |
| cachette-maison | cachetteMaison | 1×1     | 887 k → 10 000      | 512 WebP | 4,8 Mo → 128 Ko  |
| cachette-foin   | cachetteFoin   | 1×1     | 3,43 M → 12 270 (¹) | 512 WebP | 19,6 Mo → 240 Ko |
| jouets          | jouets         | 1×1     | 1,21 M → 10 000     | 512 WebP | 7,2 Mo → 185 Ko  |
| cachette-tunnel | tunnel         | 2×1     | 459 k → 6 000       | 512 WebP | 2,8 Mo → 96 Ko   |
| sol-doux        | solDoux        | 2×2     | 626 k → 8 000       | 512 WebP | 3,6 Mo → 107 Ko  |
| aire-jeu        | aireJeu        | 2×2     | 555 k → 10 000      | 512 WebP | 3,5 Mo → 144 Ko  |
| enclos          | enclos         | 3×3     | 511 k → 10 000      | 512 WebP | 3,2 Mo → 149 Ko  |

(¹) Cible 10 000 : sans `Permissive`, l'allègement s'arrête à 12 270 (coutures de la paille).

Tous regardent vers +z (porte, entrée, portillon devant). Pas de silhouette d'ombre : comme la mangeoire, ce sont des objets déplaçables (ombre douce au sol seulement). Dans la scène (`apps/web/src/scene/constructionsScene.ts`, `Constructions3D.tsx`) : chaque modèle remplit son emprise moins 0,06 de marge (`cadrerEmprise`), sous une hauteur maximale (cachettes tassées à 1,4), le tunnel étiré d'au plus 20 % en longueur. Chargés seulement s'ils sont dans la ferme ou si leur niveau est atteint (`constructionsAchetables`).

## Constructions repensées à la taille des cochons d'Inde (15 décembre 2026)

Fabio : les objets J6 étaient trop petits pour un cochon d'Inde (environ 1,6 × 0,9 × 0,8 unité). Nouveaux rendus Gemini `JEUX-*` (branche `claude/propositions-jeux`) : cachette à une grande porte devant, dôme de foin à grande entrée, tunnel en gros tube, jouets à hauteur de bouche, tapis matelassé, aire de jeu avec rampe et plateforme basse. Ils remplacent les modèles J6 (`cachette-maison`, `cachette-foin`, `cachette-tunnel`, `jouets`, `sol-doux`, `aire-jeu`, retirés ; bruts dans `f5a08cd`). Bruts des nouveaux dans le commit `9edb45c` (branche `claude/modeles-jeux`), même chaîne que J6 (`TRAIT=0 ERREUR=0.2 FLAGS=Regularize`, 512 WebP, prune, meshopt) :

| Modèle      | Objet          | Emprise | Triangles | Fichier         |
| ----------- | -------------- | ------- | --------- | --------------- |
| jeux-maison | cachetteMaison | 2×2     | 10 000    | 5,7 Mo → 130 Ko |
| jeux-foin   | cachetteFoin   | 2×2     | 12 000    | 20 Mo → 212 Ko  |
| jeux-tunnel | tunnel         | 2×1     | 6 000     | 4,2 Mo → 124 Ko |
| jeux-jouets | jouets         | 1×1     | 10 000    | 5 Mo → 157 Ko   |
| jeux-sol    | solDoux        | 2×2     | 8 000     | 1,8 Mo → 87 Ko  |
| jeux-aire   | aireJeu        | 2×2     | 10 000    | 2,7 Mo → 124 Ko |

La porte de `jeux-maison` est sur son côté +x : tournée de -90° dans la scène (`REGLAGES.tourne`).

## Villageois (15 décembre 2026)

Rendus Gemini `VILLAGEOIS-*` (branche `claude/propositions-villageois`), validés par Fabio, puis Meshy
(branche `claude/modeles-villageois`, bruts dans le commit `49f4426`, 390 k à 650 k triangles).
Allègement identique pour les 4, puis silhouette d'ombre (ils bougent : ombre en direct) :

```sh
TRAIT=0 ERREUR=0.2 FLAGS=Regularize,Permissive CIBLE=10000 node lisser.mjs tao-brut.glb tao-l.glb 6
# puis resize 1024 → webp --quality 85 → prune → meshopt ; node ombre.mjs villageois-tao.glb villageois-tao-ombre.glb 0.15
```

| Modèle                | Triangles | Fichier         |
| --------------------- | --------- | --------------- |
| villageois-mamie-rose | 10 000    | 3,3 Mo → 236 Ko |
| villageois-ines       | 10 000    | 3,9 Mo → 200 Ko |
| villageois-tao        | 10 000    | 2,4 Mo → 190 Ko |
| villageois-marius     | 10 000    | 3,6 Mo → 264 Ko |

## Monde Neige (J7, 15 décembre 2026)

Images Gemini d'objets isolés (prompts `NEIGE-OBJ-*`, branche `claude/propositions-neige`, références
`porte-A.png`, `style-popcorn.png` et les rendus NEIGE-A, B1, D choisis par Fabio) : porte de glace,
sapin, igloo, grotte de glace, rocher. Copiées dans `images/neige-*.png`, entrées dans `modeles.json`,
poussées sur `claude/modeles-neige`.

**Meshy a refusé la génération** (HTTP 402, plus de crédits sur le compte). En attendant, la scène
dessine ces objets en code, en feutrine (`apps/web/src/scene/DecorNeige.tsx`), et la porte de glace
reprend le modèle de la porte magique (`porte-arche.glb`, même gabarit) recoloré en glace par la
clarté de sa texture (`teinte` de `Modele.tsx`). Quand des crédits reviennent : relancer le workflow
« Modèles Meshy » sur `claude/modeles-neige`, puis alléger comme les constructions J6
(`TRAIT=0 ERREUR=0.2 FLAGS=Regularize CIBLE=8000 node lisser.mjs …`, resize 512 → webp → prune →
meshopt), sans silhouette d'ombre (décor : lumière cuite, pas d'ombre en direct).
