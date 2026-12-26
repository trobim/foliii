import type { NomImage, Planche } from '../images';
import { graine, Hasard } from '../regles/hasard';
import { milieu, ROUTE, type Niveau } from '../regles';
import { styleDe, type Style } from './mondes';

/** Largeur de chaque dessin du décor, en pas. */
const LARGEURS: Readonly<Partial<Record<string, number>>> = {
  'maison-paille': 168,
  'maison-ronde': 146,
  'maison-bleue': 160,
  'etal-rose': 138,
  'etal-jaune': 138,
  kiosque: 104,
  'arbre-clair': 98,
  'arbre-fonce': 108,
  'arbre-pointu': 84,
  buisson: 62,
  'buisson-large': 80,
  'buisson-fleuri': 66,
  'fleurs-jaunes': 50,
  'fleurs-blanches': 50,
  'fleurs-bleues': 52,
  champignons: 40,
  pierres: 46,
  herbes: 36,
  barriere: 82,
  choux: 78,
  carottes: 74,
  panier: 42,
  banc: 64,
  pancarte: 44,
  'nuit-pancarte': 34,
  'nuit-panier': 34,
  'neige-choux': 72,
  'neige-carottes': 58,
  'neige-fleurs-bleues': 64,
  'port-cabane-brune': 164,
  'port-cabane-bleue': 146,
  'port-cabane-rouge': 144,
  'port-etal': 160,
  'port-phare': 92,
  'port-phare-bleu': 92,
  'port-kiosque': 128,
  'port-palmier': 108,
  'port-palmier-bas': 104,
  'port-palmier-penche': 108,
  'port-caisses': 74,
  'port-tonneau': 50,
  'port-bouee': 50,
  'port-etoile': 38,
  'port-coquillage': 40,
  'port-chateau': 72,
  'port-parasol': 78,
  'port-filet': 66,
  'port-seau': 40,
  'port-corde': 50,
  'port-barque': 150,
  'port-voilier': 160,
  'port-chalutier': 140,
  'port-balise': 56,
  'port-algues': 78,
  'fete-manege': 176,
  'fete-chapiteau': 180,
  'fete-roue': 176,
  'fete-etal-lilas': 134,
  'fete-etal-rouge': 134,
  'fete-tasses': 164,
  'fete-arbre-menthe': 92,
  'fete-arbre-turquoise': 92,
  'fete-arbre-pointu': 76,
  'fete-ballons': 58,
  'fete-ballons-2': 50,
  'fete-tambour': 58,
  'fete-sucette': 42,
  'fete-coussins': 60,
  'fete-confettis': 58,
  'fete-tasse': 58,
  'fete-marteau': 60,
  'fete-cadeau': 50,
};
const largeur = (nom: NomImage): number =>
  LARGEURS[nom] ?? LARGEURS[nom.replace(/^(neige|nuit|port|fete)-/, '')]!;
/** Écart entre deux rangées de décor, et jusqu'où on en pose de chaque côté. */
const RANGEE = 104;
const LOIN = 780;

interface Pose {
  readonly nom: NomImage;
  readonly x: number;
  readonly s: number;
  readonly large: number;
  readonly retourne: boolean;
}
export type Monde = Pick<Niveau, 'graine' | 'virages'>;

/** Ombre ronde et douce, dessinée une fois puis étirée sous chaque objet. */
export const ombre = ((): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  d.addColorStop(0, 'rgba(50, 52, 20, 0.5)');
  d.addColorStop(0.55, 'rgba(50, 52, 20, 0.3)');
  d.addColorStop(1, 'rgba(50, 52, 20, 0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return c;
})();

/**
 * L'herbe, la route et le village autour. Tout sort de la graine : une rangée se refait à
 * l'identique, la route peut donc continuer sans fin. Vue du haut : `s` monte à l'écran.
 */
export class Decor {
  private readonly rangees = new Map<number, readonly Pose[]>();
  private readonly style: Style;
  private readonly sols: readonly [CanvasPattern, CanvasPattern];
  private readonly route: CanvasPattern;

  constructor(
    private readonly monde: Monde,
    private readonly images: Planche,
    ctx: CanvasRenderingContext2D,
    /** Là où rien ne doit gêner, à côté de la route : `x` au milieu, sur 60 pas. */
    private readonly libres: readonly { s: number; cote: -1 | 1 }[] = [],
    /** Le numéro du monde : son sol, ses maisons, ses arbres. */
    numero = 0,
  ) {
    this.style = styleDe(numero);
    const motif = (nom: NomImage): CanvasPattern => {
      const m = ctx.createPattern(images.prendre(nom), 'repeat')!;
      m.setTransform(new DOMMatrix().scale(0.6));
      return m;
    };
    this.sols = [motif(this.style.gauche.sol), motif(this.style.droite.sol)];
    this.route = motif(this.style.route);
  }

  private rangee(r: number): readonly Pose[] {
    const faite = this.rangees.get(r);
    if (faite) return faite;
    const poses: Pose[] = [];
    const hasard = new Hasard(graine(this.monde.graine, r + 7000));
    for (const cote of [-1, 1] as const) {
      const {
        maisons,
        arbres,
        petits,
        espace = 1,
      } = cote < 0 ? this.style.gauche : this.style.droite;
      let x = ROUTE.demi + 14 + hasard.entier(16);
      let premier = true;
      while (x < LOIN) {
        const de = hasard.tirer();
        let nom: NomImage;
        // Au bord de la route, du petit ou une maison ; plus loin, surtout des arbres.
        if (de < (premier ? 0.3 : 0.24)) nom = hasard.choisir(maisons);
        else if (de < (premier ? 0.4 : 0.66)) nom = hasard.choisir(arbres);
        else nom = hasard.choisir(petits);
        const large = largeur(nom) * (0.94 + hasard.tirer() * 0.12);
        const s = r * RANGEE + hasard.entier(44);
        // Une grande maison monte à l'écran pendant que la route tourne : elle recule d'autant.
        const bord = cote * (x + large * 0.5);
        const place =
          cote < 0
            ? Math.min(milieu(this.monde, s), milieu(this.monde, s + large)) + bord
            : Math.max(milieu(this.monde, s), milieu(this.monde, s + large)) + bord;
        const gene =
          x < ROUTE.demi + 90 &&
          this.libres.some((l) => l.cote === cote && s < l.s + 60 && s + large > l.s - 50);
        if (gene) x += 24;
        else {
          poses.push({ nom, x: place, s, large, retourne: hasard.tirer() < 0.5 });
          x += large * (0.96 + hasard.tirer() * 0.3) * espace;
        }
        premier = false;
      }
    }
    poses.sort((a, b) => b.s - a.s);
    this.rangees.set(r, poses);
    return poses;
  }

  /** Le sol, entre `bas` et `haut` pas, sur `demi` pas de chaque côté. L'origine est à `s` = 0. */
  sol(ctx: CanvasRenderingContext2D, bas: number, haut: number, demi: number): void {
    const [gauche, droite] = this.sols;
    ctx.fillStyle = gauche;
    ctx.fillRect(-demi, -haut, 2 * demi, haut - bas);
    if (this.style.droite.sol !== this.style.gauche.sol) {
      // L'autre sol commence sous la route : la couture ne se voit pas.
      const autre = new Path2D();
      for (let s = bas - 16; s <= haut + 16; s += 16) autre.lineTo(milieu(this.monde, s), -s);
      autre.lineTo(demi, -haut - 16);
      autre.lineTo(demi, -bas + 16);
      ctx.fillStyle = droite;
      ctx.fill(autre);
    }
    const bords = new Path2D();
    const pas = 16;
    const debut = Math.floor(bas / pas) * pas - pas;
    const fin = haut + 2 * pas;
    // Un bord de feutrine n'est jamais tout à fait droit.
    const frise = (s: number, k: number): number =>
      2.4 * Math.sin(s / 9 + k) + 1.6 * Math.sin(s / 23 + 2 * k);
    for (let s = debut; s <= fin; s += pas)
      bords.lineTo(milieu(this.monde, s) - ROUTE.demi + frise(s, 1), -s);
    for (let s = Math.ceil(fin / pas) * pas; s >= debut; s -= pas)
      bords.lineTo(milieu(this.monde, s) + ROUTE.demi + frise(s, 4), -s);
    bords.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(${this.style.bord}, 0.16)`;
    ctx.lineWidth = 18;
    ctx.stroke(bords);
    ctx.strokeStyle = `rgba(${this.style.bord}, 0.3)`;
    ctx.lineWidth = 8;
    ctx.stroke(bords);
    ctx.fillStyle = this.route;
    ctx.fill(bords);
    ctx.strokeStyle = this.style.lisere;
    ctx.lineWidth = 3;
    ctx.stroke(bords);
  }

  /** Le ponton d'un client qui attend au-dessus de l'eau. */
  ponton(cote: -1 | 1): boolean {
    return this.style.ponton === cote;
  }

  /** Le village, du plus loin au plus près ; `entre` : seulement ce qui se pose là. */
  village(
    ctx: CanvasRenderingContext2D,
    bas: number,
    haut: number,
    demi: number,
    entre: readonly [number, number] = [-Infinity, Infinity],
  ): void {
    const premiere = Math.floor((bas - 60) / RANGEE) - 2;
    for (const r of this.rangees.keys()) if (r < premiere) this.rangees.delete(r);
    for (let r = Math.ceil(haut / RANGEE); r >= premiere; r--)
      for (const p of this.rangee(r)) {
        if (Math.abs(p.x) - p.large / 2 > demi || p.s < entre[0] || p.s >= entre[1]) continue;
        const img = this.images.prendre(p.nom);
        const h = (p.large * img.naturalHeight) / img.naturalWidth;
        if (p.s + h < bas || p.s - 20 > haut) continue;
        ctx.drawImage(
          ombre,
          p.x - p.large * 0.52,
          -p.s - p.large * 0.24,
          p.large * 1.2,
          p.large * 0.4,
        );
        ctx.save();
        ctx.translate(p.x, -p.s);
        if (p.retourne) ctx.scale(-1, 1);
        ctx.drawImage(img, -p.large / 2, -h + p.large * 0.06, p.large, h);
        ctx.restore();
      }
  }
}

/** Une bande de décor déjà peinte, en pixels de l'écran. */
interface Bande {
  readonly toile: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  n: number;
}

/**
 * Le décor ne bouge pas : on le peint par bandes, une seule fois, et on fait glisser les bandes.
 * Repeindre tout le village à chaque image faisait chauffer les téléphones.
 */
export class Fond {
  private bandes: Bande[] = [];
  private readonly hautPx: number;

  constructor(
    private readonly decor: Decor,
    private readonly largePx: number,
    /** Pixels de l'écran par pas. */
    private readonly echelle: number,
  ) {
    this.hautPx = Math.round(230 * echelle);
  }

  private bande(n: number, premiere: number): Bande {
    const faite = this.bandes.find((b) => b.n === n);
    if (faite) return faite;
    // Une bande sortie par le bas resservira : pas de nouvelle mémoire en route.
    let b = this.bandes.find((v) => v.n < premiere);
    if (!b) {
      const toile = document.createElement('canvas');
      toile.width = this.largePx;
      toile.height = this.hautPx;
      b = { toile, ctx: toile.getContext('2d', { alpha: false })!, n };
      this.bandes.push(b);
    }
    b.n = n;
    const { echelle, hautPx } = this;
    const { ctx } = b;
    ctx.setTransform(echelle, 0, 0, echelle, this.largePx / 2, (n + 1) * hautPx);
    const pas = hautPx / echelle;
    const vue = [n * pas - 1, (n + 1) * pas + 1, this.largePx / echelle / 2 + 1] as const;
    this.decor.sol(ctx, ...vue);
    this.decor.village(ctx, ...vue);
    return b;
  }

  /** `origine` : où tombe `s` = 0 sur l'écran, en pixels ; `ctx` dessine en pixels. */
  dessiner(ctx: CanvasRenderingContext2D, origine: number, hautEcran: number): void {
    const premiere = Math.floor((origine - hautEcran) / this.hautPx);
    const derniere = Math.floor(origine / this.hautPx);
    let neuve = false;
    for (let n = premiere; n <= derniere; n++) {
      neuve ||= !this.bandes.some((b) => b.n === n);
      ctx.drawImage(this.bande(n, premiere).toile, 0, origine - (n + 1) * this.hautPx);
    }
    // La suivante se peint d'avance, quand il n'y a rien d'autre à peindre.
    if (!neuve) this.bande(derniere + 1, premiere);
  }
}
