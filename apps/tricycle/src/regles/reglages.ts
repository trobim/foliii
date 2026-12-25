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
  cote: 330,
  /** À quel point il suit le doigt. */
  suivi: 6.5,
  /** À quel point il change de direction (plus petit : plus lourd). */
  reprise: 7,
  /** Ce qui le fait pencher : plus petit, il penche plus. */
  aplomb: 1050,
  /** Vitesse à laquelle il se penche et se redresse. */
  ressort: 5.5,
  /** Au-delà, il bascule ; au-delà de `alerte`, une roue se lève. */
  bascule: 1,
  alerte: 0.75,
  /** Par terre, puis on repart un peu en arrière. */
  parTerre: 1.9,
  recul: 170,
  perdus: 2,
  /** Demi-largeur et demi-longueur, pour toucher les choses. */
  demiLarge: 24,
  demiLong: 44,
  /** Après un choc, rien ne peut lui arriver pendant ce temps. */
  abri: 1.1,
  /** Dans une flaque, il glisse et obéit moins. */
  glisse: 0.75,
  obeitGlisse: 0.35,
} as const;

export const POPCORN = {
  /** Places dans la carriole : une par cornet. */
  plein: 12,
  sac: 4,
  flaque: 1,
  pigeon: 1,
} as const;

export const CLIENT = {
  /** Son rond jaune : son milieu dépasse un peu de la route. */
  bord: 12,
  rayon: 46,
} as const;

export const TAILLES = { flaque: 36, pigeon: 20, sac: 26 } as const;

/** Le pigeon qui traverse : sa vitesse, et d'où il part quand on arrive. */
export const TRAVERSE = { vitesse: 62, vue: 520 } as const;

/** Part des clients à servir pour gagner, puis pour deux étoiles ; trois : tout le monde. */
export const PARTS = { gagner: 0.6, deux: 0.8 } as const;
