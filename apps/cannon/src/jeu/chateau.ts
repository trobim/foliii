import type { Camp, Dome, Style } from '../regles';

/** Ce qui habille et protège un château, dessiné pixel par pixel : drapeau, dôme, ventilateur. */
const ENCRE = '#34201e';
/** Les couleurs à choisir, dans l'ordre de la boutique ; null : les couleurs d'origine. */
export const COULEURS: {
  drapeau: readonly (readonly [string, string])[];
  toit: readonly (string | null)[];
  murs: readonly (string | null)[];
  canon: readonly (string | null)[];
} = {
  drapeau: [
    ['#ff5fa2', '#ffffff'],
    ['#2f8fe8', '#ffffff'],
    ['#ffd23f', '#7a3fd0'],
    ['#35b04a', '#ffd23f'],
    ['#e8452c', '#34201e'],
    ['#ffffff', '#ff9a2a'],
  ],
  toit: [null, '#ff4f8b', '#35b04a', '#ff9a2a', '#9a5cff', '#e8362c'],
  murs: [null, '#ffd0e0', '#c9b0ff', '#a8e6c0', '#ffd98f', '#9fd4ff'],
  canon: [null, '#e8452c', '#19b36b', '#a24fff', '#ff6fb0', '#ff9a2a'],
};

const toile = (l: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  return [c, c.getContext('2d')!];
};
/** Garde ce qui est long à dessiner. */
export const memoire = <V>(): ((cle: string, faire: () => V) => V) => {
  const m = new Map<string, V>();
  return (cle, faire) => {
    const deja = m.get(cle);
    if (deja !== undefined) return deja;
    const v = faire();
    m.set(cle, v);
    return v;
  };
};

type Dessin = HTMLImageElement | HTMLCanvasElement;
const teintes = memoire<HTMLCanvasElement>();
/** Le même dessin dans une autre couleur. `clair` : on pose la couleur par-dessus, sans remplacer. */
export function teinter(img: HTMLImageElement, couleur: string | null, clair = false): Dessin {
  if (!couleur) return img;
  return teintes(`${img.src} ${couleur}`, () => {
    const [c, x] = toile(img.width, img.height);
    x.drawImage(img, 0, 0);
    x.fillStyle = couleur;
    x.globalCompositeOperation = clair ? 'multiply' : 'color';
    x.fillRect(0, 0, c.width, c.height);
    if (clair) {
      // Le gris de la pierre assombrit la couleur : on lui rend sa lumière.
      x.globalCompositeOperation = 'screen';
      x.globalAlpha = 0.25;
      x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = 1;
    }
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(img, 0, 0);
    return c;
  });
}
/** Un bloc aux couleurs du château ; l'or, le cristal et la cloche gardent les leurs. */
export function habillerBloc(img: HTMLImageElement, matiere: string, style: Style | null): Dessin {
  if (!style || ['or', 'cristal', 'cloche'].includes(matiere)) return img;
  return matiere === 'toit'
    ? teinter(img, COULEURS.toit[style.toit] ?? null)
    : teinter(img, COULEURS.murs[style.murs] ?? null, true);
}

/** `x`, `y` : le pied du mât ; `g` : la taille d'un pixel. */
export function dessinerDrapeau(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  choix: number,
  g = 1,
  vague = 0,
): void {
  const [fond, bande] = COULEURS.drapeau[choix] ?? COULEURS.drapeau[0]!;
  const rect = (c: string, a: number, b: number, l: number, h: number): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a * g, y + b * g, l * g, h * g);
  };
  rect(ENCRE, -1, -17, 2, 18);
  for (let i = 0; i < 3; i++) {
    const h = vague ? Math.round(Math.sin(vague + i * 1.3) * 0.8) : 0;
    rect(ENCRE, 1 + i * 5, -18 + h, i === 2 ? 5 : 6, 10);
    rect(fond, 1 + i * 5, -17 + h, i === 2 ? 4 : 5, 8);
    rect(bande, 1 + i * 5, -14 + h, i === 2 ? 4 : 5, 2);
  }
  rect('#ffd23f', -1, -19, 2, 2);
}

const domes = memoire<HTMLCanvasElement>();
/** Le bouclier, posé sur le sol : un dôme de verre, en vrais pixels. */
export function dessinerDome(
  ctx: CanvasRenderingContext2D,
  { x, y, rx, ry, couche }: Dome,
  camp: Camp,
): void {
  const image = domes(`${rx} ${ry}`, () => {
    const [c, d] = toile(rx * 2 + 1, ry + 1);
    for (let b = 0; b <= ry; b++)
      for (let a = -rx; a <= rx; a++) {
        const u = Math.hypot(a / rx, b / ry);
        if (u > 1) continue;
        const maille =
          (Math.abs(a + (Math.floor(b / 7) % 2) * 5) % 10 === 0 || b % 7 === 0) && u > 0.8;
        const force = u > 0.975 ? 0.95 : u > 0.93 ? 0.5 : maille ? 0.33 : u > 0.8 ? 0.16 : 0.07;
        d.fillStyle = u > 0.975 ? `rgba(235,252,255,${force})` : `rgba(130,225,255,${force})`;
        d.fillRect(a + rx, ry - b, 1, 1);
      }
    d.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 22; i++) {
      const t = 2.3 + i * 0.018;
      d.fillRect(
        Math.round(rx + Math.cos(t) * rx * 0.88),
        Math.round(ry - Math.sin(t) * ry * 0.88),
        2,
        2,
      );
    }
    return c;
  });
  ctx.save();
  ctx.translate(x, y);
  if (couche) ctx.rotate(((camp === 0 ? -1 : 1) * Math.PI) / 2);
  ctx.drawImage(image, -rx, -ry);
  ctx.restore();
}

const helices = memoire<HTMLCanvasElement>();
const POSES = 8;
/** Le ventilateur, devant la base, et son souffle. `sens` 1 : il souffle vers la droite. */
export function dessinerVentilateur(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sens: 1 | -1,
  t: number,
): void {
  const rect = (c: string, a: number, b: number, l: number, h: number): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x + a, y + b, l, h);
  };
  rect(ENCRE, -7, -4, 14, 5);
  rect('#8a8d9c', -6, -3, 12, 3);
  rect(ENCRE, -2, -22, 4, 19);
  rect('#c98a4b', -1, -22, 2, 18);
  const pose = Math.floor(t * 24) % POSES;
  const helice = helices(String(pose), () => {
    const [c, d] = toile(27, 27);
    const tiers = (Math.PI * 2) / 3;
    for (let b = -13; b <= 13; b++)
      for (let a = -13; a <= 13; a++) {
        const r = Math.hypot(a, b);
        if (r > 13) continue;
        const tour = (Math.atan2(b, a) + r * 0.09 + tiers * 3 + (pose / POSES) * tiers) % tiers;
        d.fillStyle =
          r > 11
            ? ENCRE
            : r > 9.6
              ? '#dfe6ee'
              : r < 2.6
                ? '#ffd23f'
                : r < 3.6
                  ? ENCRE
                  : tour < 0.55
                    ? '#ff7d6e'
                    : tour < 1.15
                      ? '#d8402f'
                      : 'rgba(223,240,255,.35)';
        d.fillRect(a + 13, b + 13, 1, 1);
      }
    return c;
  });
  ctx.drawImage(helice, x - 13, y - 43);
  for (let i = 0; i < 4; i++) {
    const u = (t * 1.6 + i * 0.27) % 1;
    const a = 17 + u * 44;
    rect(`rgba(255,255,255,${0.75 * (1 - u)})`, sens > 0 ? a : -a - 14, -40 + i * 7, 14, 1);
  }
}
