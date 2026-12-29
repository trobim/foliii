import type { NomImage } from '../images';
import type { Monde } from '../regles';

/** Les fêtes d'hiver, du 1er décembre au 10 janvier : le jeu s'habille, les règles ne changent pas. */
export const cestLaFete = (d = new Date()): boolean =>
  d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 10);

/** Là où il neige pendant les fêtes : ni sous la terre, ni sur la lune, ni au bord de la lave. */
const IL_NEIGE: readonly Monde[] = ['prairie', 'neige'];
export const ilNeige = (m: Monde): boolean => IL_NEIGE.includes(m);

const NOMS: Partial<Record<NomImage, NomImage>> = {
  'mondes/neige': 'fete/neige',
  'obus/boulet': 'fete/boule',
  'canons/tube-renard': 'fete/tube-renard',
  'renards/chef': 'fete/chef',
  'renards/fier': 'fete/fier',
  'renards/ordre': 'fete/ordre',
  'renards/panique': 'fete/panique',
  'renards/rit': 'fete/rit',
  'renards/parapluie': 'fete/parapluie',
  'renards/grand-ordre': 'fete/grand-ordre',
};
/** Le nom de cette image pendant les fêtes. */
export function enFete(nom: NomImage, fete: boolean): NomImage {
  if (!fete) return nom;
  const heros = /^heros\/(grand-)?(\w+)-(calme|joie)$/.exec(nom);
  // En grand, seulement ceux de la pastille du coin.
  if (heros && !(heros[1] && heros[3] === 'calme'))
    return `fete/${heros[1] ?? ''}${heros[2]}-${heros[3]}`;
  return NOMS[nom] ?? nom;
}

/** Les flocons : toujours les mêmes, ils ne coûtent rien à dessiner. */
export function neiger(
  ctx: CanvasRenderingContext2D,
  vue: { x: number; y: number; l: number; h: number },
  t: number,
  /** De combien le vent les a déjà poussés. */
  derive: number,
): void {
  for (let i = 0; i < 70; i++) {
    const gros = i % 4 === 0;
    const vite = gros ? 26 : 15 + (i % 5);
    const y = (i * 47.3 + t * vite) % vue.h;
    const x =
      (((i * 83.7 + derive * (gros ? 1.2 : 0.8) + Math.sin(t + i) * 5) % vue.l) + vue.l) % vue.l;
    ctx.fillStyle = gros ? '#ffffff' : 'rgba(235,245,255,.75)';
    const cote = gros ? 2 : 1;
    ctx.fillRect(Math.round(vue.x + x), Math.round(vue.y + y), cote, cote);
  }
}

const AMPOULES = ['#ff4d4d', '#ffd23f', '#4fd06a', '#59b8ff'];
/** Sur le toit de chaque colonne : de la neige, et une guirlande qui clignote. */
export function decorerToits(
  ctx: CanvasRenderingContext2D,
  hauts: readonly { x: number; y: number; toit: boolean }[],
  neige: boolean,
  t: number,
): void {
  for (const { x, y, toit } of hauts) {
    if (!toit) {
      for (let k = 0; k < 2; k++) {
        // Le fil pend entre deux ampoules.
        const [a, b] = [x + 1 + k * 7, y + 5];
        ctx.fillStyle = '#2f4d33';
        ctx.fillRect(a, b, 2, 1);
        ctx.fillRect(a + 2, b + 1, 3, 1);
        ctx.fillRect(a + 5, b, 2, 1);
        const n = Math.round(x / 7) + k;
        const allume = Math.floor(t * 1.6 + n) % 3 !== 0;
        ctx.globalAlpha = allume ? 1 : 0.55;
        ctx.fillStyle = AMPOULES[((n % 4) + 4) % 4]!;
        ctx.fillRect(a + 2, b + 2, 2, 2);
        ctx.globalAlpha = 1;
      }
    }
    if (!neige || toit) continue;
    ctx.fillStyle = '#b9d6f0';
    ctx.fillRect(x, y + 1, 14, 2);
    ctx.fillRect(x + 3, y + 3, 3, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y - 1, 14, 3);
    ctx.fillRect(x + 9, y + 2, 3, 1);
  }
}
