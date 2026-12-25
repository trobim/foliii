import type { Evenement, Heros, Monde } from '../regles';
import { DUREE_BONUS, HAUTEUR_VUE, HEROS, RAGE } from '../regles';
import type { NomSprite, Planches } from './sprites';
import { morceau, poser, taille } from './sprites';

const NOIR = '#140d14';
const VIDE = '#3b2c36';
const MESSAGES: Partial<Record<Evenement['type'], string>> = {
  avance: 'EN AVANT !',
  tank: 'LE TANK-PATATE !',
  reprise: 'POINT DE REPRISE',
};

/** Vie, guitare de rage, score, barre du tank et messages. */
export class Hud {
  private message: { texte: string; reste: number } | null = null;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly p: Planches,
    private readonly eclairer: (x: number, y: number, r: number) => void,
  ) {}

  vider(): void {
    this.message = null;
  }

  avancer(m: Monde): void {
    if (this.message && --this.message.reste <= 0) this.message = null;
    for (const e of m.evenements) {
      const texte = MESSAGES[e.type];
      if (texte) this.message = { texte, reste: e.type === 'reprise' ? 80 : 140 };
    }
  }

  dessiner(m: Monde, l: number): void {
    this.portrait(m.joueur.heros, 10, 8);
    this.vie(m);
    this.rage(m, Math.max(196, Math.round(l / 2 - 52)));
    this.texte(String(m.score).padStart(6, '0'), l - 72, 27, '#ffffff', 'right');
    this.tank(m, l);
    if (this.message && this.message.reste % 24 < 17)
      this.texte(this.message.texte, l / 2, 92, '#ffe27a', 'center', 2);
  }

  private rect(couleur: string, x: number, y: number, l: number, h: number): void {
    this.ctx.fillStyle = couleur;
    this.ctx.fillRect(x, y, l, h);
  }

  private portrait(heros: Heros, x: number, y: number): void {
    this.rect(NOIR, x, y, 36, 32);
    this.rect(heros === 'popcorn' ? '#5c2a2a' : '#4a3a52', x + 2, y + 2, 32, 28);
    const visage = { x: heros === 'popcorn' ? 8 : 9, y: 0, l: 32, h: 28 };
    morceau(this.ctx, this.p, `${heros}-repos`, visage, x + 2, y + 2);
  }

  private vie(m: Monde): void {
    const { vie, heros, bonus } = m.joueur;
    this.petit('carotte', 50, 11, 18);
    const couleur = vie <= 2 && m.t % 30 < 15 ? '#ffd35e' : '#f0761f';
    for (let i = 0; i < HEROS[heros].vie; i++) {
      const x = 70 + i * 8;
      this.rect(NOIR, x, 14, 9, 13);
      this.rect(i < vie ? couleur : VIDE, x + 1, 16, 6, 9);
      if (i < vie) this.rect('#ffb35c', x + 1, 16, 6, 2);
    }
    if (bonus > 0) {
      this.petit('mais-dore', 50, 32, 14);
      this.rect('#ffd23e', 70, 38, Math.ceil((bonus / DUREE_BONUS) * 64), 4);
    }
  }

  /** La guitare s'embrase quand le solo est prêt. */
  private rage(m: Monde, x: number): void {
    const { rage } = m.joueur;
    const plein = rage >= RAGE.max;
    if (plein) this.eclairer(x + 10, 22, 70 + Math.sin(m.t / 5) * 12);
    poser(this.ctx, this.p, 'guitare', x + 6, 38 + (plein ? Math.sin(m.t / 4) : 0));
    this.rect(NOIR, x + 36, 17, 74, 11);
    this.rect(VIDE, x + 38, 19, 70, 7);
    const couleur = !plein ? '#e2531e' : m.t % 10 < 5 ? '#fff0a8' : '#ff9a2e';
    this.rect(couleur, x + 38, 19, Math.round((70 * rage) / RAGE.max), 7);
    if (plein) this.texte('SOLO !', x + 73, 42, '#ffe27a', 'center');
  }

  private tank(m: Monde, l: number): void {
    const tank = m.ennemis.find((e) => e.type === 'tank');
    if (!tank) return;
    const large = Math.min(300, l - 200);
    const x = Math.round((l - large) / 2);
    const plein = Math.max(0, Math.round((large * tank.vie) / tank.vieMax));
    this.rect(NOIR, x - 3, HAUTEUR_VUE - 23, large + 6, 14);
    this.rect('#4a2018', x, HAUTEUR_VUE - 20, large, 8);
    this.rect('#f0541f', x, HAUTEUR_VUE - 20, plein, 8);
    this.rect('#ffab5c', x, HAUTEUR_VUE - 20, plein, 2);
  }

  private petit(nom: NomSprite, x: number, y: number, h: number): void {
    const e = h / taille(nom).h;
    poser(this.ctx, this.p, nom, x + h / 2, y + h, { echelleX: e, echelleY: e });
  }

  private texte(
    texte: string,
    x: number,
    y: number,
    couleur: string,
    align: CanvasTextAlign,
    zoom = 1,
  ): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(zoom, zoom);
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = align;
    ctx.fillStyle = NOIR;
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [1, 1],
    ] as const)
      ctx.fillText(texte, dx, dy);
    ctx.fillStyle = couleur;
    ctx.fillText(texte, 0, 0);
    ctx.restore();
  }
}
