import type { NomImage } from '../images';
import {
  COLONNES,
  GEYSER,
  GLACE,
  NUIT,
  PORTAIL,
  RANGS,
  RIVIERE,
  pret,
  type Monde,
  type Niveau,
  type Partie,
} from '../regles';
import { taille, versEcran, type Disposition } from './disposition';

/** Ce que le terrain de chaque monde montre : l'eau, la glace, le noir, les geysers, les portails. */

export interface Pinceau {
  readonly c: CanvasRenderingContext2D;
  readonly d: Disposition;
  /** Secondes écoulées ; 0 quand on préfère que rien ne bouge. */
  readonly t: number;
  dessin(nom: NomImage, x: number, y: number, h: number, angle?: number, sx?: number): void;
}

/** Les deux teintes du damier, posées sur la pelouse peinte. */
const DAMIER: Readonly<Record<Monde, readonly [string, string]>> = {
  jardin: ['rgba(38, 104, 28, 0.24)', 'rgba(236, 246, 130, 0.26)'],
  foret: ['rgba(70, 92, 20, 0.3)', 'rgba(222, 214, 96, 0.34)'],
  minuit: ['rgba(8, 26, 60, 0.3)', 'rgba(120, 190, 170, 0.2)'],
  neige: ['rgba(120, 160, 220, 0.3)', 'rgba(255, 255, 255, 0.5)'],
  volcan: ['rgba(74, 40, 30, 0.62)', 'rgba(255, 176, 84, 0.3)'],
  espace: ['rgba(74, 48, 130, 0.36)', 'rgba(130, 236, 220, 0.24)'],
};
/** Autour du dessin, quand l'écran est plus grand que lui : le haut du ciel, sa base, le sol. */
export const CIEL: Readonly<Record<Monde, readonly [string, string, string]>> = {
  jardin: ['#8fd0ee', '#a5d8ee', '#5f9330'],
  foret: ['#f3cf76', '#f3cf76', '#a5571c'],
  minuit: ['#0b1e4c', '#0e2558', '#12304a'],
  neige: ['#f49bc0', '#f7a9c6', '#cfe0f6'],
  volcan: ['#f6b866', '#f9c574', '#3a2622'],
  espace: ['#131a3c', '#17204a', '#4b3a86'],
};
export const damier = (monde: Monde, r: number, k: number): string => DAMIER[monde][(r + k) % 2]!;

/** Le bord de l'eau ondule un peu ; les deux rives restent parallèles. */
const onde = (y: number): number => 0.1 * Math.sin(y * 2.1 + 0.6);

/** Ce qui ne bouge pas : peint une fois avec le jardin. `bas` : là où le dessin du jardin finit. */
export function peindreTerrain({ c, d, dessin }: Pinceau, n: Niveau): void {
  const { terrain } = n;
  if (terrain?.quoi === 'riviere') {
    const rive = (marge: number): void => {
      const points: [number, number][] = [];
      const milieu = RIVIERE.col + 0.5;
      // Derrière la pelouse, elle rétrécit jusqu'à l'horizon.
      const large = (y: number) => (0.5 + marge) * (y < 0 ? 1 + y * 0.72 : 1);
      for (let y = -1; y <= RANGS + 0.6; y += 0.1)
        points.push(versEcran(d, milieu + onde(y) - large(y), y));
      for (let y = RANGS + 0.6; y >= -1; y -= 0.1)
        points.push(versEcran(d, milieu + onde(y) + large(y), y));
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    c.save();
    c.beginPath();
    c.rect(0, 0, d.l, d.fond.y + d.fond.h - (d.debout ? 4 : 0));
    c.clip();
    c.lineJoin = 'round';
    rive(0.06);
    c.fillStyle = '#a9702f';
    c.strokeStyle = '#4a2e18';
    c.lineWidth = 3;
    c.fill();
    c.stroke();
    rive(-0.02);
    const eau = c.createLinearGradient(0, d.y0, 0, d.y0 + d.ch * RANGS);
    eau.addColorStop(0, '#8fd6ee');
    eau.addColorStop(1, '#4fa9d8');
    c.fillStyle = eau;
    c.fill();
    c.restore();
    for (const i of terrain.cases) {
      const r = Math.floor(i / COLONNES);
      const [x, y] = versEcran(d, RIVIERE.col + 0.5 + onde(r + 0.5), r + 1);
      dessin('nenuphar', x, y, d.cote * 0.66 * taille(r));
    }
    for (const r of terrain.rangs) {
      const [x, y] = versEcran(d, RIVIERE.col + 0.5 + onde(r + 0.5), r + 1.02);
      const [g] = versEcran(d, RIVIERE.col, r + 0.5);
      const [b] = versEcran(d, RIVIERE.col + 1, r + 0.5);
      dessin('rondin', x, y, (b - g) * 0.62);
    }
  }
  if (terrain?.quoi === 'glace')
    for (const r of terrain.rangs) {
      const coins = [
        versEcran(d, 0.04, r + 0.03),
        versEcran(d, COLONNES - 0.04, r + 0.03),
        versEcran(d, COLONNES - 0.04, r + 0.97),
        versEcran(d, 0.04, r + 0.97),
      ];
      const trace = () => {
        c.beginPath();
        coins.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
      };
      c.save();
      trace();
      const glace = c.createLinearGradient(0, coins[0]![1], 0, coins[2]![1]);
      glace.addColorStop(0, '#7fd0ee');
      glace.addColorStop(1, '#b4ecfb');
      c.fillStyle = glace;
      c.globalAlpha = 0.86;
      c.fill();
      c.globalAlpha = 1;
      c.clip();
      // Des reflets en biais.
      c.fillStyle = 'rgba(255, 255, 255, 0.42)';
      for (let k = 0; k < 7; k++) {
        const l = k % 2 ? 0.12 : 0.34;
        const x = 0.5 + k * 1.3;
        c.beginPath();
        for (const [px, py] of [
          [x, r],
          [x + l, r],
          [x + l - 0.4, r + 1],
          [x - 0.4, r + 1],
        ])
          c.lineTo(...versEcran(d, px!, py!));
        c.fill();
      }
      c.restore();
      trace();
      c.strokeStyle = 'rgba(70, 140, 190, 0.7)';
      c.lineWidth = 2;
      c.stroke();
    }
  if (terrain?.quoi === 'portails') {
    // Une traînée d'étoiles : rien ne se pose là, les portails s'y promènent.
    c.save();
    c.beginPath();
    for (const [x, y] of [
      [PORTAIL.col, 0],
      [PORTAIL.col + 1, 0],
      [PORTAIL.col + 1, RANGS],
      [PORTAIL.col, RANGS],
    ])
      c.lineTo(...versEcran(d, x!, y!));
    c.closePath();
    c.fillStyle = 'rgba(26, 20, 66, 0.62)';
    c.fill();
    c.clip();
    c.fillStyle = '#fff';
    for (let k = 0; k < 46; k++) {
      const [x, y] = versEcran(d, PORTAIL.col + ((k * 0.7549) % 1), ((k * 0.5698) % 1) * RANGS);
      c.globalAlpha = 0.35 + (k % 4) * 0.18;
      c.beginPath();
      c.arc(x, y, 1 + (k % 3) * 0.6, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }
}

/** Le courant, par-dessus l'eau peinte. */
export function courant({ c, d, t }: Pinceau): void {
  c.save();
  c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  for (let k = 0; k < 9; k++) {
    const y = (k * 0.61 + t * 0.35) % (RANGS - 0.4);
    const x = RIVIERE.col + 0.2 + ((k * 0.37) % 0.6);
    c.beginPath();
    c.moveTo(...versEcran(d, x + onde(y), y));
    c.quadraticCurveTo(
      ...versEcran(d, x + 0.08 + onde(y + 0.15), y + 0.15),
      ...versEcran(d, x + onde(y + 0.32), y + 0.32),
    );
    c.stroke();
  }
  c.restore();
}

/** Un rond clair qui respire autour de ce qui attend le doigt. */
function appel({ c, d, t }: Pinceau, x: number, y: number, couleur: string): void {
  const r = d.cote * (0.5 + 0.05 * Math.sin(t * 5));
  c.save();
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Les objets du terrain, sur ce rang. */
export function dessinerObjets(pin: Pinceau, p: Partie, rang: number): void {
  const { d, t, dessin } = pin;
  const quoi = p.niveau.terrain?.quoi;
  for (const o of p.objets) {
    if (o.rang !== rang) continue;
    const [x, y] = versEcran(d, o.col + 0.5, rang + 0.94);
    const k = d.cote * taille(rang);
    const la = pret(p, o);
    if (quoi === 'nuit') {
      if (la) appel(pin, x, y - k * 0.12, 'rgba(255, 226, 120, 0.34)');
      dessin(
        o.actif > 0 ? 'champignon-allume' : 'champignon',
        x,
        y,
        k * (o.actif > 0 ? 0.98 : 0.8),
        la ? Math.sin(t * 3 + rang) * 0.04 : 0,
      );
    } else if (quoi === 'glace') {
      // Elle regrossit peu à peu.
      const g = 1 - o.attente / GLACE.recharge;
      if (la) appel(pin, x, y - k * 0.08, 'rgba(255, 255, 255, 0.7)');
      if (g > 0.15) dessin('neige', x, y, k * 0.74 * g, la ? Math.sin(t * 3 + rang) * 0.06 : 0);
    } else if (quoi === 'geysers') {
      const tremble = la ? Math.sin(t * 40) * k * 0.025 : 0;
      if (la) appel(pin, x, y - k * 0.24, 'rgba(255, 238, 150, 0.6)');
      dessin('geyser', x + tremble, y, k * 0.5);
      if (la)
        for (let i = 0; i < 3; i++) {
          const f = (t * 0.9 + i / 3) % 1;
          pin.c.globalAlpha = (1 - f) * 0.85;
          dessin(
            'vapeur',
            x + Math.sin(i * 2 + t) * k * 0.12,
            y - k * (0.25 + f),
            k * (0.3 + f * 0.3),
          );
          pin.c.globalAlpha = 1;
        }
    }
  }
  if (p.portails?.includes(rang)) {
    const [x, y] = versEcran(d, PORTAIL.col + 0.5, rang + 1);
    const h = d.cote * 1.24 * taille(rang);
    // Il clignote quand il va changer de rang.
    const part = p.bouge < PORTAIL.prevenir ? 0.65 + 0.35 * Math.sin(t * 14) : 1;
    pin.c.globalAlpha = part;
    dessin(
      p.portails[0] === rang ? 'portail-bleu' : 'portail-orange',
      x,
      y,
      h * (1 + 0.02 * Math.sin(t * 4)),
      0,
      1 + 0.05 * Math.sin(t * 3),
    );
    pin.c.globalAlpha = 1;
  }
}

let voile: HTMLCanvasElement | null = null;
/** Le noir sur la pelouse, troué par les champignons allumés. Dessiné petit : il est flou. */
export function noircir({ c, d }: Pinceau, p: Partie): void {
  voile ??= document.createElement('canvas');
  const e = 0.25;
  const l = Math.ceil(d.l * e);
  const h = Math.ceil(d.h * e);
  if (voile.width !== l || voile.height !== h) Object.assign(voile, { width: l, height: h });
  const v = voile.getContext('2d')!;
  v.setTransform(1, 0, 0, 1, 0, 0);
  v.globalCompositeOperation = 'source-over';
  v.clearRect(0, 0, l, h);
  v.scale(e, e);
  const [a] = versEcran(d, NUIT.debut - 0.55, 2.5);
  const [b] = versEcran(d, NUIT.debut + 0.5, 2.5);
  const nuit = v.createLinearGradient(a, 0, b, 0);
  nuit.addColorStop(0, 'rgba(12, 14, 46, 0)');
  nuit.addColorStop(1, 'rgba(12, 14, 46, 0.86)');
  v.fillStyle = nuit;
  v.fillRect(a, d.y0 - d.ch * 0.5, d.l, d.ch * (RANGS + 0.7));
  v.globalCompositeOperation = 'destination-out';
  for (const o of p.objets) {
    if (o.actif <= 0) continue;
    const [x, y] = versEcran(d, o.col + 0.5, o.rang + 0.5);
    const r = d.cote * NUIT.rayon * 1.25;
    const trou = v.createRadialGradient(x, y, r * 0.35, x, y, r);
    trou.addColorStop(0, 'rgba(0, 0, 0, 1)');
    trou.addColorStop(1, 'rgba(0, 0, 0, 0)');
    // Il baisse avant de s'éteindre.
    v.globalAlpha = Math.min(1, o.actif);
    v.fillStyle = trou;
    v.fillRect(x - r, y - r, r * 2, r * 2);
    v.globalAlpha = 1;
  }
  // Les lampes des jumeaux : tout leur rang.
  for (const { rang } of p.gardes.filter((g) => g.qui === 'jumeaux')) {
    const y = versEcran(d, 0, rang)[1];
    const rayon = v.createLinearGradient(0, y - d.ch * 0.35, 0, y + d.ch * 1.1);
    rayon.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rayon.addColorStop(0.35, 'rgba(0, 0, 0, 0.9)');
    rayon.addColorStop(0.8, 'rgba(0, 0, 0, 0.9)');
    rayon.addColorStop(1, 'rgba(0, 0, 0, 0)');
    v.fillStyle = rayon;
    v.fillRect(0, y - d.ch * 0.35, d.l, d.ch * 1.45);
  }
  c.drawImage(voile, 0, 0, d.l, d.h);
  for (const o of p.objets) {
    if (o.actif <= 0) continue;
    const [x, y] = versEcran(d, o.col + 0.5, o.rang + 0.6);
    const r = d.cote * NUIT.rayon;
    const lueur = c.createRadialGradient(x, y, 0, x, y, r);
    lueur.addColorStop(0, `rgba(255, 226, 120, ${0.42 * Math.min(1, o.actif)})`);
    lueur.addColorStop(1, 'rgba(255, 226, 120, 0)');
    c.fillStyle = lueur;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
/** À quelle hauteur un geyser l'a lancé, en cases. */
export const envol = (vole: number): number =>
  vole > 0 ? Math.sin((1 - vole / GEYSER.vol) * Math.PI) * 1.7 : 0;
