# 0006 : Popcorn Pop, un jeu où l'on aligne des aliments

Date : 25 décembre 2026.

**Décidé par Fabio** : un troisième jeu, « comme un Candy Crush mais avec des cochons d'Inde ». Niveaux sans fin fabriqués par le jeu, cadeaux chaque jour, une sorte de loto, un classement. Look « jardin en feutrine » (rendu A). Le nom Popcorn Pop est une proposition.

**Première version jouable** : le plateau, les pièces spéciales, les convives, les niveaux sans fin et la carte. Le loto du jour, la guirlande, le puzzle du jour, le classement et la sauvegarde dans le compte viennent ensuite ; pour l'instant la progression reste sur l'appareil, une par joueur.

**Choix techniques**

- `apps/pop` est construit dans `apps/web/dist/pop` et servi sous `/pop/`, comme Popcorn Metal. Une toile 2D, sans moteur de jeu.
- Les règles (`src/regles`) sont pures : `jouer(partie, a, b)` rend la partie suivante et la liste des étapes à montrer. Le rendu (`src/jeu/scene.ts`) suit chaque pièce par son `id` et anime la différence entre deux étapes. Tous les chiffres sont dans `reglages.ts` et les textes dans `textes.ts`, dans le jeu lui-même comme pour Popcorn Metal.
- **Un convive** a envie d'un aliment. Son ventre plein, il fait son grand pop (Popcorn un rond, Chocolat deux colonnes, Mimou un carré et toute la glace, Poupi trois coups gratuits), puis a envie d'autre chose. Le niveau est gagné quand tous ont assez mangé.
- **Niveaux sans fin** : `creerNiveau(numero)` tire une recette avec le numéro comme graine, donc le niveau 27 est le même pour tout le monde. Un robot le joue plusieurs fois ; le nombre de coups vient de ses parties, et un niveau qu'il ne gagne pas est jeté. Changer un chiffre de `RECETTE` ou l'ordre des tirages change tous les niveaux.
- **Pour des enfants** : pas de vies à attendre, rien à acheter, quatre coups en plus après trois échecs. Les brins qui sautent ne sont jamais rouge sombre.
- La musique et trois bruits viennent de la ferme (`apps/web/public/sons`).
- Les planches d'origine (Gemini) sont dans les fichiers du projet, `popcorn-pop/planches` ; `tools/pop/decouper.py` en fait toutes les images du jeu et de la page des jeux.

**Essayer vite** : `/pop/?niveau=20` ouvre ce niveau, `&robot` laisse le robot jouer. Rien n’est sauvegardé avec `?niveau=`.
