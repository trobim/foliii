import { ENCRE, peindreObjet, peindrePlateau, pincer, type Vue } from './dessin';
import type { Images } from './images';
import type { Monde } from './mondes';
import { finie, mouvement } from './mouvements';
import {
  cause,
  eclairer,
  en,
  gagne,
  placesDe,
  poidsDe,
  posable,
  suivre,
  type Case,
  type Cause,
  type Etape,
  type Etat,
  type Outil,
  type Piece,
  type Plateau,
  type Sens,
} from './regles';
import { aider } from './regles/indice';
import type { Sons } from './sons';

interface Point {
  x: number;
  y: number;
}
interface Miette extends Point {
  vx: number;
  vy: number;
  r: number;
  age: number;
}
/** Un objet posé garde sa place dans le tiroir : c'est là qu'il revient. */
type Posee = Piece & { rang: number };
interface Retours {
  /** Le montage a changé. */
  change: () => void;
  gagne: () => void;
  rate: (cause: Cause) => void;
}

/** Un niveau en cours : les doigts, l'essai, le dessin. */
export class Partie {
  pieces: Posee[] = [];
  /** Un essai tourne, ou montre son résultat. */
  lance = false;
  /** L'essai est gagné : on n'y touche plus, la fête arrive. */
  reussi = false;
  private etat: Etat;
  private fini = false;
  private readonly sautes = new Set<number>();
  private etape: { quoi: Etape; age: number } | null = null;
  private attente = 0;
  private pleines = false;
  private temps = 0;
  private miettes: Miette[] = [];
  private rebond: NonNullable<Vue['rebond']> | null = null;
  private tenu: {
    outil: Outil;
    sens: Sens;
    rang: number;
    origine: Posee | null;
    /** Son tour parmi les objets posés. */
    tour: number;
    depuis: Point;
    ou: Point;
    bouge: boolean;
    id: number;
    doigt: boolean;
  } | null = null;
  /** Objet du tiroir choisi d'un toucher, à poser d'un autre toucher. */
  private choisi: number | null = null;
  private readonly g: CanvasRenderingContext2D;
  private c = 50;
  private coin: Point = { x: 0, y: 0 };
  private bac = { x: 0, y: 0, l: 0, h: 0, debout: false, pas: 0 };
  private densite = 1;
  private readonly fond = document.createElement('canvas');

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly images: Images,
    private readonly sons: Sons,
    readonly plateau: Plateau,
    private readonly monde: Monde,
    private readonly retours: Retours,
  ) {
    this.g = toile.getContext('2d')!;
    this.etat = plateau.depart;
  }

  // --- La mise en page -------------------------------------------------------------------------

  /** Le décor ne bouge pas : il se peint une fois par taille d'écran. */
  private peindreFond(): void {
    this.fond.width = this.toile.width;
    this.fond.height = this.toile.height;
    const g = this.fond.getContext('2d')!;
    g.scale(this.densite, this.densite);
    const { largeur, hauteur, chute } = this.plateau;
    this.monde[chute ? 'face' : 'dessus'].fond(g, {
      l: this.toile.clientWidth,
      h: this.toile.clientHeight,
      ...this.coin,
      c: this.c,
      largeur,
      hauteur,
    });
  }
  /** Rend la place du bouton de lancement et celle du cochon, en pixels de page. */
  mesurer(): {
    bouton: Point;
    indice: Point;
    cochon: Point & { l: number };
    mot: Point;
    taille: number;
    largeurMot: number;
  } {
    const l = this.toile.clientWidth;
    const h = this.toile.clientHeight;
    this.densite = Math.min(2, devicePixelRatio || 1);
    this.toile.width = Math.round(l * this.densite);
    this.toile.height = Math.round(h * this.densite);
    const { largeur, hauteur, tiroir } = this.plateau;
    if (l > h) {
      // Couché : le tiroir passe à droite du plateau.
      const c = (this.c = Math.floor(
        Math.min((h - 28) / (hauteur + 0.1), (l - 340) / largeur, 110),
      ));
      const pas = Math.min(c * 1.15, (h - 130) / Math.max(4, tiroir.length));
      const large = c * 1.3;
      const tout = largeur * c + 22 + large;
      this.coin = { x: (l - tout) / 2, y: (h - hauteur * c) / 2 + 4 };
      const long = pas * Math.max(4, tiroir.length) + 14;
      const x = this.coin.x + largeur * c + 22;
      const y = Math.max(10, (h - long - 96) / 2);
      this.bac = { x, y, l: large, h: long, debout: true, pas };
      const droite = x + large;
      this.peindreFond();
      return {
        bouton: { x: x + large / 2, y: y + long + 50 },
        indice: { x: Math.max(x + large / 2 + 84, droite + 44), y: y + long + 50 },
        cochon: { x: this.coin.x / 2 - 4, y: h - 12, l: Math.min(this.coin.x - 24, h * 0.36, 210) },
        mot: { x: droite + (l - droite) / 2, y: 84 },
        taille: 72,
        largeurMot: Math.min(260, l - droite - 24),
      };
    }
    // Debout : le tiroir est sous le plateau, à portée de pouce.
    const court = h < 740;
    const haut = court ? 78 : 84;
    // Sur un petit écran, le bouton rétrécit et la place va au plateau.
    const pied = court ? 112 : 176;
    const c = (this.c = Math.floor(
      Math.min((l - 24) / largeur, (h - haut - pied) / (hauteur + 1.35), 110),
    ));
    const libreEnHaut = Math.max(0, h - haut - pied - c * (hauteur + 1.35));
    const y = haut + libreEnHaut * 0.35;
    this.coin = { x: (l - largeur * c) / 2, y };
    const large = largeur * c;
    const by = y + hauteur * c + 18;
    this.bac = {
      x: this.coin.x,
      y: by,
      l: large,
      h: c * 1.25,
      debout: false,
      pas: (large - 14) / Math.max(4, tiroir.length),
    };
    const bas = by + c * 1.25;
    this.peindreFond();
    return {
      bouton: { x: l / 2, y: bas + (h - bas) * 0.46 },
      indice: { x: l - Math.max(62, l * 0.17), y: bas + (h - bas) * 0.46 },
      cochon: { x: Math.max(62, l * 0.17), y: h - 14, l: Math.min(h - bas - 22, l * 0.28, 210) },
      mot: { x: l / 2, y: 14 },
      taille: court ? 68 : 84,
      largeurMot: Math.min(l - 164, 400),
    };
  }
  /** Où sont le plateau et le tiroir, pour les parcours de test. */
  get reperes(): string {
    const places = this.plateau.tiroir.map((_, i) => this.place(i));
    return JSON.stringify({ ...this.coin, c: this.c, places });
  }
  private place(rang: number): Point {
    const { x, y, l, h, debout, pas } = this.bac;
    const n = this.plateau.tiroir.length;
    const centre = (rang - (n - 1) / 2) * pas;
    return debout
      ? { x: x + l / 2, y: y + h / 2 + centre }
      : { x: x + l / 2 + centre, y: y + h / 2 };
  }
  /** Quelles places du tiroir sont pleines. */
  private rangees(): boolean[] {
    return this.plateau.tiroir.map(
      (_, i) => this.tenu?.rang !== i && !this.pieces.some((q) => q.rang === i),
    );
  }
  /** Pose d'un coup un montage tout fait. */
  installer(pieces: readonly Piece[]): void {
    this.pieces = [];
    for (const q of pieces) {
      const pleines = this.rangees();
      const rang = this.plateau.tiroir.findIndex((o, i) => o === q.outil && pleines[i]);
      this.pieces.push({ ...q, rang });
    }
    this.retours.change();
  }

  /** Pose un objet à sa place. `false` si tout y est déjà. */
  aider(): boolean {
    if (this.tenu || this.lance) return false;
    const mieux = aider(this.plateau, this.pieces);
    if (!mieux) return false;
    this.choisi = null;
    this.pieces = mieux.pieces.filter((q): q is Posee => 'rang' in q);
    const { pose } = mieux;
    if (pose) {
      const pleines = this.rangees();
      const rang = this.plateau.tiroir.findIndex((o, i) => o === pose.outil && pleines[i]);
      this.poser({ ...pose, rang }, true, mieux.pieces.indexOf(pose));
    } else this.retours.change();
    return true;
  }

  // --- Les doigts ------------------------------------------------------------------------------

  private visee(p: Point): Case {
    return {
      x: Math.floor((p.x - this.coin.x) / this.c),
      y: Math.floor((p.y - this.coin.y) / this.c),
    };
  }
  /** À quelle distance du doigt est une corde ou une nacelle, en cases. */
  private loin(outil: Outil, k: Case, p: Point): number {
    const corde = outil === 'ciseaux' && this.plateau.cordes.find((q) => en([q.clou], k.x, k.y));
    const { x, y } = corde ? pincer(corde, this.plateau.depart.mobiles[corde.mobile]!) : k;
    return Math.hypot(
      (p.x - this.coin.x) / this.c - x - 0.5,
      (p.y - this.coin.y) / this.c - y - 0.5,
    );
  }
  /** Où irait l'objet lâché là : les ciseaux vont à la corde la plus proche, un poids à sa nacelle. */
  private viseePour(outil: Outil, p: Point): Case {
    const places = placesDe(this.plateau, outil);
    if (!places) return this.visee(p);
    const proche = [...places]
      .map((k) => ({ k, d: this.loin(outil, k, p) }))
      .sort((a, b) => a.d - b.d)[0];
    return proche && proche.d < 1.3 ? proche.k : this.visee(p);
  }
  /** Un poids ou des ciseaux prennent la place de ceux qui y sont ; le reste demande une case vide. */
  private posable(outil: Outil, { x, y }: Case): boolean {
    const pris = placesDe(this.plateau, outil) === null && en(this.pieces, x, y);
    return !pris && posable(this.plateau, outil, x, y);
  }
  private touchee(p: Point): Posee | undefined {
    const k = this.visee(p);
    const ciseaux = this.pieces.find(
      (q) => q.outil === 'ciseaux' && this.loin(q.outil, q, p) < 0.7,
    );
    return ciseaux ?? this.pieces.find((q) => q.outil !== 'ciseaux' && q.x === k.x && q.y === k.y);
  }
  /** L'objet tenu flotte au-dessus du doigt, pour qu'on voie où il va. */
  private flotte(): Point {
    const { ou, doigt, bouge } = this.tenu!;
    return { x: ou.x, y: ou.y - (doigt && bouge ? this.c * 0.75 : 0) };
  }
  appuyer(p: Point, id: number, doigt: boolean): void {
    if (this.tenu) return;
    if (this.lance) {
      if (this.fini && !this.reussi) this.revenir();
      return;
    }
    const posee = this.touchee(p);
    if (posee) {
      this.choisi = null;
      const tour = this.pieces.indexOf(posee);
      this.pieces = this.pieces.filter((q) => q !== posee);
      this.tenu = { ...posee, origine: posee, tour, depuis: p, ou: p, bouge: false, id, doigt };
      this.sons.prend();
      return;
    }
    const pleines = this.rangees();
    const rang = pleines.findIndex((oui, i) => {
      const q = this.place(i);
      const proche = this.bac.pas / 2;
      return (
        oui &&
        Math.abs(p.x - q.x) < (this.bac.debout ? this.bac.l / 2 : proche) &&
        Math.abs(p.y - q.y) < (this.bac.debout ? proche : this.bac.h / 2)
      );
    });
    if (rang >= 0) {
      this.choisi = this.choisi === rang ? null : rang;
      const outil = this.plateau.tiroir[rang]!;
      this.tenu = {
        outil,
        sens: '/',
        rang,
        origine: null,
        tour: this.pieces.length,
        depuis: p,
        ou: p,
        bouge: false,
        id,
        doigt,
      };
      this.sons.prend();
      return;
    }
    if (this.choisi === null) return;
    const outil = this.plateau.tiroir[this.choisi]!;
    const k = this.viseePour(outil, p);
    if (!this.posable(outil, k)) return;
    this.poser({ outil, sens: '/', rang: this.choisi, ...k });
    this.choisi = null;
  }
  glisser(p: Point, id: number): void {
    const t = this.tenu;
    if (t?.id !== id) return;
    t.ou = p;
    if (Math.hypot(p.x - t.depuis.x, p.y - t.depuis.y) > 9) {
      t.bouge = true;
      this.choisi = null;
    }
  }
  lacher(id: number, annule = false): void {
    const t = this.tenu;
    if (t?.id !== id) return;
    const { outil, sens, rang, origine, tour } = t;
    const k = this.viseePour(outil, this.flotte());
    this.tenu = null;
    if (!t.bouge || annule) {
      if (!origine) return;
      if (outil === 'miroir' && !annule) {
        this.sons.tourne();
        this.poser({ ...origine, sens: sens === '/' ? '\\' : '/' }, false);
      } else if (outil === 'ciseaux' && !annule) {
        // Un toucher change l'ordre : le premier passe dernier, le dernier passe premier.
        const suivants = this.pieces.slice(tour).some((q) => q.outil === outil);
        this.sons.tourne();
        this.poser(origine, false, suivants ? this.pieces.length : 0);
      } else this.poser(origine, false, tour);
      return;
    }
    if (this.posable(outil, k)) this.poser({ outil, sens, rang, ...k });
    else if (
      origine &&
      k.x >= 0 &&
      k.x < this.plateau.largeur &&
      k.y >= 0 &&
      k.y < this.plateau.hauteur
    )
      this.poser(origine, true, tour);
    else this.retours.change();
  }
  private poser(piece: Posee, bruit = true, tour = this.pieces.length): void {
    if (bruit) this.sons.pose();
    const avant = this.pieces.slice(0, tour);
    this.pieces = [...avant, piece, ...this.pieces.slice(tour)].filter(
      (q) => q === piece || q.x !== piece.x || q.y !== piece.y,
    );
    this.rebond = { piece, force: 1 };
    this.retours.change();
  }
  vider(): void {
    this.revenir();
    this.pieces = [];
    this.retours.change();
  }

  // --- L'essai ---------------------------------------------------------------------------------

  /** Tous les grains sont éclairés, ou tout est posé : le bouton brille. */
  get pret(): boolean {
    const { plateau, pieces } = this;
    if (plateau.chute) {
      // Un seul poids par nacelle : les autres restent dans le tiroir.
      const poids = plateau.tiroir.filter((o) => poidsDe(o)).length;
      const nacelles = plateau.poulies.filter((q) => q.caisse === null).length;
      return pieces.length === plateau.tiroir.length - poids + Math.min(poids, nacelles);
    }
    return eclairer(plateau, pieces).allumes.size === plateau.grains.length;
  }
  lancer(): void {
    if (this.lance) return;
    this.lance = true;
    this.fini = false;
    this.choisi = null;
    this.attente = 0.25;
    this.sons.lance();
  }
  revenir(): void {
    this.lance = this.fini = this.reussi = this.pleines = false;
    this.etat = this.plateau.depart;
    this.etape = null;
    this.sautes.clear();
    this.retours.change();
  }
  private sauter(x: number, y: number): void {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + i * 0.7;
      const v = 2.4 + ((i * 37) % 10) / 6;
      this.miettes.push({
        x: x + 0.5,
        y: y + 0.4,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 2.6,
        r: 0.2 + ((i * 13) % 5) / 22,
        age: 0,
      });
    }
    this.sons.saute();
  }
  private avancer(dt: number): void {
    if (!this.lance || this.fini) return;
    if ((this.attente -= dt) > 0) return;
    const { plateau, pieces } = this;
    const e = this.etape;
    if (e) {
      e.age += dt;
      if (!finie(e.quoi, e.age)) return;
      this.etat = e.quoi.etat;
      this.etape = null;
      this.attente = 0.12;
      if (e.quoi.quoi === 'tombe') {
        const m = this.etat.mobiles[e.quoi.rang]!;
        if (m.cuit) {
          this.pleines = true;
          this.sauter(m.x, m.y - 0.3);
        } else this.sons.pose();
      } else if (e.quoi.quoi === 'leve') this.sons.pose();
      return;
    }
    const { allumes } = eclairer(plateau, pieces, this.etat);
    const suivant = [...allumes].find((i) => !this.sautes.has(i));
    if (suivant !== undefined) {
      this.sautes.add(suivant);
      this.sauter(plateau.grains[suivant]!.x, plateau.grains[suivant]!.y);
      this.attente = 0.28;
      return;
    }
    const quoi = suivre(plateau, pieces, this.etat);
    if (quoi) {
      this.etape = { quoi, age: 0 };
      this.sons[quoi.quoi]();
      return;
    }
    this.fini = true;
    if (gagne(plateau, pieces, this.etat)) {
      this.reussi = true;
      this.sons.pop();
      this.retours.gagne();
    } else {
      this.sons.rate();
      this.retours.rate(cause(plateau, pieces, this.etat));
    }
  }

  // --- Le dessin -------------------------------------------------------------------------------

  image(dt: number): void {
    this.temps += dt;
    this.avancer(dt);
    if (this.rebond && (this.rebond.force -= dt * 4) <= 0) this.rebond = null;
    const { g, c, plateau } = this;
    g.setTransform(this.densite, 0, 0, this.densite, 0, 0);
    g.drawImage(this.fond, 0, 0, this.toile.clientWidth, this.toile.clientHeight);
    this.peindreBac();

    const vue: Vue = {
      monde: this.monde,
      plateau,
      pieces: this.pieces,
      etat: this.etat,
      temps: this.temps,
      sautes: this.sautes,
      pleines: this.pleines,
      rebond: this.rebond,
    };
    const e = this.etape;
    if (e) Object.assign(vue, mouvement(e.quoi, this.etat, e.age));
    const t = this.tenu;
    let main: { piece: Piece; ou: Point } | null = null;
    if (t?.bouge) vue.cherche = t.outil;
    else if (this.choisi !== null) vue.cherche = plateau.tiroir[this.choisi]!;
    if (t) {
      const ou = this.flotte();
      const k = this.viseePour(t.outil, ou);
      const bonne = this.posable(t.outil, k);
      const piece = { outil: t.outil, sens: t.sens, rang: t.rang, ...k };
      main = { piece, ou };
      if (!t.bouge) {
        if (t.origine)
          vue.pieces = [...this.pieces.slice(0, t.tour), t.origine, ...this.pieces.slice(t.tour)];
        main = null;
      } else if (bonne) {
        // La lumière répond déjà : on voit ce que l'objet ferait là.
        vue.pieces = [...this.pieces.filter((q) => !en([k], q.x, q.y)), piece];
        if (!placesDe(plateau, t.outil)) vue.visee = { ...k, bonne };
        main = null;
      }
    }
    g.save();
    g.translate(this.coin.x, this.coin.y);
    peindrePlateau(g, this.images, vue, c);
    this.miettes = this.miettes.filter((q) => (q.age += dt) < 0.9);
    for (const q of this.miettes) {
      q.vy += 11 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      g.globalAlpha = Math.min(1, (0.9 - q.age) * 4);
      const r = q.r * c * 1.6;
      g.drawImage(this.images.popcorn, q.x * c - r / 2, q.y * c - r / 2, r, r);
    }
    g.restore();
    if (main) peindreObjet(g, this.images, main.piece, main.ou.x, main.ou.y, c * 1.05);
  }
  private peindreBac(): void {
    const { g, bac, c } = this;
    g.lineJoin = 'round';
    g.fillStyle = 'rgb(58 32 18 / 0.25)';
    g.beginPath();
    g.roundRect(bac.x + 2, bac.y + 6, bac.l, bac.h, 20);
    g.fill();
    g.beginPath();
    g.roundRect(bac.x, bac.y, bac.l, bac.h, 20);
    g.fillStyle = '#c17c45';
    g.fill();
    g.strokeStyle = ENCRE;
    g.lineWidth = 4;
    g.stroke();
    g.save();
    g.setLineDash([8, 7]);
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(bac.x + 8, bac.y + 8, bac.l - 16, bac.h - 16, 13);
    g.stroke();
    g.restore();
    const taille = Math.min(c * 0.95, bac.pas * 0.86);
    this.rangees().forEach((pleine, i) => {
      if (!pleine) return;
      const q = this.place(i);
      if (this.choisi === i) {
        g.fillStyle = 'rgb(255 240 170 / 0.75)';
        g.beginPath();
        g.arc(q.x, q.y, taille * 0.6, 0, 7);
        g.fill();
      }
      peindreObjet(g, this.images, { outil: this.plateau.tiroir[i]!, sens: '/' }, q.x, q.y, taille);
    });
  }
}
