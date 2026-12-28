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

## Le parent crée le compte, et son code

Décision de Fabio, 27 décembre 2026 : le parent crée le compte avec l'invitation, puis Foliii demande
« Vous êtes le parent de … ? ».

- Oui : il choisit un code de quatre chiffres, puis garde le lien sur son téléphone (à scanner ou à
  s'envoyer). Non : rien ne change, l'admin peut toujours envoyer un lien.
- Le code ouvre « Parents » dans le menu de l'enfant (la ligne n'est là que s'il y a un code). La page
  s'ouvre alors sans rien laisser sur l'appareil : le secret passe une fois par `sessionStorage`
  (`ici.ts`), et la page rend les jeux si on la recharge, si on y revient ou si on la laisse de côté.
- `PUT /api/compte/parents` ne marche que dans l'heure qui suit la création, et s'il n'y a pas encore de
  parents : un enfant déjà inscrit ne peut pas s'en donner. Un enfant qui crée seul son compte peut
  répondre « Oui » : aucune page ne peut le savoir.
- Cinq erreurs de suite, et le code attend un quart d'heure (compté par la base, ligne verrouillée). On
  garde son empreinte salée avec le jeton. Quatre chiffres se retrouvent vite pour qui lit la base : le
  jeton y est déjà en clair, le code ne protège que l'appareil de l'enfant.
- Rechargé avant d'avoir noté le lien, le parent retape le même code et le retrouve ; l'essai est compté.
- Le lien s'ouvre sans code : envoyé depuis la tablette de l'enfant, il reste dans ses messages envoyés.
  L'écran dit de le garder pour soi, et scanner le QR ne laisse rien.
- Dans le doute (l'enfant a créé son compte seul), l'admin coupe le lien et en crée un neuf.
- La question n'est posée que sur la page des jeux, pas dans les réglages de la ferme.
- Oublié ou pas encore choisi : il se change sur la page des parents. Couper le lien enlève aussi le code.
