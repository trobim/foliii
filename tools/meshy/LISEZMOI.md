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

Skills tiers (dossier `.claude/skills/`) : `meshyai`, `game-3d-assets`, `threejs-game`, `threejs-perf`, `review-game`, `game-architecture` viennent de game-creator (https://github.com/opusgamelabs/game-creator, MIT, commit 53676bd), relus avant import. `style-foliii` est notre skill de style maison.
