/**
 * Fond de la Prairie : un simple dégradé vertical, du ciel (en haut) jusqu'à un sol pastel loin
 * sous l'île (en bas), qui se fond dans le ciel à l'horizon. La texture couvre deux écrans de
 * haut ; l'écran en montre la moitié, qui glisse selon l'inclinaison de la caméra : vue basse, le
 * ciel ; vue de départ, l'horizon ; vue de dessus, seulement le sol. Quelques nuages en feutrine,
 * seulement dans le ciel au-dessus de l'horizon ; aucun maillage. La largeur fait le tour de
 * l'île et défile quand la caméra tourne (retours de Fabio du 12 décembre 2026).
 */

export const LARGEUR_FOND = 2048;
export const HAUTEUR_FOND = 1024;
/** Part de la texture montrée à l'écran (la fenêtre glisse dans le reste). */
export const FENETRE_FOND = 0.5;
/** Hauteur de l'horizon dans la texture (0 = haut) : au-dessus le ciel, en dessous le sol. */
export const HORIZON = 0.42;
/** Exposant de la glissade de la fenêtre selon l'inclinaison (voir `cadrageFond`). */
export const COURBE_PLONGEE = 2.3;

export interface CouleursFond {
  cielHaut: string;
  cielMilieu: string;
  cielBas: string;
  horizon: string;
  solLoin: string;
  solLoinFonce: string;
  /** Ciel de nuit : encore profond à mi-hauteur, le rose seulement près de l'horizon. */
  cielNuit?: string | undefined;
}

/** Étapes du dégradé (position de 0 = haut à 1 = bas, couleur). */
export function etapesFond(c: CouleursFond): Array<[number, string]> {
  return [
    [0, c.cielHaut],
    ...(c.cielNuit ? ([[0.11, c.cielNuit]] satisfies Array<[number, string]>) : []),
    [0.2, c.cielMilieu],
    [HORIZON - 0.06, c.cielBas],
    [HORIZON, c.horizon],
    [HORIZON + 0.14, c.solLoin],
    [1, c.solLoinFonce],
  ];
}

/** Petit hasard reproductible (mulberry32) : le ciel est le même à chaque partie. */
function hasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Une boule de nuage : centre (px de la texture) et rayon. */
export interface Boule {
  x: number;
  y: number;
  r: number;
}

/**
 * Quelques nuages (une boule par bosse, dessous plat), bien espacés autour du tour, tous dans le
 * ciel : leur bas reste au-dessus de l'horizon. Les plus hauts sont un peu plus gros (plus près).
 */
export function planNuages(graine = 7, nombre = 9): Boule[][] {
  const alea = hasard(graine);
  const nuages: Boule[][] = [];
  for (let i = 0; i < nombre; i++) {
    const cx = ((i + 0.2 + alea() * 0.6) / nombre) * LARGEUR_FOND;
    const base = HAUTEUR_FOND * (0.13 + alea() * 0.07);
    const largeur = 55 + (0.21 - base / HAUTEUR_FOND) * 300 + alea() * 25;
    const n = 4 + Math.floor(alea() * 3);
    const boules: Boule[] = [];
    for (let k = 0; k < n; k++) {
      const t = (k / (n - 1)) * 2 - 1;
      const r = largeur * (0.18 + 0.14 * (1 - t * t)) * (0.85 + alea() * 0.3);
      boules.push({ x: cx + (t * largeur) / 2, y: base - r * 0.5, r });
    }
    nuages.push(boules);
  }
  return nuages;
}

/** Les étoiles du ciel de nuit (px de la texture), toutes au-dessus de l'horizon. */
export function planEtoiles(graine = 11, nombre = 420): Array<Boule & { eclat: number }> {
  const alea = hasard(graine);
  return Array.from({ length: nombre }, () => {
    const u = alea() ** 1.4;
    const x = alea() * LARGEUR_FOND;
    return {
      x,
      y: u * HAUTEUR_FOND * (HORIZON - 0.08),
      r: 0.6 + alea() ** 3 * 1.5,
      eclat: (1 - u) * (0.45 + alea() * 0.55),
    };
  });
}

/** Dessine le dégradé et les nuages dans un canvas 2D de LARGEUR_FOND × HAUTEUR_FOND. */
export function peindreFond(
  ctx: CanvasRenderingContext2D,
  c: CouleursFond & { nuage: string; nuageOmbre: string; etoiles?: string | undefined },
) {
  const g = ctx.createLinearGradient(0, 0, 0, HAUTEUR_FOND);
  for (const [p, couleur] of etapesFond(c)) g.addColorStop(p, couleur);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LARGEUR_FOND, HAUTEUR_FOND);

  // La nuit : des étoiles, plus rares et plus pâles vers l'horizon, et pas de nuages.
  if (c.etoiles) {
    ctx.fillStyle = c.etoiles;
    for (const e of planEtoiles()) {
      ctx.globalAlpha = e.eclat;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  const forme = (boules: Boule[], dx: number, dy: number, grossir: number) => {
    ctx.beginPath();
    for (const b of boules) {
      ctx.moveTo(b.x + dx + b.r + grossir, b.y + dy);
      ctx.arc(b.x + dx, b.y + dy, b.r + grossir, 0, Math.PI * 2);
    }
  };
  for (const boules of planNuages()) {
    // Trois copies : la texture se raccorde sans couture au tour complet.
    for (const dx of [-LARGEUR_FOND, 0, LARGEUR_FOND]) {
      ctx.save();
      // Dessous pêche avec ombre douce, puis dessus crème un peu plus haut (liseré de feutrine).
      ctx.shadowColor = 'rgba(110, 140, 190, 0.2)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = c.nuageOmbre;
      forme(boules, dx, 0, 0);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = c.nuage;
      forme(boules, dx, -4, -2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Fenêtre de la texture montrée à l'écran (`texture.repeat.y` et `texture.offset.y`, v = 0 en
 * bas). `plongee` = 0 : caméra au plus bas (le haut de la texture, le ciel) ; 1 : caméra au plus
 * près de la verticale (le bas de la texture, le sol).
 */
export function cadrageFond(plongee: number): { repetitionY: number; decalageY: number } {
  // Courbe : la fenêtre bouge peu autour des vues habituelles (le ciel et ses nuages restent en
  // haut de l'écran), puis descend vite vers le sol quand on regarde à la verticale.
  const p = Math.min(1, Math.max(0, plongee)) ** COURBE_PLONGEE;
  return { repetitionY: FENETRE_FOND, decalageY: (1 - p) * (1 - FENETRE_FOND) };
}

/**
 * Fenêtre horizontale : la largeur de l'écran couvre `aspect × hauteur montrée / LARGEUR_FOND`
 * du tour (pixels carrés), décalée selon l'azimut de la caméra.
 */
export function cadrageTour(
  aspect: number,
  azimut: number,
): { repetition: number; decalage: number } {
  const repetition = (aspect * FENETRE_FOND * HAUTEUR_FOND) / LARGEUR_FOND;
  const tour = azimut / (2 * Math.PI);
  return { repetition, decalage: tour - Math.floor(tour) - repetition / 2 };
}
