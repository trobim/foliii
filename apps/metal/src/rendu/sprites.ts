import type { NiveauMetal } from '@foliii/protocol';
import type { Fusil, TypeEnnemi } from '../regles';
import { ENNEMIS, NIVEAUX } from '../regles';
import atlasUrl from './images/atlas.png';
import cielUrl from './images/ciel.png';
import cielEspaceUrl from './images/ciel-espace.png';
import cielForteresseUrl from './images/ciel-forteresse.png';
import cielFrigoUrl from './images/ciel-frigo.png';
import cielGrotteUrl from './images/ciel-grotte.png';
import cielMaraisUrl from './images/ciel-marais.png';
import cielAbyssesUrl from './images/ciel-abysses.png';
import cielNeonAubeUrl from './images/ciel-neon-aube.png';
import cielNeonUrl from './images/ciel-neon.png';
import cielChateauUrl from './images/ciel-chateau.png';
import cielDonjonUrl from './images/ciel-donjon.png';
import cielSalleUrl from './images/ciel-salle.png';
import cielFeteUrl from './images/ciel-fete.png';
import cielManoirUrl from './images/ciel-manoir.png';
import cielCirqueUrl from './images/ciel-cirque.png';
import cielGrangeUrl from './images/ciel-grange.png';
import cielCaveUrl from './images/ciel-cave.png';
import cielCuisineUrl from './images/ciel-cuisine.png';
import cielSkiUrl from './images/ciel-ski.png';
import cielOuestUrl from './images/ciel-ouest.png';
import cielDesertUrl from './images/ciel-desert.png';
import cielDesertNuitUrl from './images/ciel-desert-nuit.png';
import cielTempleUrl from './images/ciel-temple.png';
import cielDinosUrl from './images/ciel-dinos.png';
import cielDinosNuitUrl from './images/ciel-dinos-nuit.png';
import cielMerUrl from './images/ciel-mer.png';
import cielPiratesUrl from './images/ciel-pirates.png';
import cielSerreUrl from './images/ciel-serre.png';
import cielTrainUrl from './images/ciel-train.png';
import cielUsineUrl from './images/ciel-usine.png';
import cielVolcanUrl from './images/ciel-volcan.png';
import dinosUrl from './images/dinos.png';
import neonUrl from './images/neon.png';
import chateauUrl from './images/chateau.png';
import feteUrl from './images/fete.png';
import fermeUrl from './images/ferme.png';
import ouestUrl from './images/ouest.png';
import pyramidesUrl from './images/pyramides.png';
import espaceUrl from './images/espace.png';
import forteresseUrl from './images/forteresse.png';
import frigoUrl from './images/frigo.png';
import grotteUrl from './images/grotte.png';
import maraisUrl from './images/marais.png';
import merUrl from './images/mer.png';
import piratesUrl from './images/pirates.png';
import serreUrl from './images/serre.png';
import trainUrl from './images/train.png';
import usineUrl from './images/usine.png';
import volcanUrl from './images/volcan.png';
import ficheCommune from './atlas.json';
import ficheDinos from './dinos.json';
import ficheNeon from './neon.json';
import ficheChateau from './chateau.json';
import ficheFete from './fete.json';
import ficheFerme from './ferme.json';
import ficheOuest from './ouest.json';
import fichePyramides from './pyramides.json';
import ficheEspace from './espace.json';
import ficheForteresse from './forteresse.json';
import ficheFrigo from './frigo.json';
import ficheGrotte from './grotte.json';
import ficheMarais from './marais.json';
import ficheMer from './mer.json';
import fichePirates from './pirates.json';
import ficheSerre from './serre.json';
import ficheTrain from './train.json';
import ficheUsine from './usine.json';
import ficheVolcan from './volcan.json';

export type NomSprite =
  | keyof typeof ficheCommune
  | keyof typeof ficheSerre
  | keyof typeof ficheGrotte
  | keyof typeof ficheFrigo
  | keyof typeof ficheVolcan
  | keyof typeof ficheTrain
  | keyof typeof fichePirates
  | keyof typeof ficheMarais
  | keyof typeof ficheUsine
  | keyof typeof ficheForteresse
  | keyof typeof ficheEspace
  | keyof typeof ficheMer
  | keyof typeof ficheDinos
  | keyof typeof ficheNeon
  | keyof typeof fichePyramides
  | keyof typeof ficheChateau
  | keyof typeof ficheFete
  | keyof typeof ficheFerme
  | keyof typeof ficheOuest;
export type Teinte = 'normal' | 'blanc' | 'pale' | 'loin' | 'proche' | 'eteint';

type Atlas = (teinte: Teinte) => CanvasImageSource;
type Feuille =
  | 'commune'
  | 'serre'
  | 'grotte'
  | 'frigo'
  | 'volcan'
  | 'train'
  | 'pirates'
  | 'marais'
  | 'usine'
  | 'forteresse'
  | 'espace'
  | 'mer'
  | 'dinos'
  | 'neon'
  | 'pyramides'
  | 'chateau'
  | 'fete'
  | 'ferme'
  | 'ouest';

/** x, y, largeur, hauteur dans l'atlas, puis l'ancre (pieds, ou milieu pour les effets). */
type Fiche = [number, number, number, number, number, number];
const FICHES = new Map<string, { feuille: Feuille; f: Fiche }>();
for (const [feuille, fiches] of [
  ['commune', ficheCommune],
  ['serre', ficheSerre],
  ['grotte', ficheGrotte],
  ['frigo', ficheFrigo],
  ['volcan', ficheVolcan],
  ['train', ficheTrain],
  ['pirates', fichePirates],
  ['marais', ficheMarais],
  ['usine', ficheUsine],
  ['forteresse', ficheForteresse],
  ['espace', ficheEspace],
  ['mer', ficheMer],
  ['dinos', ficheDinos],
  ['neon', ficheNeon],
  ['pyramides', fichePyramides],
  ['chateau', ficheChateau],
  ['fete', ficheFete],
  ['ferme', ficheFerme],
  ['ouest', ficheOuest],
] as const)
  for (const [nom, f] of Object.entries(fiches)) FICHES.set(nom, { feuille, f: f as Fiche });
export const feuilleDe = (nom: NomSprite): Feuille => FICHES.get(nom)!.feuille;
const ficheDe = (nom: NomSprite): { feuille: Feuille; f: Fiche } => FICHES.get(nom)!;

/**
 * La feuille commune (héros, premiers légumes, jardin) est là dès le titre ; celle des autres
 * niveaux se charge quand on y entre.
 */
export interface Planches {
  ciels: Partial<Record<NiveauMetal, HTMLImageElement>>;
  atlas: { commune: Atlas } & Partial<Record<Feuille, Atlas>>;
}

export async function chargerImage(url: string): Promise<HTMLImageElement> {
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

const COULEURS: Record<Exclude<Teinte, 'normal'>, string> = {
  // Un légume touché clignote en blanc.
  blanc: 'rgba(255, 255, 255, 0.75)',
  // Un boss est énorme et touché sans arrêt : un éclat très doux, jamais un écran qui clignote.
  pale: 'rgba(255, 220, 160, 0.16)',
  // La guitare de rage, froide.
  eteint: 'rgba(24, 20, 34, 0.55)',
  // Juste derrière les héros : un peu assombri, pour que l'action ressorte.
  proche: 'rgba(26, 24, 46, 0.42)',
  // Le plan du milieu est noyé dans la brume bleue de la nuit.
  loin: 'rgba(44, 58, 78, 0.5)',
};
/** Une feuille et ses teintes, fabriquées au premier besoin : chacune pèse plusieurs Mo. */
function teintes(image: HTMLImageElement): Atlas {
  const faites: Partial<Record<Teinte, CanvasImageSource>> = { normal: image };
  return (t) => (faites[t] ??= teinter(image, COULEURS[t as keyof typeof COULEURS]));
}
/** Le décor et les coups : prêts avant de jouer, pour ne pas saccader. */
const DU_NIVEAU: readonly Teinte[] = ['blanc', 'pale', 'proche', 'loin'];

export async function chargerPlanches(): Promise<Planches> {
  const [atlas, ciel] = await Promise.all([chargerImage(atlasUrl), chargerImage(cielUrl)]);
  const commune = teintes(atlas);
  ([...DU_NIVEAU, 'eteint'] as const).forEach(commune);
  return { ciels: { potager: ciel }, atlas: { commune } };
}

const ATLAS: Record<Exclude<Feuille, 'commune'>, string> = {
  serre: serreUrl,
  grotte: grotteUrl,
  frigo: frigoUrl,
  volcan: volcanUrl,
  train: trainUrl,
  pirates: piratesUrl,
  marais: maraisUrl,
  usine: usineUrl,
  forteresse: forteresseUrl,
  espace: espaceUrl,
  mer: merUrl,
  dinos: dinosUrl,
  neon: neonUrl,
  pyramides: pyramidesUrl,
  chateau: chateauUrl,
  fete: feteUrl,
  ferme: fermeUrl,
  ouest: ouestUrl,
};
const EN_PLUS: Partial<Record<NiveauMetal, { feuille: keyof typeof ATLAS; ciel: string }>> = {
  serre: { feuille: 'serre', ciel: cielSerreUrl },
  grotte: { feuille: 'grotte', ciel: cielGrotteUrl },
  frigo: { feuille: 'frigo', ciel: cielFrigoUrl },
  volcan: { feuille: 'volcan', ciel: cielVolcanUrl },
  train: { feuille: 'train', ciel: cielTrainUrl },
  pirates: { feuille: 'pirates', ciel: cielPiratesUrl },
  marais: { feuille: 'marais', ciel: cielMaraisUrl },
  usine: { feuille: 'usine', ciel: cielUsineUrl },
  ciel: { feuille: 'forteresse', ciel: cielForteresseUrl },
  espace: { feuille: 'espace', ciel: cielEspaceUrl },
  recif: { feuille: 'mer', ciel: cielMerUrl },
  algues: { feuille: 'mer', ciel: cielMerUrl },
  crique: { feuille: 'mer', ciel: cielMerUrl },
  epave: { feuille: 'mer', ciel: cielAbyssesUrl },
  courants: { feuille: 'mer', ciel: cielMerUrl },
  port: { feuille: 'mer', ciel: cielMerUrl },
  abysses: { feuille: 'mer', ciel: cielAbyssesUrl },
  palais: { feuille: 'mer', ciel: cielAbyssesUrl },
  fougeres: { feuille: 'dinos', ciel: cielDinosUrl },
  nids: { feuille: 'dinos', ciel: cielDinosUrl },
  cascade: { feuille: 'dinos', ciel: cielDinosUrl },
  geysers: { feuille: 'dinos', ciel: cielDinosUrl },
  cavalcade: { feuille: 'dinos', ciel: cielDinosUrl },
  falaise: { feuille: 'dinos', ciel: cielDinosUrl },
  goudron: { feuille: 'dinos', ciel: cielDinosNuitUrl },
  cratere: { feuille: 'dinos', ciel: cielDinosNuitUrl },
  ruelle: { feuille: 'neon', ciel: cielNeonUrl },
  toits: { feuille: 'neon', ciel: cielNeonUrl },
  marche: { feuille: 'neon', ciel: cielNeonUrl },
  metro: { feuille: 'neon', ciel: cielNeonUrl },
  autoroute: { feuille: 'neon', ciel: cielNeonAubeUrl },
  atelier: { feuille: 'neon', ciel: cielNeonUrl },
  tour: { feuille: 'neon', ciel: cielNeonUrl },
  gratteciel: { feuille: 'neon', ciel: cielNeonAubeUrl },
  dunes: { feuille: 'pyramides', ciel: cielDesertUrl },
  oasis: { feuille: 'pyramides', ciel: cielDesertUrl },
  souk: { feuille: 'pyramides', ciel: cielDesertUrl },
  temple: { feuille: 'pyramides', ciel: cielTempleUrl },
  tombeau: { feuille: 'pyramides', ciel: cielTempleUrl },
  fleuve: { feuille: 'pyramides', ciel: cielDesertUrl },
  tresor: { feuille: 'pyramides', ciel: cielTempleUrl },
  pyramide: { feuille: 'pyramides', ciel: cielDesertNuitUrl },
  pontlevis: { feuille: 'chateau', ciel: cielChateauUrl },
  foret: { feuille: 'chateau', ciel: cielChateauUrl },
  cuisines: { feuille: 'chateau', ciel: cielSalleUrl },
  cachots: { feuille: 'chateau', ciel: cielSalleUrl },
  sortileges: { feuille: 'chateau', ciel: cielDonjonUrl },
  remparts: { feuille: 'chateau', ciel: cielChateauUrl },
  banquet: { feuille: 'chateau', ciel: cielSalleUrl },
  donjon: { feuille: 'chateau', ciel: cielDonjonUrl },
  autos: { feuille: 'fete', ciel: cielFeteUrl },
  stands: { feuille: 'fete', ciel: cielFeteUrl },
  manoir: { feuille: 'fete', ciel: cielManoirUrl },
  roue: { feuille: 'fete', ciel: cielFeteUrl },
  miroirs: { feuille: 'fete', ciel: cielManoirUrl },
  montagnes: { feuille: 'fete', ciel: cielFeteUrl },
  voyance: { feuille: 'fete', ciel: cielFeteUrl },
  chapiteau: { feuille: 'fete', ciel: cielCirqueUrl },
  grange: { feuille: 'ferme', ciel: cielGrangeUrl },
  cave: { feuille: 'ferme', ciel: cielCaveUrl },
  cuisine: { feuille: 'ferme', ciel: cielCuisineUrl },
  ski: { feuille: 'ouest', ciel: cielSkiUrl },
  western: { feuille: 'ouest', ciel: cielOuestUrl },
};
/** Les armes dont les tirs sont dessinés avec un sprite. */
const TIRS: Partial<Record<Fusil, NomSprite>> = {
  bulbes: 'oignon-a',
  pioche: 'pioche',
  canon: 'boulet-fer',
  follets: 'flammeche',
  conserve: 'soldat-ferme',
  harpon: 'harpon',
};

/** La sienne, plus celles des légumes venus d'autres niveaux et des armes qu'ils lâchent. */
export function feuillesDe(niveau: NiveauMetal): Set<Feuille> {
  const feuilles = new Set<Feuille>(['commune']);
  const plus = EN_PLUS[niveau];
  if (plus) feuilles.add(plus.feuille);
  const { apparitions = [], arenes = [], tapis, presses } = NIVEAUX[niveau] ?? {};
  // Les tapis et les presses sont dessinés avec l'usine, où qu'ils tournent.
  // Dans le désert, au château et à la fête, ce sont d'autres choses qui tombent.
  if (tapis || (presses && !['pyramides', 'chateau', 'fete'].includes(plus?.feuille ?? '')))
    feuilles.add('usine');
  for (const { type } of [...apparitions, ...arenes.flatMap((a) => a.vagues.flat())]) {
    feuilles.add(feuilleDuLegume(type));
    const tir = TIRS[ENNEMIS[type].fusil!];
    if (tir) feuilles.add(ficheDe(tir).feuille);
  }
  return feuilles;
}

function feuilleDuLegume(type: TypeEnnemi): Feuille {
  for (const [nom, { feuille }] of FICHES) if (nom.startsWith(`${type}-`)) return feuille;
  throw new Error(`Aucun dessin pour ${type}`);
}

/** Les dessins d'un niveau ; rejeté sans réseau, on peut alors réessayer. */
export async function chargerNiveau(p: Planches, niveau: NiveauMetal): Promise<void> {
  const plus = EN_PLUS[niveau];
  if (!plus || p.ciels[niveau]) return;
  const [ciel] = await Promise.all([
    chargerImage(plus.ciel),
    ...[...feuillesDe(niveau)].map(async (f) => {
      if (f === 'commune') return;
      // Deux chargements peuvent se croiser (la carte prend de l'avance) : une seule feuille reste.
      const image = p.atlas[f] ? null : await chargerImage(ATLAS[f]);
      const atlas = (p.atlas[f] ??= teintes(image!));
      (f === plus.feuille ? DU_NIVEAU : (['blanc'] as const)).forEach(atlas);
    }),
  ]);
  p.ciels[niveau] = ciel;
}

export async function chargerFusil(p: Planches, fusil: Fusil | null): Promise<void> {
  const tir = fusil && TIRS[fusil];
  const f = tir ? ficheDe(tir).feuille : 'commune';
  if (f === 'commune' || p.atlas[f]) return;
  const image = await chargerImage(ATLAS[f]);
  (p.atlas[f] ??= teintes(image))('blanc');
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
  const image = p.atlas[feuille]?.(o.teinte ?? 'normal');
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
  const image = p.atlas[feuille]?.(teinte);
  if (!image) return;
  const { l, h } = source;
  const [dx, dy] = [Math.round(x), Math.round(y)];
  ctx.drawImage(image, sx + source.x, sy + source.y, l, h, dx, dy, l, h);
}
