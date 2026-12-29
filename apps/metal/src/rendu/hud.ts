import { t, traduire } from '@foliii/langues';
import type { Evenement, Monde } from '../regles';
import {
  ARME,
  cranArme,
  DUREE_BONUS,
  ECROUS,
  HAUTEUR_VUE,
  HEROS,
  MONTURE,
  RAGE,
  trouverBoss,
  type TypeEnnemi,
  type Fusil,
} from '../regles';
import { MAUVE_CLAIR, type AmiVu } from './ami';
import { dessinerFusil } from './fusils';
import type { NomSprite, Planches } from './sprites';
import { morceau, poser, silhouette, taille } from './sprites';

const NOIR = '#140d14';
const VIDE = '#3b2c36';
const ACIER = { clair: '#c3cad6', moyen: '#7c8596', sombre: '#464b5c' };
interface Couleurs {
  fond: string;
  ombre: string;
  clair: string;
}
const CAROTTE: Couleurs = { fond: '#f58220', ombre: '#d95b14', clair: '#ffc06a' };
const ALERTE: Couleurs = { fond: '#ffb52e', ombre: '#f08a1c', clair: '#fff0b0' };
const MAIS_DORE: Couleurs = { fond: '#ffd23e', ombre: '#eda81f', clair: '#fff3ae' };
const PUREE: Couleurs = { fond: '#e8502a', ombre: '#b9341f', clair: '#ff9d62' };
const MESSAGES: Partial<Record<Evenement['type'], string>> = traduire({
  avance: 'EN AVANT !',
  armePlus: 'ARME PLUS FORTE !',
  reprise: 'POINT DE REPRISE',
  sifflet: 'NE SAUTE PAS !',
  enSelle: 'EN SELLE !',
});
const ARMES: Record<Fusil, string> = traduire({
  pois: 'POIS-TRAILLEUSE !',
  flammes: 'LANCE-FLAMMES !',
  bulbes: 'LANCE-BULBES !',
  couvercle: 'COUVERCLE-SCIE !',
  pioche: 'LANCE-PIOCHES !',
  givre: 'LANCE-GIVRE !',
  guitare: 'GUITARE-TONNERRE !',
  vapeur: 'CANON VAPEUR !',
  canon: 'CANON DE POCHE !',
  follets: 'LANCE-FOLLETS !',
  conserve: 'LANCE-CONSERVES !',
  fusees: 'LANCE-FUSEES !',
  laser: 'CANON LASER !',
  harpon: 'LANCE-HARPONS !',
});
const BOSS: Partial<Record<TypeEnnemi, string>> = traduire({
  tank: 'LE TANK-PATATE !',
  brocolosse: 'BROCOLOSSE !',
  baron: 'BARON BETTERAVE !',
  frigo: 'LE GRAND FRIGO !',
  roi: 'LE ROI CITROUILLE !',
  loco: 'LA LOCO-PATATE !',
  capitaine: 'CAPITAINE POIREAU !',
  fantome: 'LE SPECTRE D’AIL !',
  mixeur: 'LE MEGA-MIXEUR !',
  artichaut: 'BARON ARTICHAUT !',
  empereur: "L'EMPEREUR CHOU !",
  pince: 'LE ROI CRABE !',
  commandant: 'COMMANDANT COURGETTE !',
  kraken: 'LE KRAKEN-FENOUIL !',
  trice: 'TRICERA-CHOU !',
  reine: 'LA REINE PTERO !',
  trex: 'LE CORNICHON-REX !',
  tortue: 'LA TORTUE-ARTICHAUT !',
  murene: 'LA MURENE-RADIS !',
  rutabaga: 'CAPITAINE RUTABAGA !',
  baleine: 'LA BALEINE-AUBERGINE !',
  baudroie: 'LA BAUDROIE-CELERI !',
  rhubarbe: 'LE CHEF RHUBARBE !',
  maman: 'MAMAN PATATE-DOUCE !',
  diplo: 'LE DIPLO-POIREAU !',
  spino: 'LE SPINO-BLETTE !',
  mammouth: 'LE MAMMOUTH-RADIS !',
  sensei: 'MAITRE ASPERGE !',
  helichou: 'L’HELICHOU !',
  sumo: 'OIGNON SUMO !',
  metro: 'LE METRO-COSSE !',
  dragster: 'LE DRAGSTER-CAROTTE !',
  araignee: 'L’ARAIGNEE-RADIS !',
  dj: 'DJ CHOU-FLEUR !',
  robochou: 'ROBO-CHOU !',
  scorpion: 'LE SCORPION-CELERI !',
  croco: 'LE CROCO-COURGETTE !',
  genie: 'LE GENIE-FENOUIL !',
  sphinx: 'LE SPHINX-PATATE !',
  momiarque: 'LA MOMIE GEANTE !',
  cobra: 'LE COBRA-HARICOT !',
  scarabor: 'LE SCARABEE D’OR !',
  pharaon: 'PHARAON-BUTTERNUT !',
  panais: 'LE CHEVALIER-PANAIS !',
  archer: 'L’ARCHER-POIREAU !',
  cuistot: 'LE CHEF-TOMATE !',
  geolier: 'LE GEOLIER-RADIS !',
  sorciere: 'LA SORCIERE-CHAMPIGNON !',
  catapulte: 'LA CATAPULTE-CHOU !',
  romanesco: 'LE ROI ROMANESCO !',
  dragon: 'LE DRAGON-PIMENT !',
  avocat: 'LE ROI AVOCAT !',
  costaud: 'LE MAIS COSTAUD !',
  comte: 'LE COMTE AUBERGINE !',
  patisson: 'LA ROUE PATISSON !',
  clown: 'LE CLOWN-RADIS !',
  hommecanon: 'LE PETIT POIS CANON !',
  voyante: 'LA VOYANTE-ENDIVE !',
  loyal: 'MONSIEUR BETTERAVE !',
  tracteur: 'LE POIVRON-TRACTEUR !',
  germe: 'LA VIEILLE PATATE GERMEE !',
  essoreuse: 'LA LAITUE-TORNADE !',
  yeti: 'LE YETI CHOU-FLEUR !',
  jalapeno: 'JALAPENO LE BANDIT !',
});

function annonce(e: Evenement): string | undefined {
  if (e.type === 'coulee')
    return e.train ? t('LE TRAIN SE CASSE, COURS !') : t('LA LAVE ARRIVE, COURS !');
  if (e.type === 'decolle') return e.engin === 'sous-marin' ? t('EN PLONGEE !') : t('EN AVION !');
  if (e.type === 'boss') return BOSS[e.quoi];
  if (e.type === 'bonus' && e.quoi in ARMES) return ARMES[e.quoi as Fusil];
  return MESSAGES[e.type];
}

/** Portrait, vie, guitare de rage, score, barre du boss et messages. */
export class Hud {
  private message: { texte: string; reste: number } | null = null;
  private secousse = 0;
  private trainee = 0;
  private traineeBoss = 0;
  private readonly dessus: number[];

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly p: Planches,
    private readonly eclairer: (x: number, y: number, r: number) => void,
  ) {
    this.dessus = silhouette(p, 'guitare');
  }

  vider(): void {
    this.message = null;
    this.secousse = this.trainee = this.traineeBoss = 0;
  }

  avancer(m: Monde): void {
    if (this.message && --this.message.reste <= 0) this.message = null;
    if (this.secousse > 0) this.secousse--;
    const { vie } = m.joueur;
    this.trainee = Math.max(vie, this.trainee - 0.04);
    const boss = trouverBoss(m);
    this.traineeBoss = boss ? Math.max(boss.vie, this.traineeBoss - 0.5) : 0;
    for (const e of m.evenements) {
      if (e.type === 'aie') this.secousse = 14;
      const texte = annonce(e);
      if (texte) this.message = { texte, reste: e.type === 'reprise' ? 80 : 140 };
    }
  }

  dessiner(m: Monde, l: number, calme: boolean): void {
    const { heros } = m.joueur;
    const tremble = this.secousse > 0 && !calme ? (this.secousse % 4 < 2 ? -1 : 1) : 0;
    this.vie(m, 58, 14 + tremble);
    poser(this.ctx, this.p, `${heros}-portrait`, 32, 54 + tremble);
    this.rage(m, Math.max(190, Math.round(l / 2 - taille('guitare').l / 2)));
    this.score(m.score, l - 72);
    this.arme(m, l - 72);
    this.boss(m, l);
    if (this.message && this.message.reste % 24 < 17)
      this.texte(this.message.texte, l / 2, 96, '#ffe27a', 'center', 2);
  }

  private rect(couleur: string, x: number, y: number, l: number, h: number): void {
    this.ctx.fillStyle = couleur;
    this.ctx.fillRect(x, y, l, h);
  }

  /** Une plaque aux coins coupés : trois rectangles, donc toujours des pixels francs. */
  private plaque(couleur: string, x: number, y: number, l: number, h: number, coin = 2): void {
    for (let i = 0; i <= coin; i++)
      this.rect(couleur, x + coin - i, y + i, l - 2 * (coin - i), h - 2 * i);
  }

  /** Cadre d'acier : contour noir, métal éclairé d'en haut, creux sombre. */
  private cadre(x: number, y: number, l: number, h: number): void {
    this.plaque(NOIR, x, y, l, h, 3);
    this.plaque(ACIER.moyen, x + 1, y + 1, l - 2, h - 2, 3);
    this.rect(ACIER.clair, x + 4, y + 1, l - 8, 1);
    this.rect(ACIER.sombre, x + 4, y + h - 2, l - 8, 1);
    this.plaque(NOIR, x + 3, y + 3, l - 6, h - 6, 1);
  }

  /** `part` et `trainee` de 0 à 1 : la traînée claire montre ce qu'on vient de perdre. */
  private jauge(
    x: number,
    y: number,
    l: number,
    h: number,
    part: number,
    trainee: number,
    c: Couleurs,
  ): void {
    this.cadre(x, y, l, h);
    const [x0, y0, large, haut] = [x + 4, y + 4, l - 8, h - 8];
    this.rect(VIDE, x0, y0, large, haut);
    this.rect('#ffe9b8', x0, y0, Math.round(large * trainee), haut);
    const plein = part > 0 ? Math.max(1, Math.round(large * part)) : 0;
    this.rect(c.fond, x0, y0, plein, haut);
    // Rayures en dents de scie, comme une carotte.
    for (let i = 0; i < plein; i++) {
      const dent = Math.abs((i % 8) - 4);
      const creux = Math.max(1, Math.round((haut * (dent + 1)) / 9));
      this.rect(c.ombre, x0 + i, y0 + haut - creux, 1, creux);
    }
    this.rect(c.clair, x0, y0, plein, haut > 6 ? 2 : 1);
    if (plein > 1 && plein < large) this.rect('#fff3d0', x0 + plein - 1, y0, 1, haut);
  }

  private vie(m: Monde, x: number, y: number): void {
    const { vie, heros, bonus, fusil, resteFusil, dureeFusil } = m.joueur;
    const max = HEROS[heros].vie;
    // La barre de Chocolat, plus solide, est plus longue.
    const large = 72 + max * 3;
    const alerte = vie <= 2 && vie > 0 && m.t % 40 < 20;
    this.jauge(x - 8, y, large, 18, vie / max, this.trainee / max, alerte ? ALERTE : CAROTTE);
    this.petit('carotte', x + large - 18, y - 5, 24);
    let bas = y + 21;
    if (fusil) {
      const part = resteFusil / dureeFusil;
      this.jauge(x - 3, bas, 70, 13, part, part, PUREE);
      dessinerFusil(this.ctx, this.p, fusil, x + 72, bas + 8);
      bas += 18;
    }
    if (bonus <= 0) return;
    const part = bonus / DUREE_BONUS;
    this.jauge(x - 3, bas, 70, 13, part, part, MAIS_DORE);
    this.petit('mais-dore', x + 60, bas - 3, 18);
  }

  /** La guitare est la jauge : le feu monte du corps vers la tête du manche. */
  private rage(m: Monde, x: number): void {
    const { l, h } = taille('guitare');
    const part = Math.min(1, m.joueur.rage / RAGE.max);
    const plein = part >= 1;
    const y = 5 + (plein ? Math.round(Math.sin(m.t / 6)) : 0);
    const chaud = Math.round(l * part);
    if (chaud > 0) this.flammes(m.t, x, y, chaud, plein);
    morceau(this.ctx, this.p, 'guitare', { x: 0, y: 0, l, h }, x, y, 'eteint');
    if (chaud > 0) {
      morceau(this.ctx, this.p, 'guitare-feu', { x: 0, y: 0, l: chaud, h }, x, y);
    }
    if (!plein) return;
    this.eclairer(x + 40, y + 24, 80 + Math.sin(m.t / 8) * 8);
    this.texte(t('SOLO !'), x + l - 34, y + h - 3, '#ffe27a', 'center');
  }

  /** Des langues de feu carrées derrière la partie chaude, plus hautes quand le solo est prêt. */
  private flammes(t: number, x: number, y: number, l: number, plein: boolean): void {
    for (const [couleur, taux] of [
      ['#c8321a', 1],
      ['#ff8a24', 0.62],
      ['#ffd75e', 0.3],
    ] as const)
      for (let i = 0; i < l; i += 2) {
        const vague = Math.sin(i * 0.55 + t / 7) + Math.sin(i * 0.23 - t / 5) + 2;
        const haut = Math.round(vague * (plein ? 4.5 : 2.5) * taux);
        this.rect(couleur, x + i, y + this.dessus[i]! - haut, 2, haut + 1);
      }
  }

  private score(score: number, droite: number, couleur = '#ffe9b8'): void {
    this.cadre(droite - 64, 14, 64, 20);
    this.texte(String(score).padStart(6, '0'), droite - 7, 28, couleur, 'right');
  }

  /** Son score, à gauche du mien, et son nom au-dessus de lui (ou de sa guitare, s'il est tombé). */
  ami({ heros, pseudo, vue }: AmiVu, l: number, cam: number): void {
    const droite = l - 72 - 70;
    this.score(vue.score, droite, MAUVE_CLAIR);
    const portrait = `${heros}-portrait` as const;
    const e = 26 / taille(portrait).h;
    poser(this.ctx, this.p, portrait, droite - 78, 37, { echelleX: e, echelleY: e });
    if (vue.fini === 'arrive') return;
    const x = Math.round(vue.x) - cam;
    if (x < -20 || x > l + 20) return;
    const haut = vue.fini ? 134 : vue.selle ? 74 + MONTURE.selle : 74;
    this.texte(pseudo, x, Math.max(76, Math.round(vue.y) - haut), MAUVE_CLAIR, 'center');
  }

  /** L'arme : son cran, et la jauge d'écrous, qui se vide toute seule. */
  private arme(m: Monde, droite: number): void {
    const j = m.joueur;
    const cran = cranArme(j);
    const { paliers } = ECROUS;
    const suivant = paliers[j.palier];
    const plein = suivant === undefined || cran >= ARME.max;
    const depart = j.palier > 0 ? paliers[j.palier - 1]! - ECROUS.marge : 0;
    const part = plein ? j.ecrous / ECROUS.max : (j.ecrous - depart) / (suivant - depart);
    this.texte(t('ARME {n}', { n: cran + 1 }), droite - 58, 49, '#ffe9b8', 'right');
    this.jauge(droite - 54, 38, 54, 13, part, part, MAIS_DORE);
  }

  private boss(m: Monde, l: number): void {
    const boss = trouverBoss(m);
    if (!boss) return;
    const large = Math.min(300, l - 220);
    const x = Math.round((l - large) / 2);
    const y = HAUTEUR_VUE - 28;
    // Des pointes de fer sur le cadre, comme sur le blindage.
    for (const part of [0.2, 0.35, 0.5, 0.65, 0.8, 0.95])
      for (let i = 0; i < 8; i++) {
        const [px, demi] = [x + Math.round(large * part), i >> 1];
        this.rect(NOIR, px - demi - 1, y - 7 + i, 2 * demi + 3, 1);
        if (i < 1) continue;
        this.rect(ACIER.clair, px - demi, y - 7 + i, demi + 1, 1);
        this.rect(ACIER.sombre, px + 1, y - 7 + i, demi, 1);
      }
    this.jauge(
      x,
      y,
      large,
      20,
      Math.max(0, boss.vie / boss.vieMax),
      Math.max(0, this.traineeBoss / boss.vieMax),
      PUREE,
    );
    // À la moitié, le boss s'énerve : un repère le montre.
    this.rect(NOIR, x + Math.round(large / 2) - 1, y + 4, 2, 12);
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
