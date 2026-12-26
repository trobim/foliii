interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number;
  duree: number;
  taille: number;
  grandit: number;
  poids: number;
  couleurs: readonly string[];
  image?: { img: CanvasImageSource; sx: number; sy: number };
}
export const FUMEE = ['#ffffff', '#e6e2e4', '#b9b2ba', '#8b8490'];
export const FEU = ['#fff7c2', '#ffd23f', '#ff8a2a', '#d8431f', '#6b4a4a'];
export const GLACE = ['#ffffff', '#c9f3ff', '#7fd4f7', '#4a9fd8'];

/** Fumée, éclats, étincelles : de petits carrés qui volent. */
export class Grains {
  private tous: Grain[] = [];
  ajouter(g: Partial<Grain> & Pick<Grain, 'x' | 'y' | 'couleurs'>): void {
    // Au-delà, un téléphone peine et l'œil ne voit plus la différence.
    if (this.tous.length > 420) this.tous.shift();
    this.tous.push({ vx: 0, vy: 0, vie: 0, duree: 0.6, taille: 2, grandit: 0, poids: 0, ...g });
  }
  fumee(x: number, y: number, n = 1, force = 12, couleurs: readonly string[] = FUMEE): void {
    for (let i = 0; i < n; i++)
      this.ajouter({
        x,
        y,
        vx: (Math.random() - 0.5) * force,
        vy: (Math.random() - 0.7) * force,
        duree: 0.5 + Math.random() * 0.6,
        taille: 2 + Math.random() * 2,
        grandit: 3,
        poids: -8,
        couleurs,
      });
  }
  boum(x: number, y: number, r: number, couleurs: readonly string[] = FEU): void {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 7;
      const v = Math.random() * r * 4.2;
      this.ajouter({
        x: x + Math.cos(a) * r * 0.2,
        y: y + Math.sin(a) * r * 0.2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        duree: 0.3 + Math.random() * 0.4,
        taille: r * 0.2 + Math.random() * r * 0.25,
        grandit: -4,
        couleurs,
      });
    }
    this.fumee(x, y, 10, r * 2.4);
  }
  eclats(x: number, y: number, couleurs: readonly string[], n = 10, force = 90): void {
    for (let i = 0; i < n; i++)
      this.ajouter({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * force * 1.6,
        vy: -Math.random() * force,
        duree: 0.6 + Math.random() * 0.7,
        taille: 1 + Math.random() * 2.4,
        poids: 240,
        couleurs: [couleurs[i % couleurs.length]!],
      });
  }
  /** Un bloc cassé vole en quatre morceaux de son propre dessin. */
  morceaux(img: CanvasImageSource, x: number, y: number, dx: number): void {
    for (let i = 0; i < 4; i++)
      this.ajouter({
        x: x + (i % 2) * 7 + 3.5,
        y: y + (i >> 1) * 7 + 3.5,
        vx: dx * 40 + ((i % 2) - 0.5) * 80 + (Math.random() - 0.5) * 50,
        vy: -50 - Math.random() * 90,
        duree: 1.1 + Math.random() * 0.4,
        taille: 7,
        poids: 260,
        couleurs: [],
        image: { img, sx: (i % 2) * 7, sy: (i >> 1) * 7 },
      });
  }
  avancer(dt: number): void {
    for (const g of this.tous) {
      g.vie += dt;
      g.vy += g.poids * dt;
      if (g.poids <= 0) {
        g.vx *= 1 - 2.5 * dt;
        g.vy *= 1 - 2.5 * dt;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.taille = Math.max(1, g.taille + g.grandit * dt);
    }
    this.tous = this.tous.filter((g) => g.vie < g.duree);
  }
  dessiner(ctx: CanvasRenderingContext2D): void {
    for (const g of this.tous) {
      const t = Math.round(g.taille);
      const x = Math.round(g.x - t / 2);
      const y = Math.round(g.y - t / 2);
      if (g.image) ctx.drawImage(g.image.img, g.image.sx, g.image.sy, 7, 7, x, y, 7, 7);
      else {
        ctx.fillStyle = g.couleurs[Math.floor((g.vie / g.duree) * g.couleurs.length)]!;
        ctx.fillRect(x, y, t, t);
      }
    }
  }
  vider(): void {
    this.tous = [];
  }
}
