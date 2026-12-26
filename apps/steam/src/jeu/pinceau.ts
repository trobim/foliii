import { COUCHE, DEBOUT, type NomImage, type Paysage, type Planche } from '../images';
import { MONDE } from '../regles';

interface Pose {
  angle?: number;
  miroir?: boolean;
  large?: number;
  haut?: number;
  /** De 0 (invisible) à 1. */
  voile?: number;
  /** Un éclat blanc par-dessus, de 0 à 1. */
  blanc?: number;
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

  private tampon(nom: NomImage, h: number, blanc = false): HTMLCanvasElement {
    const cle = `${nom}:${h}:${blanc}`;
    let c = this.tampons.get(cle);
    if (!c) {
      const img = this.images.get(nom)!;
      c = document.createElement('canvas');
      c.height = Math.max(1, Math.ceil(h * this.k));
      c.width = Math.max(1, Math.ceil((c.height * img.naturalWidth) / img.naturalHeight));
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      if (blanc) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#fff8dc';
        g.fillRect(0, 0, c.width, c.height);
      }
      this.tampons.set(cle, c);
    }
    return c;
  }

  /** Le paysage : le dessin du niveau, puis ce qui le prolonge du côté où l'écran est long. */
  fond(
    { base, debout, couche }: Paysage,
    tient: boolean,
    vue: { x: number; y: number; large: number; haut: number },
  ): void {
    const { ctx } = this;
    // Un peu plus que la vue : la secousse ne montre jamais le bord.
    const m = 14;
    ctx.fillStyle = '#7fa54a';
    ctx.fillRect(vue.x - m, vue.y - m, vue.large + 2 * m, vue.haut + 2 * m);
    /** La part visible d'un morceau, posé en (x, y) et pris en (sx, sy). */
    const poser = (
      img: HTMLImageElement,
      [sx, sy, l, h]: readonly [number, number, number, number],
      x: number,
      y: number,
    ): void => {
      const gauche = Math.max(x, vue.x - m);
      const haut = Math.max(y, vue.y - m);
      const large = Math.min(x + l, vue.x + vue.large + m) - gauche;
      const grand = Math.min(y + h, vue.y + vue.haut + m) - haut;
      if (large > 0 && grand > 0)
        ctx.drawImage(
          img,
          sx + gauche - x,
          sy + haut - y,
          large,
          grand,
          gauche,
          haut,
          large,
          grand,
        );
    };
    const { largeur, hauteur } = MONDE;
    poser(base, [0, 0, largeur, hauteur], 0, 0);
    if (tient) {
      const { large, haut, bas, fondu } = DEBOUT;
      const x = (largeur - large) / 2;
      poser(debout, [0, 0, large, haut + fondu], x, -haut);
      poser(debout, [0, haut + fondu, large, fondu + bas], x, hauteur - fondu);
    } else {
      const { cote, large } = COUCHE;
      poser(couche, [0, 0, large, hauteur], -cote, 0);
      poser(couche, [large, 0, large, hauteur], largeur + cote - large, 0);
    }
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
    if (p.blanc) {
      ctx.globalAlpha = p.blanc;
      ctx.drawImage(this.tampon(nom, h, true), -c.width / 2, -c.height);
    }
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

  /** Le prix : un rouage et un nombre, dorés quand on peut payer. `bat` : il palpite. */
  etiquette(x: number, y: number, n: number, assez: boolean, bat: number): void {
    const { ctx } = this;
    const l = n > 99 ? 128 : n > 9 ? 108 : 88;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(bat, bat);
    ctx.beginPath();
    ctx.roundRect(-l / 2, -25, l, 50, 16);
    ctx.fillStyle = assez ? '#ffd76a' : '#4d2d14';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = assez ? '#fff4dc' : '#d29a4b';
    ctx.stroke();
    ctx.fillStyle = assez ? '#43260f' : '#fff4dc';
    ctx.font = "900 38px 'Nunito Variable', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), -l / 2 + 50, 2);
    ctx.restore();
    this.poser('rouage', x + (-l / 2 + 28) * bat, y + 17 * bat, 34, { large: bat, haut: bat });
  }

  /** La taille d'une machine : trois petits rouages, dorés ou éteints. Le dernier gagné saute. */
  tailles(x: number, y: number, taille: number, eveil: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x - 66, y - 21, 132, 42, 21);
    ctx.fillStyle = taille === 3 ? '#a8641c' : '#4d2d14';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = taille === 3 ? '#ffe08a' : '#d29a4b';
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const neuf = i === taille - 1 ? 1 + Math.sin(Math.min(1, eveil * 1.4) * Math.PI) * 1.3 : 1;
      this.poser(i < taille ? 'prix' : 'prix-vide', x + (i - 1) * 40, y + 18 * neuf, 36, {
        large: neuf,
        haut: neuf,
        voile: i < taille ? 1 : 0.45,
      });
    }
  }

  /** Une grosse flèche verte : cette machine peut grandir. Sa pointe est en haut. */
  grandir(x: number, y: number): void {
    this.dessinerFleche(x, y - 74, -0.74, '#8fdc3a', '#2f5a12');
  }

  /** Des rayons dorés qui tournent derrière une machine qui grandit. */
  rayons(x: number, y: number, loin: number, temps: number, force: number): void {
    const { ctx } = this;
    ctx.globalAlpha = Math.min(1, force * 1.5) * 0.8;
    const d = ctx.createRadialGradient(x, y, loin * 0.1, x, y, loin);
    d.addColorStop(0, '#fff6c8');
    d.addColorStop(1, 'rgba(255, 210, 90, 0)');
    ctx.fillStyle = d;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = temps * 1.6 + (i * Math.PI) / 6;
      ctx.moveTo(x, y);
      ctx.arc(x, y, loin, a, a + 0.27);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** L'endroit touché : un rond qui se referme sur lui, puis qui respire. */
  cible(x: number, y: number, age: number): void {
    const { ctx } = this;
    const l = 40 + Math.max(0, 1 - age * 4) * 60 + Math.sin(age * 6) * 4;
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(67, 38, 15, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, l, l * 0.7, 0, 0, 7);
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffe08a';
    ctx.stroke();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 8, 0, 0, 7);
    ctx.fill();
  }
  /** Des miettes de popcorn jusqu'à l'endroit touché. */
  chemin(x: number, y: number, versX: number, versY: number, temps: number): void {
    const l = Math.hypot(versX - x, versY - y);
    for (let d = 62 - ((temps * 90) % 44); d < l - 50; d += 44)
      if (d > 50)
        this.poser('mais-1', x + ((versX - x) * d) / l, y + ((versY - y) * d) / l + 9, 18, {
          voile: 0.9,
        });
  }

  /** Un carré libre : un plus à toucher. */
  plus(x: number, y: number): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x - 20, y);
    ctx.lineTo(x + 20, y);
    ctx.moveTo(x, y - 20);
    ctx.lineTo(x, y + 20);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffe9b0';
    ctx.stroke();
  }

  /** Une flaque de caramel : trois ronds fondus, un bord sombre et deux reflets. */
  flaque(x: number, y: number, rayon: number, part: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = Math.min(1, part * 3) * 0.92;
    ctx.translate(x, y);
    ctx.scale(1, 0.62);
    const ronds = [
      [0, 0, 0.78],
      [-0.5, 0.2, 0.46],
      [0.48, -0.22, 0.48],
      [0.3, 0.42, 0.4],
    ] as const;
    for (const [bord, couleur] of [
      [9, '#8a4310'],
      [0, '#d9822b'],
    ] as const) {
      ctx.beginPath();
      for (const [a, b, r] of ronds) {
        ctx.moveTo((a + r) * rayon + bord, b * rayon);
        ctx.arc(a * rayon, b * rayon, r * rayon + bord, 0, 7);
      }
      ctx.fillStyle = couleur;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(-rayon * 0.3, -rayon * 0.36, rayon * 0.3, rayon * 0.12, -0.3, 0, 7);
    ctx.moveTo(rayon * 0.72, -rayon * 0.3);
    ctx.ellipse(rayon * 0.6, -rayon * 0.3, rayon * 0.12, rayon * 0.07, -0.3, 0, 7);
    ctx.fillStyle = 'rgba(255, 232, 170, 0.75)';
    ctx.fill();
    ctx.restore();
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

  /** Une flèche qui montre le sol : (x, y) est sa pointe. */
  fleche(x: number, y: number): void {
    this.dessinerFleche(x, y, 1, '#ffd76a', '#7a4a20');
  }
  /** `sens` : sa taille ; négatif, elle pointe vers le haut. */
  private dessinerFleche(x: number, y: number, sens: number, fond: string, bord: string): void {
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
      ctx.lineTo(x + dx * sens, y + dy * sens);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = bord;
    ctx.stroke();
    ctx.fillStyle = fond;
    ctx.fill();
  }
}
