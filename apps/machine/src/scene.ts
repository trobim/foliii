import type { Images, NomImage } from './images';
import {
  angleDe,
  auCrochet,
  CROCHET,
  ETOILE,
  GLACE,
  GRAIN,
  HAUTEUR,
  LARGEUR,
  LOUPE,
  neuve,
  OBJETS,
  ANGLES,
  POELE,
  PORTE,
  SEAU,
  SOL,
  tracer,
  type Essai,
  type Objet,
  type Piece,
  type Point,
  type Rayon,
} from './regles';

/** Ce que le décor montre de chaque côté de la salle, pour les écrans larges. */
export const COTE = 208;
/** Où chaque objet attend dans le tiroir. */
export const CASES: Readonly<Record<Objet, Point>> = {
  loupe: { x: 170, y: 700 },
  seau: { x: 440, y: 700 },
  rampe: { x: 690, y: 700 },
  ressort: { x: 932, y: 700 },
  miroir: { x: 1130, y: 700 },
};
export const BOUTON: Point = { x: 1270, y: 700 };
/** La taille de chaque image dans la salle, et son point d'accroche (de 0 à 1). */
const DESSINS: Readonly<Record<Objet, { l: number; h: number; ax: number; ay: number }>> = {
  loupe: { l: 100, h: 164, ax: 0.5, ay: 0.31 },
  seau: { l: 128, h: 110, ax: 0.5, ay: 0.64 },
  rampe: { l: 284, h: 36, ax: 0.5, ay: 0.5 },
  ressort: { l: 84, h: 122, ax: 0.5, ay: 0.5 },
  miroir: { l: 24, h: 104, ax: 0.5, ay: 0.5 },
};
const PETIT: Readonly<Record<Objet, number>> = {
  loupe: 0.62,
  seau: 0.85,
  rampe: 0.72,
  ressort: 0.82,
  miroir: 0.92,
};

/** La lumière qui a passé la loupe se perd au bout de cette distance. */
const DISPERSE = 170;

interface Eclat extends Point {
  vx: number;
  vy: number;
  a: number;
  va: number;
  image: NomImage | null;
  vie: number;
  /** Là où il se pose. */
  sol: number;
}

export interface Vue {
  pieces: readonly Piece[];
  /** Rangés : dans le tiroir. */
  tiroir: readonly Objet[];
  main: Piece | null;
  /** Lâcher ici range l'objet. */
  range: boolean;
  essai: Essai | null;
}

/** Peint la salle. Rien ici ne décide de quoi que ce soit : tout vient de `regles`. */
export class Scene {
  private readonly c: CanvasRenderingContext2D;
  echelle = 1;
  private ox = 0;
  private oy = 0;
  private jour = 0;
  private eclats: Eclat[] = [];
  private t = 0;
  private rayon: Rayon | null = null;
  private rayonDe = '';
  /** Les deux décors, prêts à la taille de l'écran. */
  private readonly decors = new Map<HTMLImageElement, HTMLCanvasElement>();

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly im: Images,
    private readonly calme: boolean,
  ) {
    this.c = toile.getContext('2d', { alpha: false })!;
  }

  mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.toile.width = Math.round(l * dpr);
    this.toile.height = Math.round(h * dpr);
    this.echelle = Math.min(l / LARGEUR, h / HAUTEUR);
    this.ox = (l - LARGEUR * this.echelle) / 2;
    this.oy = h - HAUTEUR * this.echelle;
    this.decors.clear();
  }
  versEcran = (p: Point): Point => ({
    x: this.ox + p.x * this.echelle,
    y: this.oy + p.y * this.echelle,
  });
  versSalle = (p: Point): Point => ({
    x: (p.x - this.ox) / this.echelle,
    y: (p.y - this.oy) / this.echelle,
  });

  eteindre(): void {
    this.jour = 0;
    this.eclats = [];
  }
  /** Ce qui vient d'arriver dans la machine. */
  montrer(evenements: Essai['evenements']): void {
    for (const { quoi, x, y } of evenements) {
      if (quoi === 'plouf') this.semer(4, x, y, 60, null);
      if (quoi === 'etoile') this.semer(16, x, y, 190, null);
      if (quoi === 'pop') {
        this.jour = 0.001;
        for (let i = 0; i < (this.calme ? 14 : 46); i++) {
          const image = (['mais1', 'mais2', 'mais3'] as const)[i % 3]!;
          this.eclats.push({
            x: x + Math.random() * 60 - 30,
            y: POELE.bord,
            vx: Math.random() * 520 - 330,
            vy: -320 - Math.random() * 420,
            a: Math.random() * 6,
            va: Math.random() * 10 - 5,
            image,
            vie: 1,
            sol: SOL - 4 + Math.random() * 14,
          });
        }
      }
    }
  }
  private semer(n: number, x: number, y: number, v: number, image: NomImage | null): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.eclats.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - v * 0.6,
        a: 0,
        va: 0,
        image,
        vie: v > 100 ? 1 : 0.35,
        sol: Infinity,
      });
    }
  }

  peindre(vue: Vue, dt: number): void {
    const { c } = this;
    this.t += dt;
    if (this.jour > 0) this.jour = Math.min(1, this.jour + dt / 0.9);
    const dpr = this.toile.width / this.toile.clientWidth;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#171c33';
    c.fillRect(0, 0, this.toile.clientWidth, this.toile.clientHeight);
    c.translate(this.ox, this.oy);
    c.scale(this.echelle, this.echelle);
    if (this.jour < 1) this.fond(this.im.nuit, 1);
    if (this.jour > 0) this.fond(this.im.jour, this.jour);

    const e = vue.essai;
    const pieces = e?.pieces ?? vue.pieces;
    const toutes = vue.main && !vue.range && !e ? [...pieces, vue.main] : pieces;
    const [glace, tire] = [e?.glace ?? 1, e?.tire ?? 0];

    this.corde(tire);
    this.porte(tire);
    if (!e?.etoile) this.etoile();
    this.glace(glace);
    for (const p of toutes) if (p.objet !== 'loupe') this.piece(p, tire, e?.eau ?? 0);
    this.lumiere(this.suivre(toutes, glace, tire), glace > 0);
    for (const p of toutes) if (p.objet === 'loupe') this.piece(p, tire, 0);
    if (!e) for (const p of vue.pieces) this.tournable(p);
    if (e) this.gouttes(e);
    if (e?.fin !== 'pop') this.grain(e);
    for (const objet of vue.tiroir) this.range(objet);
    if (vue.main && vue.range) this.piece(vue.main, 0, 0, 0.7);
    this.avancerEclats(dt);
  }

  private fond(im: HTMLImageElement, alpha: number): void {
    let decor = this.decors.get(im);
    if (!decor) {
      decor = document.createElement('canvas');
      decor.width = this.toile.width;
      decor.height = this.toile.height;
      const c = decor.getContext('2d', { alpha: false })!;
      c.setTransform(this.c.getTransform());
      this.decorer(c, im);
      this.decors.set(im, decor);
    }
    this.c.save();
    this.c.resetTransform();
    this.c.globalAlpha = alpha;
    this.c.drawImage(decor, 0, 0);
    this.c.restore();
  }
  private decorer(c: CanvasRenderingContext2D, im: HTMLImageElement): void {
    // Au-dessus de la poutre et au-delà des côtés, sur les écrans carrés ou très longs.
    const haut = this.oy / this.echelle;
    const e = im.naturalHeight / HAUTEUR;
    for (let y = 0, i = 0; y < haut; y += 44, i++) {
      c.drawImage(im, 0, 2, im.naturalWidth, 20 * e, -COTE, -y - 44, LARGEUR + 2 * COTE, 44);
      c.fillStyle = `rgb(12 12 26 / ${Math.min(0.75, 0.3 + i * 0.12)})`;
      c.fillRect(-COTE, -y - 44, LARGEUR + 2 * COTE, 45);
      c.fillStyle = 'rgb(0 0 0 / 0.5)';
      c.fillRect(-COTE, -y - 3, LARGEUR + 2 * COTE, 4);
    }
    const reste = this.ox / this.echelle - COTE;
    if (reste > 0) {
      c.drawImage(im, 0, 0, 4, im.naturalHeight, -COTE - reste, 0, reste + 1, HAUTEUR);
      const l = im.naturalWidth;
      c.drawImage(im, l - 4, 0, 4, im.naturalHeight, LARGEUR + COTE - 1, 0, reste + 1, HAUTEUR);
    }
    c.drawImage(im, -COTE, 0, LARGEUR + 2 * COTE, HAUTEUR);
  }

  /** Le trajet de la lumière ne se recalcule que si quelque chose a bougé. */
  private suivre(pieces: readonly Piece[], glace: number, tire: number): Rayon {
    const cle = `${glace > 0}|${tire}|${pieces.map((p) => `${p.objet}${p.x},${p.y},${p.cran}`).join()}`;
    if (cle !== this.rayonDe || !this.rayon) {
      this.rayonDe = cle;
      this.rayon = tracer(pieces, glace, tire);
    }
    return this.rayon;
  }

  private lumiere(r: Rayon, glace: boolean): void {
    const { c } = this;
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i + 1 < r.points.length; i++) {
      const [a, b] = [r.points[i]!, r.points[i + 1]!];
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      if (long < 1) continue;
      const [nx, ny] = [-(b.y - a.y) / long, (b.x - a.x) / long];
      const serre = r.loupe !== null && i >= r.loupe;
      const foyer = serre && i === r.loupe && r.foyer ? r.foyer : null;
      // Passé le point brûlant, la lumière s'éparpille et s'éteint.
      const eteinte = (p: Point, q: Point, force: number, bout: number): CanvasGradient => {
        const g = c.createLinearGradient(p.x, p.y, q.x, q.y);
        g.addColorStop(0, `rgb(255 210 110 / ${force})`);
        g.addColorStop(1, `rgb(255 210 110 / ${force * bout})`);
        return g;
      };
      const pave = (p: Point, lp: number, q: Point, lq: number, plein: CanvasGradient): void => {
        c.beginPath();
        c.moveTo(p.x + nx * lp, p.y + ny * lp);
        c.lineTo(q.x + nx * lq, q.y + ny * lq);
        c.lineTo(q.x - nx * lq, q.y - ny * lq);
        c.lineTo(p.x - nx * lp, p.y - ny * lp);
        c.fillStyle = plein;
        c.fill();
      };
      // Des couches de plus en plus étroites : le bord du rayon reste doux.
      for (let n = 1; n <= 7; n++) {
        const k = n / 7;
        const f = 0.095;
        if (foyer) {
          pave(a, 38 * k, foyer, 4 * k, eteinte(a, foyer, f, 2.6));
          const apres = Math.min(DISPERSE, Math.hypot(b.x - foyer.x, b.y - foyer.y));
          const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
          const loin = { x: foyer.x + ux * apres, y: foyer.y + uy * apres };
          pave(
            foyer,
            4 * k,
            loin,
            (4 + apres * 0.36) * k,
            eteinte(foyer, loin, f, 1 - apres / DISPERSE),
          );
        } else if (serre && i === r.loupe) {
          pave(a, 38 * k, b, Math.max(6, 38 * (1 - long / LOUPE.foyer)) * k, eteinte(a, b, f, 2.2));
        } else if (!serre) pave(a, 38 * k, b, 38 * k, eteinte(a, b, f, 0.75));
      }
    }
    if (r.chauffe && glace) {
      const p = r.points[r.points.length - 1]!;
      const taille = 34 + Math.sin(this.t * 9) * 4;
      const g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, taille);
      g.addColorStop(0, 'rgb(255 244 200 / 1)');
      g.addColorStop(1, 'rgb(255 170 60 / 0)');
      c.fillStyle = g;
      c.fillRect(p.x - taille, p.y - taille, taille * 2, taille * 2);
    }
    c.restore();
  }

  private fil(a: Point, b: Point): void {
    const { c } = this;
    c.lineCap = 'round';
    for (const [l, s, tirets] of [
      [6, '#6e4a33', []],
      [4, '#c79a7a', []],
      [4, '#8d6249', [3, 6]],
    ] as [number, string, number[]][]) {
      c.lineWidth = l;
      c.strokeStyle = s;
      c.setLineDash(tirets);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    c.setLineDash([]);
  }

  private corde(tire: number): void {
    const { c } = this;
    const y = CROCHET.y + tire * SEAU.course;
    this.fil({ x: CROCHET.x, y: 112 }, { x: CROCHET.x, y: y - 26 });
    c.lineWidth = 7;
    for (const [l, s] of [
      [8, '#6d4a14'],
      [5, '#e2b24e'],
    ] as const) {
      c.lineWidth = l;
      c.strokeStyle = s;
      c.beginPath();
      c.moveTo(CROCHET.x, y - 28);
      c.lineTo(CROCHET.x, y - 20);
      c.arc(CROCHET.x, y - 8, 12, -Math.PI / 2, Math.PI * 0.95);
      c.stroke();
    }
  }
  private porte(tire: number): void {
    const y = PORTE.haut - tire * SEAU.course;
    this.fil({ x: PORTE.x + 1, y: 112 }, { x: PORTE.x + 1, y: y + 4 });
    this.c.drawImage(this.im.porte, PORTE.x - 22, y, 44, PORTE.bas - PORTE.haut);
  }

  private piece(p: Piece, tire: number, eau: number, taille = 1): void {
    const { c } = this;
    const d = DESSINS[p.objet];
    const bas = auCrochet(p) ? tire * SEAU.course : 0;
    c.save();
    c.translate(p.x, p.y + bas);
    if (p.objet === 'seau') this.anse(eau);
    c.rotate(angleDe(p));
    c.scale(taille, taille);
    c.shadowColor = 'rgb(0 0 0 / 0.45)';
    c.shadowBlur = 10 * this.echelle;
    c.shadowOffsetX = 5 * this.echelle;
    c.shadowOffsetY = 8 * this.echelle;
    if (p.objet === 'loupe') {
      c.shadowColor = 'transparent';
      c.fillStyle = 'rgb(190 225 255 / 0.16)';
      c.beginPath();
      c.arc(0, 0, 42, 0, 7);
      c.fill();
    }
    c.drawImage(this.im[p.objet], -d.l * d.ax, -d.h * d.ay, d.l, d.h);
    c.restore();
  }
  /** L'anse et l'eau, derrière le bois du seau. */
  private anse(eau: number): void {
    const { c } = this;
    c.lineWidth = 5;
    c.strokeStyle = '#b9b2a4';
    c.beginPath();
    c.ellipse(0, -36, 52, 40, 0, Math.PI, 0);
    c.stroke();
    if (eau > 0) {
      const plein = Math.min(1, eau / SEAU.plein);
      c.fillStyle = '#7fd0ff';
      c.beginPath();
      c.ellipse(0, -38 + (1 - plein) * 8, 50, 4 + 6 * plein, 0, 0, 7);
      c.fill();
    }
  }
  /** Un petit signe sur ce qui peut tourner. */
  private tournable(p: Piece): void {
    if (ANGLES[p.objet].length < 2) return;
    const { c } = this;
    c.save();
    c.translate(p.x, p.y);
    c.fillStyle = 'rgb(255 246 221 / 0.92)';
    c.beginPath();
    c.arc(0, 0, 15, 0, 7);
    c.fill();
    c.strokeStyle = '#4a2c12';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 7.5, -0.4, 4.6);
    c.stroke();
    c.fillStyle = '#4a2c12';
    c.beginPath();
    c.moveTo(1, -13);
    c.lineTo(8, -7.5);
    c.lineTo(0, -3);
    c.fill();
    c.restore();
  }
  private range(objet: Objet): void {
    const { x, y } = CASES[objet];
    const k = PETIT[objet];
    const p = neuve(objet, x, objet === 'loupe' ? y - 15 : objet === 'seau' ? y + 8 : y);
    this.piece(p, 0, 0, k);
  }

  private glace(g: number): void {
    if (g <= 0) return;
    const { c } = this;
    const cote = GLACE.demi * 2 * (0.35 + 0.65 * g);
    const bas = GLACE.y + GLACE.demi;
    c.globalAlpha = 0.95;
    c.drawImage(this.im.glace, GLACE.x - cote / 2 - 3, bas - cote, cote + 6, cote);
    c.globalAlpha = 1;
  }
  private gouttes(e: Essai): void {
    const { c } = this;
    for (const o of e.gouttes) {
      c.fillStyle = '#8fd6ff';
      c.beginPath();
      c.moveTo(o.x, o.y - 12);
      c.quadraticCurveTo(o.x + 7, o.y, o.x, o.y + 4);
      c.quadraticCurveTo(o.x - 7, o.y, o.x, o.y - 12);
      c.fill();
    }
  }
  private grain(e: Essai | null): void {
    const { c } = this;
    const g = e?.grain ?? { x: GRAIN.x, y: GRAIN.y, tourne: 0 };
    const tremble = e && e.cuisson > 0 ? Math.sin(this.t * 70) * 2.5 : 0;
    c.save();
    c.translate(g.x + tremble, g.y);
    c.rotate(g.tourne);
    c.drawImage(this.im.grain, -19, -24, 38, 50);
    c.restore();
  }
  private etoile(): void {
    const { c } = this;
    const y = ETOILE.y + (this.calme ? 0 : Math.sin(this.t * 2) * 4);
    c.save();
    c.translate(ETOILE.x, y);
    c.shadowColor = 'rgb(255 210 90 / 0.8)';
    c.shadowBlur = 16 * this.echelle;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 ? ETOILE.rayon * 0.5 : ETOILE.rayon;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#9a6206';
    c.stroke();
    c.shadowColor = 'transparent';
    c.fillStyle = '#ffcf3f';
    c.fill();
    c.restore();
  }

  private avancerEclats(dt: number): void {
    const { c } = this;
    for (const o of this.eclats) {
      if (o.y < o.sol) {
        o.vy += 900 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.a += o.va * dt;
        // Le popcorn retombe par terre et y reste ; rien ne traverse les murs.
        if (o.x < 30 || o.x > LARGEUR - 30) o.vx *= -0.5;
        if (o.y >= o.sol) o.y = o.sol;
      }
      if (!o.image) o.vie -= dt;
      c.save();
      c.translate(o.x, o.y);
      if (o.image) {
        c.rotate(o.a);
        const im = this.im[o.image];
        c.drawImage(
          im,
          -17,
          (-17 * im.naturalHeight) / im.naturalWidth,
          34,
          (34 * im.naturalHeight) / im.naturalWidth,
        );
      } else {
        c.globalAlpha = Math.max(0, Math.min(1, o.vie * 2));
        c.fillStyle = o.vie > 0.36 || o.vx ** 2 > 9000 ? '#ffd65a' : '#a8e0ff';
        c.beginPath();
        c.arc(0, 0, 3.5, 0, 7);
        c.fill();
      }
      c.restore();
    }
    this.eclats = this.eclats.filter((o) => o.vie > 0);
  }

  /** L'objet du tiroir sous le doigt. */
  dansTiroir(p: Point, tiroir: readonly Objet[]): Objet | null {
    if (p.y < 632) return null;
    return (
      OBJETS.find((o) => {
        const l = o === 'rampe' ? 120 : o === 'miroir' ? 62 : 110;
        return tiroir.includes(o) && Math.abs(p.x - CASES[o].x) < l;
      }) ?? null
    );
  }
}
