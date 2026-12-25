# Carte du code

Pour trouver où changer quelque chose sans tout relire : **1.** la ligne du sujet ci-dessous donne les fichiers, **2.** CodeGraph donne le morceau exact et ce qui en dépend, **3.** on ouvre seulement ces lignes.

Le même nom se retrouve dans chaque couche : chiffres et textes dans `packages/content/src`, règles dans `packages/game-core/src`, 3D dans `apps/web/src/scene`, écrans dans `apps/web/src/ui`. Les fichiers `…Plan.ts` et `…Scene.ts` sont le calcul pur (testé) d'un composant `.tsx`.

| Sujet                            | Chiffres (content)                      | Règles (game-core)                                              | Scène 3D                                                                                                         | Interface                                                                   |
| -------------------------------- | --------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Point d'entrée                   | `index.ts`                              | `ferme.ts` (`agir`, `avancerFerme`), `types.ts`, `migration.ts` | `Prairie.tsx` (assemble tout)                                                                                    | `Ecran.tsx` (assemble tout), `useFerme.ts`                                  |
| Cochons : soins, humeur          | `index.ts`                              | `ferme.ts`, `etat.ts`, `envies.ts`                              | `CochonPromeneur.tsx`, `CochonModele.tsx`, `BarreSante.tsx`, `voisins.ts`, `variation.ts`                        | `MenuCochon.tsx`, `santeBarre.ts`, `CompteurCochons.tsx`                    |
| Naissances, nid, carnet          | `index.ts` (`RECETTES`, `REPRODUCTION`) | `naissances.ts`, `nids.ts`, `carnet.ts`                         | `NidDouillet.tsx`, `nidScene.ts`                                                                                 | `MenuNid.tsx`, `Carnet.tsx`, `minigames/MiniDefi.tsx`                       |
| Marché, villageois, achats       | `marche.ts`                             | `marche.ts`, `achats.ts`                                        | `Marche.tsx`, `Villageois.tsx`, `marcheScene.ts`, `marchePlan.ts`, `Achats3D.tsx`                                | `MarcheCartes.tsx`, `Construire.tsx`, `PastillePieces.tsx`                  |
| Niveaux, quêtes                  | `marche.ts`, `quetesDuJour.ts`          | `niveaux.ts`, `quetes.ts`, `quetesDuJour.ts`                    |                                                                                                                  | `BarreNiveau.tsx`, `QuetesPiquou.tsx`                                       |
| Poser, déplacer, vendre un objet | `placement.ts`, `reserve.ts`            | `placement.ts`, `reserve.ts`                                    | `Placement3D.tsx`, `placementScene.ts`, `Constructions3D.tsx`, `Plantes.tsx`                                     | `GestePlacement.tsx`, `deplacement.ts`, `Placement.tsx`, `AnneauObjet.tsx`  |
| Maison en modules                | `maison.ts`                             | `maison.ts`, `maisonCases.ts`                                   | `Maison.tsx`, `maisonScene.ts`                                                                                   | `TiroirMaison.tsx`, `GesteModule.tsx`, `maisonUi.ts`, `MenuCabane.tsx`      |
| Terrains, extensions             | `extensions.ts`                         | `extensions.ts`                                                 | `Terrains.tsx`, `terrainsPlan.ts`, `Jardin.tsx`, `jardinPlan.ts`, `formeScene.ts`                                | `Construire.tsx`                                                            |
| Potager, verger, garde-manger    | `cultures.ts`                           | `cultures.ts`, `gardeManger.ts`                                 | `Cultures.tsx`, `culturesPlan.ts`                                                                                | `MenuCulture.tsx`, `CarteGardeManger.tsx`                                   |
| Portails, coin des aventures     | `aventures.ts`                          | `aventures.ts`                                                  | `CoinAventures.tsx`, `aventurePlan.ts`, `Porte.tsx` et `portePlan.ts` (villageois)                               | `GesteAventures.tsx`                                                        |
| Course                           | `course.ts`                             | `course.ts`                                                     | `ArcheCourse.tsx`                                                                                                | `minigames/course/Course.tsx`, `minigames/course/logique.ts`                |
| Cache-cache                      | `cacheCache.ts`                         | `cacheCache.ts`                                                 | `CacheCache3D.tsx`, `cacheCacheScene.ts`                                                                         | `CacheCache.tsx`, `minigames/CacheCacheHud.tsx`, `minigames/cacheCache.ts`  |
| Monde Neige                      | `neige.ts`                              | `neige.ts`                                                      | `MontGivre.tsx`, `montGivrePlan.ts`, `DecorNeige.tsx`                                                            | `MenuGivre.tsx`, `VoyageNeige.tsx`, `CartePoupi.tsx`                        |
| Piquou, tutoriel                 | `courrier.ts`, `tutoriel.ts`            | `tuto.ts`, `evenements.ts`                                      | `Cactus.tsx`, `ReperesTuto.tsx`                                                                                  | `Piquou.tsx`, `journal.ts`, `Tuto.tsx`                                      |
| Copains, courrier                | `amis.ts`                               | `amis.ts`                                                       | `BoiteAuxLettres.tsx`                                                                                            | `Courrier.tsx`, `useAmis.ts`, `Visite.tsx`, `Offrir.tsx`                    |
| Comptes, sauvegarde              | `compte.ts`                             | `migration.ts`                                                  |                                                                                                                  | `Accueil.tsx`, `Compte.tsx`, `synchro.ts`, `sauvegarde.ts`, `chargement.ts` |
| Caméra, sol, ciel, lumière       |                                         |                                                                 | `CameraLibre.tsx`, `plan.ts`, `Decor.tsx`, `tuiles.ts`, `Ciel.tsx`, `Ambiance.tsx`, `palettes.ts`, `Qualite.tsx` | `Cadrage.tsx`                                                               |
| Sons, réglages                   |                                         |                                                                 |                                                                                                                  | `sons.ts`, `Reglages.tsx`                                                   |

**Serveur** (`apps/api/src`) : `app.ts` assemble, une route par fichier dans `routes/`, la base derrière `depot.ts` / `depotSupabase.ts`, `validerFerme.ts` refuse une ferme impossible. Messages échangés : `packages/protocol/src`. Une nouvelle donnée de la ferme touche `types.ts`, `migration.ts` et `packages/protocol/src/ferme.ts`.

## CodeGraph

`tools/codegraph/codegraph.sh <commande>` : s'installe et s'indexe tout seul au premier appel (une quinzaine de secondes), puis se remet à jour avant chaque réponse.

| Question                              | Commande                                           |
| ------------------------------------- | -------------------------------------------------- |
| Le code d'une fonction et ses voisins | `node vendreObjet`                                 |
| Ce que contient un fichier            | `node -f apps/web/src/ui/Ecran.tsx --symbols-only` |
| Quelques lignes d'un fichier          | `node -f <fichier> --offset 430 --limit 60`        |
| Qui l'appelle                         | `callers appuiLong`                                |
| Ce qu'un changement peut casser       | `impact vendreObjet`                               |
| Trouver un nom                        | `query vendre`                                     |
| Plusieurs morceaux d'un même sujet    | `explore "CoinAventures ArcheCourse aventurePlan"` |

- Donner des **noms du code**, pas une phrase : `explore` avec une phrase rend souvent les mauvais fichiers (surtout en anglais) et coûte environ 20 Ko à chaque fois. Le nom vient du tableau ci-dessus.
- `grep` reste le meilleur outil pour un texte, une classe CSS ou une valeur ; CodeGraph ne lit ni le CSS, ni le SQL, ni les documents.
- Les liens trouvés sont une aide, pas une preuve : avant de supprimer un symbole, vérifier avec `grep` et `pnpm typecheck`.

## Tenir la carte à jour

Un fichier principal créé, renommé ou supprimé : on corrige sa ligne dans la même PR. `pnpm territoires` échoue si la carte cite un fichier disparu.
