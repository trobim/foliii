# 0008 : Popcorn Guard, défendre le foin

Date : 25 décembre 2026.

**Décidé par Fabio** : un quatrième jeu, « la version cochons d'Inde » d'un jeu de défense par rangs. Les méchants sont des aspirateurs, des renards rusés et des carottes zombies. Look dessin animé, « jardin peint » (rendu B) : ni feutrine, ni pixel art. Niveaux sans fin. Le nom Popcorn Guard est une proposition.

**Première version jouable** : un jardin, cinq niveaux faits à la main puis des niveaux sans fin, cinq cochons d'Inde et le maïs, six ennemis et un boss. Les cochons mélangés (deux sur la même case) et le jardin du jour viennent ensuite.

**Pour rester original** : la monnaie est le popcorn qui saute du maïs (pas de soleil ni de tournesol), le tireur est un bébé qui crache des pépins, la dernière défense est une botte de foin qui roule. Personnages, dessins et noms sont les nôtres.

**Choix techniques**

- `apps/guard` est construit dans `apps/web/dist/guard` et servi sous `/guard/`, comme les autres jeux. Une toile 2D, sans moteur de jeu.
- Les règles (`src/regles`) sont pures : `avancer(partie, dt)` fait passer le temps et laisse dans `partie.evenements` ce qu'il faut montrer. Tous les chiffres sont dans `reglages.ts`, les textes dans `textes.ts`.
- **Niveaux sans fin** : `creerNiveau(numero)` prend le numéro comme graine, donc le niveau 57 est le même pour tout le monde. Un budget achète les ennemis ; une surprise change la partie ; tous les dix niveaux un boss, et une respiration entre deux. Un robot joue chaque niveau deux fois, vite puis comme un débutant (lent, il oublie du popcorn, il plante peu de maïs) : s'il perd une fois, le niveau est allégé jusqu'à ce qu'il gagne. Changer un chiffre change tous les niveaux.
- **Pour des enfants** : personne n'est blessé. Un cochon bousculé file à la grange, un renard s'enfuit, une carotte zombie redevient une carotte (et le cochon d'à côté la mange). Quatre popcorns en plus par échec au même niveau, jusqu'à seize.
- **Réglé avec un vrai enfant** (25 décembre 2026) : Deniz, bloqué au niveau 4, trouvait qu'il y avait trop peu de popcorn. Départ à 10 au lieu de 4, il en tombe et il en pousse presque deux fois plus, moins de renards au niveau 4, un premier Méga-Aspi moins solide.
- Téléphone debout, une page demande de le tourner et le niveau se met en pause, exactement comme Popcorn Metal (demande de Fabio, 25 décembre 2026 au soir ; avant, tout le jeu se couchait d'un quart de tour). Un toucher passe en plein écran ; Safari sur iPhone le refuse et garde sa barre. Sur tablette debout, les cartes passent en bas.
- Les planches d'origine (Gemini) sont dans les fichiers du projet, `popcorn-guard/planches` ; `tools/guard/decouper.py` en fait toutes les images.

**Essayer vite** : `/guard/?niveau=20` ouvre ce niveau, `&robot` laisse le robot jouer. Rien n'est sauvegardé avec `?niveau=`.

## Un niveau sur deux se joue autrement

Demande de Fabio (26 décembre 2026) : « les joueurs disent que c'est toujours la même chose ». Il a
choisi, sur images, de tout faire : d'abord les épreuves et les imprévus, ensuite un terrain et une
règle par monde (forêt et rivière, minuit et noir, neige et glace, volcan et geysers, espace et portails).

- **Épreuves** : à partir du niveau 6, les niveaux pairs (sauf les boss) sont l'une des quatre, chacune à
  son tour (`genreDe`). Même simulation, mêmes cinq vies (`partie.bottes`), donc mêmes étoiles et même
  classement ; seules les règles de `epreuves.ts` changent.
  - _Bowling_ : on touche un rang, la première boule de la file y roule. Une botte part en biais à chaque
    choc, Grosse Touffe traverse tout, le gros grain éclate.
  - _Petit train_ : rien à payer, on pose qui arrive dans les wagons.
  - _Pastèque géante_ : ils viennent des deux côtés sur les trois rangs du milieu ; un garde regarde le
    côté où il est posé. Cinq bouchées et elle est finie.
  - _Cache-cache_ : on tape ceux qui sortent des terriers, pas la taupe. Trois ratés coûtent une botte.
- **Imprévus** : le vent repousse tout le monde, Piquou lâche un cadeau à toucher, un renard doré passe
  avec du popcorn. Ils aident toujours, ils ne punissent jamais, et le robot gagne sans y toucher.
- Là où le popcorn n'achète rien, l'aide après un échec devient des boules, des wagons ou des ratés
  pardonnés en plus, et le cadeau du jour attend le niveau suivant.
- Sur la carte, une petite image annonce chaque épreuve.

## Un terrain par monde

Au-delà du jardin, chaque monde a son décor peint et une règle à lui (`apps/guard/src/regles/terrains.ts`),
aux niveaux normaux, aux boss et au petit train. Il change de forme à chaque niveau.

- **Forêt, la rivière** : tous longent la rive et passent par deux rondins ; on peut poser un garde sur un
  rondin ou un nénuphar. Seul le Méga-Aspi traverse l'eau.
- **Minuit, le noir** : à droite, on ne voit que des yeux et les gardes ne visent rien. Un champignon touché
  s'allume : on voit, et ceux qui sont autour restent éblouis un instant.
- **Neige, la glace** : deux rangs où l'on file presque deux fois plus vite, chacun avec une boule de neige à
  faire rouler. Un pépin fait reculer celui qui glisse.
- **Volcan, les geysers** : ils fument, puis jaillissent et lancent en l'air qui passe dessus. Un doigt sur
  un geyser qui fume le fait partir au bon moment.
- **Espace, les portails** : on entre par un rang, on sort par l'autre, pépins et bottes de foin compris. Ils
  changent de rang de temps en temps, en clignotant avant.

Un terrain gêne et donne en même temps un geste de plus à faire : c'est ce qui empêche les niveaux de se
ressembler. Les deux robots savent s'en servir et gagnent tous les niveaux de 1 à 120. Pas de brume là où il y
a un terrain : elle le cacherait. Le décor d'un monde se charge seulement quand on y arrive.

## Des gardes propres à chaque monde

Demande de Fabio (26 décembre 2026) : de nouveaux personnages, liés à la carte où l'on joue. Il a choisi,
sur images, « chacun sur sa carte » : les six gardes restent partout, chaque monde ajoute les siens
(`apps/guard/src/regles/renforts.ts`, chiffres dans `reglages.ts`).

| Monde  | Garde (premier niveau) | Ce qu'il fait                                                                            |
| ------ | ---------------------- | ---------------------------------------------------------------------------------------- |
| Jardin | Pâtissier (7)          | sa tarte éclabousse aussi les rangs voisins                                              |
| Jardin | Infirmière (9)         | soigne les gardes autour d'elle et arrose le maïs                                        |
| Forêt  | Tambour (13)           | ses voisins vont plus vite ; fait tomber ceux qui sont sur un rondin                     |
| Minuit | Ninja (21)             | on passe devant sans le voir, il renvoie en arrière                                      |
| Minuit | Jumeaux (23)           | tirent devant et derrière, éclairent leur rang                                           |
| Neige  | Poupi (31)             | gèle ; sur la glace, le glaçon glisse et renverse les suivants                           |
| Volcan | Mineur (41)            | caché sous terre, jaillit sous les pieds avec du popcorn                                 |
| Volcan | Piquou (43)            | bloque et pique ; seul à tenir sur un geyser, qui lance alors ses piquants dans son rang |
| Espace | Astronaute (51)        | une bulle ramène un ennemi à la haie                                                     |

- Une fois rencontrés, ils sont toujours là dans leur monde, y compris aux tours suivants. Leur carte est verte.
- Dans le petit train, ils prennent la place de certains bébés. Rien au bowling ni à cache-cache.
- Chacun est présenté une fois, la première fois qu'on le croise, même à un joueur déjà plus loin.
- Le Méga-Aspi ne s'envole pas et n'entre pas dans une bulle ; il ne gèle qu'un instant.
- Un niveau se gagne toujours **sans** eux : les robots `VIF` et `DEBUTANT` les ignorent. `CURIEUX`, le robot
  des démonstrations, s'en sert et gagne aussi.

## La carte des niveaux

Demande de Fabio (25 décembre 2026) : plus colorée, comme celle de Popcorn Pop. Six mondes peints se
suivent de gauche à droite, dix niveaux chacun : jardin, forêt, minuit, neige, volcan, espace, puis on
refait le tour. Le chemin suit la même courbe partout, les niveaux s'y posent par calcul
(`apps/guard/src/ecrans.ts`). Chaque monde a aussi son champ de bataille (voir « Un terrain par monde »).
Les paysages sont assemblés par `tools/guard/carte.py`.

## Compte, classement et cadeau du jour

Demandé par Fabio pour tous les jeux (25 décembre 2026).

- **Progression** : écrite d'abord sur l'appareil, puis envoyée (`apps/guard/src/compte.ts`, `/api/guard`). Entre deux appareils, on garde le meilleur de chaque niveau : jamais de conflit. Ce qui a été joué avant rejoint le compte tout seul.
- **Classement** entre amis acceptés : le nombre de popcorns dorés (un à trois par niveau), depuis lundi et depuis toujours. Rejouer un niveau ne compte que ce qu'il ajoute. Le résultat vient du navigateur : le serveur refuse les progressions impossibles, pas une triche appliquée, comme pour Popcorn Pop.
- **Champions Foliii** : deux points par niveau gagné, comme Popcorn Pop (à vérifier avec de vrais joueurs).
- **Cadeau du jour** : 2 à 10 popcorns de plus au départ du prochain niveau (il commence avec 10), jamais au niveau 1, qui montre les gestes.
- L'accès au compte (`packages/navigateur/src/compte.ts`) est partagé avec Popcorn Pop.

## Défis entre amis

On envoie ses attaquants chez un ami, il défend, puis il envoie les siens : voir `0020-defis-entre-amis.md`.
