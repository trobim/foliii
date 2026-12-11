# Guinea Pig Foliii : game design

_Version 2, 8 décembre 2026. Idées de Fabio et de son fils, mises en forme pour la suite._

> **Titre du jeu : « Guinea Pig Foliii »** (choisi par le fils de Fabio).

---

## 0. Les idées du fils de Fabio ⭐

Ses réponses font référence : elles remplacent les noms provisoires du reste du document.

| #   | Question                           | Sa réponse                                                                                                                                                             |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Les 2 cochons d'Inde du début      | **Mimou** et **Poupi**                                                                                                                                                 |
| 2   | Les plus rares de tous             | **Popcorn** et **Chocolat** (les vrais cochons d'Inde de la famille ; photos à venir)                                                                                  |
| 3   | Les bébés magiques des croisements | Ils ont des **pouvoirs** : voler, magnétisme (et peut-être électricité)                                                                                                |
| 4   | La nourriture                      | **Foin** (la préférée, la base), **salade / légumes**, **granulés** ; nourriture rare qui rend super heureux : les **champignons exotiques**                           |
| 5   | Les mondes                         | **4 mondes**, chacun avec son héros et son pouvoir : **Neige** = Poupi (glace), **Volcan** = Mimou (feu), **Espace** = Popcorn (voler), **Jungle** = Chocolat (nature) |
| 6   | Attraper les sauvages              | Avec des **champignons exotiques** (piège) ou par **gentillesse** (parler doucement, offrir à manger). La gentillesse est la façon principale                          |
| 7   | Ce qu'on construit à la ferme      | Plein de **cachettes**, un **sol tout doux**, une **grande aire de jeu**, des **jouets à ronger** (leurs dents poussent tout le temps !), un **étage**                 |
| 8   | Les mini-jeux                      | **Course** et **cache-cache**                                                                                                                                          |
| 9   | Les villageois                     | **Tout le monde** : filles, garçons, femmes, hommes, toutes les couleurs de peau                                                                                       |
| 10  | La mascotte / le guide             | Un **cactus kawaii**                                                                                                                                                   |
| 11  | Seul ou avec des amis              | **Avec des amis**                                                                                                                                                      |
| 12  | Le nom du jeu                      | **« Guinea Pig Foliii »**                                                                                                                                              |

---

## 1. Le pitch en une phrase

Un jeu de gestion où l'on part d'une **petite cabane de jardin avec 2 cochons d'Inde**, qu'on fait se reproduire, qu'on nourrit et qu'on chouchoute, pour les **vendre aux villageois**, agrandir sa ferme et **compléter son carnet de collection** de cochons d'Inde de plus en plus rares.

**Les deux moteurs du jeu :**

1. **Faire grandir sa ferme** (vendre → argent → améliorations).
2. **Faire grandir sa collection** (croisements → raretés → carnet).

**Inspirations (références seulement) :** l'esprit « collectionner et faire évoluer des créatures », les croisements qui donnent des créatures spéciales, l'univers en blocs, les petites tâches rapides. Tout le contenu du jeu (noms, personnages, dessins, musiques) sera **100 % original**.

---

## 2. La boucle de jeu principale

```
 Cabane + 2 cochons d'Inde
          │
          ▼
   Reproduction  ◄──────────────┐
          │                     │
          ▼                     │
   Nourrir / soigner            │
   (satisfaction ↑)             │
          │                     │
          ▼                     │
   Les villageois arrivent      │
   et achètent                  │
          │                     │
          ▼                     │
   Argent 💰                    │
          │                     │
          ▼                     │
   Améliorer la ferme ──────────┘
   (reproduction plus facile, plus de place, raretés plus probables)
```

En parallèle, chaque naissance a une chance de donner un **cochon d'Inde rare**, qui rejoint le **carnet de collection**.

---

## 3. Le début de partie

- Le joueur reçoit une **petite cabane de jardin** et **2 cochons d'Inde : Mimou et Poupi**. Ils ont l'air ordinaires au début ; on découvre plus tard qu'ils sont les **héros** du Volcan (Mimou, feu) et de la Neige (Poupi, glace).
- Un petit tutoriel guidé : nourrir, nettoyer, lancer une première reproduction, vendre un premier bébé.
- Objectif du premier niveau : avoir 5 cochons d'Inde et faire sa première vente.

### 3.1 Onboarding (idée de Fabio)

- La mascotte guide est un **cactus kawaii** (nom à trouver) qui accompagne les premières minutes et revient donner des conseils.
- Étapes courtes, une action à la fois, avec une flèche ou un doigt qui montre où taper : nourrir → nettoyer → premier mini-défi → première naissance → première vente → première amélioration.
- Textes très courts et lisibles par un enfant, avec option **voix / lecture à voix haute**.
- Chaque nouvelle fonction (croisements, carnet, nouveau monde, marketplace) a son **mini-tutoriel** au moment où elle se débloque, plutôt que tout au début.
- On peut **passer** le tutoriel et le **revoir** plus tard depuis le menu.

---

## 4. Les cochons d'Inde

### 4.1 Caractéristiques d'un cochon d'Inde

| Caractéristique   | Rôle                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| **Type / race**   | Détermine son apparence et ses croisements possibles                                                 |
| **Rareté**        | Commun, Peu commun, Rare, Épique, Légendaire (Popcorn, Chocolat)                                     |
| **Pouvoir**       | Seulement pour les bébés magiques : voler, magnétisme, électricité, glace, feu, nature (section 6.4) |
| **Sexe**          | Mâle / femelle pour la reproduction                                                                  |
| **Âge**           | Bébé → adulte (on ne peut vendre ou reproduire qu'à partir d'un certain âge ?)                       |
| **Satisfaction**  | Jauge de bonheur (voir section 5)                                                                    |
| **Nom**           | L'enfant peut nommer ses cochons d'Inde préférés                                                     |
| **Traits (idée)** | Petit bonus : « gourmand », « câlin », « rapide »…                                                   |

### 4.2 Raretés (exemple de départ, à équilibrer)

| Rareté                                | Couleur du cadre | Chance de base à la naissance |
| ------------------------------------- | ---------------- | ----------------------------- |
| Commun                                | Gris             | 70 %                          |
| Peu commun                            | Vert             | 20 %                          |
| Rare                                  | Bleu             | 8 %                           |
| Épique                                | Violet           | 1,8 %                         |
| Légendaire (Popcorn, Chocolat, Doré…) | Or               | 0,2 %                         |

Les chances **augmentent** avec : la satisfaction des parents, la rareté des parents, les améliorations de la ferme et certains objets.

### 4.3 Les cochons d'Inde de base : de vraies races (idée de Fabio)

Les types **communs et peu communs** sont basés sur des **races réelles**, avec leur vrai nom et leur vrai look (en low-poly). Ça rend le jeu un peu éducatif : l'enfant apprend les vraies races.

| Race réelle                | Particularité                                 | Rareté proposée |
| -------------------------- | --------------------------------------------- | --------------- |
| **Américain** (poil court) | Le plus classique, poil court et lisse        | Commun          |
| **Abyssin**                | Poil hérissé en « rosettes »                  | Commun          |
| **Couronné** (Crested)     | Une rosette sur le front, comme une couronne  | Commun          |
| **Teddy**                  | Poil court, dense et frisé, comme une peluche | Commun          |
| **Rex**                    | Poil frisé et rêche                           | Peu commun      |
| **Texel**                  | Longs poils bouclés                           | Peu commun      |
| **Péruvien**               | Très longs poils qui tombent vers l'avant     | Peu commun      |
| **Sheltie / Silkie**       | Longs poils lisses vers l'arrière             | Peu commun      |
| **Coronet**                | Longs poils + couronne                        | Peu commun      |
| **Skinny**                 | Presque sans poils                            | Rare            |

Les **couleurs** peuvent aussi suivre la réalité (agouti, crème, roux, noir, bicolore, tricolore, himalayen…), ce qui multiplie les variantes à collectionner.

### 4.4 Les types fantastiques (rares et plus)

Au-dessus des vraies races, des types **imaginaires**, liés aux 4 mondes, obtenus par croisement ou par capture (noms provisoires sauf les héros) :

- **Neige** : Givre (épique, bleu glacé). Héros : **Poupi** (pouvoir glace)
- **Volcan** : Braise (épique, roux flamboyant). Héros : **Mimou** (pouvoir feu)
- **Espace** : Comète (épique, pelage étoilé). Héros : **Popcorn** (légendaire, pouvoir voler)
- **Jungle** : Liane (épique, pelage vert feuillu). Héros : **Chocolat** (légendaire, pouvoir nature)
- Autres légendaires possibles : **Doré** (pelage or brillant)

**Popcorn et Chocolat** sont les plus rares du jeu. Ils sont basés sur les vrais cochons d'Inde de la famille (on s'inspirera des photos).

Idée : un type fantastique garde la **forme de poil** de sa race d'origine (un Givre Péruvien a de longs poils glacés, un Givre Abyssin a des rosettes givrées).

---

## 5. La satisfaction

Un cochon d'Inde heureux se reproduit **plus souvent** et donne **plus de chances de rareté**. Un cochon d'Inde négligé se reproduit moins, voire plus du tout.

**Ce qui fait monter la satisfaction :**

- Être bien nourri : **foin** (la base, leur préféré), **salade et légumes**, **granulés**. La nourriture rare, les **champignons exotiques**, rend un cochon d'Inde **super heureux**
- De l'eau fraîche
- Un enclos propre
- Un **bel enclos** : de la place, des décorations, des cachettes, des jouets
- Ne pas être trop nombreux dans le même enclos
- Des câlins / interactions du joueur

**Affichage :** un petit visage au-dessus de chaque cochon d'Inde (😊 / 😐 / 😟) et une jauge par enclos.

### 5.0 Réglages du jalon J1 (la boucle de soin)

Les chiffres exacts vivent dans `packages/content` (`SOINS`, `NOURRITURES`, `CHAMPIGNONS`). En résumé :

- **4 besoins** sur 100 : satiété, hydratation (eau), bonheur, et la propreté de la cabane (commune aux deux cochons d'Inde).
- **Le temps qui passe** : la satiété perd 15 points par heure, l'eau 12, la propreté 10, le bonheur 3 (10 si un besoin est sous 30). Le temps hors-jeu compte au plus **8 heures**, et il ne fait jamais descendre une valeur sous **40** : en revenant le lendemain, Mimou et Poupi ont un petit creux (😐), mais **le temps seul ne les rend jamais tristes**, ni malades, ni ne les envoie au Pérou.
- **Nourrir** : foin (le préféré), légumes, granulés, et les **champignons exotiques** (+40 de bonheur), en stock limité à 3, un champignon repousse toutes les 2 heures. Un cochon d'Inde rassasié (95 et plus) refuse gentiment.
- **Eau** : +40. **Câlin** : +8 de bonheur, un toutes les 15 secondes par cochon d'Inde (entre-temps, il est content mais ça ne compte pas). **Nettoyer** : la cabane redevient propre (refusé si elle l'est déjà, 95 et plus), +5 de bonheur pour tous.
- **Satisfaction** = 30 % satiété + 25 % eau + 30 % bonheur + 15 % propreté. Visage 😊 à partir de 65, 😐 à partir de 40, sinon 😟.
- **Piquou, le cactus,** dit bonjour à la première visite, re-bonjour ensuite, puis donne le conseil le plus utile (faim, soif, cabane sale, câlin) ou félicite quand tout va bien.

### 5.1 Surpopulation, maladie et « départ pour le Pérou » (idée de Fabio)

- **Surpopulation** : si un enclos est trop plein, la satisfaction baisse pour tout le monde et les risques de maladie montent.
- **Maladie** : un cochon d'Inde négligé (sale, mal nourri, trop serré) peut tomber malade. On peut le soigner (infirmerie, vétérinaire, remède à acheter), sinon il ne se reproduit plus.
- **Le voyage au Pérou** : quand il y a trop de cochons d'Inde ou qu'un cochon d'Inde va mal, on peut l'**envoyer au Pérou**, le pays d'origine des cochons d'Inde. Dans le jeu, c'est présenté comme un **départ en vacances / une retraite heureuse** : un petit avion ou bateau, une carte postale envoyée plus tard (« Coucou de la montagne ! »).
- Intérêt de jeu : c'est la **régulation de la population**, ça libère de la place et peut donner une petite récompense (souvenirs, points de collection, carte postale à collectionner).

---

## 6. La reproduction et les croisements

### 6.1 Principe

- On place un mâle et une femelle adultes dans un **enclos de reproduction**.
- Après un temps d'attente, un ou plusieurs bébés naissent.
- La **satisfaction** et les **améliorations** réduisent le temps et augmentent le nombre de bébés.

### 6.2 Les combos de croisement (idée clé de Fabio)

Croiser certains types précis donne des types rares précis. C'est une **recette à découvrir**.

Exemples (à inventer ensemble) :

| Parent 1 | Parent 2                        | Résultat possible          |
| -------- | ------------------------------- | -------------------------- |
| Sheltie  | Couronné                        | Coronet (30 %)             |
| Péruvien | Teddy                           | Texel (25 %)               |
| Rex      | Galet                           | Lichen (rare)              |
| Corail   | Braise                          | Coucher-de-soleil (épique) |
| Givre    | Braise                          | Vapeur (épique)            |
| Doré     | n'importe lequel (très heureux) | petite chance de Doré      |

### 6.4 Les bébés magiques et leurs pouvoirs (idée du fils de Fabio)

Certains croisements donnent un **bébé magique** avec un **pouvoir** :

- 🕊️ **Voler** : survole les obstacles en course, va chercher des choses en hauteur
- 🧲 **Magnétisme** : attire les pièces et la nourriture autour de lui
- ⚡ **Électricité** (peut-être) : allume les machines de la ferme
- ❄️ **Glace**, 🔥 **Feu**, 🌿 **Nature** : les pouvoirs des héros des mondes
  Les pouvoirs servent dans les mini-jeux, les expéditions (ouvrir un chemin, faire fondre la glace…) et rendent le bébé très recherché sur la marketplace.

- Les recettes découvertes s'inscrivent dans le **carnet**.
- Des indices peuvent être donnés par les villageois ou gagnés dans les quêtes (« On dit que le froid et le feu donnent quelque chose d'étonnant… »).

### 6.3 Le mini-défi de reproduction

Pour lancer une reproduction (ou d'autres actions), le joueur fait un **petit défi rapide** de quelques secondes, façon « tâche » :

- Remplir le biberon d'eau jusqu'au trait
- Trier les légumes (carottes à gauche, salades à droite)
- Ranger le foin en tapotant au bon rythme
- Brancher la lampe chauffante (relier les fils de même couleur)
- Retrouver le cochon d'Inde caché sous les copeaux

Bien réussir le défi = petit bonus (bébé en plus, chance de rareté un peu plus haute). Raté = on peut réessayer, jamais de punition dure (jeu pour enfant).

---

## 7. Le carnet de collection

- Une page par type de cochon d'Inde : dessin, nom, rareté, monde d'origine, nourriture préférée.
- Les types jamais obtenus apparaissent en **silhouette** avec « ??? ».
- Section **Recettes** : les croisements découverts.
- Récompenses de complétion : compléter une page / un monde débloque des décorations, de l'argent ou un nouveau monde.
- Pourcentage de complétion affiché (et visible dans le leaderboard ?).

### 7.1 Wiki du jeu (idée de Fabio)

Un **wiki consultable** dans le jeu (et aussi sur une page web à part), pour tout retrouver :

- **Races / types** : apparence, rareté, monde d'origine, croisements connus
- **Besoins** : nourriture préférée, ce qui augmente la satisfaction, ce qu'il faut éviter
- **Bâtiments et améliorations** : coût, effet
- **Mondes** : ce qu'on y trouve, comment les débloquer
- **Mini-jeux et mini-défis** : règles
- **Marketplace** : comment vendre et échanger
- Différence avec le carnet : le carnet montre **ce que j'ai trouvé** ; le wiki explique **comment le jeu marche**. Les types encore jamais obtenus restent cachés dans le wiki pour garder la surprise (ou affichés en silhouette).
- Côté technique : écrit en fichiers simples (Markdown) faciles à mettre à jour.

---

## 8. Les villageois et l'économie

- Les **villageois** arrivent à la ferme avec une demande : « Je cherche un cochon d'Inde roux » / « Je veux un cochon d'Inde très heureux ».
- Plus le cochon d'Inde est rare et heureux, plus il se vend cher.
- Des villageois **très variés** : filles, garçons, femmes, hommes, toutes les couleurs de peau. Quelques personnages récurrents originaux avec leur personnalité (ex. une mamie jardinière, un petit garçon collectionneur, une marchande ambulante).
- Idée : certains villageois **échangent** au lieu d'acheter (un cochon d'Inde contre un objet rare).
- **Garder ses préférés** : on peut verrouiller un cochon d'Inde pour ne jamais le vendre par erreur.

**Monnaies (proposition) :**

- 🪙 **Pièces** : gagnées en vendant, servent à tout acheter.
- (Optionnel) 🌟 **Étoiles** : gagnées en quêtes et mini-jeux, pour des objets spéciaux. Pas d'achat avec de l'argent réel.

---

## 9. Améliorer sa ferme

| Catégorie                            | Exemples                                                                                                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bâtiments**                        | Cabane → abri → grange → ferme → domaine                                                                                                                   |
| **Enclos**                           | Plus grands, plus d'enclos, enclos de reproduction dédié                                                                                                   |
| **Confort** (idées du fils de Fabio) | **Plein de cachettes**, **sol tout doux**, **grande aire de jeu**, **jouets à ronger** (leurs dents poussent tout le temps), **un étage**, tunnels, hamacs |
| **Nourriture**                       | Potager (faire pousser carottes, salades, herbes), grenier à foin                                                                                          |
| **Automatisation**                   | Abreuvoir automatique, distributeur de foin, aide-fermier                                                                                                  |
| **Décoration**                       | Clôtures, fleurs, chemins, lampions (augmente la satisfaction)                                                                                             |
| **Boutique**                         | Un stand de vente qui attire plus de villageois                                                                                                            |

**Construction en blocs :** à décider (voir questions ouvertes). Une version simple : on place des éléments sur une **grille de tuiles**, ce qui garde l'esprit « blocs » sans être un vrai jeu de construction libre.

---

## 10. Niveaux, quêtes et mini-jeux

### 10.1 Niveaux du joueur (infinis)

- Le joueur gagne de l'**XP** en faisant naître, nourrissant, vendant, réussissant des quêtes.
- Chaque niveau débloque quelque chose : un objet, un type de nourriture, un bâtiment, un monde.
- **Niveaux infinis** : après le contenu prévu (ex. niveau 50), les niveaux continuent avec des récompenses générées (pièces, objets cosmétiques, chances de rareté) et une difficulté croissante des demandes villageois.

### 10.2 Quêtes par niveau

Chaque niveau propose quelques quêtes :

- « Fais naître 3 bébés »
- « Vends un cochon d'Inde peu commun »
- « Atteins 80 % de satisfaction dans un enclos »
- « Découvre une nouvelle recette de croisement »
- Quêtes du jour / de la semaine pour revenir régulièrement.

### 10.3 Mini-jeux

En plus des mini-défis d'action (section 6.3), des mini-jeux un peu plus longs :

- ⭐ **Course de cochons d'Inde** dans un parcours de tunnels (prioritaire, choix du fils de Fabio)
- ⭐ **Cache-cache** dans la paille (prioritaire, choix du fils de Fabio)
- **Cueillette** au potager contre la montre
- **Concours de beauté** : présenter son plus beau cochon d'Inde aux juges
- Récompenses : étoiles, objets, XP.

---

## 11. Les mondes

Le fils de Fabio a imaginé **4 mondes**, chacun avec son héros. La Prairie (où se trouve la cabane du début) sert de point de départ.

| Monde                      | Ambiance                           | Héros et pouvoir     | Autres types                                            |
| -------------------------- | ---------------------------------- | -------------------- | ------------------------------------------------------- |
| 🌿 **La Prairie** (départ) | Jardin, herbe, potager             | (pas de héros)       | Les vraies races : Américain, Abyssin, Teddy, Péruvien… |
| ❄️ **Neige**               | Glace, igloos, sapins enneigés     | **Poupi**, glace     | Givre                                                   |
| 🌋 **Volcan**              | Lave, roches chaudes               | **Mimou**, feu       | Braise                                                  |
| 🚀 **Espace**              | Planètes, étoiles, fusées          | **Popcorn**, voler   | Comète                                                  |
| 🌴 **Jungle**              | Lianes, grandes feuilles, cascades | **Chocolat**, nature | Liane                                                   |

Idées pour plus tard : Plage, Montagnes, Monde Bonbon.

### 11.1 Plusieurs fermes, plusieurs mondes (idée de Fabio)

- Chaque monde a ses **cochons d'Inde spécifiques** : certains types ne naissent que là-bas.
- Le joueur peut **créer une ferme dans chaque monde** qu'il a débloqué (ferme Prairie, ferme Neige, ferme Volcan, ferme Espace, ferme Jungle).
- On peut **transférer / échanger des cochons d'Inde entre ses fermes**, donc entre mondes. C'est ce qui permet les croisements entre types de mondes différents (ex. Givre de la Neige × Braise du Volcan).
- Idée de règle : un cochon d'Inde hors de son monde est un peu moins heureux, sauf si l'enclos est adapté (lampe chauffante, coin de neige…). Ça donne une raison d'améliorer chaque ferme.
- Le carnet indique de quel monde vient chaque type.

### 11.2 La carte du monde (idée de Fabio)

- On voyage entre les mondes sur une **grande carte illustrée** (vue de dessus, même style low-poly à blocs), avec des **chemins** qui relient des **étapes**.
- Chaque monde est une région de la carte (prairie, neige, volcan, espace, jungle) et contient plusieurs étapes : **sa ferme**, des **lieux de quête**, des **zones de capture**, un **village**, des **mini-jeux**.
- Notre petit personnage (ou une roulotte tirée par des cochons d'Inde ?) **avance d'étape en étape** sur le chemin.
- Les chemins vers un nouveau monde sont **bloqués** au début et s'ouvrent quand on termine une quête clé ou qu'on atteint un niveau (pont à réparer, tunnel à creuser, bateau à construire).
- Des **chemins secrets** cachés à découvrir, qui mènent à des zones bonus avec des cochons d'Inde rares.
- Les étapes terminées sont marquées (drapeau, étoile), ce qui montre sa progression d'un coup d'œil.
- La carte sert aussi de **menu de navigation** : on tape sur sa ferme d'un monde pour y aller directement.

### 11.3 Voyages et expéditions de capture (idée de Fabio)

- Le joueur peut **voyager** dans un monde pour partir en **expédition**, pas seulement gérer sa ferme.
- Chaque monde propose des **quêtes de capture** : retrouver et attraper des **cochons d'Inde sauvages** propres à ce monde (ex. un Givre caché dans une grotte de glace).
- La capture se fait **par la gentillesse** (méthode principale, idée du fils de Fabio) : s'approcher doucement, **parler gentiment**, **offrir à manger**. Une jauge de confiance monte jusqu'à ce que le cochon d'Inde accepte de venir. On **l'adopte**, on ne le combat pas.
- Méthode bonus : un **piège à champignons exotiques**, plus rapide mais les champignons sont rares.
- Certains types **ne s'obtiennent que par capture** (pas par croisement), ce qui pousse à explorer ; d'autres seulement par croisement : les deux façons se complètent.
- Préparer son voyage : emporter la bonne nourriture / le bon équipement selon le monde (bottes de neige, chapeau de soleil…).
- Les cochons d'Inde capturés rejoignent la ferme de ce monde et peuvent ensuite être transférés ailleurs ou mis sur la marketplace.
- Idée : des **événements rares** (pleine lune, arc-en-ciel) où un cochon d'Inde légendaire sauvage apparaît pour un temps limité.

---

## 12. Multijoueur : comptes et leaderboard

- **Jouer avec des amis est prioritaire** (le fils de Fabio préfère jouer avec ses amis) : visites de fermes, échanges et classement entre amis comptent dès le début.
- **Chaque joueur a son propre compte** (pseudo + mot de passe, simple pour un enfant).
- La partie est **sauvegardée sur le serveur**, on peut jouer depuis n'importe quel appareil.
- **Leaderboard** (classements possibles) :
  - Niveau du joueur
  - Complétion du carnet (%)
  - Nombre de cochons d'Inde rares
  - Pièces gagnées
  - Score aux mini-jeux
- **Idées pour plus tard :** visiter la ferme d'un ami, offrir un cadeau.

### 12.1 Marketplace entre joueurs (idée de Fabio)

- Un **marché** où chaque joueur peut **mettre en vente** ou **proposer à l'échange** ses cochons d'Inde.
- Les annonces sont classées **par monde** : on vend depuis la ferme du monde qu'on a créée et où l'on joue.
- On peut échanger avec les **autres joueurs du leaderboard** (cochon d'Inde contre cochon d'Inde, ou contre des pièces).
- C'est un bon moyen d'obtenir un type d'un monde qu'on n'a pas encore débloqué, ou de compléter son carnet.
- Garde-fous à prévoir : prix minimum/maximum selon la rareté, pas d'argent réel, confirmation avant chaque échange, un cochon d'Inde « verrouillé » ne peut pas être mis en vente.
- **Sécurité enfant :** pas de chat libre, uniquement des pseudos et des émoticônes.

### 12.2 Feedback des joueurs (idée de Fabio)

- Un bouton **« Donner mon avis »** toujours accessible dans le menu (et une icône discrète en jeu).
- Formulaire très simple, adapté aux enfants : un **smiley** (😍 / 🙂 / 😕), une **catégorie** (bug, idée, trop dur, j'adore…) et un petit texte libre (ou un message vocal ?).
- Le jeu joint automatiquement le contexte utile : écran, monde, niveau, version du jeu, appareil (pas de données personnelles).
- Petites demandes ciblées de temps en temps : « Ce mini-défi était-il trop dur ? » après une partie.
- **Collecte côté serveur** : les retours sont stockés en base, avec une page d'administration pour Fabio (liste, filtres par catégorie, statut « à faire / fait / refusé »).
- **Boucler la boucle** : un écran « Nouveautés » qui montre les idées des joueurs qui ont été ajoutées (« Merci à Léo pour l'idée du tunnel ! »), avec une petite récompense pour l'auteur.
- Plus tard : vote sur les idées proposées par les autres joueurs.

---

## 12 bis. Public 10-13 ans : le ton des textes

**Règle :** on parle au joueur comme à un grand frère ou une grande sœur de 10 à 13 ans, pas à un tout-petit (décision de Fabio, 11 décembre 2026 ; son fils a 10 ans).

- **Toujours gentil**, jamais de punition dure ni de moquerie du joueur ; un refus est une blague douce (« Ton balai peut souffler »).
- **Vivant et un peu drôle** : bruitages (« Crunch crunch », « Glou glou »), images (« des bonds de kangourou »).
- **Court** : 70 caractères au plus par phrase de Piquou ou réaction, 30 au plus par libellé d'écran (vérifié par les tests de `packages/content`).
- **Français correct**, tutoiement, pas d'adjectif accordé après le nom d'un cochon d'Inde (Mimou et Poupi n'ont pas forcément le même genre).
- Tous les textes vivent dans `TEXTES` (`packages/content`) ; les libellés d'écran dans `TEXTES.interface`.

---

## 13. Direction artistique

**Référence :** photo d'un jeu mobile d'arène (fournie par Fabio).

Ce qu'on garde de la référence :

- **Vue isométrique / du dessus**, légèrement inclinée
- **Low-poly** (« polymorphique ») : formes simples, facettes visibles
- **Tuiles en gros blocs** au sol, style cubique façon jeu de blocs
- **Couleurs vives et saturées**, ombres douces, look « jeu mobile » joyeux
- Interface lisible : gros chiffres, badges de niveau, jauges colorées

Appliqué à notre jeu :

- Cochons d'Inde **ronds et mignons**, en low-poly, avec de grands yeux
- Sol de la ferme en **tuiles d'herbe, de terre, de paille**
- Chaque monde a sa palette (vert prairie, bleu glace, rouge volcan…)
- Interface pensée **tactile** (téléphone / tablette), jouable aussi sur ordinateur

### 13.1 Portraits haute fidélité (idée de Fabio)

- Dans le jeu, les cochons d'Inde restent en **low-poly**.
- Quand on ouvre la **fiche profil** d'un cochon d'Inde (ou sa page dans le carnet), on voit un **portrait plus classe** : rendu 3D détaillé, pelage, lumière soignée.
- Ces portraits seraient **générés par IA**, via un connecteur **Gemini** (génération d'images).
- Pistes de fonctionnement :
  - Générer **un portrait par type** (une seule fois, mis en cache) : peu coûteux et cohérent.
  - Ou **un portrait unique par cochon d'Inde** (selon son type, ses traits, son nom) : plus magique, mais plus cher et plus lent ; on peut le réserver aux raretés ou au moment où l'enfant nomme son cochon d'Inde.
  - Garder un **style commun** (même prompt de base, même fond, même cadrage) pour que la collection reste homogène.
- À prévoir côté technique : une clé API Gemini stockée côté serveur (jamais dans le jeu), un cache des images sur le Synology, et une limite d'appels par joueur.

---

## 14. Technique et hébergement

- **Jeu web** jouable dans le navigateur (téléphone, tablette, PC), pas besoin d'app store.
- **Hébergement :** conteneurs **Docker** sur le **Synology** de Fabio.
- **Adresse :** un sous-domaine de **fabioqueiroz.com** (ex. `cobayes.fabioqueiroz.com`), avec certificat HTTPS.
- **Architecture envisagée :**
  - _Frontend_ : le jeu (moteur 3D web léger pour l'isométrique low-poly, ex. Three.js / Babylon.js, ou un moteur 2D isométrique)
  - _Backend_ : API pour les comptes, la sauvegarde, le leaderboard
  - _Base de données_ : comptes, cochons d'Inde, carnet, scores, feedbacks des joueurs
  - _Reverse proxy_ du Synology pour le sous-domaine
  - _Service d'images_ : appel à l'API Gemini pour les portraits haute fidélité, avec cache
- Choix exacts à valider à l'étape de setup.

---

## 15. Questions ouvertes

1. **Construction en blocs** : vraie construction libre façon jeu de blocs, placement sur grille, ou juste le style visuel ? _(Fabio n'est pas sûr.)_
2. **Système de niveaux infinis** : quoi débloquer après le contenu prévu ? Comment éviter la répétition ?
3. **Mondes** : chaque monde débloqué donne-t-il droit à une ferme gratuite, ou faut-il l'acheter ? Les transferts entre fermes sont-ils instantanés ou prennent-ils du temps (petit voyage) ?
4. **Temps réel ou non** : les bébés naissent-ils pendant qu'on ne joue pas (comme une vraie ferme), ou seulement pendant la partie ?
5. **Vieillissement** : les cochons d'Inde vieillissent-ils ? Que se passe-t-il ensuite ? Le voyage au Pérou peut servir aussi de retraite pour les plus âgés.
6. **Génétique** : simple (tableaux de recettes) ou plus poussée (gènes de couleur, de pelage) ?
7. **Combien de mini-défis** différents au lancement ?
8. **Marketplace** : dès la première version, ou après ? Échange direct entre deux joueurs, ou annonces publiques avec prix ?
9. **Noms** : le jeu s'appelle « Guinea Pig Foliii » ✅. Restent à trouver : le nom du cactus mascotte et des types fantastiques.
10. **Appareils prioritaires** : téléphone d'abord, ou PC d'abord ?
11. **Portraits IA** : un portrait par type ou un par cochon d'Inde ? Générés à l'avance ou à la demande ? Coût acceptable par mois ?
12. **« Envoyer au Pérou »** : le double sens est un clin d'œil pour les adultes. On garde côté jeu une version 100 % vacances / retraite pour l'enfant ; à valider si on assume ou non le clin d'œil (par exemple dans un texte caché).

---

## 16. Proposition de version 1 (pour démarrer petit)

Pour avoir vite quelque chose de jouable avec l'enfant :

- La Prairie avec Mimou et Poupi, 6 à 8 vraies races (avec quelques couleurs), le cactus kawaii comme guide
- Foin, salade/légumes, granulés et champignons exotiques
- 1 premier monde à débloquer (Neige ou Volcan), avec son héros
- Cabane + 2 cochons d'Inde, nourrir, satisfaction, reproduction
- 2 ou 3 mini-défis de reproduction, et la course + le cache-cache
- Villageois qui achètent, pièces, 5 ou 6 améliorations
- Carnet de collection et 3 ou 4 recettes de croisement
- Niveaux 1 à 10 avec quêtes simples
- Comptes + leaderboard simple
- En ligne sur le Synology

Les autres mondes et leurs fermes, les transferts entre fermes, la marketplace, les mini-jeux longs et les niveaux infinis viendront dans les versions suivantes.
