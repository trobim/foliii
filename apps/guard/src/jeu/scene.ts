import { terrain, type NomImage, type Planche } from '../images';
import {
  BOND,
  CACHE,
  CADEAU,
  COLONNES,
  GARDES,
  PAS,
  PASTEQUE,
  RANGS,
  VOL,
  avancer,
  commencer,
  discret,
  geste,
  libre,
  ouvrirCadeau,
  peutPoser,
  poser,
  poserColis,
  pvMax,
  ramasser,
  rappeler,
  regard,
  rythmeDe,
  taper,
  toucherObjet,
  visible,
  voisins,
  toucherDore,
  CURIEUX,
  montrerAttaque,
  peutAttaquer,
  pointsRestants,
  ATTAQUANTS,
  ATTAQUE,
  type Attaquant,
  type Pose,
  type Botte,
  type Boule,
  type Defenseur,
  type Ennemi,
  type Evenement,
  type Garde,
  type Intrus,
  type Niveau,
  type Partie,
  type Wagon,
} from '../regles';
import type { Sons } from '../sons';
import {
  caseSous,
  disposer,
  taille,
  versEcran,
  versPlateau,
  type Disposition,
} from './disposition';
import {
  courant,
  CIEL,
  damier,
  dessinerObjets,
  envol,
  noircir,
  peindreTerrain,
  type Pinceau,
} from './terrain';

/** Hauteur de chaque dessin, en cases. */
const HAUTEUR: Readonly<Record<Defenseur | Ennemi, number>> = {
  mais: 1.12,
  bebe: 0.68,
  geant: 1.05,
  mimou: 0.88,
  chocolat: 0.9,
  popcorn: 0.86,
  patissier: 1.08,
  infirmiere: 0.8,
  tambour: 0.9,
  ninja: 0.88,
  jumeaux: 0.72,
  poupi: 0.92,
  mineur: 0.86,
  piquou: 1.12,
  astronaute: 0.98,
  carotte: 1.2,
  robot: 0.68,
  renard: 1.15,
  pot: 1.3,
  traineau: 1.4,
  geante: 1.75,
  carottine: 0.62,
  boss: 3.5,
  taupe: 1,
};
const HAUTEUR_BOULE: Readonly<Record<Boule['qui'], number>> = {
  botte: 0.82,
  touffe: 1.05,
  petard: 0.86,
  neige: 0.9,
};
const roule = (w: Wagon | undefined): boolean => !!w && w.qui in HAUTEUR_BOULE;
const RETOUR = 0.35;
/** Une image qui passe : poussière, ennemi battu, grain ramassé… Positions en pixels. */
interface Effet {
  img: NomImage;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  taille: number;
  angle: number;
  tourne: number;
  age: number;
  duree: number;
  /** Grossit de 1 à cette valeur. */
  grossit?: number;
  /** File vers le compteur de popcorn. */
  vers?: [number, number];
}
/** Ce que l'image retient d'un personnage, en plus des règles. */
interface Vue {
  agit: number;
  touche: number;
  retour: number;
  /** D'où il revient (Popcorn après son saut). */
  loin: number;
  ne: number;
}

export interface Ecoute {
  /** Hauteurs prises par les barres, en haut et en bas. */
  marges(): [number, number];
  /** À chaque image : compteur, cartes, avancée. */
  etat(p: Partie, choix: Defenseur | null, wagon: number | null): void;
  annonce(quoi: 'vague' | 'boss' | 'botte' | 'cher' | 'vent' | 'cadeau' | 'dore' | 'bouge'): void;
  fini(p: Partie): void;
}

/** Une boule de brume, toute douce. */
function bouffee(): HTMLCanvasElement {
  const t = document.createElement('canvas');
  t.width = t.height = 96;
  const c = t.getContext('2d')!;
  const g = c.createRadialGradient(48, 48, 4, 48, 48, 48);
  g.addColorStop(0, 'rgba(250, 252, 255, 0.6)');
  g.addColorStop(1, 'rgba(250, 252, 255, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 96, 96);
  return t;
}

export class Scene {
  partie: Partie | null = null;
  gele = false;
  calme = false;
  robot = false;
  vitesse = 1;
  choix: Defenseur | null = null;
  /** Le colis choisi, dans le train ou la file du bowling. */
  wagon: number | null = null;
  /** Un défi : ceux qu'on envoie chez l'ami. Rien ne bouge tant qu'on les pose ; null : on joue. */
  attaque: Pose[] | null = null;
  attaquant: Attaquant | null = null;
  d: Disposition;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fond = document.createElement('canvas');
  private readonly bouffee = bouffee();
  private readonly vues = new Map<number, Vue>();
  private effets: Effet[] = [];
  /** La pastèque sursaute quand on la croque. */
  private croque = 0;
  private temps = 0;
  private reste = 0;
  private avant = 0;
  private pas = 0;
  /** Le doigt sur l'écran, et la case du clavier. */
  private doigt: [number, number] | null = null;
  /** Une carte est tenue : lâchée sur le jardin, elle s'y pose. */
  private porte = false;
  private reposer = false;
  private curseur: { rang: number; col: number } | null = null;
  private ouvert: number | null = null;
  private fini = 0;

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly images: Planche,
    private readonly sons: Sons,
    private readonly ecoute: Ecoute,
  ) {
    this.ctx = toile.getContext('2d')!;
    this.d = disposer(1, 1, 0, 0);
    new ResizeObserver(() => this.mesurer()).observe(toile);
    toile.addEventListener('pointerdown', (e) => this.appuyer(e));
    toile.addEventListener('keydown', (e) => this.clavier(e));
    window.addEventListener('pointermove', (e) => this.glisser(e));
    window.addEventListener('pointerup', (e) => this.lever(e));
    window.addEventListener('pointercancel', () => {
      this.doigt = null;
      this.porte = false;
    });
    requestAnimationFrame((t) => this.image(t));
  }

  ouvrir(niveau: Niveau, enPlus: number): void {
    this.attaque = null;
    this.commencer(commencer(niveau, enPlus));
  }
  /** Le jardin de l'ami, vide : on y pose ses attaquants. */
  ouvrirAttaque(numero: number): void {
    this.attaque = [];
    this.attaquant = null;
    this.commencer(montrerAttaque(numero, []));
  }
  private commencer(p: Partie): void {
    this.partie = p;
    this.vues.clear();
    this.effets = [];
    this.choix = null;
    this.wagon = null;
    this.ouvert = null;
    this.curseur = null;
    this.fini = 0;
    this.reste = 0;
    this.pas = 0;
    this.mesurer();
  }
  fermer(): void {
    this.attaque = null;
    this.partie = null;
  }

  mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.toile.width = Math.round(l * dpr);
    this.toile.height = Math.round(h * dpr);
    this.d = disposer(l, h, ...this.ecoute.marges(), this.pasteque);
    this.peindreFond(dpr);
  }

  private get pasteque(): boolean {
    return this.partie?.niveau.genre === 'pasteque';
  }

  // --- Le jardin, peint une fois par taille d'écran ----------------------------------------------

  private peindreFond(dpr: number): void {
    const { d, fond } = this;
    fond.width = this.toile.width;
    fond.height = this.toile.height;
    const c = fond.getContext('2d')!;
    c.scale(dpr, dpr);
    const { x, y, l, h } = d.fond;
    const ciel = c.createLinearGradient(0, 0, 0, d.h);
    const [zenith, base, sol] = CIEL[this.partie?.niveau.monde ?? 'jardin'];
    ciel.addColorStop(0, zenith);
    ciel.addColorStop(Math.max(0.01, Math.min(0.98, y / d.h)), base);
    ciel.addColorStop(Math.max(0.02, Math.min(0.99, (y + 2) / d.h)), sol);
    ciel.addColorStop(1, sol);
    c.fillStyle = ciel;
    c.fillRect(0, 0, d.l, d.h);
    const jardin = this.jardin(dpr);
    // Écran très large : le bord du jardin se prolonge dans le flou.
    if (x > 0) {
      c.filter = 'blur(12px)';
      const { width: jl, height: jh } = jardin;
      const bord = jl * 0.044;
      c.drawImage(jardin, 0, 0, bord, jh, -20, y, x + 40, h);
      c.drawImage(jardin, jl - bord, 0, bord, jh, d.l - x - 20, y, x + 40, h);
      c.filter = 'none';
    }
    c.drawImage(jardin, x, y, l, h);
    if (d.debout) this.finirDebout(c, y, y + h, base);
    for (let r = 0; r < RANGS; r++)
      for (let k = 0; k < COLONNES; k++) {
        this.tracer(c, k, r);
        c.fillStyle = damier(this.partie?.niveau.monde ?? 'jardin', r, k);
        c.fill();
      }
    const p = this.partie;
    if (!p) return;
    const teinte = (couleur: string, mode: GlobalCompositeOperation) => {
      c.globalCompositeOperation = mode;
      c.fillStyle = couleur;
      c.fillRect(0, 0, d.l, d.h);
      c.globalCompositeOperation = 'source-over';
    };
    if (p.niveau.ambiance === 'soir') teinte('#ffc794', 'multiply');
    if (p.niveau.ambiance === 'nuit') teinte('#6f8fd6', 'multiply');
    peindreTerrain(this.pinceau(c), p.niveau);
    for (const i of p.niveau.rochers) {
      const [px, py] = versEcran(d, (i % COLONNES) + 0.5, Math.floor(i / COLONNES) + 0.9);
      this.dessin(c, 'rocher', px, py, d.cote * 0.8);
    }
    if (p.niveau.genre === 'cache')
      for (const [rang, col] of CACHE.trous) {
        const [px, py] = versEcran(d, col + 0.5, rang + 0.98);
        this.dessin(c, 'terrier', px, py, d.cote * 0.62 * taille(rang));
      }
  }
  /** Le dessin du monde. Pour la pastèque : sa haie des deux côtés, à la place de la grange. */
  private jardin(dpr: number): HTMLImageElement | HTMLCanvasElement {
    const monde = this.partie?.niveau.monde ?? 'jardin';
    const img =
      terrain(monde, () => {
        if (this.partie?.niveau.monde === monde) this.peindreFond(dpr);
      }) ?? this.images.get('jardin')!;
    if (!this.pasteque) return img;
    const { width: l, height: h } = img;
    const double = document.createElement('canvas');
    Object.assign(double, { width: l, height: h });
    const c = double.getContext('2d')!;
    c.drawImage(img, l / 2, 0, l / 2, h, l / 2, 0, l / 2, h);
    c.scale(-1, 1);
    c.drawImage(img, l / 2, 0, l / 2, h, -l / 2, 0, l / 2, h);
    return double;
  }
  private pinceau(c: CanvasRenderingContext2D): Pinceau {
    return {
      c,
      d: this.d,
      t: this.calme ? 0 : this.temps,
      dessin: (...a) => this.dessin(c, ...a),
    };
  }
  /** Debout, le jardin ne couvre pas tout : le ciel se fond en haut, une planche porte les cartes. */
  private finirDebout(c: CanvasRenderingContext2D, haut: number, bas: number, ciel: string): void {
    const { l, h } = this.d;
    const fondu = c.createLinearGradient(0, haut, 0, haut + 46);
    fondu.addColorStop(0, ciel);
    fondu.addColorStop(1, `${ciel}00`);
    c.fillStyle = ciel;
    c.fillRect(0, 0, l, haut + 1);
    c.fillStyle = fondu;
    c.fillRect(0, haut, l, 46);
    const nuage = this.images.get('nuage')!;
    c.globalAlpha = 0.85;
    c.drawImage(nuage, l * 0.06, haut - 52, 120, 70);
    c.drawImage(nuage, l * 0.66, haut - 74, 96, 58);
    c.globalAlpha = 1;
    if (bas >= h) return;
    c.fillStyle = '#9c6a38';
    c.fillRect(0, bas - 2, l, h - bas + 2);
    c.strokeStyle = 'rgba(74, 44, 20, 0.45)';
    c.lineWidth = 2;
    for (let y = bas + 34; y < h; y += 34) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(l, y);
      c.stroke();
    }
    c.fillStyle = '#5b371b';
    c.fillRect(0, bas - 4, l, 5);
  }
  private tracer(c: CanvasRenderingContext2D, col: number, rang: number): void {
    const coins = [
      [col, rang],
      [col + 1, rang],
      [col + 1, rang + 1],
      [col, rang + 1],
    ].map(([a, b]) => versEcran(this.d, a!, b!));
    c.beginPath();
    coins.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.closePath();
  }

  /** Pose un dessin par le milieu de ses pieds. */
  private dessin(
    c: CanvasRenderingContext2D,
    nom: NomImage,
    x: number,
    y: number,
    h: number,
    angle = 0,
    sx = 1,
    sy = 1,
  ): void {
    const img = this.images.get(nom)!;
    const l = (h * img.width) / img.height;
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(sx, sy);
    c.drawImage(img, -l / 2, -h, l, h);
    c.restore();
  }

  // --- Gestes ------------------------------------------------------------------------------------

  private position(e: PointerEvent): [number, number] {
    return [e.clientX, e.clientY];
  }
  choisir(qui: Defenseur | null): void {
    const p = this.partie;
    if (!p || p.fin) return;
    this.ouvert = null;
    if (qui && p.popcorn < GARDES[qui].prix) {
      this.sons.refus();
      this.ecoute.annonce('cher');
      this.choix = null;
      return;
    }
    if (qui && (p.recharge[qui] ?? 0) > 0) {
      this.sons.refus();
      this.choix = null;
      return;
    }
    this.choix = this.choix === qui ? null : qui;
  }
  /** On peut aussi glisser une carte jusqu'au jardin. */
  prendre(qui: Defenseur, e: PointerEvent): void {
    // Une carte déjà choisie ne se repose qu'en relâchant dessus : on peut encore la glisser.
    this.reposer = this.choix === qui;
    if (!this.reposer) this.choisir(qui);
    this.doigt = this.position(e);
    this.porte = true;
  }
  /** Choisit un attaquant ; il reste choisi, pour en poser plusieurs à la suite. */
  choisirAttaquant(qui: Attaquant, e?: PointerEvent): void {
    if (!this.attaque) return;
    this.reposer = this.attaquant === qui;
    if (pointsRestants(this.attaque) < ATTAQUE.prix[qui]) {
      this.sons.refus();
      this.attaquant = null;
      return;
    }
    this.attaquant = this.reposer && !e ? null : qui;
    if (!e) return;
    this.doigt = this.position(e);
    this.porte = true;
  }
  /** Pose l'attaquant choisi ; toucher quelqu'un le reprend. */
  private poserAttaquant(rang: number, col: number, reprendre = true): void {
    const pose = this.attaque!;
    const place = rang * COLONNES + col;
    const [x, y] = versEcran(this.d, col + 0.5, rang + 0.95);
    if (reprendre && pose.some(([, c]) => c === place))
      this.attaque = pose.filter(([, c]) => c !== place);
    else if (this.attaquant && peutAttaquer(pose, this.attaquant, place)) {
      this.attaque = [...pose, [this.attaquant, place]];
      if (pointsRestants(this.attaque) < ATTAQUE.prix[this.attaquant]) this.attaquant = null;
    } else {
      if (this.attaquant) this.sons.refus();
      return;
    }
    this.sons.pose();
    this.nuage(x, y, 0.6);
    this.partie = montrerAttaque(this.partie!.niveau.numero, this.attaque);
  }
  /** Un wagon ou une boule de la file : on le touche, ou on le glisse. */
  prendreWagon(id: number, e?: PointerEvent): void {
    const p = this.partie;
    if (!p || p.fin) return;
    this.ouvert = null;
    this.reposer = this.wagon === id;
    this.wagon = this.reposer && !e ? null : id;
    if (!e) return;
    this.doigt = this.position(e);
    this.porte = true;
  }
  /** Fait un geste et montre aussitôt ce qu'il déclenche. */
  private faire(geste: (p: Partie) => unknown): boolean {
    const p = this.partie!;
    p.evenements = [];
    const fait = Boolean(geste(p));
    for (const e of p.evenements) this.montrer(e, p);
    p.evenements = [];
    return fait;
  }
  private poserWagon(rang: number, col: number): void {
    const p = this.partie!;
    const w = p.wagons.find((x) => x.id === this.wagon) ?? this.prochaineBoule();
    if (!w) return;
    if (!this.faire(() => poserColis(p, w.id, rang, col))) {
      this.sons.refus();
      return;
    }
    this.wagon = null;
    if (roule(w)) return;
    this.sons.pose();
    const [x, y] = versEcran(this.d, col + 0.5, rang + 0.95);
    this.nuage(x, y, 0.6);
  }
  /** Au bowling, la première de la file part sans qu'on la choisisse. */
  private prochaineBoule(): Wagon | undefined {
    return this.partie?.niveau.genre === 'quilles' ? this.partie.wagons[0] : undefined;
  }
  /** Le cadeau de Piquou et le renard doré se touchent partout, avant tout le reste. */
  private attraper([x, y]: [number, number]): boolean {
    const p = this.partie!;
    const pres = (ox: number, oy: number, r: number) =>
      Math.hypot(ox - x, oy - y) < Math.max(34, r);
    const { cote } = this.d;
    if (p.cadeau) {
      const [cx, cy] = versEcran(this.d, p.cadeau.x, p.cadeau.y);
      if (pres(cx, cy - this.chute(p.cadeau.reste) - cote * 0.4, cote * 0.62))
        return this.faire(ouvrirCadeau);
    }
    if (p.dore) {
      const [cx, cy] = versEcran(this.d, p.dore.x, p.dore.rang + 0.9);
      if (pres(cx, cy - cote * 0.5, cote * 0.75)) return this.faire(toucherDore);
    }
    return false;
  }
  /** La hauteur du cadeau, encore sous son parachute. */
  private chute(reste: number): number {
    const f = Math.max(0, 1 - (CADEAU.reste - reste) / 2.4);
    return f * this.d.h * 0.7;
  }
  private taperPres([x, y]: [number, number]): void {
    const p = this.partie!;
    const loin = (e: Intrus): number => {
      const [ex, ey] = this.pieds(e);
      return Math.hypot(ex - x, ey - this.d.cote * 0.62 - y);
    };
    const e = [...p.intrus].sort((a, b) => loin(a) - loin(b))[0];
    if (e && loin(e) < Math.max(40, this.d.cote * 0.75)) this.faire(() => taper(p, e.id));
  }
  private glisser(e: PointerEvent): void {
    if (!this.partie || this.gele) return;
    const p = this.position(e);
    if (e.buttons || e.pointerType === 'mouse') this.doigt = p;
    if (e.buttons) this.cueillir(p);
  }
  private cueillir([x, y]: [number, number]): boolean {
    const p = this.partie!;
    const rayon = Math.max(26, this.d.cote * 0.42);
    let pris = false;
    for (const g of [...p.grains]) {
      const [gx, gy] = this.placeGrain(g.x, g.y);
      if (Math.hypot(gx - x, gy - y) > rayon) continue;
      this.ramasse(g.id, gx, gy);
      pris = true;
    }
    return pris;
  }
  private ramasse(id: number, x: number, y: number): void {
    if (!ramasser(this.partie!, id)) return;
    this.sons.grain();
    this.effets.push({
      ...this.rien(x, y),
      img: 'grain',
      taille: this.d.cote * 0.5,
      duree: 0.45,
      vers: this.compteur(),
    });
  }
  private compteur(): [number, number] {
    const c = document.querySelector('#compteur')!.getBoundingClientRect();
    return [c.left + 24, c.bottom];
  }
  private rien(x: number, y: number): Effet {
    return {
      img: 'poussiere',
      x,
      y,
      vx: 0,
      vy: 0,
      g: 0,
      taille: 20,
      angle: 0,
      tourne: 0,
      age: 0,
      duree: 0.5,
    };
  }

  private appuyer(e: PointerEvent): void {
    const p = this.partie;
    if (!p || p.fin || this.gele) return;
    this.sons.reveiller();
    this.doigt = this.position(e);
    this.curseur = null;
    const ici = this.doigt;
    if (this.attaque) {
      const c = caseSous(this.d, ...ici);
      if (c) this.poserAttaquant(c.rang, c.col);
      return;
    }
    if (this.ouvert !== null) {
      const g = p.gardes.find((x) => x.id === this.ouvert);
      this.ouvert = null;
      if (g) {
        const [bx, by] = this.bouton(g);
        if (Math.hypot(bx - ici[0], by - ici[1]) < 30) {
          const parti = rappeler(p, g.id);
          if (parti) this.montrer({ quoi: 'rentre', garde: parti }, p);
          return;
        }
      }
    }
    const attrape = this.attraper(ici);
    if (this.cueillir(ici) || attrape) return;
    const { genre } = p.niveau;
    if (genre === 'cache') return this.taperPres(ici);
    if (genre === 'quilles') {
      const rang = Math.floor(versPlateau(this.d, ...ici)[1]);
      if (rang >= 0 && rang < RANGS) this.poserWagon(rang, 0);
      return;
    }
    const c = caseSous(this.d, ...ici);
    if (!c) return;
    const objet = p.objets.findIndex((o) => o.rang === c.rang && o.col === c.col);
    if (objet >= 0 && this.faire(() => toucherObjet(p, objet))) return;
    if (this.wagon !== null) return this.poserWagon(c.rang, c.col);
    if (this.choix) {
      this.poserIci(c.rang, c.col);
      return;
    }
    const g = p.gardes.find((x) => x.rang === c.rang && x.col === c.col);
    if (g) this.ouvert = g.id;
  }
  private lever(e: PointerEvent): void {
    const p = this.partie;
    const portait = this.porte;
    this.porte = false;
    if (p && !this.gele && this.attaquant && portait) {
      const surCarte = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-attaquant]');
      if (surCarte && this.reposer) this.attaquant = null;
      const c = surCarte ? null : caseSous(this.d, ...this.position(e));
      if (c) this.poserAttaquant(c.rang, c.col, false);
    }
    if (p && !this.gele && this.choix && portait) {
      const ici = this.position(e);
      const dessus = document.elementFromPoint(e.clientX, e.clientY);
      const surCarte = dessus?.closest('[data-carte]');
      if (surCarte && this.reposer) this.choix = null;
      const c = surCarte ? null : caseSous(this.d, ...ici);
      if (c) this.poserIci(c.rang, c.col);
    }
    if (p && !this.gele && this.wagon !== null && portait) {
      const surCarte = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-wagon]');
      if (surCarte && this.reposer) this.wagon = null;
      const c = surCarte ? null : caseSous(this.d, ...this.position(e));
      if (c) this.poserWagon(c.rang, c.col);
    }
    if (e.pointerType !== 'mouse') this.doigt = null;
  }
  private poserIci(rang: number, col: number): void {
    const p = this.partie!;
    const qui = this.choix;
    if (!qui) return;
    if (!poser(p, qui, rang, col)) {
      this.sons.refus();
      return;
    }
    this.choix = null;
    this.sons.pose();
    const [x, y] = versEcran(this.d, col + 0.5, rang + 0.95);
    this.nuage(x, y, 0.6);
  }
  private clavier(e: KeyboardEvent): void {
    const p = this.partie;
    if (!p || p.fin || this.gele) return;
    const c = this.curseur ?? { rang: 2, col: 1 };
    const fleches: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const f = fleches[e.key];
    if (f) {
      this.curseur = {
        rang: Math.max(0, Math.min(RANGS - 1, c.rang + f[0])),
        col: Math.max(0, Math.min(COLONNES - 1, c.col + f[1])),
      };
    } else if (this.attaque) {
      const qui = ATTAQUANTS[Number(e.key) - 1];
      if (qui) this.choisirAttaquant(qui);
      else if (e.key === 'Enter') this.poserAttaquant(c.rang, c.col);
      else return;
      this.curseur = c;
    } else if (/^[1-9]$/.test(e.key)) {
      const qui = p.niveau.equipe[Number(e.key) - 1];
      const w = p.wagons[Number(e.key) - 1];
      if (w) this.prendreWagon(w.id);
      else if (qui) this.choisir(qui);
      this.curseur = c;
    } else if (e.key === 'Enter') {
      this.curseur = c;
      const objet = p.objets.findIndex((o) => o.rang === c.rang && o.col === c.col);
      if (objet >= 0 && this.faire(() => toucherObjet(p, objet))) return e.preventDefault();
      if (p.niveau.genre === 'cache') this.taperPres(versEcran(this.d, c.col + 0.5, c.rang + 0.4));
      else if (this.wagon !== null || this.prochaineBoule()) this.poserWagon(c.rang, c.col);
      else this.poserIci(c.rang, c.col);
    } else if (e.key === ' ') {
      for (const g of [...p.grains]) this.ramasse(g.id, ...this.placeGrain(g.x, g.y));
      if (p.cadeau) this.faire(ouvrirCadeau);
      if (p.dore) this.faire(toucherDore);
    } else return;
    e.preventDefault();
  }

  // --- Le temps qui passe ------------------------------------------------------------------------

  private image(t: number): void {
    requestAnimationFrame((s) => this.image(s));
    const dt = Math.min(0.1, (t - this.avant) / 1000);
    this.avant = t;
    const p = this.partie;
    if (!p) return;
    if (!this.gele) {
      this.temps += dt;
      if (p.fin) {
        this.fini += dt;
        if (this.fini > 1.6 && this.fini - dt <= 1.6) this.ecoute.fini(p);
      } else if (!this.attaque) {
        this.reste += dt * this.vitesse;
        while (this.reste >= PAS && !p.fin) {
          this.reste -= PAS;
          avancer(p, PAS);
          for (const e of p.evenements) this.montrer(e, p);
          if (this.robot && this.pas++ % Math.round(rythmeDe(p, CURIEUX) / PAS) === 0)
            this.faire(() => geste(p, CURIEUX));
        }
      }
      this.vieillir(dt);
    }
    this.ecoute.etat(p, this.choix, this.wagon);
    this.dessiner(p);
  }
  private vieillir(dt: number): void {
    this.croque = Math.max(0, this.croque - dt);
    for (const v of this.vues.values()) {
      v.agit = Math.max(0, v.agit - dt);
      v.touche = Math.max(0, v.touche - dt);
      v.retour = Math.max(0, v.retour - dt);
      v.ne += dt;
    }
    for (const e of this.effets) {
      e.age += dt;
      e.vy += e.g * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle += e.tourne * dt;
    }
    this.effets = this.effets.filter((e) => e.age < e.duree);
  }
  private vue(id: number): Vue {
    let v = this.vues.get(id);
    if (!v) this.vues.set(id, (v = { agit: 0, touche: 0, retour: 0, loin: 0, ne: 0 }));
    return v;
  }
  private nuage(x: number, y: number, t: number): void {
    this.effets.push({
      ...this.rien(x, y + this.d.cote * t * 0.3),
      taille: this.d.cote * t,
      duree: 0.45,
      grossit: 1.7,
    });
  }

  private montrer(e: Evenement, p: Partie): void {
    const { d, sons } = this;
    const intrus = (id: number) => p.intrus.find((i) => i.id === id);
    switch (e.quoi) {
      case 'grain':
        if (e.de !== null) this.vue(e.de).agit = 0.9;
        break;
      case 'aspire': {
        const i = intrus(e.par);
        if (i) {
          const [x, y] = this.pieds(i);
          this.effets.push({
            ...this.rien(x, y),
            img: 'grain',
            taille: d.cote * 0.4,
            duree: 0.3,
            tourne: 14,
          });
        }
        sons.aspire();
        break;
      }
      case 'crache':
        this.vue(e.garde).agit = 0.22;
        sons.crache();
        break;
      case 'agit':
        this.vue(e.garde).agit = 0.45;
        break;
      case 'soin': {
        const g = p.gardes.find((x) => x.id === e.garde);
        if (!g) break;
        const [x, y] = versEcran(d, g.col + 0.5, g.rang + 0.7);
        for (const k of [-1, 0, 1])
          this.effets.push({
            ...this.rien(x + k * d.cote * 0.26, y),
            img: 'bulle',
            vy: -d.cote * (0.8 + 0.25 * (k & 1)),
            taille: d.cote * 0.2,
            duree: 0.8,
          });
        sons.soin();
        break;
      }
      case 'tambour':
        this.vue(e.garde).agit = 0.8;
        sons.tambour();
        break;
      case 'ninja': {
        const [x, y] = versEcran(d, e.x, e.rang + 0.9);
        this.nuage(x, y, 0.9);
        Object.assign(this.vue(e.garde), { retour: RETOUR, loin: e.x, agit: RETOUR });
        sons.choc();
        break;
      }
      case 'gel':
        this.vue(e.garde).agit = 0.6;
        sons.gel();
        break;
      case 'fond':
      case 'plop': {
        const i = intrus(e.intrus);
        if (!i) break;
        const [x, y] = this.pieds(i);
        if (e.quoi === 'plop') this.nuage(x, y - d.cote * 0.4, 0.8);
        else
          this.effets.push({
            ...this.rien(x, y),
            img: 'glacons',
            taille: d.cote * 0.4,
            duree: 0.6,
          });
        sons.plop();
        break;
      }
      case 'jaillit': {
        const g = p.gardes.find((x) => x.id === e.garde);
        if (!g) break;
        const [x, y] = versEcran(d, g.col + 0.5, g.rang + 0.95);
        this.vue(g.id).agit = 0.9;
        this.effets.push({
          ...this.rien(x, y),
          img: 'terre',
          vy: -d.cote * 3,
          g: d.cote * 9,
          taille: d.cote * 0.5,
          grossit: 1.5,
          duree: 0.6,
        });
        this.nuage(x, y, 1.2);
        sons.eclate();
        break;
      }
      case 'bulle':
        this.vue(e.garde).agit = 0.6;
        sons.bulle();
        break;
      case 'tarte': {
        const [x, y] = versEcran(d, e.x, e.rang + 0.95);
        this.effets.push({
          ...this.rien(x, y),
          img: 'eclabousse',
          taille: d.cote * 0.9,
          grossit: 1.5,
          duree: 0.4,
        });
        sons.splach();
        break;
      }
      case 'flamme':
        this.vue(e.garde).agit = 0.5;
        sons.flamme();
        break;
      case 'lianes':
        this.vue(e.garde).agit = 0.9;
        sons.lianes();
        break;
      case 'saute':
        sons.saute();
        break;
      case 'choc': {
        const [x, y] = versEcran(d, e.x, e.rang + 0.9);
        this.nuage(x, y, 1.1);
        Object.assign(this.vue(e.garde), { retour: RETOUR, loin: e.x });
        sons.choc();
        break;
      }
      case 'touche':
        this.vue(e.intrus).touche = 0.12;
        sons.touche();
        break;
      case 'casse': {
        const i = intrus(e.intrus);
        if (!i) break;
        const [x, y] = this.pieds(i);
        this.effets.push({
          ...this.rien(x, y - d.cote * 0.9),
          img: 'pot-casse',
          vx: 40,
          vy: -140,
          g: 700,
          taille: d.cote * 0.55,
          duree: 0.7,
          tourne: 3,
        });
        sons.choc();
        break;
      }
      case 'battu':
        this.batte(e.intrus);
        break;
      case 'miam':
        sons.miam();
        this.vue(e.garde).agit = 0.5;
        break;
      case 'rentre': {
        const [x, y] = versEcran(d, e.garde.col + 0.5, e.garde.rang + 0.9);
        this.nuage(x, y, 0.9);
        // Personne n'est blessé : il file se reposer à la grange.
        this.effets.push({
          ...this.rien(x, y),
          img: e.garde.qui,
          vx: -d.l * 0.6,
          vy: -190,
          g: 620,
          taille: d.cote * HAUTEUR[e.garde.qui],
          duree: 0.9,
        });
        sons.rentre();
        break;
      }
      case 'botte':
        sons.botte();
        this.ecoute.annonce('botte');
        break;
      case 'vague': {
        const boss = p.niveau.arrivees.some((a) => a.qui === 'boss');
        this.ecoute.annonce(boss ? 'boss' : 'vague');
        sons.vague();
        break;
      }
      case 'lance':
        sons.lance();
        break;
      case 'eclate': {
        const [x, y] = versEcran(d, e.x, e.y + 0.4);
        this.effets.push({
          ...this.rien(x, y + d.cote * 0.5),
          img: 'eclat',
          taille: d.cote * 1.5,
          grossit: 1.7,
          duree: 0.5,
        });
        sons.eclate();
        break;
      }
      case 'croque': {
        const [x, y] = this.pieds(e.intrus);
        // Il a eu son morceau : il repart d'où il vient, ravi.
        this.effets.push({
          ...this.rien(x, y - d.cote * 0.3),
          img: 'tranche',
          vx: -e.intrus.sens * d.l * 0.35,
          vy: -210,
          g: 420,
          taille: d.cote * 0.75,
          duree: 1.1,
          tourne: -e.intrus.sens * 5,
        });
        this.nuage(x, y, 0.9);
        this.croque = 0.5;
        sons.miam();
        break;
      }
      case 'tape':
      case 'oups': {
        const [x, y] = this.pieds(e.intrus);
        const h = d.cote;
        this.effets.push({
          ...this.rien(x, y - h * 0.75),
          img: 'popcorn-agit',
          vx: h * 0.8,
          vy: -h * 3.4,
          g: h * 11,
          taille: h * 0.8,
          duree: 0.6,
        });
        if (e.quoi === 'oups') {
          this.effets.push({ ...this.rien(x, y), img: 'taupe-oups', taille: h, duree: 0.9 });
          sons.refus();
        } else {
          this.nuage(x, y - h * 0.4, 0.8);
          this.etoiles(x, y - h * 0.8);
          sons.toc();
        }
        break;
      }
      case 'file': {
        if (e.vole === null) break;
        const [x, y] = versEcran(d, -0.5, e.vole + 0.92);
        this.effets.push({
          ...this.rien(x, y),
          img: 'botte',
          vx: d.l * 0.5,
          vy: -240,
          g: 420,
          taille: d.cote * 0.78,
          duree: 1.1,
          tourne: 6,
        });
        sons.botte();
        break;
      }
      case 'merci': {
        const [x, y] = this.pieds(e.intrus);
        for (const dx of [-60, 0, 60])
          this.effets.push({
            ...this.rien(x, y - d.cote * 0.6),
            img: 'grain',
            vx: dx,
            vy: -200,
            g: 500,
            taille: d.cote * 0.4,
            duree: 0.8,
            tourne: dx / 20,
          });
        sons.grain();
        break;
      }
      case 'allume':
        sons.dore();
        break;
      case 'geyser': {
        const [x, y] = versEcran(d, e.col + 0.5, e.rang + 0.8);
        this.effets.push({
          ...this.rien(x, y),
          img: 'jet',
          taille: d.cote * 2.1,
          grossit: 1.25,
          duree: 0.8,
        });
        sons.eclate();
        break;
      }
      case 'portail': {
        const [x, y] = versEcran(d, e.x, e.rang + 0.9);
        this.nuage(x, y, 0.7);
        break;
      }
      case 'bouge':
        this.ecoute.annonce('bouge');
        sons.dore();
        break;
      case 'vent':
      case 'dore':
        this.ecoute.annonce(e.quoi);
        if (e.quoi === 'vent') sons.rafale();
        else sons.dore();
        break;
      case 'cadeau':
        this.ecoute.annonce('cadeau');
        this.effets.push({
          ...this.rien(-d.cote, d.y0 + d.cote * 0.9),
          img: 'ballon',
          vx: (d.l + d.cote * 3) / 7,
          taille: Math.min(d.cote * 2.2, d.h * 0.34),
          duree: 7,
        });
        sons.dore();
        break;
      case 'ouvert': {
        const [x, y] = versEcran(d, e.x, e.y);
        this.effets.push({
          ...this.rien(x, y + d.cote * 0.4),
          img: 'eclat',
          taille: d.cote * 1.1,
          grossit: 1.8,
          duree: 0.55,
        });
        sons.cadeau();
        break;
      }
      case 'pris': {
        const [x, y] = versEcran(d, e.x, e.rang + 0.9);
        this.etoiles(x, y - d.cote * 0.6);
        sons.toc();
        break;
      }
      case 'colis':
        break;
      case 'fin':
        this.wagon = null;
        this.choix = null;
        this.ouvert = null;
        if (p.fin === 'gagne') sons.gagne();
        else sons.perdu();
        break;
      case 'bond':
        break;
    }
    if (p.fin === 'gagne')
      for (const g of [...p.grains]) this.ramasse(g.id, ...this.placeGrain(g.x, g.y));
  }
  private etoiles(x: number, y: number): void {
    for (let k = 0; k < 5; k++)
      this.effets.push({
        ...this.rien(x, y),
        img: 'grain',
        vx: Math.cos(k * 1.26) * this.d.cote * 2.2,
        vy: Math.sin(k * 1.26) * this.d.cote * 2.2 - 60,
        g: 300,
        taille: this.d.cote * 0.22,
        duree: 0.45,
        tourne: 8,
      });
  }
  private batte(i: Intrus): void {
    const { d } = this;
    const [x, y] = this.pieds(i);
    const h = d.cote * HAUTEUR[i.qui];
    this.sons.battu();
    this.nuage(x, y, i.qui === 'boss' ? 3 : 0.9);
    const vole = (img: NomImage, taille: number, plus: Partial<Effet> = {}) =>
      this.effets.push({
        ...this.rien(x, y),
        img,
        vx: 60,
        vy: -260,
        g: 760,
        taille,
        duree: 0.95,
        ...plus,
      });
    if (i.qui === 'renard') vole('renard-battu', h, { vx: d.l * 0.5, vy: -60, g: 120, duree: 1.2 });
    else if (i.qui === 'robot') vole('robot-battu', h, { tourne: 5 });
    else if (i.qui === 'traineau') vole('traineau-battu', h * 0.8, { vy: -120, g: 400 });
    else if (i.qui === 'boss')
      for (let k = 0; k < 14; k++)
        vole(k % 3 ? 'grain' : 'poussiere', d.cote * 0.6, {
          vx: Math.cos(k) * 260,
          vy: -200 - (k % 5) * 80,
          tourne: k - 7,
          duree: 1.5,
        });
    else vole('carotte-nature', Math.min(h * 0.7, d.cote * 0.9), { vy: -150, g: 520, duree: 0.8 });
  }

  // --- Dessin ------------------------------------------------------------------------------------

  private placeGrain(x: number, y: number): [number, number] {
    const [px, py] = versEcran(this.d, x, y);
    return [px, py - this.d.cote * 0.18];
  }
  private pieds(i: Intrus): [number, number] {
    return versEcran(this.d, i.x, (i.qui === 'boss' ? 3 : i.rang) + 0.9 + i.y);
  }
  private bouton(g: Garde): [number, number] {
    const [x, y] = versEcran(this.d, g.col + 0.5, g.rang + 0.9);
    return [x, Math.max(this.d.y0 - 10, y - this.d.cote * HAUTEUR[g.qui] - 16)];
  }
  private ombre(x: number, y: number, l: number): void {
    const c = this.ctx;
    c.fillStyle = 'rgba(30, 55, 12, 0.26)';
    c.beginPath();
    c.ellipse(x, y, l / 2, l / 9, 0, 0, Math.PI * 2);
    c.fill();
  }

  private dessiner(p: Partie): void {
    const { ctx: c, d } = this;
    const dpr = this.toile.width / d.l;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.fond, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pin = this.pinceau(c);
    const quoi = p.niveau.terrain?.quoi;
    if (quoi === 'riviere') courant(pin);
    if (quoi === 'nuit') noircir(pin, p);
    this.viser(p);
    for (let r = 0; r < RANGS; r++) {
      if (!this.pasteque) for (const b of p.bottes) if (b.rang === r) this.dessinerBotte(b, r);
      dessinerObjets(pin, p, r);
      for (const g of p.gardes) if (g.rang === r) this.dessinerGarde(g, p);
      // Le boss tient trois rangs : il passe devant ceux du fond, derrière celui de devant.
      for (const e of p.intrus)
        if (e.qui === 'boss' ? r === 3 : e.rang === r) {
          if (p.niveau.genre === 'cache') this.dessinerCache(e);
          else if (visible(p, e)) this.dessinerIntrus(e, p);
        }
      if (this.pasteque && r === 2) this.dessinerPasteque(p);
      if (p.dore?.rang === r) this.dessinerDore(p.dore.x, r);
      for (const b of p.boules) if (Math.floor(b.y) === r) this.dessinerBoule(b);
      for (const s of p.pepins) {
        if (s.rang !== r) continue;
        const [x, y] = versEcran(d, s.x, r + 0.5);
        if (s.qui === 'tarte') {
          this.dessin(c, 'tarte', x, y + d.cote * 0.2, d.cote * 0.42, Math.sin(s.x * 3) * 0.2);
          continue;
        }
        c.fillStyle = '#ffe9a8';
        c.strokeStyle = '#7a4a1c';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(x, y, d.cote * 0.1, d.cote * 0.06, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
    if (quoi === 'nuit') this.yeux(p);
    if (p.niveau.surprise === 'brume') this.brume();
    if (!this.calme) this.meteo(p);
    if (p.vent > 0) this.vent(p.vent);
    if (p.cadeau) this.dessinerCadeau(p.cadeau);
    for (const g of p.grains) {
      const [x, y] = this.placeGrain(g.x, g.y);
      const v = this.vue(g.id);
      const chute = Math.max(0, 1 - v.ne * 2.2) ** 2 * d.cote * 1.6;
      const presse = g.reste < 3 ? 0.55 + 0.45 * Math.abs(Math.sin(g.reste * 5)) : 1;
      c.globalAlpha = presse;
      const t = d.cote * 0.48 * (1 + 0.06 * Math.sin(this.temps * 4 + g.id));
      c.fillStyle = 'rgba(255, 246, 190, 0.5)';
      c.beginPath();
      c.arc(x, y - chute, t * 0.72, 0, Math.PI * 2);
      c.fill();
      this.dessin(c, 'grain', x, y + t / 2 - chute, t);
      c.globalAlpha = 1;
    }
    this.dessinerEffets();
    const g = p.gardes.find((x) => x.id === this.ouvert);
    if (g) this.dessinerBouton(...this.bouton(g));
    const boss = p.intrus.find((e) => e.qui === 'boss');
    if (boss) this.barreBoss(boss, pvMax(p.niveau, 'boss'));
  }

  private viser(p: Partie): void {
    const { ctx: c, d } = this;
    const la = this.curseur ?? (this.doigt && caseSous(d, ...this.doigt));
    if (this.attaque) return this.viserAttaque(this.attaque, la);
    const w = p.wagons.find((x) => x.id === this.wagon) ?? this.prochaineBoule();
    if (w && roule(w)) {
      if (!la) return;
      for (let k = 0; k < COLONNES; k++) {
        this.tracer(c, k, la.rang);
        c.fillStyle = 'rgba(255, 255, 230, 0.34)';
        c.fill();
      }
      return;
    }
    const qui = w ? (w.qui as Defenseur) : this.choix;
    if (this.choix || w) {
      for (let r = 0; r < RANGS; r++)
        for (let k = 0; k < COLONNES; k++)
          if (libre(p, r, k, qui ?? undefined)) {
            this.tracer(c, k, r);
            c.fillStyle = 'rgba(255, 255, 220, 0.16)';
            c.fill();
          }
    }
    if (!la || (!this.choix && !w && !this.curseur)) return;
    const bon = w
      ? libre(p, la.rang, la.col, w.qui as Defenseur)
      : this.choix
        ? peutPoser(p, this.choix, la.rang, la.col)
        : true;
    this.tracer(c, la.col, la.rang);
    c.fillStyle = bon ? 'rgba(255, 255, 230, 0.5)' : 'rgba(214, 90, 60, 0.4)';
    c.fill();
    c.strokeStyle = '#fffdf0';
    c.lineWidth = 3;
    c.stroke();
    if (qui && bon) {
      const [x, y] = versEcran(d, la.col + 0.5, la.rang + 0.9);
      const sens = regard(p.niveau, la.col);
      c.globalAlpha = 0.6;
      this.dessin(c, qui, x, y, d.cote * HAUTEUR[qui] * taille(la.rang), 0, sens);
      c.globalAlpha = 1;
    }
  }

  /** Les cases où l'attaquant choisi peut aller, et lui sous le doigt. */
  private viserAttaque(pose: readonly Pose[], la: { rang: number; col: number } | null): void {
    const { ctx: c, d, attaquant: qui } = this;
    const bon = (rang: number, col: number): boolean =>
      !!qui && peutAttaquer(pose, qui, rang * COLONNES + col);
    for (let r = 0; r < RANGS; r++)
      for (let k = 0; k < COLONNES; k++)
        if (bon(r, k)) {
          this.tracer(c, k, r);
          c.fillStyle = 'rgba(255, 255, 220, 0.16)';
          c.fill();
        }
    if (!la || (!qui && !this.curseur)) return;
    this.tracer(c, la.col, la.rang);
    c.fillStyle = 'rgba(255, 255, 230, 0.5)';
    c.fill();
    c.strokeStyle = '#fffdf0';
    c.lineWidth = 3;
    c.stroke();
    if (!qui || !bon(la.rang, la.col)) return;
    const [x, y] = versEcran(d, la.col + 0.5, la.rang + 0.9);
    c.globalAlpha = 0.6;
    this.dessin(c, qui, x, y, d.cote * HAUTEUR[qui] * taille(la.rang));
    c.globalAlpha = 1;
  }

  private dessinerBotte(b: Botte, r: number): void {
    if (b.partie && b.x === null) return;
    const [x, y] = versEcran(this.d, b.x ?? (this.d.debout ? -0.22 : -0.5), r + 0.92);
    const h = this.d.cote * (this.d.debout ? 0.66 : 0.78) * taille(r);
    this.ombre(x, y, h);
    if (b.x === null) this.dessin(this.ctx, 'botte', x, y, h);
    else {
      this.ctx.save();
      this.ctx.translate(x, y - h / 2);
      this.ctx.rotate(b.x * 2.2);
      this.dessin(this.ctx, 'botte', 0, h / 2, h * 1.1);
      this.ctx.restore();
    }
  }

  private dessinerBoule(b: Boule): void {
    const { ctx: c, d } = this;
    const [x, y] = versEcran(d, b.x, b.y + 0.42);
    const h = d.cote * HAUTEUR_BOULE[b.qui] * taille(b.y);
    this.ombre(x, y, h);
    if (b.qui === 'touffe') {
      // Elle ne roule pas vraiment : elle fonce, ventre à terre.
      const saut = Math.abs(Math.sin(b.x * 2.4));
      this.dessin(c, 'touffe', x, y - saut * h * 0.16, h, 0.1 - saut * 0.16, 1.08 - saut * 0.1);
      return;
    }
    c.save();
    c.translate(x, y - h / 2);
    c.rotate(b.x * 2.2);
    this.dessin(c, b.qui, 0, h / 2, h);
    c.restore();
  }
  private dessinerPasteque(p: Partie): void {
    const { ctx: c, d } = this;
    const reste = p.bottes.filter((b) => !b.partie).length;
    const [x, y] = versEcran(d, PASTEQUE.col + 0.5, 3);
    const h = d.cote * 2.25;
    const nom = (['pasteque-4', 'pasteque-4', 'pasteque-3', 'pasteque-3', 'pasteque-2'] as const)[
      reste
    ];
    const saute = Math.sin(this.croque * 26) * this.croque * 0.16;
    const souffle = this.calme ? 0 : Math.sin(this.temps * 2) * 0.012;
    this.ombre(x, y, h * 0.95);
    this.dessin(c, nom ?? 'pasteque', x, y, h, saute, 1 - souffle, 1 + souffle);
  }
  /** Il sort de son terrier : on ne voit que le haut. */
  private dessinerCache(e: Intrus): void {
    const { ctx: c, d } = this;
    const [x, sol] = this.pieds(e);
    const dehors = Math.min(1, e.sorti / 0.16, Math.max(0, e.attente) / 0.16);
    const h = d.cote * HAUTEUR[e.qui] * taille(e.rang) * (e.qui === 'robot' ? 1.35 : 1.12);
    const cache = e.qui === 'taupe' ? 0.04 : e.qui === 'robot' ? 0.16 : 0.34;
    const bord = sol - d.cote * 0.16;
    const nom: NomImage =
      e.qui === 'carottine' || (e.qui === 'pot' && e.casque <= 0) ? 'carotte' : e.qui;
    c.save();
    c.beginPath();
    c.rect(x - h * 1.5, bord - h * 2, h * 3, h * 2);
    c.clip();
    const bouge = this.calme ? 0 : Math.sin(this.temps * 6 + e.id) * 0.05;
    this.dessin(c, nom, x, bord + h * (cache + (1 - cache) * (1 - dehors)), h, bouge);
    c.restore();
  }
  private dessinerDore(x: number, rang: number): void {
    const { ctx: c, d } = this;
    const [px, py] = versEcran(d, x, rang + 0.9);
    const h = d.cote * 1.12 * taille(rang);
    const saut = Math.abs(Math.sin(this.temps * 9)) * h * 0.14;
    c.fillStyle = 'rgba(255, 232, 120, 0.4)';
    c.beginPath();
    c.arc(px, py - h * 0.5, h * 0.72, 0, Math.PI * 2);
    c.fill();
    this.ombre(px, py, h * 0.8);
    this.dessin(c, 'renard-dore', px, py - saut, h, Math.sin(this.temps * 9) * 0.06);
  }
  private dessinerCadeau(cadeau: { x: number; y: number; reste: number }): void {
    const { ctx: c, d } = this;
    const [x, y] = versEcran(d, cadeau.x, cadeau.y);
    const haut = this.chute(cadeau.reste);
    if (haut > 0) {
      this.ombre(x, y, d.cote * 0.6);
      const angle = this.calme ? 0 : Math.sin(this.temps * 2.4) * 0.1;
      this.dessin(c, 'parachute', x, y - haut, d.cote * 1.7, angle);
      return;
    }
    const t = 1 + 0.07 * Math.sin(this.temps * 5);
    c.globalAlpha = cadeau.reste < 3 ? 0.55 + 0.45 * Math.abs(Math.sin(cadeau.reste * 5)) : 1;
    c.fillStyle = 'rgba(255, 246, 190, 0.55)';
    c.beginPath();
    c.arc(x, y - d.cote * 0.4, d.cote * 0.62 * t, 0, Math.PI * 2);
    c.fill();
    this.dessin(c, 'cadeau', x, y, d.cote * 0.82 * t);
    c.globalAlpha = 1;
  }
  /** Des traits d'air et des popcorns qui volent vers la haie. */
  private vent(reste: number): void {
    const { ctx: c, d } = this;
    c.save();
    c.globalAlpha = Math.min(1, reste * 1.5) * 0.75;
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    for (let k = 0; k < 16; k++) {
      const vite = d.l * (0.9 + (k % 4) * 0.16);
      const avance = this.calme ? 0 : this.temps * vite;
      const x = ((k * 263 + avance) % (d.l * 1.3)) - d.l * 0.15;
      const y = d.y0 + ((k * 0.381) % 1) * d.ch * RANGS;
      const l = d.cote * (0.9 + (k % 3) * 0.6);
      c.lineWidth = 2 + (k % 3);
      c.beginPath();
      c.moveTo(x - l, y);
      c.quadraticCurveTo(x - l * 0.4, y - 7, x, y);
      c.stroke();
      if (k % 4 === 0) this.dessin(c, 'grain', x + 14, y + 8, d.cote * 0.24, avance / 60);
    }
    c.restore();
  }

  private dessinerGarde(g: Garde, p: Partie): void {
    const { ctx: c, d } = this;
    const v = this.vue(g.id);
    const k = taille(g.rang);
    const h = d.cote * HAUTEUR[g.qui] * k;
    let [x, y] = versEcran(d, g.col + 0.5, g.rang + 0.9);
    let nom: NomImage = g.qui;
    let angle = 0;
    // Un petit ressort quand il se pose, puis il respire.
    const pose = v.ne < 0.35 ? 1 + Math.sin(v.ne * 18) * 0.2 * (1 - v.ne / 0.35) : 1;
    let sy = pose * (this.calme ? 1 : 1 + 0.025 * Math.sin(this.temps * 3 + g.id * 1.7));
    if (v.agit > 0) nom = `${g.qui}-agit`;
    if (g.qui === 'geant' && g.pv < GARDES.geant.pv / 2) nom = 'geant-agit';
    if (g.qui === 'mais' && g.attente < 1.2 && v.ne > 1) angle = Math.sin(this.temps * 26) * 0.05;
    let saut = 0;
    if (g.qui === 'popcorn') {
      const cible = p.intrus.find((e) => e.id === g.cible);
      if (g.vol > 0 && cible) {
        const f = 1 - g.vol / VOL.duree;
        x += (versEcran(d, cible.x, g.rang + 0.9)[0] - x) * f;
        saut = Math.sin(f * Math.PI * 0.85) * d.cote * 0.95;
        nom = 'popcorn-agit';
      } else if (v.retour > 0) {
        [x, saut] = this.revenir(g, v, x);
      } else if (g.attente > 1.2 && v.ne > 1) nom = 'popcorn-assis';
    } else if (v.retour > 0) [x, saut] = this.revenir(g, v, x);
    if (g.qui === 'tambour' && v.agit <= 0 && !this.calme && voisins(p, g).length)
      nom = this.temps % 0.5 < 0.25 ? 'tambour-agit' : 'tambour';
    // Le mineur prêt à jaillir : il ne reste qu'un tas de terre.
    const enfoui = g.qui === 'mineur' && v.agit <= 0 && g.attente <= 0;
    const pousse = p.intrus.some(
      (e) =>
        e.pousse && Math.abs(e.x - g.col - 0.5) < 1.2 && (e.rang === g.rang || e.qui === 'boss'),
    );
    if (pousse && !discret(g.qui)) x += Math.sin(this.temps * 30) * d.cote * 0.025;
    this.ombre(x, y, h * (g.qui === 'mais' ? 0.6 : 0.95));
    y -= saut;
    if (nom === 'popcorn-assis') sy *= 1.05;
    const sens = regard(p.niveau, g.col);
    if (enfoui) this.dessin(c, 'terre', x, y + h * 0.04, h * 0.5, 0, 2 - sy, sy);
    else {
      // Un ninja aux aguets, on le devine à peine.
      if (g.qui === 'ninja' && v.agit <= 0 && v.ne > 1) c.globalAlpha = 0.85;
      this.dessin(c, nom, x, y, h, angle, (2 - sy) * sens, sy);
      c.globalAlpha = 1;
    }
    if (g.qui === 'mimou' && v.agit > 0.08) {
      const f = 1 - v.agit / 0.5;
      const img = this.images.get('flamme')!;
      const long = d.cote * GARDES.mimou.portee * 0.95 * Math.min(1, f * 3 + 0.25);
      c.save();
      c.globalAlpha = Math.min(1, v.agit * 6);
      c.translate(x + h * 0.52 * sens, y - h * 0.46);
      c.scale(sens, 1);
      const haut = d.cote * 0.95;
      // Le dessin de la flamme souffle vers la droite, sa pointe à gauche au tiers du bas.
      c.drawImage(img, 0, -haut * 0.72, long, haut);
      c.restore();
    }
    const part = g.pv / GARDES[g.qui].pv;
    if (part < 0.99) this.barre(x, y - h - 6, d.cote * 0.62, part);
  }
  /** Popcorn et le ninja reviennent d'un saut, là où ils étaient. */
  private revenir(g: Garde, v: Vue, x: number): [number, number] {
    const f = v.retour / RETOUR;
    const loin = versEcran(this.d, v.loin, g.rang + 0.9)[0];
    return [x + (loin - x) * f, Math.sin(f * Math.PI) * this.d.cote * 0.6];
  }
  private barre(x: number, y: number, l: number, part: number): void {
    const c = this.ctx;
    c.fillStyle = 'rgba(60, 40, 22, 0.75)';
    c.beginPath();
    c.roundRect(x - l / 2 - 1.5, y - 1.5, l + 3, 7, 3.5);
    c.fill();
    c.fillStyle = part > 0.5 ? '#9bdc4a' : part > 0.25 ? '#ffc93c' : '#ff8a4c';
    c.beginPath();
    c.roundRect(x - l / 2, y, Math.max(3, l * part), 4, 2);
    c.fill();
  }

  private dessinerIntrus(e: Intrus, p: Partie): void {
    const { ctx: c, d } = this;
    const v = this.vue(e.id);
    const k = e.qui === 'boss' ? 1 : taille(e.rang);
    const h = d.cote * HAUTEUR[e.qui] * k;
    const [x, sol] = this.pieds(e);
    let y = sol;
    let nom: NomImage = e.qui === 'carottine' ? 'carotte' : e.qui;
    if (e.qui === 'pot' && e.casque <= 0) nom = 'carotte';
    const t = this.temps * (e.qui === 'renard' ? 9 : 5) + e.id * 1.3;
    const bouge = e.tenu <= 0 && e.gele <= 0 && !this.calme;
    let angle = 0;
    let dx = 0;
    if (bouge) {
      if (e.qui === 'robot') dx = Math.sin(t * 5) * 1.2;
      else if (e.qui === 'traineau') angle = Math.sin(t) * 0.04;
      else if (e.qui === 'boss') y -= Math.abs(Math.sin(this.temps * 7)) * 2;
      else {
        angle = Math.sin(t) * 0.09;
        y -= Math.abs(Math.cos(t)) * h * 0.05;
      }
      if (e.pousse) dx = e.sens * Math.abs(Math.sin(this.temps * 9)) * d.cote * 0.12;
      if (p.vent > 0 && e.qui !== 'boss' && e.tenu <= 0) angle = 0.24;
      if (e.ebloui > 0) angle = Math.sin(this.temps * 18) * 0.07;
      if (e.vole > 0) angle = this.temps * 9 + e.id;
    } else if (e.tenu > 0) dx = Math.sin(this.temps * 24) * 1.5;
    this.ombre(x, sol, Math.min(h * 0.75, d.cote * (e.qui === 'boss' ? 3 : 0.9)));
    y -= envol(e.vole) * d.cote;
    if (e.bulle > 0)
      y -= d.cote * (0.35 + (this.calme ? 0 : 0.08 * Math.sin(this.temps * 3 + e.id)));
    if (e.bond > 0) {
      nom = 'renard-bond';
      y -= Math.sin((1 - e.bond / BOND.duree) * Math.PI) * d.cote * 1.05;
      angle = 0;
    }
    const hauteur =
      nom === 'renard-bond' ? h * 0.8 : nom === 'carotte' && e.qui === 'pot' ? h * 0.92 : h;
    this.dessin(c, nom, x + dx, y, hauteur, angle, -e.sens);
    if (v.touche > 0) {
      c.globalAlpha = v.touche * 5;
      c.globalCompositeOperation = 'lighter';
      this.dessin(c, nom, x + dx, y, hauteur, angle, -e.sens);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    if (e.bulle > 0) this.dessin(c, 'bulle', x, y + h * 0.18, h * 1.36);
    if (e.gele > 0) {
      // Le glaçon tremble juste avant de fondre.
      const tremble = e.gele < 0.7 && !this.calme ? Math.sin(this.temps * 40) * 2 : 0;
      this.dessin(c, 'glace', x + tremble, sol + h * 0.06, h * (e.qui === 'boss' ? 0.9 : 1.14));
    }
    if (e.tenu > 0)
      this.dessin(c, 'lianes', x, sol + d.cote * 0.08, d.cote * (e.qui === 'boss' ? 1.6 : 0.72));
  }
  private barreBoss(e: Intrus, max: number): void {
    const { ctx: c, d } = this;
    const l = Math.min(360, d.l * 0.5);
    const x = d.l / 2 - l / 2;
    const y = Math.min(d.y0 + d.ch * RANGS + 6, d.h - 22);
    c.fillStyle = '#4a2e18';
    c.strokeStyle = '#fff6df';
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x, y, l, 14, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#ff7a3c';
    c.beginPath();
    c.roundRect(x + 2, y + 2, Math.max(8, (l - 4) * (e.pv / max)), 10, 5);
    c.fill();
    this.dessin(c, 'renard', x - 4, y + 22, 34);
  }

  private brume(): void {
    const { ctx: c, d } = this;
    const [x] = versEcran(d, 5.4, 2.5);
    const voile = c.createLinearGradient(x - d.cote, 0, x + d.cote, 0);
    voile.addColorStop(0, 'rgba(240, 246, 250, 0)');
    voile.addColorStop(1, 'rgba(240, 246, 250, 0.6)');
    c.fillStyle = voile;
    c.fillRect(x - d.cote, d.y0, d.l, d.ch * RANGS);
    for (let k = 0; k < 26; k++) {
      const [nx, ny] = versEcran(d, 5.7 + (k % 5) * 0.95, ((k * 7) % 26) / 5);
      const l = d.cote * (2.2 + (k % 3) * 0.5);
      c.drawImage(this.bouffee, nx - l / 2 + Math.sin(this.temps * 0.5 + k) * 14, ny - l / 2, l, l);
    }
  }
  /** Dans le noir, il ne reste que leurs yeux. */
  private yeux(p: Partie): void {
    for (const e of p.intrus) {
      if (visible(p, e)) continue;
      const [x, y] = this.pieds(e);
      const cligne = this.calme || (this.temps * 0.6 + e.id * 0.37) % 1 > 0.06 ? 1 : 0.1;
      const h = this.d.cote * Math.min(1.1, HAUTEUR[e.qui]) * taille(e.rang);
      this.dessin(this.ctx, 'yeux', x, y - h * 0.62, h * 0.2, 0, 1, cligne);
    }
  }
  /** Lucioles la nuit, flocons dans la neige, feuilles en forêt. */
  private meteo(p: Partie): void {
    const { ctx: c, d } = this;
    const { ambiance, monde } = p.niveau;
    if (monde === 'foret') {
      for (let k = 0; k < 9; k++) {
        const x = (k * 197 + Math.sin(this.temps * 0.9 + k * 2) * 40 + d.l) % d.l;
        const y = (k * 131 + this.temps * (26 + (k % 4) * 8)) % d.h;
        c.fillStyle = ['#e8662a', '#f2a53a', '#c9482c'][k % 3]!;
        c.beginPath();
        c.ellipse(x, y, 6, 3, this.temps * 1.5 + k, 0, Math.PI * 2);
        c.fill();
      }
      return;
    }
    const neige = monde === 'neige';
    if (!neige && ambiance !== 'nuit' && monde !== 'minuit') return;
    for (let k = 0; k < 26; k++) {
      const v = neige ? 34 + (k % 5) * 9 : 5;
      const x = (k * 197 + Math.sin(this.temps * 0.7 + k) * 26 + d.l) % d.l;
      const y = (k * 131 + this.temps * v) % d.h;
      c.fillStyle = neige
        ? 'rgba(255,255,255,0.85)'
        : `rgba(255, 240, 130, ${0.35 + 0.35 * Math.sin(this.temps * 2 + k * 2)})`;
      c.beginPath();
      c.arc(x, y, neige ? 2 + (k % 3) : 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  private dessinerEffets(): void {
    const c = this.ctx;
    for (const e of this.effets) {
      const f = e.age / e.duree;
      let { x, y } = e;
      let t = e.taille * (1 + ((e.grossit ?? 1) - 1) * f);
      if (e.vers) {
        const k = f * f;
        x += (e.vers[0] - x) * k;
        y += (e.vers[1] - y) * k;
        t *= 1 - 0.4 * f;
      } else c.globalAlpha = Math.min(1, (1 - f) * 2);
      c.save();
      c.translate(x, y - t / 2);
      c.rotate(e.angle);
      this.dessin(c, e.img, 0, t / 2, t);
      c.restore();
      c.globalAlpha = 1;
    }
  }
  /** Le rond qui fait rentrer un cochon : une flèche vers la grange. */
  private dessinerBouton(x: number, y: number): void {
    const c = this.ctx;
    c.fillStyle = '#fffaf0';
    c.strokeStyle = '#4a2e18';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, 22, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x + 9, y);
    c.lineTo(x - 9, y);
    c.moveTo(x - 2, y - 7);
    c.lineTo(x - 9, y);
    c.lineTo(x - 2, y + 7);
    c.stroke();
  }

  /** Pour les essais : le milieu d'une case à l'écran. */
  milieuCase(rang: number, col: number): [number, number] {
    return versEcran(this.d, col + 0.5, rang + 0.5);
  }
  /** Pour les essais : la case sous un point. */
  sous(x: number, y: number): [number, number] {
    return versPlateau(this.d, x, y);
  }
}
