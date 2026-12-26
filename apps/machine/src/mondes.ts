import { boite, ENCRE, peindreCroix } from './formes';
import type { Images } from './images';

/**
 * Les quatre mondes du chemin (choix de Fabio). Chacun a deux vues : d'en haut pour la
 * lumière, de face quand ça tombe. Rien dans le décor n'indique où poser un objet.
 */
type Toile = CanvasRenderingContext2D;
/** Où est le plateau dans la page. */
export interface Plan {
  l: number;
  h: number;
  x: number;
  y: number;
  c: number;
  largeur: number;
  hauteur: number;
}
interface Vue {
  /** Toute la page, derrière le plateau. */
  fond: (g: Toile, p: Plan) => void;
  /** Le plateau vide, l'origine à son coin. */
  plateau: (g: Toile, largeur: number, hauteur: number, c: number) => void;
  /** Un obstacle, l'origine au coin de sa case. */
  obstacle: (g: Toile, c: number, rang: number, images: Images) => void;
}
export interface Monde {
  nom: string;
  dessus: Vue;
  face: Vue;
}

/** Un hasard toujours pareil : le décor ne bouge pas d'une image à l'autre. */
const hasard = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const plein = (g: Toile, p: Plan, couleur: string): void => {
  g.fillStyle = couleur;
  g.fillRect(0, 0, p.l, p.h);
};
/** Sème des détails hors du plateau et du tiroir. */
function semer(p: Plan, pas: number, un: (x: number, y: number, n: number) => void): void {
  const { x: bx, y: by, c } = p;
  let n = 0;
  for (let y = pas / 2; y < p.h; y += pas)
    for (let x = pas / 2; x < p.l; x += pas) {
      n++;
      const [px, py] = [x + (hasard(n) - 0.5) * pas, y + (hasard(n + 500) - 0.5) * pas];
      const dedans =
        px > bx - c * 0.4 &&
        px < bx + (p.largeur + 0.4) * c &&
        py > by - c * 0.4 &&
        py < by + (p.hauteur + 0.4) * c;
      if (!dedans) un(px, py, n);
    }
}
/** Les cases vues d'en haut. */
function cases(
  g: Toile,
  largeur: number,
  hauteur: number,
  c: number,
  clair: string,
  bord: string,
  encre = ENCRE,
): void {
  for (let y = 0; y < hauteur; y++)
    for (let x = 0; x < largeur; x++) {
      const [px, py, t, r] = [x * c + c * 0.03, y * c + c * 0.03, c * 0.94, c * 0.15];
      boite(g, px, py, t, t, r, bord);
      boite(g, px, py, t, c * 0.88, r, clair);
      g.beginPath();
      g.roundRect(px, py, t, t, r);
      g.strokeStyle = encre;
      g.lineWidth = Math.max(1.5, c * 0.035);
      g.stroke();
    }
}
/** Le mur du fond d'une vue de face : ses croix, et l'ombre du haut et du côté. */
function mur(g: Toile, l: number, h: number, c: number, couleur: string, croix: string): void {
  g.fillStyle = couleur;
  g.fillRect(0, 0, l * c, h * c);
  peindreCroix(g, l, h, c, croix);
  g.fillStyle = 'rgb(60 40 40 / 0.14)';
  g.fillRect(0, 0, l * c, c * 0.12);
  g.fillRect(0, c * 0.12, c * 0.09, (h - 0.12) * c);
}
function contour(g: Toile, l: number, h: number, c: number): void {
  g.strokeStyle = ENCRE;
  g.lineWidth = c * 0.05;
  g.lineJoin = 'round';
  g.strokeRect(0, 0, l * c, h * c);
}
/** Un plancher plus large que le plateau : c'est là que tout finit par tomber. */
function plancher(g: Toile, l: number, h: number, c: number, clair: string, fonce: string): void {
  const [x, y, large, haut] = [-c * 0.29, h * c, l * c + c * 0.58, c * 0.27];
  boite(g, x, y, large, haut, c * 0.07, fonce, c * 0.05);
  boite(g, x + c * 0.05, y + c * 0.025, large - c * 0.1, c * 0.09, c * 0.03, clair);
}
function rond(g: Toile, x: number, y: number, r: number, fond: string, trait = 0): void {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = fond;
  g.fill();
  if (!trait) return;
  g.strokeStyle = ENCRE;
  g.lineWidth = trait;
  g.stroke();
}
function herbe(g: Toile, x: number, y: number, t: number, couleur: string): void {
  g.strokeStyle = couleur;
  g.lineWidth = t * 0.16;
  g.lineCap = 'round';
  g.beginPath();
  for (const k of [-1, 0, 1]) {
    g.moveTo(x + k * t * 0.3, y);
    g.lineTo(x + k * t * 0.5, y - t * (k ? 0.6 : 0.85));
  }
  g.stroke();
}
function fleur(g: Toile, x: number, y: number, r: number, couleur: string): void {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    rond(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.68, couleur, r * 0.22);
  }
  rond(g, x, y, r * 0.55, '#ffd93d', r * 0.22);
}

// --- La prairie, et le terrier dessous -------------------------------------------------------------

const prairie: Monde = {
  nom: 'prairie',
  dessus: {
    fond(g, p) {
      plein(g, p, '#9ecb68');
      semer(p, 46, (x, y, n) => {
        if (n % 5 === 0) fleur(g, x, y, 4.2, ['#ffffff', '#ff9fc0', '#9fc4ff'][n % 3]!);
        else if (n % 2) herbe(g, x, y, 12, '#6da345');
      });
    },
    plateau: (g, l, h, c) => cases(g, l, h, c, '#b3dc7e', '#8dbd57', '#5c8a3a'),
    obstacle(g, c, n) {
      const [x, y] = [c * 0.5, c * 0.5];
      rond(g, x + c * 0.03, y + c * 0.07, c * 0.41, 'rgb(40 70 20 / 0.3)');
      g.save();
      g.translate(x, y);
      g.rotate(n * 1.3);
      g.beginPath();
      // Un galet : des creux et des bosses arrondis.
      const points = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        const r = c * (0.39 + hasard(i + n * 7) * 0.07);
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      });
      points.forEach(([px, py], i) => {
        const [qx, qy] = points[(i + 1) % 7]!;
        const [mx, my] = [(px + qx) / 2, (py + qy) / 2];
        if (i === 0) {
          const [ox, oy] = points[6]!;
          g.moveTo((px + ox) / 2, (py + oy) / 2);
        }
        g.quadraticCurveTo(px, py, mx, my);
      });
      g.closePath();
      g.lineJoin = 'round';
      g.fillStyle = '#a3a6ad';
      g.strokeStyle = ENCRE;
      g.lineWidth = c * 0.05;
      g.fill();
      g.stroke();
      g.restore();
      g.beginPath();
      g.ellipse(x - c * 0.08, y - c * 0.1, c * 0.2, c * 0.14, -0.5, 0, 7);
      g.fillStyle = '#c6c9cf';
      g.fill();
    },
  },
  face: {
    fond(g, p) {
      const sol = Math.max(16, p.y - p.c * 0.52);
      plein(g, p, '#b9753e');
      semer(p, 58, (x, y, n) => {
        if (y < sol + 30 || n % 3 === 0) return;
        g.beginPath();
        g.ellipse(x, y, 6 + hasard(n) * 5, 4 + hasard(n + 9) * 3, 0, 0, 7);
        g.fillStyle = n % 2 ? '#a5632f' : '#cf935c';
        g.fill();
      });
      g.fillStyle = '#8fd3f7';
      g.fillRect(0, 0, p.l, sol);
      // La bande d'herbe, en festons.
      g.beginPath();
      g.moveTo(-9, sol);
      g.lineTo(p.l + 9, sol);
      for (let x = p.l + 9; x > -9; x -= 22) g.quadraticCurveTo(x - 11, sol + 25, x - 22, sol + 12);
      g.closePath();
      g.fillStyle = '#86bd4c';
      g.strokeStyle = ENCRE;
      g.lineWidth = 3;
      g.fill();
      g.stroke();
      for (let x = 14; x < p.l; x += 38) herbe(g, x + hasard(x) * 16, sol, 13, '#5c8a3a');
    },
    plateau(g, l, h, c) {
      // La terre creusée : un bord irrégulier autour d'un fond de sable.
      const e = c * 0.15;
      boite(g, -c * 0.3, -c * 0.3, (l + 0.6) * c, (h + 0.6) * c, c * 0.3, '#a5632f');
      g.beginPath();
      const [L, H] = [l * c, h * c];
      const bosse = (n: number): number => e * (0.45 + hasard(n) * 0.6);
      const pas = 9;
      for (let i = 0; i < pas; i++) g.lineTo((L * i) / pas, -bosse(i));
      for (let i = 0; i < pas; i++) g.lineTo(L + bosse(i + 20), (H * i) / pas);
      for (let i = 0; i < pas; i++) g.lineTo(L - (L * i) / pas, H);
      for (let i = 0; i < pas; i++) g.lineTo(-bosse(i + 60), H - (H * i) / pas);
      g.closePath();
      g.lineJoin = 'round';
      g.fillStyle = '#f7dda6';
      g.fill();
      g.strokeStyle = ENCRE;
      g.lineWidth = c * 0.07;
      g.stroke();
      peindreCroix(g, l, h, c, '#dcb877');
      plancher(g, l, h, c, '#cf935c', '#8a5227');
    },
    obstacle(g, c, n) {
      boite(g, c * 0.025, c * 0.025, c * 0.95, c * 0.95, c * 0.12, '#8d5730', c * 0.05);
      boite(g, c * 0.07, c * 0.07, c * 0.86, c * 0.12, c * 0.06, '#a96d40');
      for (let i = 0; i < 4; i++)
        rond(
          g,
          c * (0.2 + hasard(n * 9 + i) * 0.6),
          c * (0.32 + hasard(n * 5 + i) * 0.5),
          c * 0.035,
          '#6f4122',
        );
      if (n % 2) return;
      g.beginPath();
      g.ellipse(c * 0.52, c * 0.56, c * 0.17, c * 0.12, 0, 0, 7);
      g.fillStyle = '#b9bcc2';
      g.strokeStyle = ENCRE;
      g.lineWidth = c * 0.035;
      g.fill();
      g.stroke();
    },
  },
};

// --- La cuisine : la table, puis le placard --------------------------------------------------------

const cuisine: Monde = {
  nom: 'cuisine',
  dessus: {
    fond(g, p) {
      // La nappe à carreaux suit les cases.
      plein(g, p, '#f3f8ff');
      const t = p.c / 2;
      g.fillStyle = 'rgb(120 170 240 / 0.33)';
      for (let x = (p.x % p.c) - p.c; x < p.l; x += p.c) g.fillRect(x, 0, t, p.h);
      for (let y = (p.y % p.c) - p.c; y < p.h; y += p.c) g.fillRect(0, y, p.l, t);
    },
    plateau: (g, l, h, c) => cases(g, l, h, c, '#d6e7ff', '#b4d0f7'),
    obstacle(g, c) {
      // Un petit-beurre, bord dentelé.
      const biscuit = (dx: number, dy: number, fond: string, trait: boolean): void => {
        g.beginPath();
        const [a, b, dents] = [c * 0.12, c * 0.88, 6];
        const d = (b - a) / dents;
        g.moveTo(a + dx, a + dy);
        for (let i = 0; i < dents; i++) g.arc(a + d * (i + 0.5) + dx, a + dy, d / 2, Math.PI, 0);
        for (let i = 0; i < dents; i++)
          g.arc(b + dx, a + d * (i + 0.5) + dy, d / 2, -Math.PI / 2, Math.PI / 2);
        for (let i = 0; i < dents; i++) g.arc(b - d * (i + 0.5) + dx, b + dy, d / 2, 0, Math.PI);
        for (let i = 0; i < dents; i++)
          g.arc(a + dx, b - d * (i + 0.5) + dy, d / 2, Math.PI / 2, -Math.PI / 2);
        g.closePath();
        g.fillStyle = fond;
        g.fill();
        if (!trait) return;
        g.strokeStyle = ENCRE;
        g.lineWidth = c * 0.045;
        g.lineJoin = 'round';
        g.stroke();
      };
      biscuit(c * 0.03, c * 0.05, 'rgb(40 60 110 / 0.25)', false);
      biscuit(0, 0, '#eeb163', true);
      boite(g, c * 0.2, c * 0.2, c * 0.6, c * 0.6, c * 0.05, '#f6c681');
      for (let i = 0; i < 9; i++)
        rond(
          g,
          c * (0.32 + (i % 3) * 0.18),
          c * (0.32 + Math.floor(i / 3) * 0.18),
          c * 0.03,
          '#a8682f',
        );
    },
  },
  face: {
    fond(g, p) {
      plein(g, p, '#fdeccb');
      const [bas, c] = [p.y + p.hauteur * p.c + p.c * 0.12, p.c];
      // Le meuble du bas, avec son plan de travail.
      g.fillStyle = '#8ccdb0';
      g.fillRect(0, bas, p.l, p.h);
      g.strokeStyle = ENCRE;
      g.lineWidth = 3;
      const portes = Math.max(2, Math.round(p.l / 190));
      const large = p.l / portes;
      for (let i = 0; i < portes; i++) {
        g.beginPath();
        g.roundRect(i * large + 9, bas + c * 0.5, large - 18, p.h, 10);
        g.fillStyle = '#9bdcbf';
        g.fill();
        g.stroke();
      }
      boite(g, -9, bas, p.l + 18, c * 0.32, 4, '#b8733d', 3);
      g.fillStyle = '#d99a5c';
      g.fillRect(0, bas + 3, p.l, c * 0.1);
    },
    plateau(g, l, h, c) {
      const e = c * 0.17;
      boite(g, -e, -e, l * c + 2 * e, h * c + 2 * e, c * 0.08, '#7cc4a5', c * 0.05);
      boite(g, -e * 1.6, -e * 1.5, l * c + 3.2 * e, e * 1.2, c * 0.06, '#9bdcbf', c * 0.05);
      mur(g, l, h, c, '#fff6df', '#e6d1a4');
      contour(g, l, h, c);
      plancher(g, l, h, c, '#d99a5c', '#b8733d');
    },
    obstacle(g, c) {
      boite(g, c * 0.025, c * 0.025, c * 0.95, c * 0.95, c * 0.07, '#7cc4a5', c * 0.05);
      boite(g, c * 0.13, c * 0.13, c * 0.74, c * 0.74, c * 0.05, '#a5e2c8', c * 0.035);
      rond(g, c * 0.5, c * 0.5, c * 0.09, '#fff6df', c * 0.04);
    },
  },
};

// --- La machine à popcorn : le comptoir, puis l'intérieur ------------------------------------------

const machine: Monde = {
  nom: 'machine',
  dessus: {
    fond(g, p) {
      plein(g, p, '#fff3d9');
      const { c } = p;
      g.strokeStyle = '#ee9a8c';
      g.lineWidth = 2;
      g.beginPath();
      for (let x = (p.x % c) - c; x < p.l; x += c) {
        g.moveTo(x, 0);
        g.lineTo(x, p.h);
      }
      for (let y = (p.y % c) - c; y < p.h; y += c) {
        g.moveTo(0, y);
        g.lineTo(p.l, y);
      }
      g.stroke();
      // Le bord du store rayé, en haut.
      const [large, haut] = [Math.max(30, c * 0.8), Math.max(12, Math.min(46, p.y - c * 0.5))];
      for (let i = 0; i * large < p.l; i++) {
        g.beginPath();
        g.moveTo(i * large, -4);
        g.lineTo((i + 1) * large, -4);
        g.lineTo((i + 1) * large, haut - large * 0.3);
        g.arc((i + 0.5) * large, haut - large * 0.3, large / 2, 0, Math.PI);
        g.closePath();
        g.fillStyle = i % 2 ? '#ffffff' : '#e2403b';
        g.strokeStyle = ENCRE;
        g.lineWidth = 3;
        g.fill();
        g.stroke();
      }
    },
    plateau: (g, l, h, c) => cases(g, l, h, c, '#ffe9bd', '#f3d093'),
    obstacle(g, c, n, images) {
      // Une boîte de popcorn vue d'en haut : ses bords rayés, et le popcorn au milieu.
      const [a, t] = [c * 0.1, c * 0.8];
      boite(g, a + c * 0.03, a + c * 0.05, t, t, c * 0.08, 'rgb(90 50 20 / 0.28)');
      boite(g, a, a, t, t, c * 0.07, '#ffffff', c * 0.05);
      g.save();
      g.beginPath();
      g.roundRect(a + c * 0.02, a + c * 0.02, t - c * 0.04, t - c * 0.04, c * 0.05);
      g.clip();
      g.fillStyle = '#e2403b';
      const bord = t * 0.17;
      for (let i = 0; i < 3; i++) {
        const k = a + bord + (t - 2 * bord) * (0.02 + i * 0.4);
        for (const cote of [a, a + t - bord]) {
          g.fillRect(k, cote, t * 0.13, bord);
          g.fillRect(cote, k, bord, t * 0.13);
        }
      }
      g.restore();
      boite(g, c * 0.23, c * 0.23, c * 0.54, c * 0.54, c * 0.06, '#f0c063', c * 0.035);
      for (const [x, y, r] of [
        [0.38, 0.4, 0.5],
        [0.62, 0.42, 0.48],
        [0.5, 0.61, 0.52],
      ] as const) {
        const k = c * r;
        g.save();
        g.translate(c * x, c * y);
        g.rotate(n + x * 9);
        g.drawImage(images.popcorn, -k / 2, -k / 2, k, k);
        g.restore();
      }
    },
  },
  face: {
    fond(g, p) {
      plein(g, p, '#ffe0c4');
      const { c } = p;
      const [x, large] = [p.x - c * 0.29, (p.largeur + 0.58) * c];
      const bas = p.y + p.hauteur * c;
      // Le corps rouge descend jusqu'en bas de la page.
      boite(g, x, bas, large, p.h, 10, '#d8383a', 4);
      g.fillStyle = '#b92c30';
      g.fillRect(x + 2, p.h - 16, large - 4, 16);
      // Le toit doré.
      const haut = Math.max(6, p.y - c * 1.05);
      g.beginPath();
      g.moveTo(x - c * 0.05, p.y - c * 0.1);
      g.lineTo(x + c * 0.35, haut);
      g.lineTo(x + large - c * 0.35, haut);
      g.lineTo(x + large + c * 0.05, p.y - c * 0.1);
      g.closePath();
      g.fillStyle = '#f4b731';
      g.strokeStyle = ENCRE;
      g.lineWidth = 4;
      g.lineJoin = 'round';
      g.fill();
      g.stroke();
      g.strokeStyle = '#ffdf83';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + c * 0.55, haut + 8);
      g.lineTo(x + large - c * 0.7, haut + 8);
      g.stroke();
    },
    plateau(g, l, h, c) {
      const e = c * 0.17;
      boite(g, -e, -e, l * c + 2 * e, h * c + 2 * e, c * 0.06, '#d8383a', c * 0.05);
      boite(g, -e * 0.45, -e * 0.45, l * c + 0.9 * e, h * c + e, c * 0.03, '#f4b731');
      mur(g, l, h, c, '#ffefc4', '#e8c98a');
      // Le reflet de la vitre, tout pâle.
      g.save();
      g.beginPath();
      g.rect(0, 0, l * c, h * c);
      g.clip();
      g.fillStyle = 'rgb(255 255 255 / 0.4)';
      for (const [x, large] of [
        [l * 0.75, 0.7],
        [l * 0.98, 0.25],
      ] as const) {
        g.beginPath();
        g.moveTo(x * c, 0);
        g.lineTo((x + large) * c, 0);
        g.lineTo((x + large - h * 0.6) * c, h * c);
        g.lineTo((x - h * 0.6) * c, h * c);
        g.fill();
      }
      g.restore();
      contour(g, l, h, c);
      plancher(g, l, h, c, '#ffdf83', '#f4b731');
    },
    obstacle(g, c) {
      boite(g, c * 0.025, c * 0.025, c * 0.95, c * 0.95, c * 0.07, '#d8383a', c * 0.05);
      boite(g, c * 0.07, c * 0.07, c * 0.86, c * 0.13, c * 0.04, '#f0736c');
      for (const x of [0.18, 0.82])
        for (const y of [0.3, 0.82]) rond(g, c * x, c * y, c * 0.055, '#f4b731', c * 0.025);
    },
  },
};

// --- L'étang gelé, puis la grotte de glace ---------------------------------------------------------

const glace: Monde = {
  nom: 'glace',
  dessus: {
    fond(g, p) {
      plein(g, p, '#eef8fe');
      semer(p, 96, (x, y, n) => {
        g.beginPath();
        g.ellipse(x, y, 26 + hasard(n) * 22, 8 + hasard(n + 3) * 7, -0.2, 0, 7);
        g.fillStyle = '#d6ebf8';
        g.fill();
      });
    },
    plateau(g, l, h, c) {
      cases(g, l, h, c, '#bfe6f6', '#98cfe8');
      g.strokeStyle = 'rgb(255 255 255 / 0.75)';
      g.lineWidth = c * 0.045;
      g.lineCap = 'round';
      g.beginPath();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < l; x++) {
          g.moveTo((x + 0.16) * c, (y + 0.32) * c);
          g.lineTo((x + 0.32) * c, (y + 0.16) * c);
        }
      g.stroke();
    },
    obstacle(g, c, n) {
      rond(g, c * 0.53, c * 0.57, c * 0.4, 'rgb(40 90 140 / 0.25)');
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + n;
        g.arc(
          c * (0.5 + Math.cos(a) * 0.27),
          c * (0.5 + Math.sin(a) * 0.27),
          c * 0.14,
          a - 1,
          a + 1,
        );
      }
      g.closePath();
      g.fillStyle = '#ffffff';
      g.strokeStyle = ENCRE;
      g.lineWidth = c * 0.045;
      g.lineJoin = 'round';
      g.fill();
      g.stroke();
      g.strokeStyle = '#c3dff0';
      g.lineWidth = c * 0.05;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(c * 0.5, c * 0.5, c * 0.25, 0.3, 1.7);
      g.stroke();
      g.beginPath();
      g.arc(c * 0.46, c * 0.47, c * 0.1, 0.2, 1.8);
      g.stroke();
    },
  },
  face: {
    fond(g, p) {
      plein(g, p, '#7fc4ea');
      const { c } = p;
      g.strokeStyle = '#a9dcf5';
      g.lineWidth = 4;
      g.lineCap = 'round';
      semer(p, 70, (x, y, n) => {
        g.beginPath();
        g.moveTo(x, y - 14);
        g.lineTo(x + (hasard(n) - 0.5) * 16, y);
        g.lineTo(x + (hasard(n + 1) - 0.5) * 12, y + 14);
        g.stroke();
      });
      // La neige : une couche épaisse en haut, le sol en bas.
      const neige = (y: number, sens: number): void => {
        g.beginPath();
        g.moveTo(-9, sens < 0 ? -9 : p.h + 9);
        g.lineTo(-9, y);
        const pas = p.l / Math.max(3, Math.round(p.l / 90));
        for (let x = 0; x < p.l; x += pas)
          g.quadraticCurveTo(x + pas / 2, y - sens * (10 + hasard(x) * 12), x + pas + 1, y);
        g.lineTo(p.l + 9, sens < 0 ? -9 : p.h + 9);
        g.closePath();
        g.fillStyle = '#ffffff';
        g.fill();
        g.strokeStyle = ENCRE;
        g.lineWidth = 3;
        g.stroke();
      };
      neige(Math.max(10, p.y - c * 0.55), -1);
      neige(p.y + p.hauteur * c + c * 0.25, 1);
    },
    plateau(g, l, h, c) {
      const e = c * 0.2;
      boite(g, -e, -e, l * c + 2 * e, h * c + 2 * e, c * 0.2, '#b9e6f8', c * 0.05);
      mur(g, l, h, c, '#2f6ea6', '#4f8dc2');
      contour(g, l, h, c);
      plancher(g, l, h, c, '#ffffff', '#cfe7f5');
    },
    obstacle(g, c, n) {
      boite(g, c * 0.025, c * 0.025, c * 0.95, c * 0.95, c * 0.16, '#f4fbff', c * 0.05);
      g.strokeStyle = '#c0dcee';
      g.lineWidth = c * 0.05;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const [x, y] = [0.25 + hasard(n * 3 + i) * 0.35, 0.34 + i * 0.22];
        g.moveTo(c * x, c * y);
        g.lineTo(c * (x + 0.16), c * y);
      }
      g.stroke();
    },
  },
};

/** Les niveaux de chaque monde, dans l'ordre du chemin ; après dix, on recommence. */
const ORDRE: readonly (readonly [Monde, number])[] = [
  [prairie, 3],
  [cuisine, 2],
  [machine, 2],
  [glace, 3],
];
export function mondeDe(niveau: number): Monde {
  let reste = ((niveau - 1) % 10) + 1;
  for (const [monde, combien] of ORDRE) if ((reste -= combien) <= 0) return monde;
  return glace;
}
