# 0020 : les plantages des jeux

Date : 27 décembre 2026. Demandé par Fabio, approuvé sur image, avec une alerte sur son téléphone : quand un jeu plante chez un enfant, on ne le savait que s'il le racontait.

## Ce que voit l'admin

- Une tuile « Plantages » : le jeu, « en s'ouvrant » ou « en pleine partie », combien de fois et sur combien d'appareils. « Copier pour Claude » donne de quoi réparer, « Réparé » range le plantage.
- Un plantage jamais vu, ou revenu après « Réparé », envoie une notification (sorte « Messages », règles de la décision 0016 : trois par jour, jamais la nuit).

## Rien sur le joueur

- Le rapport ne contient ni pseudo, ni identifiant, ni ce que le joueur a écrit. L'appareil enlève du message le pseudo, le texte cité, les codes, les jetons et les adresses (`nettoyer`). Reste un mot seul entre guillemets simples : c'est presque toujours un nom du code, et c'est lui qui dit quoi réparer. Ne jamais mettre ce qu'écrit un joueur dans une erreur.
- La base garde le jour, jamais l'heure : avec elle, « vu il y a 5 minutes » dirait qui c'était.
- Il faut un compte pour envoyer, afin que n'importe qui ne remplisse pas l'écran, mais le serveur ne note pas lequel.
- Pour compter les appareils sans les reconnaître, c'est l'appareil qui dit s'il a déjà eu ce plantage (`neuf`).
- Oublié 90 jours après la dernière fois, 300 plantages différents au plus : au-delà, un réparé puis le plus vieux laisse sa place. Pas de limite par joueur : la compter noterait chez qui ça plante.

## Comment c'est fait

- `guetterPlantages` écoute avant tout le reste, dans `demarrer` : un nouveau jeu l'a sans rien faire. Il ne charge aucun autre fichier avant d'avoir quelque chose à envoyer.
- Le rapport attend sur l'appareil sans Internet ; le jeu suivant l'envoie. Une panne répétée à chaque image compte une fois par visite, cinq pannes différentes au plus par visite.
- Pas comptés : réseau coupé, son refusé avant le premier toucher, extensions du navigateur, morceau de jeu perdu quand le site ne répond pas.
- « En s'ouvrant » : avant que le jeu soit chargé et touché une première fois.
- La trace cite le fichier publié (`main-B3xk.js:1:84233`) et la version du site à la réception. Pour retrouver la vraie ligne : reconstruire cette version avec `--sourcemap`. Aucun numéro de version n'est mis dans les pages : il changerait leurs fichiers à chaque mise en ligne et tout se retéléchargerait.

## Ce qu'on ne voit pas

Un téléphone à court de mémoire qui ferme la page d'un coup : aucun code ne tourne plus pour le dire. Une image ou un niveau qui n'arrive pas : le jeu propose lui-même de réessayer, sans rien signaler. Une panne avant toute connexion attend que quelqu'un se connecte sur cet appareil.
