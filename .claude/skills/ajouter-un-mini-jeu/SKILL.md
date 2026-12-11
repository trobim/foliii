---
name: ajouter-un-mini-jeu
description: Ajoute un mini-jeu ou un mini-défi (module, difficulté, tests robot, récompense, démonstration).
---

1. **game-designer** : règle en une phrase, réglages de difficulté par âge, récompense chiffrée dans `packages/content`.
2. **mini-jeux** : module dans `apps/web/src/minigames` au contrat commun (démarrer, terminer, score), démonstration de 3 secondes.
3. **gameplay** : la récompense est calculée dans `packages/game-core`, jamais dans le mini-jeu.
4. **testeur** : un robot joue le mini-jeu jusqu'au bout sur tablette et téléphone.
5. **gardien-enfants** (frustration, durée) puis **relecteur**.
