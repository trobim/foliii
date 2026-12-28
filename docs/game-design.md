# Guinea Pig Foliii : game design

_Version 3, 11 décembre 2026 (jalon J2 : naissances et carnet). Idées de Fabio et de son fils, mises en forme pour la suite._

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

> **Décision de Fabio (11 décembre 2026)** : le duo de départ devient **Popcorn (mâle) et Chocolat (femelle)**. Mimou et Poupi restent les héros du Volcan et de la Neige : on les trouvera plus tard dans leurs mondes (silhouettes dans le carnet en attendant). Les réponses ci-dessus ne changent pas, seul l'ordre d'apparition change.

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

- Le joueur reçoit une **petite cabane de jardin** et **2 cochons d'Inde : Popcorn (mâle) et Chocolat (femelle)** (décision de Fabio, 11 décembre 2026). Ce sont des héros légendaires (Espace et Jungle) ; pour les naissances, Popcorn compte comme un Américain et Chocolat comme une Abyssine.
- **Mimou** (Volcan, feu) et **Poupi** (Neige, glace) sont à retrouver plus tard dans leurs mondes.
- Un petit tutoriel guidé en 8 étapes (section 3.1) : nourrir, faire boire, nettoyer, préparer le nid, ouvrir le carnet, confier un premier bébé, faire un premier achat.
- Objectif du premier niveau : avoir 5 cochons d'Inde et faire sa première vente.

### 3.1 Onboarding : le tutoriel (contrat validé par Fabio le 19 décembre 2026)

Données et textes : `packages/content/src/tutoriel.ts` (`ETAPES_TUTO`, `NOUVEAUTES`, `GUIDE`, `TUTO`, `TEXTES_TUTO`). Le guide est **Piquou**, le cactus kawaii. Le tuto ne donne ni pièces ni XP : les quêtes « premiers pas » (`QUETES`) paient comme avant.

**Règles pour un enfant :** « Piquou te montre le jeu en 8 petits pas : un doigt montre où toucher. » « Quand quelque chose de nouveau s'ouvre, une carte te l'explique en 3 lignes. » « Une question ? Touche Piquou, puis Guide. »

Règles de Fabio : on touche l'objet lui-même dans la scène, aucun panneau permanent, tous les messages en haut, boutons d'un seul mot, mode concentration pendant le tuto, textes courts (70 caractères au plus), jamais de punition, jamais « vendre » (on « confie »).

#### Premiers pas (8 étapes, ids stables)

Bandeau fin en haut : tête de Piquou, consigne, compteur « n/8 », lien « Passer ». Voile sombre avec un trou lumineux autour de la cible et un gros doigt animé ; le voile ne bloque jamais les touchers. Si une étape n'est pas encore possible, Piquou attend gentiment (texte `attente`) et le jeu continue.

| N°  | Id           | Consigne (extrait)                                   | Cible, puis suite        | Fin                         |
| --- | ------------ | ---------------------------------------------------- | ------------------------ | --------------------------- |
| 1   | `bienvenue`  | Salut, moi c'est Piquou ! (carte, Go / Passer)       | Popcorn                  | bouton                      |
| 2   | `camera`     | Glisse pour tourner la ferme, pince pour zoomer.     | geste mimé               | caméra bougée, ou OK à 8 s  |
| 3   | `nourrir`    | Popcorn a faim. Touche-le !                          | Popcorn, puis le repas   | 1er repas donné             |
| 4   | `boire`      | Chocolat a soif. Touche-la !                         | Chocolat, puis l'eau     | 1re eau                     |
| 5   | `nettoyer`   | La cabane a besoin d'un coup de balai. Touche-la !   | cabane, puis le balai    | 1er nettoyage (même propre) |
| 6   | `nid`        | Prépare le nid pour avoir des bébés.                 | nid, puis Préparer       | nid lancé                   |
| 7   | `carnet`     | Un bébé ! Il entre dans ton carnet.                  | « + », puis Carnet       | carnet ouvert               |
| 8   | `villageois` | Quelqu'un veut adopter un cochon d'Inde. Touche-le ! | villageois, puis Confier | 1er cochon d'Inde confié    |
| 8   | `achat`      | Des pièces ! Elles servent à améliorer ta ferme.     | « + », puis la mangeoire | 1er achat                   |

Fin : « Tu sais tout pour commencer. Touche-moi si tu as une question ! » Pendant la sieste au nid (3 min), l'étape 7 attend avec « Bébés en route ! Les barres au-dessus d'eux montrent leurs besoins. »

- **Nouvelle ferme** : le tuto démarre tout seul (carte de bienvenue). Bouton discret « Passer ».
- **Ferme existante** (sans champ `tuto`) : pas de tuto forcé. Piquou propose UNE fois « Un petit tour du jeu ? » (Go / Non). Les cartes « Nouveau ! » des fonctions déjà débloquées sont marquées vues, sauf celle du cache-cache (tout le monde la verra une fois).
- **Revoir** : « Revoir le tuto » en bas du guide, et « Tuto » dans les Réglages (remet les premiers pas à l'étape 1, sans toucher aux quêtes ni aux pièces).

#### Cartes « Nouveau ! » (une seule fois chacune, jamais pendant les premiers pas)

Carte centrée : titre, petite illustration, 3 lignes numérotées par l'interface, bouton d'un mot (Jouer, Voir, OK), croix ; puis le doigt montre l'objet 4 s, sans voile. Si plusieurs cartes sont dues d'un coup, elles passent dans l'ordre de la table, à 45 s d'écart au moins (`TUTO.ecartNouveautesMs`). Les niveaux sont **lus** dans les tables (`ACHATS`, `CACHE_CACHE`, `NEIGE`), jamais recopiés.

| Id           | Déclencheur (`declencheur`)                                            | Niveau aujourd'hui |
| ------------ | ---------------------------------------------------------------------- | ------------------ |
| `envie`      | `envie` : un cochon d'Inde a une envie                                 | -                  |
| `cacheCache` | `niveau` : `CACHE_CACHE.niveauDeblocage` ; aussi avant la 1re partie   | 2                  |
| `course`     | `objet` : l'arche de course est dans la ferme (toujours, dès le début) | 1                  |
| `cabane`     | `niveau` de l'achat `cabane`                                           | 3                  |
| `construire` | `niveau` de la première construction                                   | 4                  |
| `jardin`     | `niveau` de l'achat `enclos`                                           | 5                  |
| `potager`    | `niveau` de l'achat `potager`                                          | 6                  |
| `verger`     | `niveau` de l'achat `verger`                                           | 8                  |
| `copains`    | `ami` : premier ami, ou niveau de l'achat `enclos` atteint             | 5                  |
| `perou`      | `fatigue` : le bouton Pérou apparaît la 1re fois (cabane pleine)       | -                  |
| `neige`      | `niveau` : `NEIGE.niveauDeblocage`                                     | 10                 |

Il n'y a pas de maladie dans le jeu : le Pérou reste toujours un choix (« C'est toi qui choisis »).

#### Guide de Piquou

Dans la carte plein écran de Piquou, bouton « Guide » : 8 tuiles d'un mot (Soigner, Bébés, Villageois : niveau 1 ; Construire : 4 ; Cache-cache : 2 ; Course : 1 ; Copains : 5 ; Mondes : 10). Une tuile pas encore débloquée est grisée avec un cadenas et « Niv. N ». Chaque tuile ouvre 2 ou 3 cartes courtes (les textes des cartes « Nouveau ! » + des compléments) et un bouton « Montre » qui ferme le guide et rejoue le doigt sur l'objet.

#### Ce que dit le simulateur

Le tuto ne change aucun chiffre d'économie (`node tools/simulateur/marche.ts 500 120`, 19/12) : 1re vente vers 4 min, mangeoire vers 9,5 min (75 % : 19 min), niveau 2 vers 10 min, niveau 3 vers 38 min, niveau 4 vers 79 min. Conséquences : l'étape 8 (`achat`) attend en général quelques minutes que les 60 pièces de la mangeoire soient là (texte d'attente « Encore quelques pièces… ») ; les cartes `course` puis `cacheCache` arrivent juste après le tuto (souvent déjà au niveau 2), espacées de 45 s ; ensuite environ une carte par niveau.

#### Critères d'acceptation

- **gameplay** : `ferme.tuto` facultatif `{ etape: EtapeTutoId | 'propose' | 'fini', vus: IdNouveau[] }` (types exportés par content) ; ferme neuve → `bienvenue` ; ancienne ferme → `propose` + `vus` = déblocages déjà atteints sauf `cacheCache`. L'avancement suit `ETAPES_TUTO[].fin` ; `nouveautesAMontrer(ferme)` applique `NOUVEAUTES[].declencheur` dans l'ordre de la table, jamais pendant les premiers pas, jamais un id déjà vu. Aucune pièce ni XP pour le tuto.
- **interface** : textes lus dans `TEXTES_TUTO`, `ETAPES_TUTO`, `NOUVEAUTES`, `GUIDE` (aucun texte ni chiffre en dur) ; compteur « n/`NOMBRE_ETAPES_TUTO` » ; doigt sur `cible` puis `suite.cible` ; « OK » de la caméra après `TUTO.cameraOkApresMs` ; tuile verrouillée si niveau < `GUIDE[].niveau`.
- **artiste-3d** : un repère écran pour chaque `CibleSceneTuto`.
- **mini-jeux** : cache-cache avec `CACHE_CACHE.dureeDemoMs` (5 s), compte à rebours sur `compteAReboursMs` (3 s), carotte guidée après `delaiCarotteGuideeMs` (15 s) en 1re partie, doigt `doigtPremierePartieMs` (2 s) ; bandeaux `TEXTES_CACHE_CACHE.bandeaux.demo`, `recherche`, `carotteGuidee`.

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

### 4.2 Raretés (réglage J2)

| Rareté                                | Couleur du cadre      | Chance de base à la naissance |
| ------------------------------------- | --------------------- | ----------------------------- |
| Commun                                | Gris doux `#b9ae9f`   | 73 %                          |
| Peu commun                            | Vert herbe `#8ab933`  | 20 %                          |
| Rare                                  | Bleu ciel `#7fb6f5`   | 5 %                           |
| Épique                                | Violet doux `#b48ad8` | 1,8 %                         |
| Légendaire (Popcorn, Chocolat, Doré…) | Or doux `#e8b84a`     | 0,2 %                         |

Le rare passe de 8 % à 5 % : à 8 %, le simulateur donnait un Skinny dans 63 % des parties J2, trop facile pour un « rare ». Les chances **augmentent** avec la satisfaction des parents et le mini-défi (J2), plus tard avec la rareté des parents, les améliorations de la ferme et certains objets. Fonctionnement exact : section 6.5.

### 4.3 Les cochons d'Inde de base : de vraies races (idée de Fabio)

Les types **communs et peu communs** sont basés sur des **races réelles**, avec leur vrai nom et leur vrai look (en « jouet en feutrine »). Ça rend le jeu un peu éducatif : l'enfant apprend les vraies races.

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

En J2, 7 de ces races sont dans le jeu (section 6.5) ; Texel et Coronet viendront avec de nouveaux secrets du carnet.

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
- **Le temps qui passe** : la satiété perd 15 points par heure, l'eau 12, la propreté 10, le bonheur 3 (10 si un besoin est sous 30). Le temps hors-jeu compte au plus **8 heures**, et il ne fait jamais descendre une valeur sous **40** : en revenant le lendemain, les cochons d'Inde ont un petit creux (😐), mais **le temps seul ne les rend jamais tristes**, ni malades, ni ne les envoie au Pérou.
- **Nourrir** : foin (le préféré), légumes, granulés, et les **champignons exotiques** (+40 de bonheur), en stock limité à 3, un champignon repousse toutes les 2 heures. Un cochon d'Inde rassasié (95 et plus) refuse gentiment.
- **Eau** : +40. **Câlin** : +8 de bonheur, un toutes les 15 secondes par cochon d'Inde (entre-temps, il est content mais ça ne compte pas). **Nettoyer** : la cabane redevient propre (refusé si elle l'est déjà, 95 et plus), +5 de bonheur pour tous.
- **Satisfaction** = 30 % satiété + 25 % eau + 30 % bonheur + 15 % propreté. Visage 😊 à partir de 65, 😐 à partir de 40, sinon 😟.
- **Piquou, le cactus,** dit bonjour à la première visite, re-bonjour ensuite, puis donne le conseil le plus utile (faim, soif, cabane sale, câlin) ou félicite quand tout va bien.

### 5.1 Surpopulation, maladie et « départ pour le Pérou » (idée de Fabio)

- **Surpopulation** : si un enclos est trop plein, la satisfaction baisse pour tout le monde et les risques de maladie montent.
- **Maladie** : un cochon d'Inde négligé (sale, mal nourri, trop serré) peut tomber malade. On peut le soigner (infirmerie, vétérinaire, remède à acheter), sinon il ne se reproduit plus.
- **Le voyage au Pérou** : quand il y a trop de cochons d'Inde ou qu'un cochon d'Inde va mal, on peut l'**envoyer au Pérou**, le pays d'origine des cochons d'Inde. Dans le jeu, c'est présenté comme un **départ en vacances / une retraite heureuse** : un petit avion ou bateau, une carte postale envoyée plus tard (« Coucou de la montagne ! »).
- Intérêt de jeu : c'est la **régulation de la population**, ça libère de la place et peut donner une petite récompense (souvenirs, points de collection, carte postale à collectionner).
- **Fait en J2+** : le départ est toujours un choix du joueur (jamais Popcorn ni Chocolat, jamais un parent au nid). **1 h** (temps réel, même hors jeu) après le départ, une **carte postale** arrive avec **1 champignon exotique** (cadeau qui peut dépasser le stock de 3). Huit cartes de vrais lieux du Pérou (Machu Picchu, lac Titicaca, montagne arc-en-ciel, lignes de Nazca, marché de Cusco, Amazonie, oasis de Huacachina, les Andes), dans l'ordre : 8 voyages = collection complète, puis des doubles (« ×2 »). Elles se rangent dans l'onglet « Cartes » du carnet, avec les cartes encore en route (« Brioche est au Pérou. Carte dans 40 min »). Chiffres : `PEROU` et `CARTES_POSTALES` dans `packages/content`.

### 5.2 Le retour à la ferme et les sons (J2+)

- **« Pendant ton absence »** : à l'ouverture du jeu, s'il s'est passé quelque chose (naissance, bébé qui a grandi, carte postale, sieste au nid, page ou secret du carnet), une carte en haut de l'écran le raconte (« 3 h sans toi à la ferme », une ligne par nouvelle). Elle se ferme d'un toucher (sur elle, sur un cochon d'Inde ou sur le sol). Rien de neuf : pas de carte, Piquou dit bonjour.
- **Premiers sons** (Howler.js, fichiers fabriqués par `tools/sons/generer.mjs`) : « crunch » quand on nourrit, « glou glou » quand on donne à boire, petit cri quand un bébé naît, carillon quand une carte postale arrive. Réglage « Sons » (activé par défaut) dans les réglages.
- **Cadenas des mondes** : dans le carnet, les pages qu'on ne peut pas encore obtenir sont rangées par monde sous un cadenas « Monde Neige, bientôt » (puis Volcan, Espace, Jungle). Depuis J7, le cadenas de la Neige dit « Monde Neige, niveau 10 » tant que la porte de glace est fermée (section 11.4).

---

## 6. La reproduction et les croisements

### 6.1 Principe (J2+ : le nid à préparer, décision de Fabio du 12 décembre 2026)

**La règle pour un enfant :** « Prépare le nid douillet : les deux cochons d'Inde que tu as câlinés en dernier viendront y faire la sieste, et des bébés arriveront. Pas de nid préparé, pas de bébés. »

- Plus de bouton « Bébés » : on **touche le nid** (à côté de la cabane) et on choisit « Préparer le nid ».
- Un duo (un mâle et une femelle adultes, contents, reposés) vient seul au nid et fait la sieste 💤 ; 3 minutes plus tard, surprise : des bébés.
- **Jamais en famille** : un parent ne va pas au nid avec son enfant, ni deux cochons d'Inde qui ont un parent en commun (frères, sœurs, demi-frères, demi-sœurs). À l'écran, Piquou dit seulement « pas de copains possibles ».
- Plus tard (J6), un nid par enclos : on choisit les colocataires pour viser un secret du carnet. La **satisfaction** et les **améliorations** pourront réduire le temps et augmenter le nombre de bébés.
- À l'écran, on dit « duo » ou « copains », jamais « couple », « sexe » ni « partenaire ».

### 6.2 Les combos de croisement (idée clé de Fabio)

Croiser certains types précis donne des types rares précis. C'est un **secret à découvrir** (dans le code : `RECETTES` ; à l'écran : « Secrets du carnet », jamais « recette »).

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

- Les secrets découverts s'inscrivent dans le **carnet** (« Secrets du carnet »).
- Des indices peuvent être donnés par les villageois ou gagnés dans les quêtes (« On dit que le froid et le feu donnent quelque chose d'étonnant… »).

### 6.3 Le mini-défi de reproduction

Pour préparer le nid (ou d'autres actions), le joueur fait un **petit défi rapide** de quelques secondes, façon « tâche » :

- Remplir le biberon d'eau jusqu'au trait
- Trier les légumes (carottes à gauche, salades à droite)
- Ranger le foin en tapotant au bon rythme
- Brancher la lampe chauffante (relier les fils de même couleur)
- Retrouver le cochon d'Inde caché sous les copeaux

**Règle de Fabio (12 décembre 2026) : « si on rate un mini-défi, on doit recommencer, et rien ne se passe tant qu'on ne l'a pas réussi. »** Réussir le défi = nid **doré**, petit bonus (bébé en plus, chance de rareté un peu plus haute). Raté = le nid reste **plat** : un message encourageant, puis « Rejouer » (on retente tout de suite) ou « Passer » (on sort, le nid attend, on retente quand on veut). Pas de punition : rien n'est perdu, aucun essai n'est limité, on peut rejouer autant de fois qu'on veut. Un nid préparé l'est donc toujours après une réussite, et il est toujours doré.

---

### 6.5 Réglages du jalon J2+ : le nid, les naissances et le carnet

**La règle pour un enfant :** « Prépare le nid : deux copains contents viennent y faire la sieste, 3 minutes plus tard des bébés naissent. Parfois, c'est une race nouvelle, et ton carnet gagne une page. »

Tous les chiffres vivent dans `packages/content` : `REPRODUCTION`, `RARETES`, `TYPES`, `RECETTES`, `MINI_DEFIS`, `SEXES`, `NOMS_BEBES`, `REGLES_NOM`, `DUO_DEPART`, textes dans `TEXTES.reproduction`, `TEXTES.carnet`, `TEXTES.miniDefis` et `TEXTES.interface`.

**Les temps** (temps réel, le jeu ouvert ou fermé) :

| Réglage                 | Valeur | Pourquoi                                                                 |
| ----------------------- | ------ | ------------------------------------------------------------------------ |
| Gestation (au nid)      | 3 min  | Une naissance dès les premières minutes de la séance                     |
| Bébé → adulte           | 20 min | La 2e génération peut avoir des bébés pendant une séance d'une heure     |
| Pause des parents après | 12 min | Une naissance toutes les ~15 min : la cabane ne se remplit pas d'un coup |
| Place dans la cabane    | 8      | J3 l'agrandit (12, puis 16 et 20 : section 9.1)                          |
| Nid                     | 1      | Une naissance à la fois                                                  |
| Invitation au nid       | 10 min | Les cochons d'Inde câlinés depuis moins de 10 min passent en premier     |
| Taille d'un nouveau-né  | 0,55   | Il grandit jusqu'à 1 en 20 min                                           |

**Le nid, en trois états** (textes dans `TEXTES.reproduction`, libellés dans `TEXTES.interface`) :

1. **Plat** (au départ et après chaque naissance). Toucher le nid → menu en cercle « Préparer le nid » → un mini-défi au hasard (biberon ou tri). Réussi : nid **doré** (`nidDore`), avec le bonus. Raté (depuis le 12/12) : le nid reste **plat**, message `TEXTES.miniDefis.<défi>.rate` et deux boutons, `TEXTES.miniDefis.rejouer` (« Rejouer », relance le **même** défi) et `TEXTES.miniDefis.ecran.passer` (« Passer », sortie : Piquou dit `nidPasReussi`). L'état « préparé sans dorure » (`nidPrepare`) ne se crée plus ; il ne reste que dans les anciennes sauvegardes et se comporte comme avant.
2. **Doré** (ou préparé, vieilles sauvegardes) : il attend sans limite et ne se gâte jamais. Dès qu'un duo est possible, il trottine au nid et s'installe (`installation` : « {a} et {b} font la sieste au nid 💤 »). Tant que personne ne peut venir, toucher le nid affiche `nidAttend` puis **une** raison, la première qui bloque : `attenteCabanePleine`, `attentePasAdultes`, `attentePasContents`, `attenteEnPause`, `attentePasDeCopains`. Le menu propose aussi « Défaire le nid » (gratuit, retour à plat, `nidDefait`).
3. **Occupé** (sieste, 3 min) : barre de progression au-dessus du nid ; toucher → `nidSieste` (« Chut, sieste au nid 💤 Bébés dans {n} min ») ou `nidSiesteBientot`. Puis naissance (`naissanceUn` / `naissancePlusieurs` : « Surprise dans le nid ! … ») et le nid redevient **plat** (`nidApresNaissance`).

**Qui vient au nid** : un mâle et une femelle **adultes**, au moins « contents » (satisfaction ≥ 65, le seuil du visage 😊), aucun des deux en pause, la cabane a au moins une place, et **pas de la même famille** (aucun n'est le parent de l'autre, ils n'ont aucun parent en commun). Parmi les duos possibles : d'abord ceux dont un cochon d'Inde a été câliné il y a moins de `invitationCalinMinutes` (10 min), le câlin le plus récent gagne (départage : satisfaction, puis le plus ancien) ; sinon le duo le plus content (somme des satisfactions), puis le plus ancien. Même ferme, même heure : même duo.

**La portée** : 1 bébé (55 %), 2 (35 %), 3 (10 %). Mini-défi réussi : 50 % de chances d'un bébé de plus (3 au plus). La portée est coupée pour ne jamais dépasser la place de la cabane. Chaque bébé est mâle ou femelle à 50 %, sa robe (parmi celles de son type) vient de sa graine.

**Le type de chaque bébé**, tiré dans cet ordre :

1. **Surprise** : chances rare 3 %, épique 1,8 %, légendaire 0,2 %, multipliées par 1,25 si les deux parents sont « très contents » (≥ 85) et par 1,25 si le mini-défi est réussi, donc pour tout nid doré (total plafonné à 25 %). Le bonus du mini-défi est passé de 1,5 à 1,25 le 12/12 : depuis que tout nid préparé est doré, 1,5 rapprochait trop le rare (5,1 %) du peu commun (6,6 %). La surprise donne un type obtenable de cette rareté (rare = Skinny, légendaire = Doré). Épique n'a aucun type obtenable en J2 : la surprise n'a pas lieu (`repliRarete: false`), on passe à l'étape 2.
2. **Secret du carnet** (`RECETTES`) : si le duo a un secret (dans un sens ou dans l'autre), le bébé est du type du secret avec sa chance.
3. **Héritage** : 10 % d'un type **peu commun** au hasard (Rex, Péruvien ou Sheltie, `heritage.chancePeuCommun`), sinon 15 % d'un autre type commun que ceux des parents, sinon la race d'un des deux parents (50/50). Popcorn compte comme Américain, Chocolat comme Abyssin : leurs bébés ne sont jamais des Popcorn ni des Chocolat.

**Hors-jeu** : la naissance en cours se termine et les bébés grandissent. Un nid préparé accueille au plus **une** portée pendant l'absence : le duo est choisi au moment où il devient possible (au départ s'il l'était, sinon au retour), sans simulation minute par minute. Jamais plus que la place de la cabane. Les soins gardent leurs règles J1 (plafond 8 h, plancher 40).

**Le nom** : 2 à 12 lettres (accents compris), sans chiffre, espace ni signe. Les noms des héros et de Piquou sont refusés gentiment. Le bouton dé tire dans `NOMS_BEBES` (42 noms originaux) ; un bébé reçoit un nom du dé à sa naissance.

#### Les pages du carnet (17)

| Type      | Rareté     | Monde   | Comment l'obtenir en J2                  | Nourriture préférée   | Poil (duvet 0-1)          |
| --------- | ---------- | ------- | ---------------------------------------- | --------------------- | ------------------------- |
| Américain | Commun     | Prairie | Héritage (bébés de Popcorn)              | Foin                  | Court et lisse (0,2)      |
| Abyssin   | Commun     | Prairie | Héritage (bébés de Chocolat)             | Légumes               | Rosettes rondes (0,4)     |
| Couronné  | Commun     | Prairie | Secret Américain × Abyssin, ou héritage  | Granulés              | Court + couronne (0,2)    |
| Teddy     | Commun     | Prairie | « Autre type commun » (15 %)             | Foin                  | Court frisé (0,3)         |
| Rex       | Peu commun | Prairie | Secret Teddy × Abyssin, héritage 10 %    | Granulés              | Court très frisé (0,3)    |
| Péruvien  | Peu commun | Prairie | Secret Couronné × Abyssin, héritage 10 % | Légumes               | Très long, frange (1)     |
| Sheltie   | Peu commun | Prairie | Secret Couronné × Américain, hérit. 10 % | Foin                  | Long vers l'arrière (0,8) |
| Skinny    | Rare       | Prairie | Surprise                                 | Légumes               | Presque nu (0,02)         |
| Doré      | Légendaire | Prairie | Surprise (toute petite chance)           | Champignons exotiques | Court, doré (0,3)         |
| Popcorn   | Légendaire | Espace  | Au départ (page dorée)                   | Foin                  | Court (0,2)               |
| Chocolat  | Légendaire | Jungle  | Au départ (page dorée)                   | Légumes               | Rosettes (0,4)            |
| Mimou     | Légendaire | Volcan  | Petit cratère du Mont Braise (11.5)      | Granulés              | Court (0,2)               |
| Poupi     | Légendaire | Neige   | J7 : grotte du Mont Givre (section 11.4) | Foin                  | Court (0,3)               |
| Givre     | Épique     | Neige   | J7 : adoption au Mont Givre (11.4)       | Légumes               | 0,4                       |
| Braise    | Épique     | Volcan  | Adoption au Mont Braise (11.5)           | Granulés              | 0,3                       |
| Comète    | Épique     | Espace  | Adoption à la Baie des Comètes (11.7)    | Champignons exotiques | 0,3                       |
| Liane     | Épique     | Jungle  | Adoption au Val Liane (11.6)             | Légumes               | 0,5                       |

Chaque type a aussi ses robes possibles (unicolore, bicolore, tricolore, agouti, masque, ceinture, rouan), ses teintes et une **description visuelle courte** pour le rendu Gemini puis Meshy (`TYPES[].visuel`). Pas d'épi pointu (refusé par Fabio) : rosettes et couronne sont rondes et douces. Complétion du carnet = pages obtenues / 59 (17 + les 42 hybrides, 6.6), arrondi à l'entier inférieur (3 % au départ avec Popcorn et Chocolat).

#### Les secrets du carnet (4, `RECETTES` dans le code)

| Parent A  | Parent B  | Résultat | Chance par bébé | Quand                                                   |
| --------- | --------- | -------- | --------------- | ------------------------------------------------------- |
| Américain | Abyssin   | Couronné | 30 %            | Dès la 1re portée (Popcorn × Chocolat)                  |
| Couronné  | Américain | Sheltie  | 40 %            | Un Couronné adulte avec un Américain **hors famille**   |
| Couronné  | Abyssin   | Péruvien | 40 %            | Un Couronné adulte avec un Abyssin **hors famille**     |
| Teddy     | Abyssin   | Rex      | 40 %            | Plus long : il faut d'abord un Teddy (surtout après J2) |

Dans le carnet, les secrets non découverts s'affichent « ??? + ??? ». Un secret est découvert la première fois qu'il donne son bébé (« Secret découvert : … »). Avec la règle « jamais en famille », un bébé Couronné ne va plus au nid avec Popcorn ou Chocolat (ses parents) : Sheltie et Péruvien par secret attendent un Américain ou un Abyssin d'une autre famille (J3 et plus) ; d'ici là, le peu commun de l'héritage (10 %) les fait apparaître.

#### Les mini-défis (pour préparer le nid, un des deux au hasard)

- **Biberon** (plus dur depuis le 12/12, retour de Fabio) : le trait change de place à chaque partie et le lait monte de plus en plus vite ; on lâche pile au trait. 11 s, un seul essai, trait au hasard entre 45 % et 85 % du biberon, ± 5 %, lait à 20 % par seconde quand le biberon est vide jusqu'à 70 % par seconde quand il est plein (le trait le plus haut est atteint en 2,3 s ; fenêtre « pile » de 0,16 à 0,23 s).
- **Tri des légumes** (plus dur depuis le 12/12) : 12 légumes en 12 s sur un tapis qui accélère (1,2 s pour descendre au début, 0,8 s à la fin). Carottes à gauche, salades à droite, 2 ou 3 légumes pourris (jamais dans les 2 premiers) à la poubelle au centre. Un légume qui arrive en bas sans être trié compte comme une erreur ; 0 erreur permise (« tri parfait »).
- Réussi : nid doré, chances surprise × 1,25 et 50 % de chances d'un bébé de plus. Raté : le nid reste plat, « Rejouer » (même défi, tout de suite) ou « Passer » (on retente plus tard). Rien n'est perdu, essais illimités.

#### Ce que dit le simulateur

`node tools/simulateur/naissances.ts [parties] [minutes] [places]` (5 000 parties de 60 min, enfant qui prépare le nid 1 min après qu'il se vide, mini-défi réussi 70 % des essais, après un raté il rejoue (15 s par essai) ou passe une fois sur cinq (il revient 1 min plus tard), parents très contents une fois sur deux, jamais de duo en famille ; résultats du 12/12, règle « raté = on rejoue ») :

- **1re naissance : 4 min** (1 min pour préparer le nid, 3 min de sieste). Ensuite une naissance toutes les ~15 min : les frères et sœurs ne vont pas au nid ensemble, c'est surtout Popcorn × Chocolat qui revient après sa pause.
- **Essais** : ~6 mini-défis par heure, dont ~1,8 ratés. Un enfant qui ne réussit qu'un essai sur trois fait ~14 essais (10 ratés) et n'attend sa 1re naissance que 30 s de plus (4,5 min) : rater ne bloque jamais longtemps, puisque le nid attend de toute façon la fin de la pause des parents (12 min).
- **Cabane pleine vers 34 min** (96 % des parties en moins d'une heure), après ~3,3 naissances et 6 bébés. Nid prêt mais « pas de copains possibles » : ~5 min par partie.
- Bébés : 88,8 % communs, **6,7 % peu communs, 4,2 % rares**, 0,3 % légendaires. Si on avait gardé × 1,5 pour tout nid doré : 6,6 % peu communs contre 5,1 % rares et 0,4 % légendaires (écart trop mince) ; d'où × 1,25. Le bébé en plus reste à 50 % : c'est la récompense visible de la réussite.
- Chance d'obtenir chaque type dans l'heure : Couronné 91 %, Américain 82 %, Abyssin 84 %, Skinny 23 %, Teddy 24 %, Sheltie 13 %, Péruvien 13 %, Rex 12 %, Doré 2 %. Carnet médian à la fin : 5 pages sur 17 (29 %).
- Avec une cabane sans limite (30 places, 3 h) : Sheltie, Péruvien et Rex ~41 % (médiane 79 min), Teddy et Skinny ~65 %, Doré 6,5 %, carnet médian 8/17 (47 %).

**Point d'attention** : avec 8 places et rien pour libérer de la place en J2, les naissances s'arrêtent vers 34 min. Le Pérou (par choix) libère une place ; la vraie soupape arrive en J3 (vente aux villageois, cabane agrandie). La règle « jamais en famille » ralentit les secrets de 2e génération tant que la ferme n'a qu'une famille : J3 (villageois) devra apporter des cochons d'Inde d'autres familles.

#### Critères d'acceptation (pour gameplay, interface, artiste-3d)

- Une nouvelle ferme contient Popcorn (mâle, race d'héritage Américain) et Chocolat (femelle, Abyssin), adultes ; le carnet contient leurs deux pages dorées (7 %).
- Une ancienne sauvegarde v1 devient v2 : Mimou → Popcorn, Poupi → Chocolat, besoins gardés, adultes, carnet initial Popcorn + Chocolat.
- Plus d'action « Bébés » dans le menu du cochon ; le nid a trois états (plat, préparé ou doré, occupé) et ne donne aucune naissance sans avoir été préparé ; un nid préparé donne au plus une portée puis redevient plat.
- Jamais de duo parent × enfant ni avec un parent commun ; le mâle et la femelle câlinés il y a moins de 10 min passent avant les plus contents ; même câlins + même graine + même heure → même duo et mêmes bébés.
- Nid préparé sans duo possible : toucher → `nidAttend` + une raison de `TEXTES.reproduction` (`attente…`) ; « Défaire le nid » le remet à plat, gratuitement.
- 8 h d'absence avec un nid préparé : au plus une naissance, jamais plus de 8 cochons d'Inde.
- Héritage : 10 % d'un peu commun au hasard avant les 15 % d'autre commun ; surprise rare 3 %.
- Aucun texte à l'écran ne contient « couple », « sexe », « partenaire », « recette » ni « 💞 » (vérifié par `content.test.ts`).
- Avec la même graine et la même heure, une naissance donne toujours les mêmes bébés (type, sexe, robe, nom) ; les chances suivent l'ordre surprise → secret → héritage ci-dessus.
- Jamais plus de 8 cochons d'Inde, jamais un bébé Popcorn, Chocolat, Mimou, Poupi ou d'un monde en J2.
- Un toucher sur le nid occupé affiche « Chut, sieste au nid 💤 Bébés dans {n} min » (arrondi au-dessus) ou « moins d'une minute ».
- Un bébé mesure 0,55 à la naissance et 1 à 20 min ; il devient adulte à 20 min, Piquou l'annonce.
- Un nom accepté fait 2 à 12 lettres, sans chiffre ni espace, pas un nom de héros ni Piquou ; le dé propose un nom de `NOMS_BEBES`.
- Le carnet affiche 59 pages (dont 42 hybrides, 6.6), silhouettes « ??? » pour les types jamais obtenus, cadre à la couleur de la rareté, monde, nourriture préférée, nombre obtenu, pourcentage, et les secrets (4 de la Prairie, 42 d'hybrides, monde après monde) dans l'onglet « Secrets du carnet » (« ??? + ??? » tant qu'ils ne sont pas découverts).
- Mini-défi raté (règle du 12/12) : le nid reste plat, aucune naissance ; l'écran de fin montre `rate` et les boutons « Rejouer » (`TEXTES.miniDefis.rejouer`, même défi, essais illimités) et « Passer » (Piquou : `nidPasReussi`). Un nid ne devient préparé qu'après une réussite, et il est alors doré (bonus × 1,25 et 50 % de bébé en plus).
- Une vieille sauvegarde avec un nid « préparé » sans dorure le garde tel quel (sans bonus) jusqu'à la prochaine naissance.
- Sauvegarde v2 chargée sans perte (migration v3 : nid absent → plat, nid occupé gardé).

---

### 6.6 Les hybrides (demandes de Fabio, 25 décembre 2026)

**La règle pour un enfant :** « Fais dormir au nid un copain d'un monde (un Givre, une Braise, une Liane, une Comète) avec un cochon d'Inde de la ferme : le bébé peut naître mi-ferme, mi-glace. Il y en a un par race ! Et deux copains de deux mondes ? Encore autre chose… »

Tout vit dans `packages/content/src/hybrides.ts` (règles, manteaux, chances) et ses fiches `hybridesNeige.ts` et `hybridesMondes.ts`. Chaque hybride garde le poil de sa race, avec le **manteau de son monde** sur le dos (`MANTEAUX`) : glace et flocons, lave aux veines dorées, feuilles et petites fleurs, ciel de nuit étoilé.

| × la race              | Givre (Neige) | Braise (Volcan) | Liane (Jungle) | Comète (Espace) | Rareté     | Chance par bébé |
| ---------------------- | ------------- | --------------- | -------------- | --------------- | ---------- | --------------- |
| Américain (ou Popcorn) | Granité       | Flambeau        | Palmier        | Satellite       | Rare       | 40 %            |
| Abyssin (ou Chocolat)  | Bourrasque    | Feu follet      | Broussaille    | Nébuleuse       | Rare       | 40 %            |
| Couronné               | Diadème       | Bougie          | Nénuphar       | Jupiter         | Rare       | 40 %            |
| Teddy                  | Polaire       | Bouillotte      | Lichen         | Clair de lune   | Rare       | 40 %            |
| Rex                    | Mammouth      | Dragonnet       | Buisson        | Astéroïde       | Épique     | 30 %            |
| Péruvien               | Avalanche     | Coulée          | Cascade        | Météore         | Épique     | 30 %            |
| Sheltie                | Boréal        | Phénix          | Canopée        | Infini          | Épique     | 30 %            |
| Skinny                 | Glagla        | Radiateur       | Gecko          | Martien         | Épique     | 30 %            |
| Doré                   | Pépite        | Soleil          | Eldorado       | Supernova       | Légendaire | 15 %            |

**Les mélanges de deux mondes** (légendaires, 15 % par bébé) portent un manteau de chaque côté du dos : Vapeur (Neige + Volcan), Edelweiss (Neige + Jungle), Aurore (Neige + Espace), Tropique (Volcan + Jungle), Bolide (Volcan + Espace), Luciole (Jungle + Espace).

- Poupi compte comme un Givre, Mimou comme une Braise.
- Le tirage surprise (6.5) passe d'abord ; sans hybride, le bébé suit l'héritage habituel (la race du parent de la ferme, le plus souvent).
- Un hybride adulte compte au nid comme sa race de la ferme : avec un Givre d'une autre famille, il redonne le même hybride ; deux hybrides ensemble donnent des races de la ferme. La magie vient toujours d'un copain d'un monde. Un mélange ne fait que des bébés de la ferme.
- Carnet : 9 pages par monde et 6 mélanges, sous le cadenas de leur monde (pour un mélange, celui qui s'ouvre en dernier). Leurs secrets n'apparaissent que monde ouvert, et disent « Givre + ??? » dès qu'on a un Givre.
- Un hybride se confie aux villageois au prix de sa rareté (`MARCHE.prix`) et, bébé, s'offre à un copain. Les villageois n'en commandent pas.

## 7. Le carnet de collection

- Une page par type de cochon d'Inde : dessin, nom, rareté, monde d'origine, nourriture préférée.
- Les types jamais obtenus apparaissent en **silhouette** avec « ??? ».
- Section **Secrets du carnet** : les croisements découverts (jamais le mot « recette » à l'écran).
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

### 8.1 Marché du village (J3)

Données : `packages/content/src/marche.ts` (`VILLAGEOIS`, `MARCHE`, `ACHATS`, `XP`, `NIVEAUX`, `ENVIES`, `QUETES`, `TEXTES_MARCHE`). Simulateur : `node tools/simulateur/marche.ts [parties] [minutes]`.

**Règles pour un enfant :**

- « Des villageois viennent à la barrière avec une commande dessinée. Confie-leur un cochon d'Inde : tu gagnes des pièces, encore plus si tu remplis la commande. » On dit **confier**, jamais « vendre ».
- « Avec tes pièces, achète une mangeoire, un abreuvoir, un terrain plus grand. »
- « Ton terrain grandit en 4 étapes. À chaque étape, ta ferme gagne une rangée de cases tout autour, et ta maison de la place au sol (section 9.1). »
- « Chaque bonne action donne de l'XP : assez d'XP, et tu passes au niveau suivant. »
- « De temps en temps, un cochon d'Inde rêve de sa nourriture préférée. Donne-la-lui : il fait un saut de joie. »
- « Piquou te donne une petite quête à la fois. Finie ? Touche Piquou pour ta récompense. »

**Villageois récurrents (100 % originaux) :** Mamie Rose (jardinière, peau claire, chignon blanc, chapeau de paille, arrosoir), Inès (fille de 10 ans, peau brun foncé, couettes bouclées, salopette bleue, carnet à dessin), Tao (garçon collectionneur, peau beige doré, coupe au bol, sweat terracotta, loupe), Marius (boulanger, peau brune, barbe courte, tablier fariné, baguette). Descriptions visuelles complètes dans `VILLAGEOIS[].visuel` (formes feutrine en code pour J3, rendus Gemini puis Meshy plus tard).

**Chiffres :**

| Réglage                 | Valeur                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arrivées                | un villageois toutes les 2 à 3 min, 3 au plus (tous différents), départ « À demain ! » après 8 min                                                                                                                                                                                                                                                                                                                                        |
| Prix de base            | commun 10, peu commun 25, rare 60, épique 120, légendaire 300 pièces                                                                                                                                                                                                                                                                                                                                                                      |
| Bonus                   | +50 % commande remplie, +20 % très content (≥ 85), multipliés, arrondis ; sinon prix de base                                                                                                                                                                                                                                                                                                                                              |
| Commandes (poids)       | bébé 50, race du carnet née à la ferme 25, très content 15, peu commun ou plus 10                                                                                                                                                                                                                                                                                                                                                         |
| Jamais confiés          | héros (Popcorn, Chocolat, plus tard Mimou, Poupi), cochons gardés (cœur cadenas), parents au nid                                                                                                                                                                                                                                                                                                                                          |
| Achats                  | mangeoire 60 (N1), abreuvoir 60 (N2), agrandir le terrain +4 places 150 (N3), cachettes (N4, J6), jardin des copains +4 places et 2e nid 200 (N5, extension), terrain encore plus grand +4 places 300 (N6), potager +4 places et 3e nid 350 (N6, extension), terrain géant +4 places 500 (N7), verger +4 places et 4e nid 600 (N8, extension), fontaine 1000 (N17), grande roue 1500 (N20), serre à champignons 2000 (N23) : section 10.1 |
| Mangeoire / abreuvoir   | satiété / eau jamais sous 85 ; si en dessous, remonte de 120 par heure (2 par minute)                                                                                                                                                                                                                                                                                                                                                     |
| XP                      | vente 10, envie 5, quête 15, chaque bébé né 5, plantation 1, récolte 2                                                                                                                                                                                                                                                                                                                                                                    |
| Niveaux (XP cumulée)    | N1 0, N2 75, N3 185, N4 300, N5 420, N6 600, N7 850, N8 1150 (cadeau 100), N9 1500 (cadeau 150), N10 1900 (cadeau 200, chemin de la Neige), N11 à N50 : section 10.1                                                                                                                                                                                                                                                                      |
| Envies                  | toutes les 2 à 4 min, une à la fois, 90 s, +15 bonheur ; foin, légumes ou granulés (Doré : foin)                                                                                                                                                                                                                                                                                                                                          |
| Quêtes « premiers pas » | nourrir 3 fois (10), voir une naissance (10), confier un cochon (10), premier achat (20), une envie (25)                                                                                                                                                                                                                                                                                                                                  |

**Ce que dit le simulateur** (5 000 parties de 3 h de jeu continu ; l'enfant garde un bébé sur 4, sert en 30 s, satisfait 80 % des envies) :

- 1re vente à **4 min** (le 1er bébé, commande « bébé ») ; **mangeoire vers 10 min** (25 % : 6 min, 75 % : 20 min, selon la taille de la 1re portée) ; abreuvoir vers 22 min ; cabane +4 vers 94 min.
- Niveaux (médianes) : **N2 9,5 min**, N3 39 min, N4 79 min, **N5 124 min**, N6 184 min, N7 259 min, N8 362 min, N9 469 min, **N10 595 min** (15 h simulées, l'enfant garde au plus 4 bébés, sans les quêtes du jour).
- Terrain (avant la maison en modules) : terrain de 12 vers **3 h 50** (25 % : 3 h 20, 75 % : 4 h 20), terrain de 14 vers **7 h** de jeu (25 % : 6 h 20, 75 % : 7 h 40 ; 99,9 % en 10 h). Le niveau joueur arrive avant les pièces : l'enfant voit le prochain agrandissement débloqué et met de côté. Avec la maison en modules, ces achats arrivent plus tard (section 9.1).
- Pièces : ~200 la 1re heure (dont 75 de quêtes), puis ~130 à 160 par heure (chaque agrandissement fait de la place pour plus de bébés à confier).
- 65 % des commandes sont faisables à l'arrivée du villageois (bébé 100 %, race 35 %, très content 33 %, rareté 10 %) : les autres sont de petits objectifs (un câlin ou un champignon rend très content).
- Une récompense (vente, envie, quête, naissance) toutes les **2,3 min** en médiane ; 90 % des écarts sous 4,5 min.

**Points d'attention :** entre la 1re portée (4 min) et la 2e (~20 min), il n'y a souvent qu'un bébé à confier : les envies et les quêtes comblent ce creux. Les naissances viennent toutes de Popcorn × Chocolat (une seule famille) ; un villageois qui apporte un cochon d'Inde d'une autre famille (idée pour J5/J6) relancerait les secrets de 2e génération. Si l'enfant garde beaucoup de bébés, la cabane se remplit vers la 2e heure : c'est le moment où une chambre (N2, 100 pièces) ou un terrain plus grand (N3, 150 pièces) prend tout son sens.

---

## 9. Améliorer sa ferme

| Catégorie                            | Exemples                                                                                                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bâtiments**                        | Une seule maison en modules : chambre, cuisine, salle de jeu, tunnels, jusqu'à 3 étages (section 9.1)                                                      |
| **Enclos**                           | Plus grands, plus d'enclos, enclos de reproduction dédié                                                                                                   |
| **Confort** (idées du fils de Fabio) | **Plein de cachettes**, **sol tout doux**, **grande aire de jeu**, **jouets à ronger** (leurs dents poussent tout le temps), **un étage**, tunnels, hamacs |
| **Nourriture**                       | Potager (faire pousser carottes, salades, herbes), grenier à foin                                                                                          |
| **Automatisation**                   | Abreuvoir automatique, distributeur de foin, aide-fermier                                                                                                  |
| **Décoration**                       | Clôtures, fleurs, chemins, lampions (augmente la satisfaction)                                                                                             |
| **Boutique**                         | Un stand de vente qui attire plus de villageois                                                                                                            |

### 9.1 La maison en modules (décisions de Fabio, 19 décembre 2026)

Remplace « La cabane qui grandit » (12 décembre 2026) : on ne garde pas les 4 modèles tout faits de la cabane (cabane agrandie, à étage, manoir). Rendu de référence : `CABMOD-FINAL` (téléphone et tablette), fil « Imaginer la cabane en modules ».

**Règle pour un enfant :** « Au début, tu as une petite cabane. Colle-lui des pièces comme des briques : une chambre pour dormir, une cuisine pour manger, une salle de jeu. Plus de place par terre ? Construis un étage, jusqu'à 3 ! »

Données : `packages/content/src/maison.ts` (`MODULES_MAISON`, `SORTES_MODULES`, `PLACES_PAR_DORMIR`, `EMPRISE_SOL_PAR_TAILLE`, `TUNNELS_MAX`, `ETAGES_MAISON`, `TEXTES_MAISON`, `modeleModule`) ; la cabane de base : `CABANE_PAR_NIVEAU` (placement.ts) ; le terrain : `ACHATS`, `CABANE_NIVEAUX`, `FERME_GRILLE` (marche.ts).

- **La cabane de base** : un module 2 × 2, porte ronde au milieu de la façade avant (case de droite, `porte: { di: 1, dj: 1 }`), **toit plat**. Elle ne change plus de taille. Pas de toit pointu, nulle part.
- **Les modules** : des boîtes 2 × 2 qui s'emboîtent côte à côte (au sol) ou les unes sur les autres (étages), en bois feutré, une grande arche entre deux pièces voisines.
- **Les étages** : 3 au plus (rez-de-chaussée = étage 1). On touche la cabane, on choisit un étage : **vue découverte** (les étages du dessus disparaissent, le toit de l'étage choisi s'enlève, on voit dedans).
- **Place au sol limitée** (Fabio : « il faut garder de la place dans l'enclos ») : la cabane, les pièces de l'étage 1 et les tunnels prennent au plus environ 12 % de la ferme.
- **Tout est relié** : chaque pièce de l'étage 1 et chaque tunnel touche la cabane ou un élément relié, par un côté. Un module d'étage se pose pile sur un module de l'étage du dessous.
- **Rien ne se perd** : « Ranger » un module rend son prix (refusé s'il porte un étage ou si le retirer coupe la maison, avec la raison).
- Les cochons d'Inde **utilisent** les pièces : ils dorment dans la chambre, mangent dans la cuisine, jouent dans la salle de jeu, passent par les tunnels et montent les rampes.

| Module       | Sorte    | Taille | Prix | Niveau | Effet                                                   |
| ------------ | -------- | ------ | ---- | ------ | ------------------------------------------------------- |
| Chambre      | `dormir` | 2 × 2  | 100  | 2      | +2 places (`PLACES_PAR_DORMIR`), à n'importe quel étage |
| Cuisine      | `manger` | 2 × 2  | 80   | 2      | lieu de repas (rien de plus en v1)                      |
| Salle de jeu | `jouer`  | 2 × 2  | 120  | 4      | +10 confort chacune (le total reste sous `CONFORT.max`) |
| Tunnel       | `tunnel` | 1 × 1  | 20   | 3      | passage, au sol seulement, ne porte rien ; 4 au plus    |

| Réglage               | Valeur                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Place au sol (cases)  | ferme 8×8 : 8 (cabane + 1 pièce) ; 10×10 : 12 (+ 2) ; 12×12 : 16 (+ 3) ; 14×14 : 24 (+ 5, ou + 4 et 4 tunnels)                          |
| Étages                | étage 2 au niveau 6, étage 3 au niveau 8 (`ETAGES_MAISON`)                                                                              |
| Maison la plus grande | 5 pièces au sol, 6 à l'étage 2, 6 à l'étage 3 : 17 pièces (au plus +34 places si ce sont des chambres)                                  |
| Refus doux (exemples) | « Plus de place par terre : construis un étage ! », « Il faut une pièce juste en dessous pour le porter ! », « Pas de tunnel volant ! » |

**Agrandir le terrain.** Les 3 achats de la cabane gardent leurs ids, prix, niveaux et effets, mais ils agrandissent maintenant **le terrain** (un anneau de cases tout autour, +4 places) : c'est ce qui donne de la place au sol à la maison.

| Taille du terrain | Achat (id)                                | Prix | Niveau joueur | Places | Grille | Place au sol de la maison |
| ----------------- | ----------------------------------------- | ---- | ------------- | ------ | ------ | ------------------------- |
| 1                 | départ (gratuit)                          | 0    | 1             | 8      | 8×8    | 8                         |
| 2                 | Agrandir le terrain (`cabane`)            | 150  | 3             | 12     | 10×10  | 12                        |
| 3                 | Terrain encore plus grand (`cabaneEtage`) | 300  | 6             | 16     | 12×12  | 16                        |
| 4                 | Terrain géant (`cabaneManoir`)            | 500  | 7             | 20     | 14×14  | 24                        |

- **Ordre obligatoire** : chaque achat `requiert` le précédent ; refus gentil `achats.requiert`. Le « niveau de la cabane » de game-core (`niveauCabane`) est en fait le niveau du terrain ; l'anneau de cases ne change pas (`FERME_GRILLE`).
- **Anciens joueurs** : rien ne se perd. Ceux qui avaient agrandi leur cabane gardent leurs places et leur terrain, et reçoivent **un module offert par agrandissement déjà fait** (à poser gratuitement, n'importe quelle sorte débloquée ; « Rangé ! Tu pourras le reposer gratuitement. »).

**Ce que dit le simulateur** (`node tools/simulateur/marche.ts 1000 600` ; l'enfant suit `PLAN_MAISON` : chambre, cuisine, salle de jeu, puis surtout des chambres, et pose la pièce suivante dès que niveau, pièces et place le permettent) :

- **1re chambre vers 64 min**, au niveau 3 (25 % : 49 min, 75 % : 79 min). Avec les premiers prix proposés (120, 100, 150), 67 min et environ une pièce de moins à 10 h : on a baissé chambre, cuisine et salle de jeu.
- La 2e pièce au sol attend « Agrandir le terrain » (vers 2 h, au lieu de 79 min sans maison : la 1re chambre passe avant). À 8 h, 5 pièces posées dans 99 % des parties ; l'étage 2 se remplit vers le niveau 8, l'étage 3 vers le niveau 9.
- **Pièces par heure inchangées** (~160 après la 1re heure) : les places en plus ne font pas gagner plus, c'est le passage des villageois qui limite. Récompense toutes les 2,3 min en médiane (90 % sous 4 min), inchangé.
- **Point d'attention** : la maison est une nouvelle dépense, donc les gros achats arrivent plus tard (jardin des copains dans 41 % des parties en 10 h au lieu de 100 % ; terrain de 12 dans 13 % au lieu de 99,6 %) pour un enfant qui construit tout de suite. C'est un choix de l'enfant (rien n'est obligatoire, tout se range et se rembourse). Si Fabio trouve que les terrains et les extensions arrivent trop tard, la première chose à toucher est le prix des chambres.
- **Point d'attention (perf)** : une grande maison pleine de chambres peut monter à environ 66 places ; à vérifier côté scène (cochons d'Inde à l'écran).

**Critères d'acceptation :**

- gameplay : `poserModule` / `retirerModule` et les fonctions du contrat (`modulesMaison`, `empriseSol`, `plafondSol`, `etagesDebloques`, `posesPossibles`, `verifierModule`) lisent tous leurs chiffres dans `maison.ts` ; `capaciteCabane` = actuel + `PLACES_PAR_DORMIR` par chambre (tout étage) ; le confort de la ferme = constructions + `points` de chaque salle de jeu, toujours plafonné à `CONFORT.max` ; refus avec la clé de `TEXTES_MAISON.refus` correspondante. Sol plein : `solPlein` si l'étage 2 est ouvert et qu'il y a une place dessus, sinon `solPleinTerrain` si le terrain peut encore grandir, sinon `solPleinNiveau` avec `{n}` = niveau de l'étage suivant ; `{etage}` et `{n}` remplis partout. Ranger : `messages.range` (`{n}` = prix rendu) ou `messages.rangeOffert`. Le tunnel (`solSeulement`) refuse les étages 2 et 3 (`tunnelEnHaut`) et ne porte rien. La cabane 2 × 2 : `reparerDisposition` relit les vieilles sauvegardes sans rien casser (la cabane rétrécit, des cases se libèrent).
- gameplay (annonce) : au passage des niveaux 6 et 8, Piquou dit aussi `messages.etageOuvert` (`{etage}` = 2 ou 3) après l'annonce du niveau ; à l'arrivée d'un ancien joueur avec des modules offerts, `messages.offerts` (`{n}`) ou `messages.offertUn`.
- interface : tiroir « Construire une pièce » (`TEXTES_MAISON.menu`) avec nom, prix, `pitch`, cadenas `Niveau {n}` ou « Offert » ; boutons Poser, Annuler, Ranger ; boutons d'étage et « Tout voir » ; message `MODULES_MAISON[].pose` après la pose. Le mot « pièce » veut dire à la fois la salle et la monnaie : sur les cartes, écrire le prix avec le nombre (« 100 pièces ») et la salle par son nom.
- artiste-3d : les modules en code d'après `MODULES_MAISON[].visuel` (chambre lilas, cuisine jaune beurre, salle de jeu menthe, tunnel tube lilas), la cabane de base d'après son `visuel` (`OBJETS_DEPLACABLES`), toits plats partout ; les 4 modèles .glb de l'ancienne cabane ne servent plus.

### 9.1 Placement libre sur la grille (décision de Fabio, 12 décembre 2026)

Fabio veut pouvoir mettre les objets où il veut, et la botte de foin prenait trop de place : le « coin repas » fixe est abandonné.

**Règle pour un enfant :** « Appuie longtemps sur un objet, glisse-le sur une case verte, lâche : il reste là. Sur une case prise, il revient à sa place. »

Données : `packages/content/src/placement.ts` (`GRILLE`, `CASES_INTERDITES`, `OBJETS_DEPLACABLES`, `ACCES_FIXES`, `PLACEMENT`, `TEXTES_PLACEMENT`).

| Réglage          | Valeur                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Grille           | 8 × 8 cases d'une unité, case (i, j) de 0 à 7, centre x = i − 3,5, z = j − 3,5 (repère du chemin)                   |
| Cases interdites | cabane et annexe (i 0-2, j 0-2), porte (0,3), chemin et portillon : 18 cases                                        |
| Objets de départ | foin 1×1 en (6,2), gamelle 1×1 en (5,2), biberon 1×1 en (5,0)                                                       |
| Toujours là      | nid 2×2 en (4,3)-(5,4), accès des 4 côtés ; Piquou 1×1 en (2,6) et boîte 1×1 en (7,5), sans accès exigé             |
| Objets achetés   | mangeoire 2×1 (couchée selon x) en (5,2)-(6,2), remplace foin et gamelle ; abreuvoir 1×1 en (5,0), remplace biberon |
| Geste            | appui long de 450 ms pour soulever l'objet ; un toucher court garde son rôle                                        |
| Textes           | « Appui long pour déplacer. » (une fois), « Hop, posé ! … », « Pas de place ici ! … »                               |

**Rotation et « physique » (Fabio, 12 décembre 2026).** Règle pour un enfant : « Touche Tourner pour faire pivoter l'objet. Tu ne peux pas le poser là où il boucherait le passage des cochons. »

| Réglage            | Valeur                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Rotation           | `Rotation` = 0 à 3 quarts de tour horaires vus de dessus ; aux rotations 1 et 3, largeur et profondeur s'échangent              |
| Côtés d'accès (r0) | foin et gamelle : les 4 ; biberon et abreuvoir : `avant` (+j, côté caméra) ; mangeoire : `avant` et `arriere` (ses longs côtés) |
| Tour horaire       | avant → gauche → arrière → droite → avant                                                                                       |
| Points fixes       | le portillon (4, 7 + d) seul ; la case devant la porte de la cabane la suit (voir « La cabane se déplace »)                     |
| Textes             | bouton « Tourner » ; refus « Les cochons ne pourraient plus y accéder ! »                                                       |

Une pose (ou une rotation) est acceptée si l'emprise est dans la grille, sans case interdite ni chevauchement, si l'objet garde au moins une case d'accès libre et atteignable, si tous les autres objets gardent la leur, et si les points fixes restent libres et atteignables. « Atteignable » : remplissage 4 directions depuis le portillon ; murs = cabane et objets posés (nid, Piquou et boîte compris) ; le chemin et le portillon sont interdits à la pose mais on y marche. Le foin part en (6,2) et non plus en (6,1) : sinon la case devant le biberon était enfermée. Avec ces cases de départ, chaque objet a un accès atteignable avant et après chaque achat, et aucun recoin n'est fermé.

**Tout se déplace (décision de Fabio, 12 décembre 2026) :** le nid, Piquou et la boîte aux lettres deviennent des objets déplaçables toujours présents (sans achat) ; une sauvegarde qui ne les connaît pas les reçoit à leur place de départ, écartés si un objet du joueur y est déjà ; on ne déplace pas le nid pendant une sieste (« Chut, le nid est occupé ! »). Leurs places de départ vont dans les fermes de toutes les tailles (la cabane qui grandit ne les recouvre jamais) : le nid au milieu, devant le coin repas, Piquou au coude du chemin ; un objet que la cabane recouvre en grandissant (le nid compris) est relogé au plus près. Les futures cachettes et jouets (J6) rejoindront `OBJETS_DEPLACABLES`. Aucune punition : un objet mal lâché revient simplement à sa place, et on peut le redéplacer autant qu'on veut, gratuitement.

**Les petites plantes se déplacent (Fabio, 19 décembre 2026) :** les fleurs, les buissons ronds et les familles de champignons du décor (`PLANTES`, 14 en tout) sont des objets déplaçables légers, toujours présents. Une plante n'est jamais un mur : elle ne bouche ni un accès ni le chemin (le chemin la contourne s'il le peut), et ne prend jamais l'entrée d'un lieu de jeu. On ne la pose ni sur un objet, ni sur une autre plante, ni devant la porte de la cabane. Un objet posé sur une plante la pousse sur la case libre la plus proche (refusé s'il n'y en a plus aucune). Une plante que le joueur n'a pas déplacée suit son bord quand le terrain grandit. Un module au sol de la maison est un mur comme un objet : posé sur une plante, il la pousse (refusé s'il n'y a plus de place pour elle), et une plante ne se pose jamais sur un module. L'herbe haute et les cailloux restent du décor.

**Les arbres du verger se déplacent, dans un grand pot (Fabio, 19 décembre 2026) :** chacun des 3 arbres du verger est planté dans un grand pot en terre cuite de 2 × 2 cases (`ARBRES_POTS`), un objet déplaçable qui vient avec le verger. À l'achat, les pots se posent en rang au début de la bande du verger (rangées 1 et 2, le passage reste libre), puis le nid du verger à côté. On les pose ensuite n'importe où dans la ferme ; l'arbre garde son étape et ses fruits. Un pot est un mur pour les cochons d'Inde. Un pot resté à sa place suit la bande quand le terrain grandit.

**Les bacs du potager se déplacent (Fabio, 19 décembre 2026) :** chacun des 6 bacs du potager (`PARCELLES`) est un objet déplaçable 1 × 1 qui vient avec le potager. À l'achat, ils se posent en bloc au début de la bande du potager (comme avant), puis le nid du potager. On les pose ensuite n'importe où dans la ferme ; ce qui pousse dans un bac le suit. Un bac est un mur pour les cochons d'Inde. Un bac resté à sa place suit la bande quand la cabane grandit.

**La cabane se déplace (étape B, 12 décembre 2026) :** la cabane est un objet déplaçable comme les autres (appui long, glisser, Tourner, OK ; un toucher court ouvre toujours Nettoyer / Agrandir). Son emprise : `CABANE_PAR_NIVEAU` (2 × 2 depuis la maison en modules, 19 décembre 2026 ; avant : 3 × 3, 4 × 4, 5 × 5, 7 × 6) et sa porte tourne avec elle ; la case devant la porte doit rester libre et reliée au portillon. Le chemin n'est plus du décor : game-core le calcule (`cheminCabane`, le plus court de la porte au portillon) et la scène pose ses pavés. Une cabane à sa place de départ suit le coin du fond à gauche quand le terrain grandit ; une cabane déplacée garde son coin si elle y tient encore, sinon elle va à la pose acceptée la plus proche. Depuis la maison en modules, déplacer la cabane déplace toute la maison (tous ses modules), et un quart de tour fait tourner toute la maison d’un bloc (refus doux si elle ne tient pas).

**Critères d'acceptation :**

- gameplay : ferme v6 avec `disposition` (case du coin aux plus petits i et j), migration v5 → v6 sur les `caseDepart` ; `deplacerObjet` refuse un objet pas encore là, une case hors grille, interdite ou déjà prise ; à l'achat, l'objet acheté prend la place de ce qu'il remplace (sinon la case libre la plus proche).
- artiste-3d : objets posés selon `disposition`, foin nettement plus petit (une case) ; cases libres en vert doux, case refusée en rouge doux pendant le déplacement ; les cochons d'Inde contournent les cases occupées.
- interface : appui long de `PLACEMENT.appuiLongMs`, l'objet suit le doigt de case en case, textes tirés de `TEXTES_PLACEMENT`.
- gameplay (rotation) : `disposition` porte `rotation` (départ `rotationDepart`) ; emprise et côtés d'accès tournent ensemble ; pose et rotation refusées (raison « bloque ») si un objet perd tout accès atteignable ou si un point de `ACCES_FIXES` est occupé ou coupé ; les cases de départ du contenu passent toutes ces règles dans les quatre situations d'achat.
- interface (rotation) : bouton `TEXTES_PLACEMENT.tourner` pendant que l'objet est soulevé ; un refus d'accès affiche `TEXTES_PLACEMENT.bloque` et l'objet revient à sa place.
- artiste-3d (rotation) : l'objet tourne de −rotation × π/2 autour de y ; le bec du biberon, le bol de l'abreuvoir et les longs côtés de la mangeoire font face à `avant` à la rotation 0.

---

### 9.2 Les extensions de la ferme : des bandes sur un côté entier (décision de Fabio, 13 décembre 2026)

Remplace les « zones de terrain » en grille du 12 décembre (PR 93). Une extension est un terrain
ajouté à la ferme sur **toute la longueur d'un côté** : une bande. La ferme reste un rectangle,
avec **une seule clôture** autour de l'ensemble, et on pose ses objets partout dedans (placement
libre, section 9.1). Règle pour un enfant : « Touche un panneau au bord de ta ferme pour
l'agrandir de ce côté. »

- **Les bandes** (`EXTENSIONS`, packages/content/src/extensions.ts) : 4 cases de large
  (`largeur`), une par côté pour l'instant (`parCote`). Quatre côtés : gauche, arrière (le fond),
  droite, avant (vers la caméra et le village). Pourquoi 4 : un nid 2 × 2 y tient avec une case de
  passage tout autour, et la plus grande ferme (14) ne passe qu'à 18 de ce côté, lisible sur un
  téléphone.
- **Le rectangle** : la ferme de la cabane (8 à 14 cases, section 9.1) plus les bandes achetées
  (`rectangleFerme` de game-core). Une bande prend toute la longueur de son côté, coins compris
  (`bandesFerme`). Quand la cabane grandit, les bandes sont repoussées d'un anneau avec le bord.
  Ce qui est fixe sur un bord suit ce bord : le portillon passe au nouveau bord avant si on
  agrandit devant (`portillonDe`), et le chemin de la cabane le suit.
- **Chaque extension a un genre** (`genre`) : `copains`, `potager`, `verger`. Toutes suivent le
  même modèle (décision de Fabio) : une bande pleine longueur, une seule clôture, la route qui suit
  le bord, l'achat au panneau du terrain à vendre (un seul à la fois, sur le premier côté libre,
  dans l'ordre de `EXTENSIONS_ACHETABLES`), et **un nid de plus chacune**. Sur un même côté, les
  règles savent déjà empiler les bandes vers l'extérieur (il suffira d'augmenter `parCote`).
- **Une extension existe dès que son achat est fait** (ACHATS, `ou: 'extension'`) ; son côté est
  dans `ferme.extensions` (facultatif dans la sauvegarde v6, complété par `migrerFerme`, qui relit
  aussi les `zones` de la PR 93 : la zone à gauche devient le côté gauche, etc.). Un côté perdu ou
  abîmé reprend un côté libre : l'extension n'est jamais perdue. L'achat se fait avec le côté
  choisi ; un côté pris ou inconnu est refusé gentiment (`achats.coteRefuse`). Tant qu'il reste un
  côté libre, il n'y a jamais « Plus de place ».
- **Première extension : le jardin des copains** (id d'achat `enclos`, gardé pour les
  sauvegardes). Niveau 5, 200 pièces, **4 places de plus et un 2e nid** : deux duos peuvent faire
  des bébés en même temps. Le 2e nid (`nid2`) est posé au milieu de la bande achetée, puis se
  déplace comme le premier.
- **Deuxième extension : le potager** (id d'achat `potager`, genre `potager`). Niveau 6,
  350 pièces, 4 places de plus et un 3e nid (`nid3`). Voir 9.3.
- **Troisième extension : le verger** (id d'achat `verger`, genre `verger`). Niveau 8, 600 pièces, 4 places de plus et un 4e nid (`nid4`). Voir 9.3.
- **Ordre des terrains à vendre** : jardin des copains (niveau 5), puis potager (6), puis verger
  (7). Trois extensions prennent trois des quatre côtés : `BORNES_POSES_MAX` ne change pas (−7 à
  14, une bande au plus par côté).
- **Plusieurs nids** : un nid de départ, plus un par extension qui en donne
  (`effet.nidsEnPlus`). Chaque nid se prépare (mini-défi), accueille son duo (jamais de la même
  famille), fait naître et a sa propre barre de sieste. Un cochon d'Inde n'est jamais dans deux
  nids ; le 2e nid choisit son duo parmi ceux qui ne dorment pas déjà au premier.
- **Abandonné** : « deux copains au pré » (bouton « Pré » / « Revenir » du menu du cochon d'Inde,
  priorité au nid) et le déplacement d'une zone. Une vieille sauvegarde avec ces données se relit
  toujours (le champ est ignoré).
- À venir (game-designer) : parc de jeux, avec son genre, son prix et son niveau.

### 9.3 Le potager et le verger (15 décembre 2026)

Règles pour un enfant : « Touche une parcelle du potager pour planter une graine. Quand c'est
prêt, touche-la pour récolter. Plante un arbre dans le verger : il grandit pendant une journée,
puis il donne des fruits. Donne tes récoltes à tes cochons d'Inde : ils adorent ! »

Données : `packages/content/src/cultures.ts`. Règles : `packages/game-core/src/cultures.ts`.

- **Cases réservées** : chaque extension cultivée a des emplacements fixes dans sa bande, en
  coordonnées de bande (`travers` 0 = rangée collée à la ferme, 3 = rangée contre la clôture ;
  `long` 0 = première case du côté de la ferme de la cabane). Ils restent sur les rangées 1 et 2 :
  les rangées 0 et 3 sont un passage, aucun recoin n'est jamais fermé. Ce sont des murs du décor
  (on n'y pose rien, on n'y passe pas) ; `casesCultures` de game-core donne leurs cases.
  - **Potager** : 6 parcelles 1 × 1 en bloc 2 × 3 au début de la bande (`long` 0 à 2). Le nid du
    potager (2 × 2) se pose au milieu de la partie de la bande en face de la ferme, à côté.
  - **Verger** : 3 arbres (1 × 1 au sol) en quinconce au début de la bande ; le nid au milieu.
- **Légumes** (graine payée en plantant depuis le 19 décembre 2026, voir 9.4 ; une récolte = 3
  légumes dans un petit pot, 4 dans une parcelle) :

  | Légume    | Pousse | Graine | Rassasie | Bonheur |
  | --------- | ------ | ------ | -------- | ------- |
  | Carotte   | 30 min | 2      | 20       | 12      |
  | Salade    | 1 h    | 3      | 20       | 16      |
  | Pissenlit | 2 h    | 5      | 20       | 20      |

  Ils rassasient comme les légumes du marché (20) et rendent plus heureux (6 pour ceux du
  marché), moins que le champignon exotique (40). Plus il pousse longtemps, plus il fait plaisir.
  Étapes visibles : graine (0), pousse (25 %), à moitié (50 %), prêt (100 %).

- **Arbres** (50 pièces le jeune arbre, une fois ; les fruits restent gratuits) : pommier → pommes, poirier → poires, cerisier → cerises. Un arbre grandit
  en 24 h : jeune pousse, jeune arbre (12 h), arbre adulte (24 h). Ensuite, un fruit toutes les
  4 h, 3 au plus qui attendent sur l'arbre. Cueillir prend tous les fruits (autant que le panier
  en prend) ; le temps déjà commencé pour le fruit suivant est gardé. Un fruit est une friandise :
  rassasie 10, bonheur 30.
- **Garde-manger** (remplace le panier le 19 décembre 2026, voir 9.4) : toutes les récoltes y
  vont. Plein : la récolte attend sur son pot, sa parcelle ou son arbre, sans rien perdre.
- **Donner une récolte** à un cochon d'Inde (`donnerRecolte`) : comme un repas, refusé gentiment
  s'il n'a plus faim (seuil de satiété) ; compte pour la quête « nourrir ».
- **XP** : planter (graine ou arbre) +1, chaque légume récolté ou fruit cueilli +2.
- **Le temps** : tout est calculé à partir de l'heure de plantation et de l'heure passée en
  paramètre (game-core reste pur). Les plantes poussent en temps réel, même hors jeu et **au-delà
  du plafond des soins** (`SOINS.plafondHeures`) : c'est plus gentil, et rien ne pourrit jamais.
- **Sauvegarde** : reste en v6. Champs facultatifs `potager`, `verger`, `recoltes`, réparés à la
  lecture (`reparerCultures`) : une case par emplacement si l'extension est achetée, une case
  abîmée redevient vide, une heure dans le futur revient à `majLe`, le panier reste entre 0 et 20.

### 9.4 Plantations payantes et garde-manger (règle de Fabio, 19 décembre 2026)

Règles pour un enfant : « Tu ne peux donner à un cochon d'Inde que ce qui est dans ton
garde-manger. Pour le remplir, plante des graines dans tes petits pots (quelques pièces), cueille
des fruits, ou achète un sac de granulés. Le foin, lui, est gratuit et à volonté. »

Données : `GARDE_MANGER`, `SORTES_STOCK`, `CULTURES`, `LEGUMES[].prixGraine`, `ARBRES[].prix`
(cultures.ts) ; `POTS`, `POTS_OFFERTS`, objets `pot1`..`pot6` et `gardeManger` (placement.ts) ;
`POTS_ACHETABLES`, `AGRANDISSEMENTS_GARDE_MANGER`, `ENVIES` (marche.ts) ; drapeaux `comptee` et
`retireeDuMenu` de `NOURRITURES` (index.ts).

- **Graines** : carotte 2, salade 3, pissenlit 5 pièces, payées en plantant (pas de sachet).
  **Jeune arbre** : 50 pièces, une fois ; ses fruits sont gratuits (règles du verger inchangées).
- **Récolte** : 3 légumes dans un petit pot, 4 dans une parcelle du potager ; 1 par fruit cueilli.
- **Petits pots** : objets déplaçables 1 × 1, une plante à la fois, mêmes graines et mêmes temps
  que le potager. `pot1` et `pot2` offerts, posés juste devant le garde-manger ; `pot3` à `pot6` : 20 pièces chacun, niveau 1, un par un (« + » → Construire).
- **Garde-manger** : buffet déplaçable 2 × 1 (un cochon fait environ 1,6 × 0,9 case : ses étagères
  restent lisibles), là dès le départ au milieu de la ferme, à gauche du nid, loin des côtés de la cabane. Il range
  granulés, carotte, salade, pissenlit, pomme, poire, cerise. **40 places au total**, toutes
  sortes confondues ; « Grand garde-manger » 80 places (100 pièces, niveau 3), « Énorme
  garde-manger » 120 places (250 pièces, niveau 6, après le grand), achetés depuis sa carte.
  Les champignons exotiques gardent leur stock à recharge, affichés sur la carte, hors places.
- **Granulés** : sac de 10 pour 5 pièces, depuis la carte du garde-manger, autant qu'on veut s'il
  y a la place pour tout le sac.
- **Nourrir** : le foin est gratuit ; granulés, légumes et fruits retirent 1 du stock. À 0, le
  bouton est grisé et dit où en trouver (« Plus de carotte ! Plante-en dans un pot. »). Le menu
  n'a plus « Légumes » (identifiant gardé pour les sauvegardes et le carnet).
- **Envies** : foin, granulés, carotte, salade, pissenlit ; plus pomme, poire, cerise si le verger
  est acheté. Tirées au hasard, même poids. Durée 90 s si l'aliment est en stock quand l'envie
  naît, sinon 5 min ; elle s'efface sans rien enlever.
- **Départ** : 5 granulés, 3 carottes, 2 pots. **Joueurs existants** : on garde tout, on ajoute
  5 granulés et 3 carottes (sans dépasser la capacité ; rien n'est retiré au-dessus de 40), pot1,
  pot2 et le garde-manger sur des cases libres.

#### Ce que dit le simulateur (`node tools/simulateur/marche.ts 1000 600`)

L'enfant supposé passe voir ses pots toutes les 10 min, replante le légume dont il a le moins,
achète un sac sous 3 granulés et les pots 3 à 6 dès l'abreuvoir, donne 6 friandises par heure.

- Dépenses : graines ~14 pièces la 1re heure, ~28 la 2e (6 pots à remplir), puis 7 à 21 par heure
  (~10 % des ~155 pièces gagnées par heure) ; granulés 2 à 5 pièces par heure. Pots 3 à 6 achetés
  entre 34 et 52 min.
- Envies : 87 % naissent avec l'aliment en stock ; 70 % satisfaites (80 % quand tout était
  gratuit). ~128 légumes récoltés en 10 h ; stock médian 20 à 30 : le grand garde-manger est
  acheté dans 71 % des parties (vers 5 h 40), l'énorme reste un objectif lointain.
- Niveaux (médianes) : N3 49 min (39 avant : le début manque de légumes), N5 125 (inchangé),
  N8 342 (357 avant), N10 550 (579 avant) : l'XP des récoltes (12 %) compense les envies ratées.
  Sans jamais jardiner : N5 169 min, N9 hors de portée en 10 h.
- Ce qui coûte : pots et graines retardent les gros achats d'environ 1 h (terrain 184 min au lieu
  de 124, cachette 205 au lieu de 139).
- Récompense toutes les 1,5 min en médiane (récoltes comprises), 90 % des écarts sous 4,8 min.

#### Critères d'acceptation

- Planter (pot ou parcelle) retire le prix de la graine ; pas assez de pièces : refus gentil
  (`potager.pasAssez`), rien ne change. Planter un arbre retire 50 pièces (`verger.pasAssez`).
- Récolter un pot ajoute 3, une parcelle 4 ; si ça ne tient pas en entier, refus `panier.plein`
  et la plante reste prête. Cueillir prend autant de fruits que la place le permet.
- Une nouvelle partie a 5 granulés, 3 carottes, `pot1`, `pot2` et le garde-manger.
- Donner une nourriture `comptee` ou une récolte à 0 : aucun effet, message `panier.vide`,
  `panier.videFruit` ou `panier.videGranules`. Le foin ne baisse jamais aucun stock.
- Le sac de granulés : +10, −5 pièces ; refusé sans rien payer si pas assez de pièces ou pas 10
  places libres.
- Une envie dure 90 s si sa sorte est en stock à sa naissance (le foin l'est toujours), sinon
  5 min ; les fruits n'apparaissent qu'avec le verger.
- Une vieille sauvegarde garde tout son stock (même au-dessus de 40) et reçoit le cadeau sans
  dépasser la capacité, une seule fois.

### 9.4 bis Améliorations par niveau (images choisies par Fabio, 28 décembre 2026)

Le garde-manger, l'abreuvoir et la mangeoire ont cinq allures chacun. On touche l'objet : sa carte
montre son allure, cinq pastilles et l'amélioration suivante, achetée d'un toucher. Les chiffres
vivent dans `packages/content/src/marche.ts`, les règles dans `game-core/src/ameliorations.ts`.

| Allure | Garde-manger                                  | Abreuvoir                              | Mangeoire                           |
| ------ | --------------------------------------------- | -------------------------------------- | ----------------------------------- |
| 1      | 40 places                                     | eau à la main                          | foin à la main                      |
| 2      | 80 places (N3, 100)                           | eau à volonté (N2, 60)                 | foin à volonté (N1, 60)             |
| 3      | 120 places (N6, 250)                          | légumes 10 % plus rapides (N9, 400)    | bébés grands en 15 min (N11, 400)   |
| 4      | 200 places, 10 granulés par jour (N13, 800)   | légumes 20 % plus rapides (N18, 1 200) | bébés grands en 12 min (N19, 1 200) |
| 5      | 300 places, 20 granulés par jour (N25, 2 500) | légumes 30 % plus rapides (N28, 3 000) | bébés grands en 10 min (N30, 3 000) |

- Le bonus se fixe à la plantation ou à la naissance, et ne vaut que si l'objet est dans la ferme.
- Les granulés offerts : le premier sac du jour (minuit, heure de Zurich) dans la carte du
  garde-manger. Un jour manqué ne perd rien d'autre.
- Vendre l'abreuvoir ou la mangeoire rend la moitié de tout ce qui a été payé, améliorations comprises.
- Simulateur (12 parties de 120 h) : chaque amélioration est achetée vers son niveau ; niveau 30 vers
  4 655 min (4 791 avant) ; il reste environ 14 000 pièces au lieu de 25 500.

## 10. Niveaux, quêtes et mini-jeux

### 10.1 Niveaux du joueur (infinis)

- Le joueur gagne de l'**XP** en faisant naître, nourrissant, vendant, réussissant des quêtes.
- Chaque niveau débloque quelque chose : un objet, un type de nourriture, un bâtiment, un monde.
- **Niveaux infinis** : après le contenu prévu (ex. niveau 50), les niveaux continuent avec des récompenses générées (pièces, objets cosmétiques, chances de rareté) et une difficulté croissante des demandes villageois.

**Niveaux 11 à 50, puis sans fin (25 décembre 2026, demande de Fabio)** — données : `NIVEAUX`, `NIVEAUX_SUIVANTS`, `MARCHE_EXIGEANT` (`packages/content/src/marche.ts`) ; règles : `packages/game-core/src/niveaux.ts` (`infosNiveau`, `renommeeDe`).

Pour un enfant : « Tu gagnes toujours des niveaux. À chaque niveau, Piquou te fait un cadeau, et plus ta ferme est connue, mieux les villageois paient. »

- **XP** : N11 2350, N12 2850, N13 3400, N14 4000, N15 4650, N16 5350, puis 700 par niveau, sans fin (N20 8150, N30 15 150, N50 29 150).
- **Cadeaux** : des pièces à chaque niveau (250 au N11, 700 au N49, 1500 au N50) et souvent 2 à 5 champignons exotiques, qui peuvent dépasser le stock maximal.
- **Renommée** : +5 % sur tout ce que paient les villageois au N15, puis +5 % tous les 5 niveaux (40 % au N50). Affichée sur la carte « Confier ».
- **Mondes** : Volcan au N12, Jungle au N14, Espace au N16 ; chaque monde ajoute son `monde` à sa ligne quand il est jouable.
- **Après le N50** : 700 XP par niveau et un cadeau surprise (gros cadeau tous les 10 niveaux). Dès le N51, commandes plus exigeantes (bébé 30, race 35, très content 20, rareté 15, et du **rare** au moins) mais payées double au lieu de +50 %. Hors commande, le prix ne change pas : jamais de punition. Borne technique : niveau 999.
- **Simulateur** (24 parties de 170 h, sans quêtes du jour, monde Neige ni autres mondes) : N10 9 h, N12 13 h 30, N16 25 h, N20 41 h, N30 80 h, N40 120 h, N50 160 h ; environ 200 XP par heure, donc à peu près 4 h de jeu par niveau après le N16. Les quêtes du jour (50 XP) retirent environ 15 min par jour.
- **Grands objets** (25 décembre 2026, choisis par Fabio sur les rendus OBJET-17, 20 et 23) : un but pour les pièces après le N16. Achetés dans « + » → Construire, déplaçables, revendables et rangeables comme les autres. Taille pensée pour un cochon d'Inde (1,6 case de long) : plus grands que sur les rendus quand il faut y entrer.

| Objet                         | Niveau | Prix | Cases | À quoi il sert                                                                                                 |
| ----------------------------- | ------ | ---- | ----- | -------------------------------------------------------------------------------------------------------------- |
| Fontaine carotte (`fontaine`) | 17     | 1000 | 3 × 3 | Un cochon d'Inde s'y baigne, un autre boit au bord ; +14 confort (le total reste sous `CONFORT.max`)           |
| Grande roue (`grandeRoue`)    | 20     | 1500 | 3 × 2 | Un cochon d'Inde court dedans, elle tourne ; +14 confort (même maximum)                                        |
| Serre à champignons (`serre`) | 23     | 2000 | 2 × 2 | Un champignon exotique toutes les 3 h, jeu fermé compris, 3 au plus (`SERRE`). Un toucher les cueille au stock |

La serre ne punit jamais : les champignons prêts attendent, dépassent le stock maximal quand on les cueille, et rejoignent le stock si on range ou vend la serre. Règles : `packages/game-core/src/serre.ts`.

- **À faire** : l'enfant simulé avait environ 50 000 pièces à la fin ; ces trois objets en prennent 4500. Il reste à créer ceux des niveaux 26 à 50 (lanternes, étal, toboggan, petit train, cabane dans l'arbre, statue dorée).

### 10.2 Quêtes par niveau

Chaque niveau propose quelques quêtes :

- « Fais naître 3 bébés »
- « Vends un cochon d'Inde peu commun »
- « Atteins 80 % de satisfaction dans un enclos »
- « Découvre un nouveau secret du carnet »
- Quêtes du jour / de la semaine pour revenir régulièrement.

**Cadeau du jour (25 décembre 2026)** : un paquet par jour sur la page des jeux, qui donne quelque chose dans chaque jeu et grossit sur sept ouvertures. À la ferme : 20 à 100 pièces, plus un champignon exotique au septième (en moyenne 45 pièces par jour, moins que les quêtes du jour). Manquer un jour ne fait rien perdre. Données : `packages/content/src/cadeauJour.ts`, décision 0007.

**Quêtes du jour (en jeu depuis le 15 décembre 2026)** — données : `packages/content/src/quetesDuJour.ts`, règles : `packages/game-core/src/quetesDuJour.ts`.

- Elles arrivent quand les 5 quêtes « premiers pas » sont faites (jamais deux listes de quêtes pour un nouveau joueur).
- Chaque jour à minuit (heure de Zurich, la même pour le jeu et le serveur), Piquou tire **3 quêtes différentes** avec la graine de la ferme : sers 5 repas (seulement sans mangeoire), 3 câlins, ménage de la cabane, nid douillet préparé (mini-défi réussi), accueillir un bébé, confier 2 cochons d'Inde, réaliser 2 envies. 15 à 30 pièces chacune et 10 XP.
- On les lit sur la carte de Piquou (badge étoile quand une est finie) ; « Ma récompense ! » sur la ligne de la quête. Les 3 prises : bonus de 30 pièces, 20 XP et un champignon exotique.
- Jamais de punition : une quête pas finie disparaît à minuit, trois nouvelles arrivent.

**Niveaux 8 à 10 (15 décembre 2026)** : chaque marche un peu plus haute (+300, +350, +400 XP). Les niveaux sans nouvel achat donnent un cadeau de Piquou en pièces (100, 150, 200), donné une seule fois même pendant l'absence (`cadeauxNiveau` dans la sauvegarde) ; le niveau 10 ouvre le chemin du monde Neige (le voyage arrive avec le fil du monde Neige). Le potager et le verger (fil des extensions) pourront prendre le niveau 8 ou 9 comme achat vedette (`NIVEAUX[].debloque`).

### 10.3 Mini-jeux

En plus des mini-défis d'action (section 6.3), des mini-jeux un peu plus longs :

- ⭐ **Course de cochons d'Inde** dans un parcours de tunnels (prioritaire, choix du fils de Fabio). Course corsée (demande de Fabio, 25 décembre 2026) : heurter une botte de foin, même en plein saut, fait faire la culbute (élan perdu, 1,5 s presque à l'arrêt) ; certaines rangées barrent les trois couloirs ; tout accélère de 20 % jusqu'à l'arrivée. Réglages : `COURSE` dans `packages/content/src/course.ts`
- ⭐ **Cache-cache** dans la paille (prioritaire, choix du fils de Fabio)
- **Cueillette** au potager contre la montre

#### Cache-cache avec Chocolat (direction A, « dans ta ferme »)

Données : `packages/content/src/cacheCache.ts` (`CACHE_CACHE`, `OBJETS_CACHETTES`, `TEXTES_CACHE_CACHE`, `VISUEL_BOTTE_CACHE_CACHE`).

**Règle pour un enfant :** « Chocolat file se cacher dans ta ferme. Touche les cachettes pour la trouver avant la fin du temps. Coincé ? Une carotte te donne un indice. » Raté : Chocolat sort toute seule en rigolant, rien n'est perdu, on rejoue.

| Réglage            | Valeur                                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Déblocage          | niveau 2 (~10 min de jeu), bouton « Jouer » dans le menu de Chocolat                                                                           |
| Démo / recherche   | 5 s (compte à rebours 3-2-1 compris) / 40 s                                                                                                    |
| Première partie    | carte de règles avant (`NOUVEAUTES` `cacheCache`), doigt 2 s sur une cachette, carotte qui clignote à 15 s (« Touche une carotte : indice ! ») |
| Carottes (indices) | 3 par partie ; la bonne cachette tremble fort 2 s et montre un bout de Chocolat                                                                |
| Indices auto       | à 12, 20, 27, 32, 36 et 39 s (écarts 8, 7, 5, 4, 3 s : de plus en plus souvent), frémissement + « Couic ! » 1 s                                |
| Cachettes          | 6 à 8 (graine) : cabane, cachette, hutte de foin, tunnel, aire de jeu, sol tout doux, jouets ; complétées par des bottes de paille d'un jour   |
| Récompense         | 15 pièces par partie gagnée (= un commun confié pour une commande), 3 parties récompensées par jour (minuit à Zurich), puis pour le plaisir    |
| XP                 | aucune : la courbe des niveaux et les plafonds du classement ne bougent pas                                                                    |

Jamais le nid, Piquou, la boîte aux lettres ni les coins repas comme cachettes. Botte de paille : ronde et dodue, feutre jaune paille à brins cousus, ficelle corail en croix ; elle n'entre jamais dans l'état de la ferme.

**Simulateur** (`node tools/simulateur/marche.ts`, 3 000 parties de 3 h ; une partie toutes les 15 min dès le niveau 2, gagnée 85 % du temps) : +45 pièces dans la 1re heure (239 au lieu de 197), mangeoire 9 min au lieu de 11, abreuvoir 19 au lieu de 22,5, cabane +4 vers 79 min au lieu de 95 ; rien ne change ensuite. Pour un enfant qui joue 30 min par jour, c'est un vrai coup de pouce (environ un tiers des pièces du jour) sans remplacer les villageois.

**Critères d'acceptation :** voir le contrat du fil « cache-cache » ; game-core lit `CACHE_CACHE` (aucun chiffre en dur), une partie ratée ne change rien à la ferme, la 4e partie gagnée du jour affiche `fin.gagneSansPieces` et ne donne rien, les cachettes viennent de `OBJETS_CACHETTES` présents à la ferme.

- **Concours de beauté** : présenter son plus beau cochon d'Inde aux juges
- Récompenses : étoiles, objets, XP.

---

## 11. Les mondes

Le fils de Fabio a imaginé **4 mondes**, chacun avec son héros. La Prairie (où se trouve la cabane du début) sert de point de départ.

> **Version 1 (jalon J7)** : une seule ferme, celle de la Prairie. On **visite** le premier monde, la Neige (le Mont Givre, section 11.4), et on ramène ses nouveaux copains à la ferme. Les fermes dans chaque monde (11.1) restent une idée pour plus tard.

| Monde                      | Ambiance                           | Héros et pouvoir     | Autres types                                            |
| -------------------------- | ---------------------------------- | -------------------- | ------------------------------------------------------- |
| 🌿 **La Prairie** (départ) | Jardin, herbe, potager             | (pas de héros)       | Les vraies races : Américain, Abyssin, Teddy, Péruvien… |
| ❄️ **Neige**               | Glace, igloos, sapins enneigés     | **Poupi**, glace     | Givre                                                   |
| 🌋 **Volcan**              | Lave, roches chaudes               | **Mimou**, feu       | Braise                                                  |
| 🚀 **Espace**              | Planètes, étoiles, fusées          | **Popcorn**, voler   | Comète                                                  |
| 🌴 **Jungle**              | Lianes, grandes feuilles, cascades | **Chocolat**, nature | Liane                                                   |

Idées pour plus tard : Plage, Montagnes, Monde Bonbon.

### 11.1 Plusieurs fermes, plusieurs mondes (idée de Fabio, plus tard : pas en V1)

- Chaque monde a ses **cochons d'Inde spécifiques** : certains types ne naissent que là-bas.
- Le joueur peut **créer une ferme dans chaque monde** qu'il a débloqué (ferme Prairie, ferme Neige, ferme Volcan, ferme Espace, ferme Jungle).
- On peut **transférer / échanger des cochons d'Inde entre ses fermes**, donc entre mondes. C'est ce qui permet les croisements entre types de mondes différents (ex. Givre de la Neige × Braise du Volcan).
- Idée de règle : un cochon d'Inde hors de son monde est un peu moins heureux, sauf si l'enclos est adapté (lampe chauffante, coin de neige…). Ça donne une raison d'améliorer chaque ferme.
- Le carnet indique de quel monde vient chaque type.

### 11.2 La carte du monde (idée de Fabio)

- On voyage entre les mondes sur une **grande carte illustrée** (vue de dessus, même style « jouet en feutrine »), avec des **chemins** qui relient des **étapes**.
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
- Méthode bonus : les **champignons exotiques**, plus rapides mais rares. En J7, c'est un champignon offert (Offrir), qui vaut 3 flocons d'un coup : on ne tend pas de piège.
- Certains types **ne s'obtiennent que par capture** (pas par croisement), ce qui pousse à explorer ; d'autres seulement par croisement : les deux façons se complètent.
- Préparer son voyage : emporter la bonne nourriture / le bon équipement selon le monde (bottes de neige, chapeau de soleil…).
- Les cochons d'Inde adoptés rejoignent la ferme (en V1, la seule ferme, celle de la Prairie ; plus tard, la ferme de ce monde) et peuvent ensuite être transférés ailleurs ou mis sur la marketplace.
- Idée : des **événements rares** (pleine lune, arc-en-ciel) où un cochon d'Inde légendaire sauvage apparaît pour un temps limité.

### 11.4 Le Mont Givre : le chemin de la Neige (jalon J7)

**La règle pour un enfant :** « Au niveau 10, la porte de glace de ta ferme s'ouvre. Pars au Mont Givre : des Givre sauvages s'y promènent. Touche-en un : il file dans la forêt ! Trouve la piste fraîche, approche-toi de sapin en sapin sans être vu, puis offre-lui à manger au bon moment. Quand ses 5 flocons de confiance sont remplis, le Givre vient vivre à ta ferme. Après 2 Givre, la grotte de glace s'ouvre : Poupi t'y attend pour une glissade. Bats-le, et il te suit ! »

Tous les chiffres et textes vivent dans `packages/content/src/aventureNeige.ts` (`AVENTURE_NEIGE`, `GLISSADE`, `TEXTES_AVENTURE`) et `packages/content/src/neige.ts` : `NEIGE`, `HUMEURS`, `GESTES`, `HUMEURS_GIVRE`, `NOMS_GIVRE`, `DECOR_NEIGE`, `TEXTES_NEIGE`. Rendus de référence : `NEIGE-A-porte-de-glace`, `NEIGE-B1-ile-de-la-neige`, `NEIGE-B2-chemin-sur-la-carte`, `NEIGE-C-apprivoiser`, `NEIGE-D-poupi-retrouve`, et pour l'aventure `AVENTURE-1-pistes`, `AVENTURE-2A-de-sapin-en-sapin`, `AVENTURE-3-bon-moment`, `AVENTURE-4-glissade-poupi`.

**Le voyage.** La **porte de glace** est sur la ferme dès le début, avec une pancarte « Niveau 10 » et un cadenas (rendu A). La toucher avant : « La porte de glace s'ouvre au niveau 10. Encore un effort ! ». Au niveau 10 (`NEIGE.niveauDeblocage`), Piquou l'annonce et la porte propose **« Partir »**. Sur l'île, le chemin du retour propose **« Rentrer »**. Pas de deuxième ferme : l'île du **Mont Givre** (nom du rendu B2) se visite, sans besoins à soigner, sans limite de temps. Le niveau 10 est ajouté par le fil des niveaux 8 à 10 (`NIVEAUX`) ; `neige.ts` ne dépend pas de son existence.

**Les Givre sauvages** : 4 sur l'île (`givreSurIle`) ; un Givre adopté est aussitôt remplacé par un nouveau, de caractère tiré avec la graine. Chaque Givre a un **caractère** (`HUMEURS`), qui change un peu son défi.

**L'aventure** (décision de Fabio, 25 décembre 2026 : apprivoiser avec Parler, Offrir et Attendre était ennuyeux ; ces boutons ont disparu). Trois étapes, en plein écran, avec Popcorn :

1. **Les pistes.** Trois pistes dans la neige, une seule est fraîche. Les fausses : une **vieille** (pas à moitié effacés), une **coupée** (elle s'arrête à un tas de neige) et, à partir du 3e Givre, un **retour** (pas nets, mais doigts tournés vers toi). Se tromper : un mot drôle, et trois nouvelles pistes. 1 embranchement pour le premier Givre, puis 2, puis 3. Au tout début, la bonne piste scintille et une touffe de poils bleus aide.
2. **De sapin en sapin** (version A choisie par Fabio). On voit la clairière d'en haut et ce que regarde le Givre (un éventail jaune). Toucher une cachette voisine : Popcorn y court. Dans l'éventail entre deux cachettes : repéré, le Givre file. Il se redresse et son regard pâlit juste avant qu'il tourne la tête.
3. **Le bon moment.** Une boule de neige roule autour du Givre ; « Offrir » quand elle est dans le vert donne **1 flocon**, compté par game-core (`momentNeige`). Chaque réussite accélère la boule et rétrécit le vert. À la 3e erreur, il file.

Quand il file, **ses flocons restent** : une seule piste à retrouver, puis on reprend. Rater ne coûte que du temps. Le **champignon exotique** (s'il y en a en stock) vaut toujours 3 flocons d'un coup, sans viser. On peut quitter à tout moment, la confiance est gardée.

| Caractère | Son défi                                                           |
| --------- | ------------------------------------------------------------------ |
| Timide    | Il voit plus large (éventail × 1,2)                                |
| Curieux   | Il tourne la tête plus souvent (pauses × 0,8)                      |
| Gourmand  | Éventail un peu plus étroit (× 0,9), mais vert plus petit (× 0,88) |

**La difficulté** monte avec chaque Givre adopté, jusqu'au 6e (`niveauMax`) : regard plus long et plus large, tête plus rapide, boule plus vite, vert plus étroit. Vérifié par des robots (`apps/web/src/minigames/aventure/logique.test.ts`) :

| Givre déjà adoptés | Foncer sans regarder | Regarder avant de courir | 5 flocons, doigt à ± 0,15 s | à ± 0,2 s |
| ------------------ | -------------------- | ------------------------ | --------------------------- | --------- |
| 0                  | 39 %                 | 100 % (environ 5 s)      | 100 %                       | 94 %      |
| 3                  | 33 %                 | 100 %                    | 86 %                        | 56 %      |
| 6                  | 17 %                 | 100 %                    | 33 %                        | 8 %       |

(Chances de réussir **en une seule rencontre** : les flocons restent, donc on finit toujours par y arriver.)

**L'adoption.** Jauge pleine : si la ferme a une place (`capaciteCabane`) et qu'il reste une adoption, le Givre vient (« Le Givre te fait confiance ! Il s'appelle Glaçon. »). Sinon il **attend sur l'île**, jauge pleine, aussi longtemps qu'il faut : « Plus de place à la ferme ! Ce Givre t'attend ici, promis. » ou « Les Givre voyagent doucement. Celui-ci viendra dans 5 h. ». On peut toujours faire des gestes, même sans adoption disponible.

- **Adoptions** : un stock comme les champignons, **2 au départ, 2 au plus, +1 toutes les 12 h** (`adoptions`). Soit 2 Givre par jour au plus : la rareté épique reste précieuse.
- Un **Givre adopté** est adulte (sans parents, comme Popcorn et Chocolat), mâle ou femelle (50 %), robe tirée parmi celles du Givre, nom d'hiver tiré dans `NOMS_GIVRE` (renommable), besoins de départ ; sa fiche dit « Adopté au Mont Givre ». Il va au nid comme les autres, peut être confié à un villageois (120 pièces, prix épique) ou partir au Pérou ; il ne s'offre pas aux copains (les cadeaux sont des bébés nés à la ferme).
- **Récompense** : **+25 XP** par Givre (`recompenses.givre`), la page du carnet la première fois.

**Poupi**, héros de la Neige, se cache dans la **grotte de glace**. Tant que moins de 2 Givre ont été adoptés (au total, `poupi.givreAvant`), un mur de glace la ferme (« On entend grignoter du foin… », puis « Adopte encore 1 Givre : ils connaissent le chemin de la grotte. »). Au 2e Givre, le mur fond. Le toucher lance **la glissade** : une course sur la glace à trois couloirs (moteur de « La course », `GLISSADE`), Popcorn contre Poupi tout seul. Tas de neige à sauter, glaçons à contourner (on ne les saute pas), foin et tremplins qui donnent de l'élan. Battu, sa jauge se remplit et il vient (`glissadePoupi`) ; perdu, rien ne change, on rejoue autant qu'on veut. Un robot parfait gagne environ 9 fois sur 10, un robot distrait 7 sur 10, et sans bouger on perd toujours. Il n'utilise pas le stock d'adoptions. Retrouvé : carte « **Poupi te fait confiance !** », il rejoint la ferme (jamais confié à un villageois, `MARCHE.jamaisConfies`), puis son **pouvoir de glace** gèle la mare en toboggan où glissent les Givre (rendu D). Ferme pleine : il attend dans la grotte, jauge pleine. **Une seule fois par partie**. Récompense : **+100 XP et 100 pièces**.

**Le carnet.** Givre et Poupi ont `source: 'monde'` : ils **ne naissent jamais** à la ferme (la règle `naissable` de game-core exige `source: 'naissance'`). Un Givre et un cochon d'Inde de la ferme donnent des **hybrides** (6.6) ou la race de l'autre parent ; deux parents Givre donnent un type commun ; Poupi compte comme un Givre au nid. Les pages de la Neige ne s'obtiennent que par adoption, ce qui pousse à voyager (11.3). Tant que la porte est fermée, leur cadenas dit « Monde Neige, niveau 10 » ; porte ouverte, ce sont des pages « ??? » avec leur indice (« Des Givre sauvages se promènent au Mont Givre. »). `obtenable` passe à `true` pour `givre` et `poupi` dans la PR qui branche l'adoption dans le jeu (pas avant : le carnet afficherait des pages impossibles).

**L'équilibre** :

- Ensuite **2 Givre par jour** (2 visites par jour : 14 en 7 jours). Confiés aux villageois, ~240 pièces par jour au prix de base (jusqu'à 216 pièces l'un avec commande et très content), soit moins de 2 h de jeu à la ferme (~130 à 160 pièces par heure, 8.1) : une belle récompense quotidienne, pas une mine d'or.
- Le plafond d'XP du classement (`AMIS.plafonds.xpParHeure`, 1 000) reste au-dessus de la borne théorique d'une heure plus tout ce que le Mont Givre donne d'un coup (vérifié par `neige.test.ts`).

**Règles de code (game-core)** :

- État de la sauvegarde : pour chaque Givre de l'île (4) son caractère, sa confiance, son geste précédent ; le stock d'adoptions et l'heure de la prochaine recharge ; le nombre de Givre adoptés au total ; Poupi (caché, confiance, geste précédent, retrouvé). Migration : vieille sauvegarde = île neuve, stock plein, Poupi caché.
- `momentNeige` (un flocon de plus) et `glissadePoupi` (Poupi battu). `gesteNeige` reste dans game-core : l'écran ne s'en sert plus que pour le champignon.
- Recharge des adoptions comme `CHAMPIGNONS` (temps réel, hors-jeu compris, horloge qui recule ignorée).
- Nouvelles sources d'XP pour l'adoption (25) et pour Poupi (100) : `SourceXp` (`marche.ts`) sera complété par game-designer quand le fil des niveaux 8 à 10 sera mergé, pour éviter un conflit ; en attendant, lire `NEIGE.recompenses`.

**Critères d'acceptation (gameplay, interface, artiste-3d)** :

- Sous le niveau 10, la porte de glace n'a pas de « Partir » ; la toucher affiche `porte.verrouillee` avec 10 ; au niveau 10, Piquou dit `porte.ouverte` et la porte propose « Partir » ; sur l'île, « Rentrer » ramène à la ferme.
- L'île montre 4 Givre sauvages ; en toucher un ouvre l'aventure : trois pistes, dont une seule fraîche, puis l'approche, puis le bon moment avec sa jauge de 5 flocons.
- Fausse piste, repéré, ou 3 erreurs : un message court, puis de nouvelles pistes ; aucun flocon, objet ni cochon d'Inde perdu.
- Offrir dans le vert donne exactement un flocon ; le champignon donne +3 et en consomme un ; sans stock, son bouton n'est pas là.
- Tout se joue aussi au clavier ; en mouvements réduits, pas de voile ni de sauts.
- Quitter garde la confiance ; elle ne baisse jamais avec le temps (fermer le jeu 8 h ne change rien).
- Jauge pleine + place + adoption disponible : le Givre rejoint la ferme (adulte, sans parents, nom de `NOMS_GIVRE`, fiche « Adopté au Mont Givre »), +25 XP, le stock baisse d'un, un nouveau Givre apparaît sur l'île. Ferme pleine ou stock vide : il reste sur l'île, jauge pleine, avec `adoption.fermePleine` ou `adoption.plusAujourdhui` (heures arrondies au-dessus) ; il vient au premier toucher dès que c'est possible.
- Le stock d'adoptions part à 2, ne dépasse jamais 2 et regagne 1 toutes les 12 h, même jeu fermé.
- La grotte est fermée tant que moins de 2 Givre ont été adoptés (`poupi.grotteFermee` + `poupi.indiceGivre`) ; au 2e, `poupi.grotteOuverte`. Poupi : toucher lance la glissade ; battu, carte « Poupi te fait confiance ! », +100 XP, +100 pièces, toboggan sur la mare (`poupi.pouvoir`). Il ne peut jamais être retrouvé deux fois, ni être confié.
- Un bébé n'est jamais un Givre ni un Poupi, quels que soient ses parents.
- Même état + même graine + même heure : mêmes caractères, mêmes noms, mêmes résultats.
- Textes : boutons d'un seul mot, aucun « attraper », « capturer », « piège » ni « combat » à l'écran.
- Visuels : consignes de `DECOR_NEIGE` (porte, île, grotte, mare, toboggan, sapin, igloo, chemin, pont) et de `TYPES[].visuel.description` pour le Givre (bleu glacé, flocons blancs brodés) et Poupi (crème et caramel, liseré blanc, flocons bleus), au look `style-foliii`, éléments du monde en briques.

---

### 11.5 Le Mont Braise : le monde Volcan (25 décembre 2026)

**La règle pour un enfant :** « Au niveau 12, le portail du Volcan s'allume. Au Mont Braise, touche une Braise : elle file de l'autre côté de la rivière de lave. Saute de pierre en pierre, puis souffle sur le feu pour gagner sa confiance. Après 2 Braise, le petit cratère s'allume : bats Mimou à la grimpe et elle vient vivre avec toi ! »

Chiffres et textes : `packages/content/src/volcan.ts` (`VOLCAN`, `PIERRES_CHAUDES`, `SOUFFLE`, `GRIMPE`) ; règles communes à tous les mondes d'après la Neige : `mondes.ts` dans `content` et `game-core`. Plan et rendus `VOLCAN-0` à `VOLCAN-3` validés par Fabio le 25 décembre 2026. La lave est « de la mousse chaude » : on y rebondit, on ne se brûle jamais.

1. **Les pierres chaudes.** 3 colonnes, 5 à 9 rangées. Les pierres grises tiennent un moment, les rouges coulent vite, d'autres plongent (des bulles préviennent). Plouf : retour à la rive, la rivière ne change pas. Il existe toujours un chemin.
2. **Souffler sur les braises.** Tenir le bouton fait monter la flamme, le lâcher la fait descendre. Rester dans le vert donne **1 flamme** de confiance (il en faut 5). Tout en haut ou tout en bas trop longtemps : une erreur ; à la 3e, la Braise file et la rivière à refaire est plus courte. Un champignon exotique vaut 3 flammes.
3. **La grimpe de Mimou.** Monter 26 étages avant elle, et avant la mousse de lave. Corniches fissurées (elles s'effritent), à vapeur (elles repoussent), courants d'air (deux étages d'un coup). Perdu : on rejoue autant qu'on veut.

- Chaque Braise adoptée durcit les jeux 1 et 2, jusqu'à la 6e (`niveauMax`). Des robots vérifient que tout se gagne (`minigames/volcan/logique.test.ts`).
- 4 Braise se promènent, 2 adoptions possibles puis une toutes les 12 h, ferme pleine : elles attendent, jauge pleine. Une Braise adoptée : +25 XP. Mimou, une seule fois : +100 XP et 100 pièces.
- L'état du monde n'est écrit dans la sauvegarde (`ferme.mondes.volcan`) qu'à la première action.
- Une Braise au nid avec un cochon d'Inde de la ferme, ou avec un copain d'un autre monde : les hybrides (6.6).

### 11.6 Le Val Liane : le monde Jungle (25 décembre 2026)

**La règle pour un enfant :** « Au niveau 14, le portail de la Jungle s'allume. Au Val Liane, touche une Liane : elle file se cacher dans les feuilles. Trouve-la, puis aide Chocolat à la suivre de liane en liane. Après 2 Liane, le grand arbre se réveille : amène l'eau jusqu'à sa fleur géante, et Chocolat gagne son pouvoir ! »

Chiffres et textes : `packages/content/src/jungle.ts` (`JUNGLE`, `CACHETTES`, `LIANES`, `GRAND_ARBRE`, `FLEURS_CHOCOLAT`). Rendus `JUNGLE-0` à `JUNGLE-3` validés par Fabio le 25 décembre 2026. On y joue avec Chocolat.

1. **Qui se cache ?** Un mur de feuilles, 12 cachettes. Deux yeux, ou une feuille qui bouge toute seule, trahissent la Liane ; un fruit ou un papillon trompent. Se tromper ne fait que perdre un peu de temps.
2. **De liane en liane.** Toucher l'écran lâche la liane ; le pointillé montre le saut, l'anneau clair la prise suivante. Arriver sur la grande feuille donne **1 feuille** de confiance (il en faut 5). Dans l'eau, un nénuphar renvoie Chocolat à sa liane ; au 3e plouf, la Liane file se cacher. Un champignon exotique vaut 3 feuilles.
3. **Le grand arbre.** Trois jardins (3 × 4, 4 × 5, 5 × 6 cases) : tourner les morceaux de liane creuse pour relier la source à la fleur. Pas de chrono, pas d'échec ; chaque jardin a toujours une solution.

- Chocolat vit déjà à la ferme : elle ne « rejoint » pas, elle **gagne son pouvoir** (`rejoint: false`). Des fleurs poussent où elle marche à la ferme, puis s'effacent (`FleursChocolat.tsx`) ; c'est seulement joli, aucune règle n'en dépend. +120 XP et 150 pièces, une seule fois.
- Chaque Liane adoptée durcit les jeux 1 et 2 ; adoptions et stock comme au Mont Braise. Une Liane adoptée : +30 XP.
- Tous les portails sont à la ferme (décision de Fabio, 25 décembre 2026) : villageois à gauche, course au fond, Neige et Volcan à droite, Jungle et Espace devant (`horizonPlan.ts`).

### 11.7 La Baie des Comètes : le monde Espace (25 décembre 2026)

**La règle pour un enfant :** « Au niveau 16, le portail de l'Espace s'allume. À la Baie des Comètes, touche une Comète : elle saute sur sa lune. Lance Popcorn entre les planètes pour la rejoindre, puis relie les constellations de mémoire. Après 2 Comète, la fusée est prête : rejoins la grande comète d'anneau en anneau, et Popcorn saura voler ! »

Chiffres et textes : `packages/content/src/espace.ts` (`ESPACE`, `PLANETES`, `CONSTELLATIONS`, `CONSTELLATION`, `VOL`, `VOL_POPCORN`). Rendus `ESPACE-0` à `ESPACE-3` validés par Fabio le 25 décembre 2026. On y joue avec Popcorn.

1. **De planète en planète.** On tire Popcorn en arrière comme un lance-pierre, puis on lâche. Les planètes attirent et courbent le vol ; le pointillé en montre le début. Chaque ciel est vérifié au tirage : il existe toujours un chemin, et dès la 2e Comète un tir tout droit ne suffit plus. Raté : une fusée-taxi ramène Popcorn, et le pointillé s'allonge.
2. **La constellation.** Un dessin (la montagne, le cœur, la fusée…) se trace dans le ciel puis s'efface ; on relie les mêmes étoiles, d'une touche ou d'un trait, dans un sens ou dans l'autre. Chaque dessin donne **1 étoile** de confiance (il en faut 5). Une mauvaise étoile : le dessin se remontre ; à la 3e, la Comète file sur une autre lune. Un champignon exotique vaut 3 étoiles.
3. **La grande comète.** Popcorn, cape au vent, suit le doigt dans 26 anneaux dorés. Chaque anneau le rapproche de la comète, un raté ou un caillou l'éloigne un peu. Si elle passe, elle revient : on recommence quand on veut.

- Popcorn vit déjà à la ferme : il ne « rejoint » pas, il **gagne son pouvoir** (`rejoint: false`). Il flotte au-dessus de l'herbe avec sa cape et une traînée d'étoiles, et se pose pour jouer, dormir ou quand on le touche ; c'est seulement joli, aucune règle n'en dépend. +150 XP et 200 pièces, une seule fois.
- Chaque Comète adoptée durcit les jeux 1 et 2 ; adoptions et stock comme au Mont Braise. Une Comète adoptée : +35 XP. Son pelage est toujours bleu nuit, des étoiles brodées sur le dos.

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
- **Visiter la ferme d’un ami et offrir un cadeau** : jalon J5, voir 12.0 bis.

### 12.0 Comptes du jalon J4 (protection des enfants)

- **Compte obligatoire pour jouer** (décision de Fabio, 12 décembre 2026) : écran d'accueil, puis page de connexion (Entrer / Créer) ; créer un compte demande un code d'invitation. Le compte sert aussi à retrouver sa ferme sur tous ses appareils. Dans la ferme, une seule sortie : « Changer de jeu » (Réglages), qui ramène au choix du jeu. « Se déconnecter » est sur la page des jeux, derrière l'avatar du joueur : la ferme reste rangée dans le compte et l'appareil repart d'une ferme neuve. Il ne contient **aucune donnée réelle** : ni vrai nom, ni adresse e-mail, ni école.
- **Pseudo inventé** (« Pas ton vrai nom : invente un pseudo ! ») de 3 à 16 lettres, chiffres ou tirets, plus un code secret de 6 caractères au moins. Les mots grossiers et les noms réservés (héros, Piquou, admin, Fabio, foliii) sont refusés : liste `PSEUDOS_INTERDITS`.
- **Avis** : 3 humeurs (j'adore / bof / bug) et 300 caractères au plus, 5 par jour ; ils sont **lus seulement par Fabio** sur la page d'administration, jamais montrés aux autres joueurs.
- Chiffres dans `COMPTE`, textes dans `TEXTES.compte` (`packages/content/src/compte.ts`) : boutons d'un seul mot, pas d'émoji.

### 12.0 bis Les copains (jalon J5)

**La règle pour un enfant** : « Ajoute un copain avec son pseudo. Tu peux visiter sa ferme, lui envoyer un petit dessin, et lui offrir un bébé ou un champignon une fois par jour. »

- **Boîte aux lettres** (nouvel objet de la scène, on la touche) : son drapeau se lève quand il y a du nouveau (cadeau, dessin, demande d'ami). Sans compte, elle propose d'en créer un. Description visuelle pour Gemini puis Meshy (style `style-foliii`) : petite boîte aux lettres ronde et bombée en feutrine terracotta (`#d35b45`) sur un poteau de bois clair (`#d19c60`), porte avant arrondie avec une petite poignée crème (`#faf5ee`), drapeau rond vert herbe (`#8ab933`) sur le côté, coutures visibles, aucune écriture.
- **Amis** : sur la page des jeux, par un numéro dit à voix haute ou par pseudo exact (l’autre accepte), et par groupes (voir `docs/decisions/0019-amis-et-groupes.md`). 100 amis au plus, 10 demandes par jour. On peut retirer un ami (avec confirmation).
- **Cadeau** : un bébé (pas adulte, pas gardé, pas au nid) ou un champignon, **un cadeau par jour** (jour de Zurich). Jamais Popcorn ni Chocolat : ils ne quittent jamais la ferme. Le bébé reçu arrive dans la cabane, remplit sa page du carnet et sa fiche dit « Cadeau de Lulu ». Cabane pleine : le cadeau attend, rien n'est perdu.
- **Visite** : on voit la ferme du copain en 3D, on touche un cochon d'Inde pour lire son nom, on lui laisse un dessin. Rien de sa ferme ne change.
- **Dessins** : 6 émojis maison (cœur, bravo, rire, waouh, cochon d'Inde, champignon), 30 envois par jour. Pas de chat libre.
- **Classement entre amis seulement** (« Top ») : par niveau ou par pages du carnet, ma ligne surlignée. Pas de classement mondial.
- **Plafonds du classement** : la sauvegarde n'est jamais refusée ; seul le classement retient une progression « crédible » (`retenue = min(ferme, retenue précédente + plafond × heures écoulées)`, plus une avance de départ). Réglés par `node tools/simulateur/amis.ts` (2 000 parties de 8 h, 12/12) :

| Plafond          | Valeur | Meilleur joueur honnête                                                                                     |
| ---------------- | -----: | ----------------------------------------------------------------------------------------------------------- |
| `xpParHeure`     |  1 000 | champion : 270 XP sur sa meilleure heure (médiane), 340 au plus ; borne théorique (tout au plus vite) : 825 |
| `carnetParHeure` |    110 | champion : 7 pages au plus par les naissances ; cadeaux de 30 copains : 51 pages nouvelles d'un coup        |
| `xpDepart`       |  2 000 | ferme jouée sans compte : 7 h de champion, plus de 10 h de jeu normal                                       |
| `carnetDepart`   |     65 | plus que tout le carnet (59 pages)                                                                          |

Le hors ligne ne fait jamais mieux que le jeu continu (une portée par nid, 3 villageois qui attendent au plus) et l'absence compte dans les heures écoulées. Un enfant honnête n'est donc jamais freiné, même en rafale. À relancer avec J6 (niveaux 6 à 10, nouveaux mondes).

Chiffres dans `AMIS`, dessins dans `EMOJIS_AMIS`, textes dans `TEXTES_AMIS` (`packages/content/src/amis.ts`) : boutons d'un seul mot, pas d'émoji système.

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

**Règle :** on parle au joueur comme à un grand frère ou une grande sœur de 10 à 13 ans, pas à un tout-petit (décision de Fabio, 11 décembre 2026).

- **Toujours gentil**, jamais de punition dure ni de moquerie du joueur ; un refus est une blague douce (« Ton balai peut souffler »).
- **Vivant et un peu drôle** : bruitages (« Crunch crunch », « Glou glou »), images (« des bonds de kangourou »).
- **Des mots de copains** : « duo », « copains », « sieste au nid », jamais « couple », « sexe », « partenaire » ; « Secrets du carnet », jamais « recette » ; le Pérou, c'est « Bon voyage ! », jamais « Aller simple ».
- **Court** : 70 caractères au plus par phrase de Piquou ou réaction, 30 au plus par libellé d'écran (vérifié par les tests de `packages/content`).
- **Français correct**, tutoiement, pas d'adjectif accordé après le nom d'un cochon d'Inde (Popcorn est un mâle, Chocolat une femelle, les bébés sont des deux sexes).
- Tous les textes vivent dans `TEXTES` (`packages/content`) ; les libellés d'écran dans `TEXTES.interface`.

---

## 13. Direction artistique

**La référence est la skill `style-foliii`** (`.claude/skills/style-foliii/SKILL.md`). Elle remplace l'ancienne direction « low-poly à facettes, isométrique » de ce document. En bref :

- Look **« jouet en feutrine »** : tout est rond, dodu, mat, sans arête vive ni facette visible ; cochons d'Inde en « pain » très rond, grands yeux brillants, joues roses.
- **Vue plongeante en 3D ronde** (caméra perspective à focale étroite, 35-45°), ferme sur une île carrée aux dalles d'herbe arrondies.
- Couleurs douces et vives (palette de la skill), lumière chaude, ombres douces.
- L'interface prolonge le même look (boutons « jouet », cartes crème arrondies) ; tactile d'abord, jouable au PC.
- Modèles 3D : rendu Gemini validé par Fabio, puis modèle Meshy (CLAUDE.md, « Chaîne 3D »). Les descriptions visuelles des types (`TYPES[].visuel.description` dans `packages/content`) servent de consignes à ces rendus.

### 13.1 Portraits haute fidélité (idée de Fabio)

- Dans le jeu, les cochons d'Inde restent en **« jouet en feutrine »** (modèles Meshy).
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
  - _Frontend_ : le jeu (Three.js via React Three Fiber, voir `docs/architecture.md`)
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

- La Prairie avec Popcorn et Chocolat, 6 à 8 vraies races (avec quelques couleurs), le cactus kawaii comme guide
- Foin, salade/légumes, granulés et champignons exotiques
- 1 premier monde à débloquer : la Neige (le Mont Givre, en visite), avec son héros Poupi (J7, section 11.4)
- Cabane + 2 cochons d'Inde, nourrir, satisfaction, reproduction
- 2 ou 3 mini-défis de reproduction, et la course + le cache-cache
- Villageois qui achètent, pièces, 5 ou 6 améliorations
- Carnet de collection et 3 ou 4 recettes de croisement
- Niveaux 1 à 10 avec quêtes simples
- Comptes + leaderboard simple
- En ligne sur le Synology

Les autres mondes et leurs fermes, les transferts entre fermes, la marketplace, les mini-jeux longs et les niveaux infinis viendront dans les versions suivantes.
