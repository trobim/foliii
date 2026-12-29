import type { Grains } from './grains';

/** Les explosions, les blocs qui volent et le feu : rien que du dessin, les règles n'en savent rien. */

const COUCHES = {
  feu: ['#a31b10', '#e8321a', '#ff8a1a', '#ffd92e', '#fff8c4'],
  glace: ['#1f5f9e', '#3f9be0', '#7fd4f7', '#c9f3ff', '#ffffff'],
} as const;
const ETAPES = 5;
const DUREE_BOUM = 0.4;

const disque = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void => {
  for (let y = -Math.floor(r); y <= r; y++) {
    const l = Math.round(Math.sqrt(r * r - y * y));
    ctx.fillRect(Math.round(cx) - l, Math.round(cy) + y, l * 2, 1);
  }
};
const dessins = new Map<string, HTMLCanvasElement>();
/** Une grosse boule bosselée et ses pointes, dessinée une fois par taille et par étape. */
function dessinBoum(r: number, etape: number, glace: boolean): HTMLCanvasElement {
  const cle = `${r} ${etape} ${glace}`;
  const deja = dessins.get(cle);
  if (deja) return deja;
  const c = document.createElement('canvas');
  const m = Math.ceil(r * 1.6) + 2;
  c.width = c.height = m * 2;
  const ctx = c.getContext('2d')!;
  const part = [0.5, 0.85, 1, 1, 0.85][etape]!;
  const couleurs = COUCHES[glace ? 'glace' : 'feu'];
  if (etape < 4) {
    ctx.fillStyle = couleurs[0];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3;
      const loin = r * part * (k % 2 ? 1.55 : 1.3);
      for (let d = 0; d < loin; d++) {
        const l = Math.max(1, Math.round((1 - d / loin) * r * 0.24));
        ctx.fillRect(
          Math.round(m + Math.cos(a) * d - l / 2),
          Math.round(m + Math.sin(a) * d - l / 2),
          l,
          l,
        );
      }
    }
  }
  const tailles = [1, 0.9, 0.74, 0.54, 0.3];
  couleurs.forEach((couleur, i) => {
    // En s'éteignant, elle perd d'abord son cœur.
    if (etape === 4 && i > 2) return;
    const R = r * part * tailles[i]!;
    ctx.fillStyle = couleur;
    disque(ctx, m, m, R * 0.8);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + i * 0.35;
      disque(ctx, m + Math.cos(a) * R * 0.64, m + Math.sin(a) * R * 0.64, R * 0.36);
    }
  });
  dessins.set(cle, c);
  return c;
}

interface Boum {
  x: number;
  y: number;
  r: number;
  glace: boolean;
  age: number;
}
interface Debris {
  img: CanvasImageSource;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  age: number;
  duree: number;
}
export interface Flamme<B> {
  bloc: B;
  reste: number;
  taille: number;
}

export class Ravage<B extends { x: number; y: number }> {
  private boums: Boum[] = [];
  private debris: Debris[] = [];
  private flammes: Flamme<B>[] = [];
  constructor(private readonly grains: Grains) {}

  vider(): void {
    this.boums = [];
    this.debris = [];
    this.flammes = [];
  }
  boum(x: number, y: number, r: number, glace: boolean): void {
    if (this.boums.length > 14) this.boums.shift();
    this.boums.push({ x, y, r: Math.max(8, Math.round((r * 1.7) / 3) * 3), glace, age: 0 });
  }
  /** Un bloc entier s'envole en tournant, loin de l'explosion (`de`). */
  jeter(img: CanvasImageSource, x: number, y: number, de: { x: number; y: number } | null): void {
    if (this.debris.length > 34) this.debris.shift();
    const dx = de ? x - de.x : (Math.random() - 0.5) * 6;
    const dy = de ? y - de.y : 0;
    const l = Math.hypot(dx, dy) || 1;
    const force = de ? 70 + Math.random() * 80 : 25;
    this.debris.push({
      img,
      x,
      y,
      vx: (dx / l) * force + (Math.random() - 0.5) * 50,
      vy: (dy / l) * force * 0.5 - (de ? 70 + Math.random() * 90 : 30),
      a: 0,
      va: (Math.random() - 0.5) * 14,
      age: 0,
      duree: 1.7 + Math.random() * 0.8,
    });
  }
  /** Ce bloc brûle quelques secondes ; il ne s'abîme pas. */
  bruler(bloc: B): void {
    if (this.flammes.length > 11 || this.flammes.some((f) => f.bloc === bloc)) return;
    this.flammes.push({ bloc, reste: 4 + Math.random() * 5, taille: 8 + Math.random() * 5 });
  }
  /** `sol` : la hauteur du sol à cet endroit. `tient` : le bloc est encore là. */
  avancer(dt: number, sol: (x: number, y: number) => number, tient: (b: B) => boolean): void {
    for (const b of this.boums) b.age += dt;
    this.boums = this.boums.filter((b) => b.age < DUREE_BOUM);
    for (const d of this.debris) {
      d.age += dt;
      d.vy += 330 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.a += d.va * dt;
      const bas = sol(d.x, d.y) - 5;
      if (d.vy > 0 && d.y > bas) {
        d.y = bas;
        if (d.vy > 60) this.grains.fumee(d.x, d.y + 5, 2, 16);
        d.vy *= -0.35;
        d.vx *= 0.6;
        d.va *= 0.5;
      }
    }
    this.debris = this.debris.filter((d) => d.age < d.duree);
    for (const f of this.flammes) {
      f.reste -= dt;
      if (Math.random() < dt * 3)
        this.grains.fumee(f.bloc.x + 7, f.bloc.y - f.taille, 1, 6, [
          '#8b8490',
          '#6b6470',
          '#554e5a',
        ]);
    }
    this.flammes = this.flammes.filter((f) => f.reste > 0 && tient(f.bloc));
  }
  dessinerFeu(ctx: CanvasRenderingContext2D, t: number): void {
    for (const f of this.flammes) {
      const h = Math.round(f.taille * Math.min(1, f.reste));
      const [x, y] = [Math.round(f.bloc.x) + 7, Math.round(f.bloc.y) + 1];
      for (const [couleur, part] of [
        ['#e8431f', 1],
        ['#ff9a2a', 0.72],
        ['#ffe05a', 0.42],
      ] as const) {
        ctx.fillStyle = couleur;
        const H = h * part;
        for (let k = 0; k < H; k++) {
          const u = k / H;
          // Large en bas, une pointe qui danse en haut.
          const l = Math.max(1, Math.round((1 - u) * (0.7 + u) * 9 * part));
          const danse = Math.round(Math.sin(t * 13 + k * 0.7 + f.bloc.x) * u * 2);
          ctx.fillRect(x - (l >> 1) + danse, y - k - 1, l, 1);
        }
      }
    }
  }
  dessiner(ctx: CanvasRenderingContext2D): void {
    for (const b of this.boums) {
      const img = dessinBoum(b.r, Math.min(4, Math.floor((b.age / DUREE_BOUM) * ETAPES)), b.glace);
      ctx.drawImage(img, Math.round(b.x - img.width / 2), Math.round(b.y - img.height / 2));
    }
    for (const d of this.debris) {
      // Il clignote avant de disparaître.
      if (d.duree - d.age < 0.5 && Math.floor(d.age * 16) % 2) continue;
      ctx.save();
      ctx.translate(Math.round(d.x), Math.round(d.y));
      // Seize angles : le pixel reste franc.
      ctx.rotate((Math.round(d.a / (Math.PI / 8)) * Math.PI) / 8);
      ctx.drawImage(d.img, -7, -7);
      ctx.restore();
    }
  }
}

/** La caméra : elle s'approche de ce qui vole, puis recule. `x` et `y` : de 0 à 1, dans l'image. */
export class Camera {
  private z = 1;
  private x = 0.5;
  private y = 0.5;
  private ecrit = '';
  constructor(private readonly toile: HTMLElement) {}
  /** `presse` : un doigt vise déjà, il faut tout revoir vite. */
  avancer(dt: number, but: { x: number; y: number; z: number } | null, presse: boolean): void {
    const vers = but ?? { x: this.x, y: this.y, z: 1 };
    const part = 1 - Math.exp(-dt * (but ? 3.2 : presse ? 14 : 2.6));
    // De loin, elle peut sauter d'un point à l'autre : ça ne se voit pas.
    const vite = this.z < 1.02 ? 1 : part;
    this.x += (vers.x - this.x) * vite;
    this.y += (vers.y - this.y) * vite;
    this.z += (vers.z - this.z) * part;
    if (!but && this.z < 1.004) this.z = 1;
    this.appliquer();
  }
  remettre(): void {
    this.z = 1;
    this.appliquer();
  }
  private appliquer(): void {
    const { z } = this;
    // Jamais au-delà du bord de l'image.
    const place = (f: number): string =>
      `${(Math.max(1 - z, Math.min(0, 0.5 - f * z)) * 100).toFixed(2)}%`;
    const t =
      z === 1 ? 'none' : `translate(${place(this.x)}, ${place(this.y)}) scale(${z.toFixed(4)})`;
    if (t === this.ecrit) return;
    this.ecrit = t;
    this.toile.style.setProperty('transform', t);
  }
}
