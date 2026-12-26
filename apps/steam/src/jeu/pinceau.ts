import type { NomImage, Planche } from '../images';

interface Pose {
  angle?: number;
  miroir?: boolean;
  large?: number;
  haut?: number;
  /** De 0 (invisible) à 1. */
  voile?: number;
}

/** Tout ce qui se dessine, en pas du village. Chaque image est réduite une fois, à la bonne taille. */
export class Pinceau {
  private k = 1;
  private ox = 0;
  private oy = 0;
  private readonly tampons = new Map<string, HTMLCanvasElement>();

  constructor(
    readonly ctx: CanvasRenderingContext2D,
    private readonly images: Planche,
  ) {}

  echelle(k: number): void {
    if (k !== this.k) this.tampons.clear();
    this.k = k;
  }
  placer(ox: number, oy: number): void {
    this.ox = ox;
    this.oy = oy;
    this.ctx.setTransform(this.k, 0, 0, this.k, ox, oy);
  }

  private tampon(nom: NomImage, h: number, dessin?: CanvasImageSource): HTMLCanvasElement {
    const cle = `${nom}:${h}`;
    let c = this.tampons.get(cle);
    if (!c) {
      const img = this.images.get(nom)!;
      c = document.createElement('canvas');
      c.height = Math.max(1, Math.ceil(h * this.k));
      c.width = Math.max(1, Math.ceil((c.height * img.naturalWidth) / img.naturalHeight));
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(dessin ?? img, 0, 0, c.width, c.height);
      this.tampons.set(cle, c);
    }
    return c;
  }

  fond(
    nom: NomImage,
    large: number,
    haut: number,
    vue: { x: number; y: number; large: number; haut: number },
  ): void {
    // Un peu plus que la vue : la secousse ne montre jamais le bord.
    const m = 14;
    const x = Math.max(0, vue.x - m);
    const y = Math.max(0, vue.y - m);
    const l = Math.min(large - x, vue.large + 2 * m);
    const h = Math.min(haut - y, vue.haut + 2 * m);
    this.ctx.fillStyle = '#7fa54a';
    this.ctx.fillRect(vue.x - m, vue.y - m, vue.large + 2 * m, vue.haut + 2 * m);
    this.ctx.drawImage(this.images.get(nom)!, x, y, l, h, x, y, l, h);
  }

  /** Une image debout : (x, y) est le milieu de son pied, `h` sa hauteur. */
  poser(nom: NomImage, x: number, y: number, h: number, pose: number | Pose = {}): void {
    const { ctx, k } = this;
    const c = this.tampon(nom, h);
    // Un simple nombre : elle tourne sur elle-même, autour de son milieu.
    const seul = typeof pose === 'number';
    const p: Pose = seul ? { angle: pose } : pose;
    const [cos, sin] = [Math.cos(p.angle ?? 0), Math.sin(p.angle ?? 0)];
    const [ex, ey] = [(p.miroir ? -1 : 1) * (p.large ?? 1), p.haut ?? 1];
    const pied = seul ? y - h / 2 : y;
    ctx.setTransform(cos * ex, sin * ex, -sin * ey, cos * ey, x * k + this.ox, pied * k + this.oy);
    const avant = ctx.globalAlpha;
    if (p.voile !== undefined) ctx.globalAlpha = p.voile;
    ctx.drawImage(c, -c.width / 2, seul ? -c.height / 2 : -c.height);
    ctx.globalAlpha = avant;
    this.placer(this.ox, this.oy);
  }

  /** Le petit cochon à casquette de l'atelier, pris dans son image. */
  copain(x: number, y: number, sens: number, angle: number): void {
    const { ctx } = this;
    const img = this.images.get('atelier-1')!;
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(-sens, 1);
    ctx.beginPath();
    ctx.ellipse(0, -36, 33, 38, 0, 0, 7);
    ctx.clip();
    ctx.drawImage(img, w * 0.56, h * 0.1, w * 0.4, h * 0.56, -36, -76, 72, 80);
    ctx.restore();
  }

  ombre(x: number, y: number, large: number): void {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(38, 40, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y, large / 2, large / 5, 0, 0, 7);
    ctx.fill();
  }

  carre(x: number, y: number, cote: number, part: number, ici: boolean): void {
    const { ctx } = this;
    const [l, h] = [cote, cote * 0.82];
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.roundRect(-l / 2, -h / 2, l, h, 20);
    ctx.fillStyle = ici ? 'rgba(255, 220, 120, 0.42)' : 'rgba(60, 40, 15, 0.26)';
    ctx.fill();
    if (part > 0) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 205, 80, 0.75)';
      ctx.fillRect(-l / 2, h / 2 - h * part, l, h * part);
      ctx.restore();
    }
    ctx.setLineDash([20, 12]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffe9a8';
    ctx.stroke();
    ctx.restore();
  }

  /** Le prix : un rouage et un nombre, dorés quand on peut payer. */
  etiquette(x: number, y: number, n: number, assez: boolean): void {
    const { ctx } = this;
    const l = n > 99 ? 128 : n > 9 ? 108 : 88;
    ctx.beginPath();
    ctx.roundRect(x - l / 2, y - 25, l, 50, 16);
    ctx.fillStyle = assez ? '#ffd76a' : '#4d2d14';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = assez ? '#fff4dc' : '#d29a4b';
    ctx.stroke();
    this.poser('rouage', x - l / 2 + 28, y + 17, 34);
    ctx.fillStyle = assez ? '#43260f' : '#fff4dc';
    ctx.font = "900 38px 'Nunito Variable', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), x - l / 2 + 50, y + 2);
  }

  jauge(x: number, y: number, large: number, part: number, icone?: NomImage): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x - large / 2, y - 13, large, 26, 13);
    ctx.fillStyle = '#4d2d14';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f6d08a';
    ctx.stroke();
    const plein = Math.max(0, large - 10) * part;
    if (plein > 4) {
      ctx.beginPath();
      ctx.roundRect(x - large / 2 + 5, y - 8, plein, 16, 8);
      ctx.fillStyle = part > 0.6 ? '#8fc93a' : part > 0.3 ? '#ffc52e' : '#ff8a2e';
      ctx.fill();
    }
    if (icone) this.poser(icone, x - large / 2, y + 26, 52);
  }

  fleche(x: number, y: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const [dx, dy] of [
      [-44, -46],
      [-18, -46],
      [-18, -100],
      [18, -100],
      [18, -46],
      [44, -46],
    ] as const)
      ctx.lineTo(x + dx, y + dy);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#7a4a20';
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.fill();
  }
}
