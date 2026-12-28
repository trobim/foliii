import type { CasseTete } from '@foliii/protocol';
import {
  imageGrain,
  peindreObjet,
  peindrePlateau,
  peindreTiroir,
  peindreTorche,
  type Vue,
} from './dessin';
import type { Images } from './images';
import type { Monde } from './mondes';
import { demonter, ecrire, outilDe, OUTILS_MAX, type Couleur } from './regles';
import type { Sons } from './sons';

interface Point {
  x: number;
  y: number;
}
/** Où la page range ses boutons autour de l'atelier. */
interface Places {
  envoyer: Point;
  mot: Point & { l: number };
}

/** Le tiroir n'est jamais vide : ce qui fait le plateau, puis ce que l'ami devra reposer. */
const RANGEES: readonly (readonly string[])[] = [
  ['>', 'j', 'r', 'b', '#'],
  ['/', 'p', 'R', 'B'],
];
const TIROIR = RANGEES.flat();
/** Couché, la largeur gardée pour la flèche à gauche, et pour « Envoyer » à droite. */
const FLECHE = 78;
const BOUTON = 178;
/** Ce qu'un toucher fait tourner. */
const TOURNE: Readonly<Record<string, string>> = {
  '>': 'v',
  v: '<',
  '<': '^',
  '^': '>',
  '/': '\\',
  '\\': '/',
};
const VERS: Readonly<Record<string, readonly [number, number]>> = {
  '>': [1, 0],
  '<': [-1, 0],
  '^': [0, -1],
  v: [0, 1],
};
const GRAINS: Readonly<Record<string, Couleur>> = { j: 'jaune', r: 'rouge', b: 'bleu' };

/** L'atelier : on invente un casse-tête, solution en place, et la lumière répond aussitôt. */
export class Atelier {
  private tenu: {
    lettre: string;
    /** D'où il vient sur le plateau ; null : du tiroir. */
    origine: Point | null;
    depuis: Point;
    ou: Point;
    bouge: boolean;
    id: number;
    doigt: boolean;
  } | null = null;
  /** Lettre du tiroir choisie d'un toucher, à poser d'un autre toucher. */
  private choisie: string | null = null;
  private readonly g: CanvasRenderingContext2D;
  private c = 50;
  private coin: Point = { x: 0, y: 0 };
  private bac = { x: 0, y: 0, l: 0, h: 0 };
  private places: Point[] = [];
  /** Côté d'une place du tiroir. */
  private pas = 50;
  private densite = 1;
  private temps = 0;
  private rebond: NonNullable<Vue['rebond']> | null = null;
  private readonly fond = document.createElement('canvas');

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly images: Images,
    private readonly sons: Sons,
    public grille: CasseTete,
    private readonly monde: Monde,
    /** Le casse-tête a changé ; `plein` : il voulait un objet de trop. */
    private readonly change: (plein?: boolean) => void,
  ) {
    this.g = toile.getContext('2d')!;
  }

  mesurer(): Places {
    const l = this.toile.clientWidth;
    const h = this.toile.clientHeight;
    this.densite = Math.min(2, devicePixelRatio || 1);
    this.toile.width = Math.round(l * this.densite);
    this.toile.height = Math.round(h * this.densite);
    const [largeur, hauteur] = [this.grille[0]!.length, this.grille.length];
    const long = Math.max(...RANGEES.map((r) => r.length));
    const places = l > h ? this.coucher(l, h, largeur, hauteur, long) : null;
    const { envoyer, mot } = places ?? this.dresser(l, h, largeur, hauteur, long);
    const { bac, pas } = this;
    const couche = l > h;
    this.places = RANGEES.flatMap((r, j) =>
      r.map((_, i) => {
        const [a, b] = [(i - (r.length - 1) / 2) * pas, (j - (RANGEES.length - 1) / 2) * pas];
        const [cx, cy] = [bac.x + bac.l / 2, bac.y + bac.h / 2];
        return couche ? { x: cx + b, y: cy + a } : { x: cx + a, y: cy + b };
      }),
    );
    this.fond.width = this.toile.width;
    this.fond.height = this.toile.height;
    const g = this.fond.getContext('2d')!;
    g.scale(this.densite, this.densite);
    this.monde.dessus.fond(g, { l, h, ...this.coin, c: this.c, largeur, hauteur });
    return { envoyer, mot };
  }
  /** Couché : le tiroir en deux colonnes à droite du plateau, puis le bouton. */
  private coucher(l: number, h: number, largeur: number, hauteur: number, long: number): Places {
    const pas = (this.pas = Math.min((h - 40) / long, 84));
    const large = pas * RANGEES.length + 14;
    const c = (this.c = Math.floor(
      Math.min((h - 28) / (hauteur + 0.1), (l - large - 22 - FLECHE - BOUTON) / largeur, 110),
    ));
    const tout = largeur * c + 22 + large;
    const x = Math.max(FLECHE, Math.min((l - tout) / 2, l - BOUTON - tout));
    this.coin = { x, y: (h - hauteur * c) / 2 + 4 };
    const haut = pas * long + 14;
    this.bac = { x: x + largeur * c + 22, y: (h - haut) / 2, l: large, h: haut };
    const droite = this.bac.x + large;
    const milieu = droite + (l - droite) / 2;
    return {
      envoyer: { x: milieu, y: h - 58 },
      mot: { x: milieu, y: 84, l: Math.min(260, l - droite - 24) },
    };
  }
  /** Debout : le tiroir en deux rangées sous le plateau, le bouton tout en bas. */
  private dresser(l: number, h: number, largeur: number, hauteur: number, long: number): Places {
    const haut = h < 740 ? 74 : 84;
    const pied = h < 740 ? 80 : 104;
    const c = (this.c = Math.floor(
      Math.min((l - 24) / largeur, (h - haut - pied - 32) / (hauteur + 2 * 1.12), 110),
    ));
    const large = largeur * c;
    const pas = (this.pas = Math.min((large - 14) / long, c * 1.12));
    const bas = pas * RANGEES.length + 14;
    const libre = Math.max(0, h - haut - pied - hauteur * c - 18 - bas);
    const y = haut + libre * 0.3;
    this.coin = { x: (l - large) / 2, y };
    this.bac = { x: this.coin.x, y: y + hauteur * c + 18, l: large, h: bas };
    const sous = this.bac.y + bas;
    return {
      envoyer: { x: l / 2, y: sous + (h - sous) / 2 },
      mot: { x: l / 2, y: 14, l: Math.min(l - 164, 400) },
    };
  }
  /** La place libre à gauche du plateau. */
  get gauche(): number {
    return this.coin.x;
  }
  /** Où sont le plateau et le tiroir, pour les parcours de test. */
  get reperes(): string {
    return JSON.stringify({ ...this.coin, c: this.c, places: this.places });
  }

  // --- Les doigts ------------------------------------------------------------------------------

  private visee(p: Point): Point {
    return {
      x: Math.floor((p.x - this.coin.x) / this.c),
      y: Math.floor((p.y - this.coin.y) / this.c),
    };
  }
  /** La lettre de la case ; undefined : hors du plateau. */
  private lettre({ x, y }: Point): string | undefined {
    return this.grille[y]?.[x];
  }
  /** L'objet tenu flotte au-dessus du doigt, pour qu'on voie où il va. */
  private flotte(): Point {
    const { ou, doigt } = this.tenu!;
    return { x: ou.x, y: ou.y - (doigt ? this.c * 0.75 : 0) };
  }
  private get complet(): boolean {
    return demonter(this.grille).pieces.length >= OUTILS_MAX;
  }
  private ecrire({ x, y }: Point, lettre: string): void {
    this.grille = ecrire(this.grille, x, y, lettre);
  }

  appuyer(p: Point, id: number, doigt: boolean): void {
    if (this.tenu) return;
    const k = this.visee(p);
    const la = this.lettre(k);
    const prendre = (lettre: string, origine: Point | null): void => {
      this.tenu = { lettre, origine, depuis: p, ou: p, bouge: false, id, doigt };
      this.sons.prend();
    };
    if (la && la !== '.') {
      this.choisie = null;
      prendre(la, k);
      return;
    }
    const lettre =
      TIROIR[
        this.places.findIndex(
          (q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < this.pas / 2,
        )
      ];
    if (lettre) {
      if (outilDe(lettre) && this.complet) {
        this.choisie = null;
        this.change(true);
        return;
      }
      this.choisie = this.choisie === lettre ? null : lettre;
      prendre(lettre, null);
      return;
    }
    if (this.choisie && la === '.') this.poser(this.choisie, k);
    this.choisie = null;
  }
  glisser(p: Point, id: number): void {
    const t = this.tenu;
    if (t?.id !== id) return;
    t.ou = p;
    if (t.bouge || Math.hypot(p.x - t.depuis.x, p.y - t.depuis.y) <= 9) return;
    t.bouge = true;
    this.choisie = null;
    if (t.origine) this.ecrire(t.origine, '.');
  }
  lacher(id: number, annule = false): void {
    const t = this.tenu;
    if (t?.id !== id) return;
    const k = t.bouge ? this.visee(this.flotte()) : t.depuis;
    this.tenu = null;
    const { origine, lettre } = t;
    if (!t.bouge) {
      const tourne = TOURNE[lettre];
      if (!origine || annule || !tourne) return;
      this.sons.tourne();
      this.poser(tourne, origine, false);
      return;
    }
    const la = this.lettre(k);
    if (la === '.' && !annule) this.poser(lettre, k);
    // Sur une case prise, il revient d'où il vient ; hors du plateau, il disparaît.
    else if (origine && (la !== undefined || annule)) this.poser(lettre, origine);
    else this.change();
  }
  private poser(lettre: string, k: Point, bruit = true): void {
    if (bruit) this.sons.pose();
    this.ecrire(k, lettre);
    this.rebond = { piece: k, force: 1 };
    this.change();
  }
  vider(): void {
    this.grille = this.grille.map((l) => '.'.repeat(l.length));
    this.change();
  }

  // --- Le dessin -------------------------------------------------------------------------------

  image(dt: number): void {
    this.temps += dt;
    if (this.rebond && (this.rebond.force -= dt * 4) <= 0) this.rebond = null;
    const { g, c, images, monde, pas } = this;
    g.setTransform(this.densite, 0, 0, this.densite, 0, 0);
    g.drawImage(this.fond, 0, 0, this.toile.clientWidth, this.toile.clientHeight);

    peindreTiroir(g, this.bac);
    const complet = this.complet;
    this.places.forEach((q, i) => {
      const lettre = TIROIR[i]!;
      if (this.choisie === lettre) {
        g.fillStyle = 'rgb(255 240 170 / 0.75)';
        g.beginPath();
        g.arc(q.x, q.y, pas * 0.48, 0, 7);
        g.fill();
      }
      g.globalAlpha = complet && outilDe(lettre) ? 0.35 : 1;
      this.peindre(lettre, q, pas * 0.8);
      g.globalAlpha = 1;
    });

    // La lumière répond déjà : on voit ce que l'objet tenu ferait là.
    let { grille } = this;
    let visee: Vue['visee'] = null;
    let main: Point | null = null;
    if (this.tenu?.bouge) {
      const ou = this.flotte();
      const k = this.visee(ou);
      if (this.lettre(k) === '.') {
        grille = ecrire(grille, k.x, k.y, this.tenu.lettre);
        visee = { ...k, bonne: true };
      } else main = ou;
    }
    const { plateau, pieces } = demonter(grille);
    g.save();
    g.translate(this.coin.x, this.coin.y);
    const { temps, rebond } = this;
    peindrePlateau(
      g,
      images,
      { monde, plateau, pieces, etat: plateau.depart, temps, rebond, visee },
      c,
    );
    g.restore();
    if (main) this.peindre(this.tenu!.lettre, main, c * 1.05);
  }
  private peindre(lettre: string, { x, y }: Point, t: number): void {
    const { g, images, monde } = this;
    const [outil, sens] = outilDe(lettre) ?? [];
    const vers = VERS[lettre];
    const couleur = GRAINS[lettre];
    if (outil && sens) peindreObjet(g, images, { outil, sens }, x, y, t);
    else if (vers) peindreTorche(g, images, ...vers, x, y, t);
    else if (couleur) {
      const r = t * 1.2;
      g.drawImage(images[imageGrain(couleur)], x - r / 2, y - r / 2, r, r);
    } else {
      g.save();
      g.translate(x - t / 2, y - t / 2);
      monde.dessus.obstacle(g, t, 3, images);
      g.restore();
    }
  }
}
