# 0009 : jouer à tous les jeux sans Internet

Date : 25 décembre 2026. Demande de Fabio (« Will all these games work offline? », puis « Yes, I would like that »), par exemple pour un trajet en voiture.

## Décision

- **Tout est gardé d'avance.** À la première ouverture de n'importe quelle page avec Internet, le service worker télécharge tous les jeux en arrière-plan (environ 20 Mo), même ceux qu'on n'a jamais ouverts. Ensuite, seuls les fichiers qui ont changé repassent.
- **Avec Internet, toujours la dernière version** (autre demande de Fabio, le même jour) : une page se demande d'abord au réseau ; celle de l'appareil ne sert que s'il ne répond pas en 4 secondes. `garderAJour` relit le réseau, jamais l'appareil.
- **Un jeu s'ouvre en entier ou pas du tout.** Sa page n'est gardée qu'après tous ses fichiers. Pendant une mise à jour, l'ancienne page et son ancien code restent ensemble ; le ménage se fait à une ouverture suivante, quand aucune autre page n'est ouverte. Un jeu pas encore gardé affiche « Avec Internet » à la place de « Jouer ».
- **Jamais un écran vide** (27 décembre 2026, téléphone d'Özlem). Un onglet rouvert par le téléphone montre la page que le navigateur a gardée, même d'une ancienne version dont le code n'existe plus. Le service worker redemande donc toujours la page au site (`no-cache`), recharge une fois une page qui s'ouvre et dont le code a disparu, et passe par le réseau si la réserve de l'appareil ne répond pas en 2 secondes. `tools/hors-ligne.mjs` refuse le build si une page cite un fichier absent de sa liste.
- **Rien ne se perd.** Chaque jeu écrit d'abord sur l'appareil et envoie au retour du réseau : c'était déjà le cas.
- **Ce qui a besoin des autres attend le réseau** : amis, classements, champions, cadeau du jour, loto et puzzle du jour, première connexion.

## Pourquoi pas

- Une bibliothèque (Workbox, vite-plugin-pwa) : trois sites Vite réunis en un seul, dont il faudrait réunir les listes ; 40 lignes de script suffisent.
- Garder au fil du jeu : un niveau jamais ouvert manquerait justement en voiture.

## Limites

- Les modèles 3D et les sons n'ont pas d'empreinte dans leur nom : ils sont remplacés sur place. Juste après une sortie, la ferme peut s'ouvrir une fois avec les anciens (c'était déjà ainsi). Un modèle qui change de structure en même temps que le code doit changer de nom.
- iPhone et iPad : l'icône de l'écran d'accueil a sa propre réserve, séparée de Safari. Il faut l'ouvrir une fois avec Internet.
- L'appareil peut effacer la réserve s'il manque de place ; une application posée sur l'écran d'accueil demande à la garder.
