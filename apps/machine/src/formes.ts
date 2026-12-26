import type { Sens } from './regles';

/** Les formes dessinées à l'encre par le code : celles dont le sens doit se lire au premier regard. */
export const ENCRE = '#3a2012';
type Toile = CanvasRenderingContext2D;

export function boite(
  g: Toile,
  x: number,
  y: number,
  l: number,
  h: number,
  r: number,
  fond: string,
  trait = 0,
): void {
  g.beginPath();
  g.roundRect(x, y, l, h, r);
  g.fillStyle = fond;
  g.fill();
  if (!trait) return;
  g.strokeStyle = ENCRE;
  g.lineWidth = trait;
  g.stroke();
}

/** Le plateau tournant du miroir : ses deux flèches disent qu'un toucher le fait tourner. */
export function peindreSocle(g: Toile, x: number, y: number, c: number, sens: Sens): void {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, c * 0.03, c * 0.43, 0, 7);
  g.fillStyle = '#a8682f';
  g.fill();
  g.strokeStyle = ENCRE;
  g.lineWidth = c * 0.045;
  g.stroke();
  g.beginPath();
  g.arc(0, -c * 0.01, c * 0.4, 0, 7);
  g.fillStyle = '#f0bd77';
  g.fill();
  if (sens === '\\') g.scale(-1, 1);
  g.strokeStyle = g.fillStyle = '#a8682f';
  g.lineWidth = c * 0.05;
  g.lineCap = g.lineJoin = 'round';
  for (const tour of [0, Math.PI]) {
    g.save();
    g.rotate(tour);
    const r = c * 0.285;
    const [de, a] = [-Math.PI * 0.98, -Math.PI * 0.6];
    g.beginPath();
    g.arc(0, 0, r, de, a);
    g.stroke();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(a + Math.PI / 2);
    g.beginPath();
    g.moveTo(c * 0.1, 0);
    g.lineTo(-c * 0.02, -c * 0.075);
    g.lineTo(-c * 0.02, c * 0.075);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();
}

/** La glace, vue par la tranche : une barre en diagonale, brillante des deux côtés. */
export function peindreGlace(g: Toile, x: number, y: number, c: number, sens: Sens): void {
  g.save();
  g.translate(x, y);
  g.rotate(sens === '/' ? -Math.PI / 4 : Math.PI / 4);
  const l = c * 1.02;
  const h = c * 0.17;
  boite(g, -l / 2, -h / 2, l, h, h * 0.35, '#d5f1ff', c * 0.045);
  g.fillStyle = '#8ecbec';
  g.fillRect(-l * 0.36, -h * 0.07, l * 0.72, h * 0.14);
  g.fillStyle = '#ffffff';
  g.fillRect(-l * 0.3, -h * 0.36, l * 0.2, h * 0.2);
  g.fillRect(l * 0.12, h * 0.16, l * 0.16, h * 0.2);
  for (const s of [-1, 1])
    boite(
      g,
      (s * l) / 2 - c * 0.065,
      -h * 0.72,
      c * 0.13,
      h * 1.44,
      c * 0.035,
      '#c17c45',
      c * 0.04,
    );
  g.restore();
}

/** L'éclat là où la lumière rebondit. */
export function peindreEclat(g: Toile, x: number, y: number, r: number, tourne: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(tourne);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const d = i % 2 ? r * 0.42 : i % 4 ? r * 0.7 : r;
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();
  g.strokeStyle = '#ffc62e';
  g.lineWidth = r * 0.12;
  g.lineJoin = 'round';
  g.stroke();
  g.restore();
}

/** Les cases vues de face : de simples croix, pour poser les objets sans dessiner un sol. */
export function peindreCroix(
  g: Toile,
  largeur: number,
  hauteur: number,
  c: number,
  couleur: string,
): void {
  g.strokeStyle = couleur;
  g.lineWidth = c * 0.04;
  g.lineCap = 'round';
  g.beginPath();
  for (let x = 1; x < largeur; x++)
    for (let y = 1; y < hauteur; y++) {
      g.moveTo((x - 0.07) * c, y * c);
      g.lineTo((x + 0.07) * c, y * c);
      g.moveTo(x * c, (y - 0.07) * c);
      g.lineTo(x * c, (y + 0.07) * c);
    }
  g.stroke();
}

/** Deux équerres au mur tiennent le glaçon : une fois fondu, il ne reste rien sous le grain. */
export function peindreEquerres(g: Toile, x: number, y: number, c: number): void {
  for (const s of [0, 1]) {
    const bx = s ? x + c * 0.8 : x + c * 0.02;
    boite(g, bx, y + c * 0.84, c * 0.18, c * 0.12, c * 0.03, '#9aa7b5', c * 0.035);
  }
}
/** Un glaçon vu de face ; `part` est ce qui a déjà fondu, de 0 à 1. */
export function peindreGlacon(g: Toile, x: number, y: number, c: number, part = 0): void {
  const h = c * 0.84 * (1 - part);
  const l = c * 0.9 * (1 - part * 0.35);
  const [gx, gy] = [x + (c - l) / 2, y + c * 0.85 - h];
  const r = Math.min(c * 0.12, h / 2);
  boite(g, gx, gy, l, h, r, '#aee6fb', c * 0.045);
  g.save();
  g.beginPath();
  g.roundRect(gx, gy, l, h, r);
  g.clip();
  g.fillStyle = '#e9faff';
  g.beginPath();
  g.moveTo(gx + l * 0.2, gy + h * 0.1);
  g.lineTo(gx + l * 0.42, gy + h * 0.1);
  g.lineTo(gx + l * 0.12, gy + h * 0.72);
  g.lineTo(gx + l * 0.12, gy + h * 0.28);
  g.fill();
  g.fillRect(gx + l * 0.72, gy + h * 0.62, l * 0.12, h * 0.2);
  g.restore();
}

// --- Vu d'en haut, dans les niveaux de lumière ---

/** Un trou vu d'en haut : tout rond. */
export function peindreTrou(g: Toile, x: number, y: number, c: number, paire: string): void {
  const [bord, clair] = paire === '1' ? ['#9b4fd6', '#c58bf0'] : ['#3fa65a', '#86d998'];
  for (const [r, fond] of [
    [0.42, bord],
    [0.29, '#2a1740'],
  ] as const) {
    g.beginPath();
    g.arc(x, y, c * r, 0, 7);
    g.fillStyle = fond;
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = c * 0.045;
    g.stroke();
  }
  g.beginPath();
  g.arc(x, y, c * 0.355, -2.7, -1.5);
  g.strokeStyle = clair;
  g.lineWidth = c * 0.05;
  g.lineCap = 'round';
  g.stroke();
}

/** Le prisme, à plat : un triangle de verre où entre le blanc et d'où sortent trois couleurs. */
export function peindrePrisme(g: Toile, x: number, y: number, c: number): void {
  g.save();
  g.translate(x, y + c * 0.05);
  g.lineJoin = 'round';
  const forme = (r: number): void => {
    g.beginPath();
    for (const a of [-90, 30, 150])
      g.lineTo(Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r);
    g.closePath();
  };
  forme(c * 0.45);
  g.fillStyle = '#d5f1ff';
  g.fill();
  g.strokeStyle = ENCRE;
  g.lineWidth = c * 0.12;
  g.stroke();
  g.strokeStyle = '#ffffff';
  g.lineWidth = c * 0.05;
  g.stroke();
  g.lineCap = 'round';
  g.lineWidth = c * 0.065;
  ['#ee4438', '#ffbe1a', '#2b86ea'].forEach((couleur, i) => {
    g.strokeStyle = couleur;
    g.beginPath();
    g.moveTo((i - 1) * c * 0.1, c * 0.14);
    g.lineTo((i - 1) * c * 0.045, -c * 0.12);
    g.stroke();
  });
  g.restore();
}

/** Un verre de couleur, à plat dans son anneau de bois. */
export function peindreVerre(
  g: Toile,
  x: number,
  y: number,
  c: number,
  couleur: 'rouge' | 'bleu',
): void {
  const [fond, clair] = couleur === 'rouge' ? ['#ee4438', '#ff9d92'] : ['#2b86ea', '#93c6ff'];
  for (const [r, f] of [
    [0.41, '#c17c45'],
    [0.3, fond],
  ] as const) {
    g.beginPath();
    g.arc(x, y, c * r, 0, 7);
    g.fillStyle = f;
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = c * 0.045;
    g.stroke();
  }
  g.beginPath();
  g.arc(x, y, c * 0.2, -2.8, -1.7);
  g.strokeStyle = clair;
  g.lineWidth = c * 0.07;
  g.lineCap = 'round';
  g.stroke();
}

// --- Vu de face, dans les niveaux où ça tombe ---

/** La marmite de face, posée sur ce qu'il y a dessous. */
export function peindreMarmite(g: Toile, x: number, y: number, c: number): void {
  const trait = c * 0.05;
  for (const s of [0.07, 0.75])
    boite(g, x + c * s, y + c * 0.42, c * 0.18, c * 0.16, c * 0.06, '#b92f2c', trait);
  g.beginPath();
  g.moveTo(x + c * 0.14, y + c * 0.32);
  g.lineTo(x + c * 0.86, y + c * 0.32);
  g.lineTo(x + c * 0.82, y + c * 0.82);
  g.quadraticCurveTo(x + c * 0.8, y + c * 0.96, x + c * 0.66, y + c * 0.96);
  g.lineTo(x + c * 0.34, y + c * 0.96);
  g.quadraticCurveTo(x + c * 0.2, y + c * 0.96, x + c * 0.18, y + c * 0.82);
  g.closePath();
  g.fillStyle = '#e0413c';
  g.fill();
  g.strokeStyle = ENCRE;
  g.lineWidth = trait;
  g.lineJoin = 'round';
  g.stroke();
  boite(g, x + c * 0.25, y + c * 0.46, c * 0.08, c * 0.3, c * 0.04, '#ff9d92');
  boite(g, x + c * 0.08, y + c * 0.24, c * 0.84, c * 0.13, c * 0.06, '#f0736c', trait);
}

// --- Les cordes et les poulies ---------------------------------------------------------------------

type Lieu = readonly [number, number];
function disque(g: Toile, x: number, y: number, r: number, fond: string, trait = 0): void {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = fond;
  g.fill();
  if (!trait) return;
  g.strokeStyle = ENCRE;
  g.lineWidth = trait;
  g.stroke();
}
/** Une corde torsadée ; `halo` l'entoure de clair quand on peut y poser des ciseaux. */
export function peindreCorde(g: Toile, points: readonly Lieu[], c: number, halo = 0): void {
  const tracer = (largeur: number, couleur: string): void => {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.lineWidth = largeur * c;
    g.strokeStyle = couleur;
    g.stroke();
  };
  g.lineJoin = g.lineCap = 'round';
  if (halo) tracer(0.42, `rgb(255 244 170 / ${halo})`);
  tracer(0.17, ENCRE);
  tracer(0.095, '#e9c98b');
  g.save();
  g.setLineDash([c * 0.047, c * 0.11]);
  g.lineCap = 'butt';
  tracer(0.08, '#b98d4e');
  g.restore();
}
export function peindreClou(g: Toile, x: number, y: number, c: number): void {
  disque(g, x, y, c * 0.17, '#9aa7b5', c * 0.045);
  disque(g, x - c * 0.045, y - c * 0.06, c * 0.055, '#dfe6ec');
}
export function peindreRoue(g: Toile, x: number, y: number, c: number, tourne: number): void {
  disque(g, x, y, c * 0.38, '#d99a5c', c * 0.045);
  disque(g, x, y, c * 0.26, '#f0bd77', c * 0.035);
  // Trois rayons : on la voit tourner.
  g.strokeStyle = '#a8682f';
  g.lineWidth = c * 0.05;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = tourne + (i * Math.PI * 2) / 3;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * c * 0.21, y + Math.sin(a) * c * 0.21);
  }
  g.stroke();
  disque(g, x, y, c * 0.085, '#9aa7b5', c * 0.035);
}
/** Le poids se compte en points, sur les poids comme sur les portes. */
function peindrePoints(g: Toile, x: number, y: number, c: number, combien: number): void {
  for (let i = 0; i < combien; i++)
    disque(g, x + (i - (combien - 1) / 2) * c * 0.23, y, c * 0.085, '#ffffff', c * 0.035);
}
/** Un poids en fonte ; `y` est le milieu de sa case. */
export function peindrePoids(g: Toile, x: number, y: number, c: number, combien: number): void {
  const [l, h] = [c * (0.27 + combien * 0.07), c * (0.2 + combien * 0.05)];
  g.strokeStyle = ENCRE;
  g.lineWidth = c * 0.065;
  g.beginPath();
  g.arc(x, y - h - c * 0.03, c * 0.11, Math.PI, 0);
  g.stroke();
  g.beginPath();
  g.moveTo(x - l * 0.8, y - h);
  g.lineTo(x + l * 0.8, y - h);
  g.lineTo(x + l, y + h);
  g.lineTo(x - l, y + h);
  g.closePath();
  g.fillStyle = '#5e6b7c';
  g.fill();
  g.lineJoin = 'round';
  g.lineWidth = c * 0.047;
  g.stroke();
  peindrePoints(g, x, y + c * 0.03, c, combien);
}
/** Une balançoire pendue à la poulie : c'est là que se pose un poids. */
export function peindreNacelle(g: Toile, x: number, y: number, c: number, halo = 0): void {
  if (halo) disque(g, x, y + c * 0.05, c * 0.52, `rgb(255 244 170 / ${halo})`);
  const cote = c * 0.42;
  peindreCorde(
    g,
    [
      [x - cote, y + cote],
      [x, y - c * 0.52],
      [x + cote, y + cote],
    ],
    c * 0.8,
  );
  boite(g, x - c * 0.48, y + c * 0.35, c * 0.96, c * 0.14, c * 0.06, '#b8733d', c * 0.045);
}
/** Une porte haute de deux cases ; `y` est le milieu de celle du bas. */
export function peindrePorte(g: Toile, x: number, y: number, c: number, poids: number): void {
  const [gauche, haut] = [x - c * 0.47, y - c * 1.44];
  boite(g, x - c * 0.13, haut - c * 0.1, c * 0.26, c * 0.16, c * 0.05, '#5e6b7c', c * 0.045);
  boite(g, gauche, haut, c * 0.94, c * 1.9, c * 0.1, '#6d7f94', c * 0.05);
  boite(g, gauche + c * 0.12, haut + c * 0.12, c * 0.7, c * 1.66, c * 0.07, '#8fa2b7', c * 0.035);
  peindrePoints(g, x, y - c * 0.49, c, poids);
}
/** Des ciseaux ouverts, les lames vers `angle`, le milieu en (x, y). */
export function peindreCiseaux(g: Toile, x: number, y: number, c: number, angle: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(c / 64, c / 64);
  g.lineJoin = 'round';
  g.strokeStyle = ENCRE;
  for (const s of [1, -1]) {
    g.save();
    g.scale(1, s);
    g.beginPath();
    g.moveTo(-10, 4);
    g.lineTo(22, -13);
    g.quadraticCurveTo(27, -6, 18, -2);
    g.lineTo(-8, 10);
    g.closePath();
    g.fillStyle = '#dfe6ec';
    g.fill();
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.ellipse(-22, 12, 12, 8.5, -0.5, 0, 7);
    g.lineWidth = 10;
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = '#e2403b';
    g.stroke();
    g.restore();
  }
  disque(g, -3, 0, 3.5, '#5e6b7c', 2);
  g.restore();
}
/** Le numéro d'un coup de ciseaux. */
export function peindreNumero(g: Toile, x: number, y: number, c: number, numero: number): void {
  disque(g, x, y, c * 0.2, '#ffd93d', c * 0.045);
  g.fillStyle = ENCRE;
  g.font = `900 ${c * 0.3}px 'Nunito Variable', sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(numero), x, y + c * 0.02);
}
/** Une petite étagère : elle porte ce qui n'a rien dessous. */
export function peindreEtagere(g: Toile, x: number, y: number, c: number): void {
  boite(g, x - c * 0.36, y + c * 0.36, c * 0.72, c * 0.1, c * 0.03, '#c17c45', c * 0.04);
}
