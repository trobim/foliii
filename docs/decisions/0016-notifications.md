# 0016 : Notifications

Date : 26 décembre 2026. Demandé par Fabio pour tout Foliii, pas pour un seul jeu, et approuvé sur images (« Yeah, that will work fine »).

## Ce que voit le joueur

- Foliii ouvert depuis l'écran d'accueil propose les notifications **une seule fois** par joueur, sur la page des jeux. Ensuite, tout se règle dans le menu de l'engrenage, « Notifications ».
- Cinq sortes : **Amis**, **Messages**, **Nouveautés** (allumées quand on dit oui), **Records**, **Cadeau du jour** à 17 h (éteintes). Un interrupteur coupe tout l'appareil.
- Trois par jour au plus et par appareil, jamais entre 20 h et 8 h à l'heure de l'appareil : ce qui arrive la nuit part le matin.
- Des pseudos seulement, jamais le texte d'un message : l'écran verrouillé se lit par tout le monde. Seule exception, pour l'admin : le nom qu'il a donné à l'invitation dont quelqu'un vient de se servir (`prevenirArrivee`).
- Toucher une notification ouvre la bonne fenêtre. Si un niveau est en cours, on y reste.
- iPhone et iPad : seulement depuis l'icône de l'écran d'accueil (iOS 16.4). Dans Safari, le menu montre donc comment l'y mettre.

## Comment c'est fait

- **Web Push, sans service payant ni compte ailleurs** : `apps/api/src/pousse.ts` chiffre (RFC 8291) et signe (VAPID) avec `node:crypto`. Les clés sont tirées à la première demande et vivent dans la base (`notifications_cles`), une paire par base : rien à poser à la main. Les effacer couperait tous les appareils jusqu'à leur prochaine visite.
- On n'écrit qu'aux services d'envoi connus (Google, Apple, Mozilla, Microsoft) : une adresse d'appareil vient du navigateur, elle ne doit jamais faire appeler autre chose par le serveur.
- `apps/api/src/notifications.ts` : `prevenir` met en attente puis envoie tout de suite. Il ne fait jamais échouer le geste du joueur.
- **La tournée** (`/api/notifications/tournee`, toutes les dix minutes, `crons` de `vercel.json`) annonce les nouveautés et les records, rappelle le cadeau et envoie ce qui a attendu la nuit. Vercel ne la lance que sur le site publié, **pas sur les aperçus**. Là, en échange, tout part tout de suite, sans nuit ni limite par jour, pour pouvoir essayer. Son adresse est ouverte : elle ne fait que ce qui est dû, une fois toutes les quatre minutes au plus.
- Au-delà de trois, une notification est perdue, pas reportée : ce qu'elle disait attend de toute façon dans le jeu.
- Un compte mis en pause, ou dont l'admin redonne le code, perd ses appareils ; ils se réinscrivent à sa prochaine visite. Restaurer la prod sur la base test efface aussi les appareils : un aperçu n'écrit jamais aux joueurs.
- Le message a la forme « Declarative Web Push » : un iPhone récent sait l'afficher seul. Ailleurs, `apps/web/public/sw.js` le montre.
- L'appareil : `packages/navigateur/src/notifications.ts` (abonnement), `apps/web/src/ui/portail/useNotifications.ts` (choix, dans `foliii.notifications.v1`). Se déconnecter éteint l'appareil ; un autre joueur sur le même appareil ne reçoit jamais celles d'avant.

## Ajouter une notification

- **Une mise à jour d'un jeu** : rien à faire, changer `nouveau` dans `packages/content/src/jeux.ts` suffit. Une phrase dans `NOUVEAUTES_EN_BREF` (même fichier) dit mieux que « Viens voir ! » ; l'enlever ou la changer à la mise à jour suivante.
- **Un nouveau jeu** : son icône `apps/web/public/icones/jeu-<id>-192.png`. Avec `nouveau: 'sortie'`, il s'annonce « Nouveau jeu » ; tant qu'il est réservé aux testeurs, il attend.
- **Un nouvel événement** : une phrase dans `MESSAGES_NOTIFICATIONS`, sa sorte dans `GENRE_DE`, et `prevenir` dans la route. Les duels de Popcorn Cannon (`defi`, `tir`, `duelFini`) sont dans Amis.
