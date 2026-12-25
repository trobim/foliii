import atlasUrl from './images/atlas.png';
import cielUrl from './images/ciel.png';
import fiche from './atlas.json';

export type NomSprite = keyof typeof fiche;
export type Teinte = 'normal' | 'blanc' | 'pale' | 'loin' | 'proche' | 'eteint';

export interface Planches {
  ciel: HTMLImageElement;
  atlas: Record<Teinte, CanvasImageSource>;
}

async function charger(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function teinter(image: HTMLImageElement, couleur: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = couleur;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export async function chargerPlanches(): Promise<Planches> {
  const [atlas, ciel] = await Promise.all([charger(atlasUrl), charger(cielUrl)]);
  return {
    ciel,
    atlas: {
      normal: atlas,
      // Un légume touché clignote en blanc.
      blanc: teinter(atlas, 'rgba(255, 255, 255, 0.75)'),
      // Le tank est énorme et touché sans arrêt : un éclat très doux, jamais un écran qui clignote.
      pale: teinter(atlas, 'rgba(255, 220, 160, 0.16)'),
      // La guitare de rage, froide.
      eteint: teinter(atlas, 'rgba(24, 20, 34, 0.55)'),
      // Le plan du milieu est noyé dans la brume bleue de la nuit.
      // Juste derrière les héros : un peu assombri, pour que l'action ressorte.
      proche: teinter(atlas, 'rgba(26, 24, 46, 0.42)'),
      loin: teinter(atlas, 'rgba(44, 58, 78, 0.5)'),
    },
  };
}

/** Hauteur du premier pixel plein de chaque colonne d'un sprite (pour y poser des flammes). */
export function silhouette(p: Planches, nom: NomSprite): number[] {
  const { l, h } = taille(nom);
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d')!;
  morceau(ctx, p, nom, { x: 0, y: 0, l, h }, 0, 0);
  const { data } = ctx.getImageData(0, 0, l, h);
  return Array.from({ length: l }, (_, x) => {
    let y = 0;
    while (y < h - 1 && data[(y * l + x) * 4 + 3] === 0) y++;
    return y;
  });
}

/** x, y, largeur, hauteur dans l'atlas, puis l'ancre (pieds, ou milieu pour les effets). */
type Fiche = [number, number, number, number, number, number];

export function taille(nom: NomSprite): { l: number; h: number } {
  const f = fiche[nom] as Fiche;
  return { l: f[2], h: f[3] };
}

export interface OptionsSprite {
  retourne?: boolean;
  angle?: number;
  echelleX?: number;
  echelleY?: number;
  teinte?: Teinte;
}

/** Pose un sprite par son ancre. */
export function poser(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  nom: NomSprite,
  x: number,
  y: number,
  o: OptionsSprite = {},
): void {
  const [sx, sy, l, h, ax, ay] = fiche[nom] as Fiche;
  const image = p.atlas[o.teinte ?? 'normal'];
  const ex = o.echelleX ?? 1;
  const ey = o.echelleY ?? 1;
  if (!o.retourne && !o.angle && ex === 1 && ey === 1) {
    ctx.drawImage(image, sx, sy, l, h, Math.round(x - ax), Math.round(y - ay), l, h);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (o.angle) ctx.rotate(o.angle);
  ctx.scale(o.retourne ? -ex : ex, ey);
  ctx.drawImage(image, sx, sy, l, h, -Math.round(ax), -Math.round(ay), l, h);
  ctx.restore();
}

/** Un morceau d'un sprite (portrait, poteaux d'une plateforme…), posé par son coin. */
export function morceau(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  nom: NomSprite,
  source: { x: number; y: number; l: number; h: number },
  x: number,
  y: number,
  teinte: Teinte = 'normal',
): void {
  const [sx, sy] = fiche[nom] as Fiche;
  const { l, h } = source;
  const [dx, dy] = [Math.round(x), Math.round(y)];
  ctx.drawImage(p.atlas[teinte], sx + source.x, sy + source.y, l, h, dx, dy, l, h);
}
