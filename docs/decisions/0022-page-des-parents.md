# 0022 : la page des parents

Décision de Fabio, 27 décembre 2026 : les parents voient (temps, jeux, amis) et mettent des limites.
Tout est sans limite tant qu'un parent n'a rien choisi.

## Le temps joué

- `packages/navigateur/src/temps.ts` compte dans chaque jeu les secondes où la page est visible et
  touchée (moins de trois minutes sans geste). La page des jeux ne compte pas. Tout s'écrit d'abord
  sur l'appareil : sans Internet, on compte et on respecte les dernières limites reçues.
- L'appareil envoie toujours son **total du jour**, jamais un ajout : un envoi répété ne compte pas
  deux fois (`noter_temps` garde le plus grand). Le serveur rend le temps des autres appareils et les
  limites. On garde un mois, un jour et un jeu par ligne, jamais l'heure.
- L'heure du serveur corrige une horloge changée sur l'appareil.
- Ces chiffres viennent du navigateur : un enfant très habile peut tricher. C'est un repère pour la
  famille, pas un coffre-fort.

## Ce que voit l'enfant

- Un mot cinq minutes avant la fin, puis une fenêtre (`tempsEcran.ts`), jamais au milieu d'un niveau :
  elle s'ouvre quand le jeu est calme, ou quand on veut lancer un niveau, et au plus tard un quart
  d'heure après la fin du temps pendant ce niveau (le jeu se met alors en pause). « Demander plus » prévient la page des parents.
- Un nouveau jeu appelle `suivreTemps({ jeu, calme, pause })` au démarrage, et `temps.fini(voirCarte)` au
  début de tout ce qui ouvre un niveau.

## Le lien privé

- `/parents/#p=…` : un secret de 24 caractères tiré par le serveur, derrière le « # » : il n'est ni
  dans l'adresse envoyée au serveur, ni dans ses journaux. Le navigateur le met dans l'en-tête
  `Authorization: Parents …`. Il n'ouvre qu'un enfant, et rien de son compte ne se change par là.
- Il est gardé en clair dans la table `parents` (fermée à tous sauf au serveur), pour que l'admin
  puisse renvoyer le même. L'admin le crée et le coupe dans la fiche du joueur ; couper enlève aussi
  les limites, sinon plus personne ne pourrait les enlever.
- Entre l'API et la base, le secret passe dans le corps des requêtes (fonctions SQL), jamais dans
  l'adresse, que les journaux gardent.
- Plusieurs enfants : ouvrir le lien de chacun sur le même téléphone les met sur la même page. L'adresse
  ne porte que l'enfant regardé : la copier ne donne pas les autres.
- « Retirer » oublie le lien sur un appareil où l'enfant joue aussi.
