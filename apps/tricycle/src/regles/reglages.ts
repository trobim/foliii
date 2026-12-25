/**
 * Tous les chiffres de Popcorn Tricycle. Longueurs en pas : un téléphone debout en montre 412 de
 * large. `s` est le chemin parcouru, `x` l'écart au milieu de l'écran (positif à droite).
 */
export const ROUTE = {
  /** Du milieu de la route à son bord. */
  demi: 98,
  /** Jusqu'où on peut rouler dans l'herbe, après le bord. */
  herbe: 34,
  /** Dans l'herbe, on avance moins vite. */
  frein: 0.6,
  /** Une lettre du parcours (niveau.ts) vaut ce bout de route. */
  case: 120,
  /** Avant la première lettre et après la dernière. */
  avant: 420,
  apres: 520,
} as const;

export const TRICYCLE = {
  /** Vitesse de côté la plus grande, en pas par seconde. */
  cote: 430,
  /** À quel point il suit le doigt. */
  suivi: 7.5,
  /** À quel point il change de direction (plus petit : plus lourd). */
  reprise: 8,
  /** Ce qui le fait pencher : plus petit, il penche plus. */
  aplomb: 2250,
  /** Vitesse à laquelle il se penche et se redresse. */
  ressort: 5.5,
  /** Au-delà, il bascule ; au-delà de `alerte`, une roue se lève. */
  bascule: 1,
  alerte: 0.75,
  /** Par terre, puis on repart un peu en arrière. */
  /** Trois chutes, et le niveau est à refaire. */
  coeurs: 3,
  parTerre: 1.5,
  recul: 170,
  perdus: 4,
  /** Demi-largeur et demi-longueur, pour toucher les choses. */
  demiLarge: 24,
  demiLong: 44,
  /** Après un choc, rien ne peut lui arriver pendant ce temps. */
  abri: 1.1,
  /** Dans une flaque, il glisse et obéit moins. */
  glisse: 0.75,
  obeitGlisse: 0.35,
} as const;

/** Un petit toucher : il saute. En l'air, il passe au-dessus de tout, mais ne sert personne. */
export const SAUT = {
  duree: 0.56,
  /** Au tout début et à la toute fin, les roues touchent encore. */
  sol: 0.07,
  /** En l'air, il tourne moins bien. */
  obeit: 0.4,
} as const;

/** Tant de clients servis de suite, et le turbo part : plus vite, et rien ne l'arrête. */
export const TURBO = { suite: 4, duree: 4.5, vitesse: 1.4, rayon: 34 } as const;

export const POPCORN = {
  /** Ce que porte la carriole. */
  plein: 24,
  depart: 4,
  cornet: 2,
  grain: 1,
  sac: 6,
  flaque: 2,
  pigeon: 3,
} as const;

export const CLIENT = {
  /** Son rond jaune : son milieu dépasse un peu de la route. */
  bord: 12,
  rayon: 46,
} as const;

export const TAILLES = { flaque: 36, pigeon: 20, sac: 26, grain: 20, buche: 14 } as const;

/** Demi-longueur d'une bûche : toute la route et ses bords, ou les deux tiers en laissant un passage. */
export const BUCHE = { entiere: ROUTE.demi + 14, courte: 62 } as const;

/** Le pigeon qui traverse : sa vitesse, et d'où il part quand on arrive. */
export const TRAVERSE = { vitesse: 80, vue: 560 } as const;

/** Part des clients à servir pour gagner, puis pour deux étoiles ; trois : tout le monde. */
export const PARTS = { gagner: 0.75, deux: 0.9 } as const;
