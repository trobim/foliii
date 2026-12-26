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
  case: 140,
  /** Avant la première lettre et après la dernière. */
  avant: 420,
  apres: 520,
} as const;

export const TRICYCLE = {
  /** Vitesse de côté la plus grande, en pas par seconde. */
  cote: 300,
  /** À quel point il suit le doigt. */
  suivi: 7.5,
  /** À quel point il change de direction (plus petit : plus lourd). */
  reprise: 12,
  /** Ce qui le fait pencher : plus petit, il penche plus. */
  aplomb: 1600,
  /** Vitesse à laquelle il se penche et se redresse. */
  ressort: 5.5,
  /** Au-delà, il bascule ; au-delà de `alerte`, une roue se lève. */
  bascule: 1,
  alerte: 0.75,
  /** Quatre chutes, et le niveau est à refaire. */
  coeurs: 4,
  /** Par terre, puis on repart un peu en arrière. */
  parTerre: 1.2,
  recul: 170,
  perdus: 2,
  /** Demi-largeur et demi-longueur, pour toucher les choses. */
  demiLarge: 24,
  demiLong: 44,
  /** Après un choc, rien ne peut lui arriver pendant ce temps. */
  abri: 1.5,
  /** Dans une flaque, il glisse et obéit moins. */
  glisse: 0.75,
  obeitGlisse: 0.55,
} as const;

/**
 * L'allure, réglée par le pouce : pousser accélère, tirer freine, lâcher revient à l'allure du
 * niveau. C'est ce qui rend la route jouable : devant un passage serré, on ralentit.
 */
export const ALLURE = { vite: 1.4, lente: 0.55, suivi: 5 } as const;

/**
 * Lancer un cornet : il part de côté, un peu vers l'avant, comme tout ce qu'on lance en roulant.
 * Il faut donc viser le bon moment. Un cornet dans l'herbe est perdu.
 */
export const LANCER = {
  vitesse: 560,
  /** Part de la vitesse du tricycle qu'il garde vers l'avant. */
  elan: 0.5,
  /** Entre deux cornets. */
  attente: 0.25,
  /** Jusqu'où on cherche un client pour choisir le côté. */
  vue: 420,
  /** Un cornet raté retombe à tant de pas derrière la place du client. */
  loin: 34,
} as const;

/** Tant de clients servis de suite, et le turbo part : plus vite, et rien ne l'arrête. */
export const TURBO = { suite: 4, duree: 4.5, vitesse: 1.35, rayon: 26 } as const;

export const POPCORN = {
  /** Ce que porte la carriole. */
  plein: 24,
  depart: 6,
  cornet: 2,
  grain: 1,
  sac: 8,
  flaque: 1,
  pigeon: 2,
} as const;

export const CLIENT = {
  /** Son rond jaune : son milieu dépasse un peu de la route. */
  bord: 12,
  rayon: 52,
} as const;

export const TAILLES = { flaque: 36, pigeon: 20, sac: 26, grain: 20, buche: 14 } as const;

/**
 * Une bûche barre la moitié de la route : sa demi-longueur, et à quelle distance de son milieu les
 * roues la touchent.
 */
export const BUCHE = { demi: 56, long: 25 } as const;

/** Le pigeon qui traverse : sa vitesse, et d'où il part quand on arrive. */
export const TRAVERSE = { vitesse: 60, vue: 420 } as const;

/** Part des clients à servir pour gagner, puis pour deux étoiles ; trois : tout le monde. */
export const PARTS = { gagner: 0.6, deux: 0.8 } as const;
