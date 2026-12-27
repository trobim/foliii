/** Un dessin tourné d'avance dans toutes les directions, en vrais pixels (bords francs). */
export class Tourne {
  private readonly vues: HTMLCanvasElement[] = [];
  private readonly cote: number;
  constructor(
    private readonly img: HTMLImageElement | HTMLCanvasElement,
    private readonly echelle: number,
    /** Le point fixe, entre 0 et 1 dans la largeur. */
    private readonly pivot = 0.5,
    private readonly n = 48,
  ) {
    const long = Math.hypot(img.width, img.height) * echelle;
    this.cote = Math.ceil(long * (pivot === 0.5 ? 1 : 1.7)) + 4;
  }
  private vue(i: number, miroir: boolean): HTMLCanvasElement {
    const cle = miroir ? i + this.n : i;
    const deja = this.vues[cle];
    if (deja) return deja;
    const c = document.createElement('canvas');
    c.width = c.height = this.cote;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingQuality = 'high';
    x.translate(this.cote / 2, this.cote / 2);
    x.rotate((i / this.n) * Math.PI * 2);
    x.scale(this.echelle, miroir ? -this.echelle : this.echelle);
    x.drawImage(this.img, -this.img.width * this.pivot, -this.img.height / 2);
    const d = x.getImageData(0, 0, this.cote, this.cote);
    for (let k = 3; k < d.data.length; k += 4) d.data[k] = d.data[k]! > 110 ? 255 : 0;
    x.putImageData(d, 0, 0);
    return (this.vues[cle] = c);
  }
  dessiner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    miroir = false,
  ): void {
    const i = ((Math.round((angle / (Math.PI * 2)) * this.n) % this.n) + this.n) % this.n;
    ctx.drawImage(
      this.vue(i, miroir),
      Math.round(x - this.cote / 2),
      Math.round(y - this.cote / 2),
    );
  }
}
