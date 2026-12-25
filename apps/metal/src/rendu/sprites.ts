import type { NiveauMetal } from '@foliii/protocol';
import atlasUrl from './images/atlas.png';
import cielUrl from './images/ciel.png';
import cielFrigoUrl from './images/ciel-frigo.png';
import cielGrotteUrl from './images/ciel-grotte.png';
import cielSerreUrl from './images/ciel-serre.png';
import cielVolcanUrl from './images/ciel-volcan.png';
import frigoUrl from './images/frigo.png';
import grotteUrl from './images/grotte.png';
import serreUrl from './images/serre.png';
import volcanUrl from './images/volcan.png';
import ficheCommune from './atlas.json';
import ficheFrigo from './frigo.json';
import ficheGrotte from './grotte.json';
import ficheSerre from './serre.json';
import ficheVolcan from './volcan.json';

export type NomSprite =
  | keyof typeof ficheCommune
  | keyof typeof ficheSerre
  | keyof typeof ficheGrotte
  | keyof typeof ficheFrigo
  | keyof typeof ficheVolcan;
export type Teinte = 'normal' | 'blanc' | 'pale' | 'loin' | 'proche' | 'eteint';

type Atlas = Record<Teinte, CanvasImageSource>;
type Feuille = 'commune' | 'serre' | 'grotte' | 'frigo' | 'volcan';

/** x, y, largeur, hauteur dans l'atlas, puis l'ancre (pieds, ou milieu pour les effets). */
type Fiche = [number, number, number, number, number, number];
const FICHES = new Map<string, { feuille: Feuille; f: Fiche }>();
for (const [feuille, fiches] of [
  ['commune', ficheCommune],
  ['serre', ficheSerre],
  ['grotte', ficheGrotte],
  ['frigo', ficheFrigo],
  ['volcan', ficheVolcan],
] as const)
  for (const [nom, f] of Object.entries(fiches)) FICHES.set(nom, { feuille, f: f as Fiche });
const ficheDe = (nom: NomSprite): { feuille: Feuille; f: Fiche } => FICHES.get(nom)!;

/**
 * La feuille commune (héros, premiers légumes, jardin) est là dès le titre ; celle des autres
 * niveaux se charge quand on y entre.
 */
export interface Planches {
  ciels: Partial<Record<NiveauMetal, HTMLImageElement>>;
  atlas: { commune: Atlas } & Partial<Record<Feuille, Atlas>>;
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

const teintes = (atlas: HTMLImageElement): Atlas => ({
  normal: atlas,
  // Un légume touché clignote en blanc.
  blanc: teinter(atlas, 'rgba(255, 255, 255, 0.75)'),
  // Un boss est énorme et touché sans arrêt : un éclat très doux, jamais un écran qui clignote.
  pale: teinter(atlas, 'rgba(255, 220, 160, 0.16)'),
  // La guitare de rage, froide.
  eteint: teinter(atlas, 'rgba(24, 20, 34, 0.55)'),
  // Juste derrière les héros : un peu assombri, pour que l'action ressorte.
  proche: teinter(atlas, 'rgba(26, 24, 46, 0.42)'),
  // Le plan du milieu est noyé dans la brume bleue de la nuit.
  loin: teinter(atlas, 'rgba(44, 58, 78, 0.5)'),
});

export async function chargerPlanches(): Promise<Planches> {
  const [atlas, ciel] = await Promise.all([charger(atlasUrl), charger(cielUrl)]);
  return { ciels: { potager: ciel }, atlas: { commune: teintes(atlas) } };
}

const EN_PLUS: Partial<Record<NiveauMetal, { feuille: Feuille; atlas: string; ciel: string }>> = {
  serre: { feuille: 'serre', atlas: serreUrl, ciel: cielSerreUrl },
  grotte: { feuille: 'grotte', atlas: grotteUrl, ciel: cielGrotteUrl },
  frigo: { feuille: 'frigo', atlas: frigoUrl, ciel: cielFrigoUrl },
  volcan: { feuille: 'volcan', atlas: volcanUrl, ciel: cielVolcanUrl },
};
/** Les dessins d'un niveau ; rejeté sans réseau, on peut alors réessayer. */
export async function chargerNiveau(p: Planches, niveau: NiveauMetal): Promise<void> {
  const plus = EN_PLUS[niveau];
  if (!plus || p.ciels[niveau]) return;
  const [atlas, ciel] = await Promise.all([charger(plus.atlas), charger(plus.ciel)]);
  p.atlas[plus.feuille] ??= teintes(atlas);
  p.ciels[niveau] = ciel;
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

export function taille(nom: NomSprite): { l: number; h: number } {
  const { f } = ficheDe(nom);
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
  const { feuille, f } = ficheDe(nom);
  const [sx, sy, l, h, ax, ay] = f;
  const image = p.atlas[feuille]?.[o.teinte ?? 'normal'];
  if (!image) return;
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
  const { feuille, f } = ficheDe(nom);
  const [sx, sy] = f;
  const image = p.atlas[feuille]?.[teinte];
  if (!image) return;
  const { l, h } = source;
  const [dx, dy] = [Math.round(x), Math.round(y)];
  ctx.drawImage(image, sx + source.x, sy + source.y, l, h, dx, dy, l, h);
}
