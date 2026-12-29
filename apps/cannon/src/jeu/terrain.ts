import { HAUTEUR, LARG, type Monde, type Relief } from '../regles';
import { ENCRE, HABITS } from './mondes';

const TUILE = 192;

function toile(l: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
}

/** Le relief en couleurs : la roche peinte, son tapis d'herbe, un trait autour. */
export class Terrain {
  readonly image: HTMLCanvasElement;
  readonly matiere: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly roche: Uint8ClampedArray;
  private readonly sortie: ImageData;
  /** Profondeur dans le tapis, posée une fois pour toutes : un trou montre la roche nue. */
  private readonly tapis: Uint8Array;
  private version = -1;

  constructor(
    private readonly relief: Relief,
    private readonly monde: Monde,
    matiere: HTMLImageElement,
  ) {
    const m = toile(TUILE, TUILE);
    m.drawImage(matiere, 0, 0, TUILE, TUILE);
    this.matiere = m.canvas;
    this.roche = m.getImageData(0, 0, TUILE, TUILE).data;
    this.ctx = toile(LARG, HAUTEUR);
    this.image = this.ctx.canvas;
    this.sortie = this.ctx.createImageData(LARG, HAUTEUR);
    this.tapis = new Uint8Array(LARG * HAUTEUR);
    const { epais } = HABITS[monde];
    const g = relief.grille;
    for (let x = 0; x < LARG; x++) {
      // Des brins plus ou moins longs.
      const long = epais + (((x * 7919) % 5) % 3) - 1;
      for (let y = 1; y < HAUTEUR; y++)
        if (g[y * LARG + x] && !g[(y - 1) * LARG + x])
          for (let k = 0; k < long && y + k < HAUTEUR; k++) this.tapis[(y + k) * LARG + x] = k + 1;
    }
  }

  dessiner(): void {
    if (this.version === this.relief.version) return;
    this.version = this.relief.version;
    const g = this.relief.grille;
    const o = this.sortie.data;
    const { dessus } = HABITS[this.monde];
    const plein = (x: number, y: number): boolean =>
      y < 0 || y >= HAUTEUR || x < 0 || x >= LARG || g[y * LARG + x]! > 0;
    for (let y = 0; y < HAUTEUR; y++)
      for (let x = 0; x < LARG; x++) {
        const i = y * LARG + x;
        const j = i * 4;
        if (!g[i]) {
          o[j + 3] = 0;
          continue;
        }
        o[j + 3] = 255;
        const t = this.tapis[i]!;
        const bord = !plein(x, y - 1) || !plein(x - 1, y) || !plein(x + 1, y) || !plein(x, y + 1);
        const c = bord ? ENCRE : t ? dessus[t < 3 ? 0 : t < 5 ? 1 : 2] : null;
        if (c) {
          o[j] = c[0];
          o[j + 1] = c[1];
          o[j + 2] = c[2];
          continue;
        }
        if (g[i] === 2 && y > 3 && y < HAUTEUR - 30) {
          // Le cœur qui tient les îles en l'air.
          o[j] = 120 + ((x * 3 + y) % 4) * 22;
          o[j + 1] = 235;
          o[j + 2] = 255;
          continue;
        }
        const k = ((y % TUILE) * TUILE + (x % TUILE)) * 4;
        // Lumière en haut à gauche, ombre en bas à droite, plus sombre au fond de la terre.
        let l = 1.06 - Math.max(0, y - 214) * 0.005;
        if (!plein(x - 2, y - 2) || !plein(x - 4, y - 3)) l += 0.22;
        else if (!plein(x + 3, y + 2) || !plein(x + 5, y)) l -= 0.26;
        o[j] = this.roche[k]! * l;
        o[j + 1] = this.roche[k + 1]! * l;
        o[j + 2] = this.roche[k + 2]! * l;
      }
    this.ctx.putImageData(this.sortie, 0, 0);
  }
}
