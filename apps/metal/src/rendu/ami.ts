import { MONTURE, SOL, tenue, type Heros, type Joueur, type Niveau, type VueAmi } from '../regles';
import { dessinerAvion } from './nuages';
import { dessinerMonture } from './prehistoire';
import type { NomSprite, Planches } from './sprites';
import { poser } from './sprites';

/** L'ami d'un défi, dans l'image : son héros transparent et mauve, puis son arme plantée là où il est tombé. */
export interface AmiVu {
  heros: Heros;
  pseudo: string;
  vue: VueAmi;
}
const MAUVE = '#c4a0ff';
export const MAUVE_CLAIR = '#d9c6ff';
const COURSE = ['course1', 'repos', 'course3', 'repos'] as const;
const AUTOUR = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;
/** La petite toile où on le teinte, et la place de ses pieds dedans. */
const [L, H, PX, PY] = [240, 180, 110, 116];

export class DessinAmi {
  private readonly plein = toile();
  private readonly contour = toile();

  constructor(private readonly p: Planches) {}

  dessiner(ctx: CanvasRenderingContext2D, ami: AmiVu, niveau: Niveau, t: number): void {
    const { vue, heros } = ami;
    if (vue.fini === 'tombe') return this.guitare(ctx, vue.x, Math.min(vue.y, SOL));
    if (vue.fini) return;
    this.preparer(heros, vue, niveau, t);
    const [x, y] = [Math.round(vue.x) - PX, Math.round(vue.y) - PY];
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.drawImage(this.contour.canvas, x, y);
    ctx.globalAlpha = 0.7;
    ctx.drawImage(this.plein.canvas, x, y);
    ctx.restore();
  }

  /** Le héros dans la petite toile, teinté ; sa silhouette dans l'autre. */
  private preparer(heros: Heros, vue: VueAmi, niveau: Niveau, t: number): void {
    const c = this.plein;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, L, H);
    const retourne = vue.dir < 0;
    const court = vue.court && vue.auSol && !vue.selle;
    const pas = Math.floor(t / 5) % 4;
    const nom = (pose: string): NomSprite => `${heros}-${pose}` as NomSprite;
    const pose = vue.elan ? 'elan' : !vue.auSol ? 'saut' : court ? COURSE[pas]! : 'repos';
    const y = PY - (court && pas % 2 ? 2 : 0);
    poser(c, this.p, nom(pose), PX, y + 3 - (vue.selle ? MONTURE.selle : 0), { retourne });
    // Les mêmes bras que les siens ; `elan` n'y change que la glissade, déjà dans sa pose.
    const { selle, auSol } = vue;
    const lui = { heros, selle, auSol, elan: 0, x: PX, y: PY, vy: 0, ko: false, invincible: 0 };
    const j = { ...lui, avion: Number(vue.avion) } as Joueur;
    const bras = tenue(j);
    const angle = retourne ? -vue.visee : vue.visee;
    poser(c, this.p, nom('arme'), PX + bras.x * vue.dir, y + bras.y, { retourne, angle });
    if (selle && niveau.monture) dessinerMonture(c, this.p, niveau.monture, j, t);
    // Déjà en l'air, où qu'il soit dans cette petite toile.
    if (vue.avion && niveau.vol) dessinerAvion(c, this.p, niveau.vol, j, t);
    const s = this.contour;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, L, H);
    // Un trait d'un pixel autour de lui, sans rien dessous : on voit le décor à travers.
    for (const [dx, dy] of AUTOUR) s.drawImage(c.canvas, dx, dy);
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = MAUVE;
    s.fillRect(0, 0, L, H);
    s.globalCompositeOperation = 'destination-out';
    s.drawImage(c.canvas, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(196, 160, 255, 0.35)';
    c.fillRect(0, 0, L, H);
  }

  private guitare(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(-Math.PI / 2 + 0.12);
    ctx.shadowColor = '#b48cff';
    ctx.shadowBlur = 12;
    // Posée par le bas du corps, le manche en l'air.
    poser(ctx, this.p, 'guitare', 58, 24);
    ctx.restore();
  }
}

function toile(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  [c.width, c.height] = [L, H];
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
