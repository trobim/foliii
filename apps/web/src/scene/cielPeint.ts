/**
 * Ciel peint de la Prairie : dégradé pastel et nuages en feutrine, dessinés une seule fois dans
 * une texture qui fait le tour complet de l'île (elle défile quand la caméra tourne). Placé en
 * fond d'écran : les nuages restent dans le ciel, au-dessus de la ferme, quel que soit l'écran.
 * (Retour de Fabio du 12 décembre 2026 : fond à peine visible, nuages trop bas.)
 */

/** Taille de la texture (px) : la largeur couvre un tour complet, la hauteur un écran. */
export const LARGEUR_CIEL = 2048;
export const HAUTEUR_CIEL = 512;

/** Une boule de nuage : centre relatif au nuage et rayon (px de la texture). */
export interface Boule {
  x: number;
  y: number;
  r: number;
}

/** Un nuage peint : centre (px de la texture), boules, et opacité (les lointains sont pâles). */
export interface NuagePeint {
  x: number;
  y: number;
  boules: Boule[];
  opacite: number;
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

/** Un nuage dodu : grosse boule au milieu, boules plus petites sur les côtés, dessous plat. */
function boulesNuage(largeur: number, alea: () => number): Boule[] {
  const boules: Boule[] = [];
  const n = 5 + Math.floor(alea() * 3);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; // -1 (gauche) → 1 (droite)
    const r = largeur * (0.2 + 0.16 * (1 - t * t)) * (0.85 + alea() * 0.3);
    boules.push({ x: (t * largeur) / 2, y: -r * 0.55 - alea() * largeur * 0.06, r });
  }
  return boules;
}

/**
 * Les nuages du ciel. Les grands, au premier plan, flottent dans la bande au-dessus de la ferme
 * (entre 16 % et 38 % de la hauteur de l'écran) ; les petits, plus pâles, plus bas vers l'horizon.
 */
export function planNuages(graine = 7): NuagePeint[] {
  const alea = hasard(graine);
  const nuages: NuagePeint[] = [];
  const lointains = 14;
  for (let i = 0; i < lointains; i++) {
    const largeur = 38 + alea() * 30;
    nuages.push({
      x: ((i + alea() * 0.6) / lointains) * LARGEUR_CIEL,
      y: HAUTEUR_CIEL * (0.42 + alea() * 0.12),
      boules: boulesNuage(largeur, alea),
      opacite: 0.55,
    });
  }
  const proches = 12;
  for (let i = 0; i < proches; i++) {
    const largeur = 62 + alea() * 46;
    nuages.push({
      x: ((i + 0.3 + alea() * 0.4) / proches) * LARGEUR_CIEL,
      y: HAUTEUR_CIEL * (0.16 + alea() * 0.22),
      boules: boulesNuage(largeur, alea),
      opacite: 1,
    });
  }
  return nuages;
}

export interface CouleursCiel {
  haut: string;
  milieu: string;
  bas: string;
  nuage: string;
  nuageOmbre: string;
}

/** Dessine le ciel (dégradé + nuages en feutrine) dans un canvas 2D de LARGEUR_CIEL × HAUTEUR_CIEL. */
export function peindreCiel(ctx: CanvasRenderingContext2D, c: CouleursCiel): void {
  const W = LARGEUR_CIEL;
  const H = HAUTEUR_CIEL;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, c.haut);
  g.addColorStop(0.55, c.milieu);
  g.addColorStop(1, c.bas);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const forme = (n: NuagePeint, dx: number, dy: number, grossir: number) => {
    ctx.beginPath();
    for (const b of n.boules) {
      ctx.moveTo(n.x + dx + b.x + b.r + grossir, n.y + dy + b.y);
      ctx.arc(n.x + dx + b.x, n.y + dy + b.y, b.r + grossir, 0, Math.PI * 2);
    }
  };

  for (const n of planNuages()) {
    // Trois copies (gauche, milieu, droite) : la texture se raccorde sans couture au tour complet.
    for (const dx of [-W, 0, W]) {
      ctx.save();
      ctx.globalAlpha = n.opacite;
      // Ombre douce sous le nuage, puis le dessous pêche, puis le dessus crème un peu plus haut :
      // un liseré chaud reste visible en bas, comme une couture de feutrine.
      ctx.shadowColor = 'rgba(110, 140, 190, 0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = c.nuageOmbre;
      forme(n, dx, 0, 0);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = c.nuage;
      forme(n, dx, -5, -3);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Réglage de la texture pour une vue : la largeur de l'écran couvre `aspect / 4` du tour
 * (pixels carrés : la hauteur de l'écran = HAUTEUR_CIEL), décalée selon l'azimut de la caméra.
 */
export function cadrageCiel(
  aspect: number,
  azimut: number,
): { repetition: number; decalage: number } {
  const repetition = (aspect * HAUTEUR_CIEL) / LARGEUR_CIEL;
  const tour = azimut / (2 * Math.PI);
  const decalage = tour - Math.floor(tour) - repetition / 2;
  return { repetition, decalage };
}
