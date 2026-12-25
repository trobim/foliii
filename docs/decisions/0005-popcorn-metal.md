# 0005 : Popcorn Metal, un second jeu dans le même site

Date : 25 décembre 2026.

**Décidé par Fabio** : un jeu à part, « Popcorn Metal », à côté de la ferme « Popcorn Farm ». Pixel art, un seul joueur qui choisit son héros, des légumes maléfiques comme ennemis, un effet de parallaxe à chaque niveau. Tout est original (personnages, images, musique).

**Choix techniques**

- `apps/metal` est construit dans `apps/web/dist/metal` et servi sous `/metal/` : même site, mais aucun code partagé, chaque jeu ne charge que ses fichiers.
- Pas de moteur de jeu : une toile 2D de 360 pixels de haut, agrandie sans flou. Le jeu pèse moins de 500 Ko et tourne sans carte graphique. À revoir si un niveau demande des effets qu'une toile 2D ne sait pas faire.
- Les règles (`src/regles`) sont pures : 60 pas par seconde, hasard à graine, commandes en entrée. Un robot finit le niveau dans les tests avec les deux héros.
- Éclats en purée orange, verte ou jaune, jamais rouge sombre. Une chute fait repartir du dernier point de reprise, score gardé.
- Les planches d'origine (Gemini) sont dans les fichiers du projet, `popcorn-metal/planches` ; `tools/metal/decouper.py` en fait l'atlas.

**Essayer vite** : `/metal/?reprise=4` commence devant le tank, `/metal/?robot` laisse le robot jouer.
