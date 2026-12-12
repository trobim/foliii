/**
 * Ciel peint de la Prairie : dégradé pastel et nuages en feutrine, dessinés une seule fois dans
 * une texture qui fait le tour complet de l'île (elle défile quand la caméra tourne). Placé en
 * fond d'écran : les nuages restent dans le ciel, au-dessus de la ferme, quel que soit l'écran.
 * (Retour de Fabio du 12 décembre 2026 : fond à peine visible, nuages trop bas.)
 */

/**
 * Taille de la texture (px) : la largeur couvre un tour complet ; la hauteur, deux écrans, du
 * ciel (en haut) jusqu'à la mer de nuages sous l'île (en bas). L'écran en montre une fenêtre de
 * FENETRE_CIEL px de haut, qui glisse vers le bas quand la caméra regarde plus à la verticale :
 * vue de dessus, on voit la mer de nuages sous l'île, plus le ciel (retour de Fabio du
 * 12 décembre 2026).
 */
export const LARGEUR_CIEL = 2048;
export const HAUTEUR_CIEL = 1024;
export const FENETRE_CIEL = 512;
/** Début de la mer de nuages (part de la hauteur de la texture). */
export const DEBUT_MER = 0.58;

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
 * Les nuages du ciel. Avec la caméra de départ, les grands flottent dans la bande au-dessus de la
 * ferme ; les petits, plus pâles, plus bas vers la mer de nuages.
 */
export function planNuages(graine = 7): NuagePeint[] {
  const alea = hasard(graine);
  const nuages: NuagePeint[] = [];
  const lointains = 14;
  for (let i = 0; i < lointains; i++) {
    const largeur = 38 + alea() * 30;
    nuages.push({
      x: ((i + alea() * 0.6) / lointains) * LARGEUR_CIEL,
      y: HAUTEUR_CIEL * (0.44 + alea() * 0.07),
      boules: boulesNuage(largeur, alea),
      opacite: 0.55,
    });
  }
  const proches = 12;
  for (let i = 0; i < proches; i++) {
    const largeur = 62 + alea() * 46;
    nuages.push({
      x: ((i + 0.3 + alea() * 0.4) / proches) * LARGEUR_CIEL,
      y: HAUTEUR_CIEL * (0.33 + alea() * 0.08),
      boules: boulesNuage(largeur, alea),
      opacite: 1,
    });
  }
  return nuages;
}

/**
 * La mer de nuages sous l'île : des rangées de boules serrées, de plus en plus grosses vers le
 * bas (plus proches), qui couvrent tout le bas de la texture.
 */
export function planMer(graine = 11): Boule[][] {
  const alea = hasard(graine);
  const rangees: Boule[][] = [];
  let y = HAUTEUR_CIEL * DEBUT_MER;
  for (let k = 0; y < HAUTEUR_CIEL + 80; k++) {
    const r = 34 + k * 9;
    const rangee: Boule[] = [];
    const pas = r * 1.25;
    const n = Math.ceil(LARGEUR_CIEL / pas);
    const decale = alea() * pas;
    for (let i = 0; i < n; i++) {
      rangee.push({
        x: decale + i * (LARGEUR_CIEL / n),
        y: y + (alea() - 0.5) * r * 0.35,
        r: r * (0.85 + alea() * 0.3),
      });
    }
    rangees.push(rangee);
    y += r * 0.9;
  }
  return rangees;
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
  g.addColorStop(0.3, c.haut);
  g.addColorStop(0.5, c.milieu);
  g.addColorStop(DEBUT_MER, c.bas);
  g.addColorStop(1, c.nuageOmbre);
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

  // Mer de nuages : chaque rangée recouvre le bas de la précédente (plus proche).
  for (const rangee of planMer()) {
    for (const dx of [-W, 0, W]) {
      ctx.save();
      ctx.shadowColor = 'rgba(110, 140, 190, 0.2)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = c.nuageOmbre;
      ctx.beginPath();
      for (const b of rangee) {
        ctx.moveTo(b.x + dx + b.r, b.y);
        ctx.arc(b.x + dx, b.y, b.r, 0, Math.PI * 2);
      }
      ctx.rect(dx, Math.min(...rangee.map((b) => b.y)), W, H);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = c.nuage;
      ctx.beginPath();
      for (const b of rangee) {
        const r = b.r * 0.9;
        ctx.moveTo(b.x + dx + r, b.y - b.r * 0.12);
        ctx.arc(b.x + dx, b.y - b.r * 0.12, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Réglage de la texture pour une vue. Horizontalement, la largeur de l'écran couvre
 * `aspect × FENETRE_CIEL / LARGEUR_CIEL` du tour (pixels carrés), décalée selon l'azimut.
 * Verticalement, la fenêtre glisse selon l'inclinaison : `plongee` = 0 quand la caméra est au
 * plus bas (on voit le ciel), 1 quand elle est au plus près de la verticale (mer de nuages).
 * Valeurs pour `texture.repeat` et `texture.offset` (v = 0 en bas de la texture).
 */
export function cadrageCiel(
  aspect: number,
  azimut: number,
  plongee: number,
): { repetition: number; decalage: number; repetitionY: number; decalageY: number } {
  const repetition = (aspect * FENETRE_CIEL) / LARGEUR_CIEL;
  const tour = azimut / (2 * Math.PI);
  const decalage = tour - Math.floor(tour) - repetition / 2;
  const repetitionY = FENETRE_CIEL / HAUTEUR_CIEL;
  const p = Math.min(1, Math.max(0, plongee));
  // Haut de la fenêtre à p × (HAUTEUR - FENETRE) px du haut de la texture.
  const decalageY = 1 - repetitionY - (p * (HAUTEUR_CIEL - FENETRE_CIEL)) / HAUTEUR_CIEL;
  return { repetition, decalage, repetitionY, decalageY };
}
