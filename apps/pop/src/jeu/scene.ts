import type { CoupsPop } from '@foliii/protocol';
import type { NomImage, Planche } from '../images';
import type { SpecialCadeau } from '@foliii/content/cadeauJour';
import {
  aFaire,
  aViser,
  CHALEUR,
  choisirCoup,
  colonne,
  COLONNES,
  commencer,
  continuer,
  jouer,
  ligne,
  LIGNES,
  permis,
  poserCadeau,
  voisines,
  type Aliment,
  type Convive,
  type Etape,
  type Niveau,
  type Objet,
  type Partie,
  type Piece,
  type Sens,
} from '../regles';
import type { Sons } from '../sons';
import { CRIS, MISSIONS_TEXTES } from '../textes';
import {
  caseSous,
  centreCase,
  centreConvive,
  disposer,
  type Boite,
  type Disposition,
} from './disposition';

const TAU = Math.PI * 2;
const ENCRE = '#4a3b2c';
const COULEURS: Readonly<Record<Aliment, string>> = {
  carotte: '#ee8a2c',
  salade: '#8dc63f',
  pissenlit: '#f7cf2e',
  poivron: '#cf2f27',
  myrtille: '#4a78c8',
  champignon: '#8a45b0',
};
/** Le tour de la bulle : plus foncé que l'aliment, pour se lire sur sa piste crème. */
const TOURS: Readonly<Record<Aliment, string>> = {
  ...COULEURS,
  carotte: '#d0660f',
  salade: '#5a8f24',
  pissenlit: '#b07d00',
};
/** Petits brins qui sautent : jamais rouge sombre, on dirait autre chose que du poivron. */
const BRINS: Readonly<Record<Aliment, string>> = { ...COULEURS, poivron: '#ff8f6b' };
const DUREE = {
  echange: 150,
  eclat: 230,
  chute: 340,
  vol: 420,
  saut: 420,
  retour: 320,
  melange: 450,
} as const;
/** Sans geste pendant ce temps, un bon coup se trémousse. */
const INDICE_MS = 7000;

/** Une pièce à l'écran ; ses coordonnées sont en cases, pour suivre les changements de taille. */
interface Vue {
  piece: Piece;
  l: number;
  c: number;
  taille: number;
}
interface Vol {
  image: NomImage;
  de: { x: number; y: number };
  convive: number;
  debut: number;
}
interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number;
  duree: number;
  taille: number;
  angle: number;
  /** Une image, ou une couleur de petit brin de laine. */
  quoi: { image: NomImage } | { couleur: string };
}
interface Roule {
  i: number;
  sens: 'h' | 'v';
  debut: number;
}
interface Mot {
  texte: string;
  x: number;
  y: number;
  taille: number;
  debut: number;
  duree: number;
}

const doux = (t: number): number => 1 - (1 - t) ** 3;
const ressort = (t: number): number => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
/** Tombe, touche, rebondit un peu. */
const rebond = (t: number): number =>
  t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.06 * Math.sin(((t - 0.72) / 0.28) * Math.PI);
const entre = (a: number, b: number, t: number): number => a + (b - a) * t;

const IMAGES_OBJETS = {
  pot: 'pot',
  pasteque: 'pasteque',
  grain: 'grain-ferme',
  etoile: 'etoile',
} as const satisfies Record<Objet, NomImage>;
/** Ce qui saute quand un objet s'en va. */
const BRINS_OBJETS: Readonly<Record<Objet, string>> = {
  pot: '#c0623f',
  pasteque: '#5fae4a',
  grain: '#fff4cf',
  etoile: '#ffd34d',
};
const imageDe = (p: Piece): NomImage =>
  p.objet ? IMAGES_OBJETS[p.objet] : p.special === 'arc' ? 'arc' : (p.aliment ?? 'arc');

export interface Ecoute {
  /** Coups restants, score ou coups gratuits ont changé. */
  compteurs(
    partie: Pick<Partie, 'coups' | 'gel' | 'score' | 'sens'> & { reste: number; manque: boolean },
  ): void;
  /** Dès le dernier coup, avant les animations : c'est là qu'on sauvegarde. */
  conclu(partie: Partie): void;
  /** Après la fête : on montre le résultat. */
  fini(partie: Partie): void;
}

/** L'image du cageot, en pixels : liseré à ne pas prendre, épaisseur d'une planche, coin renforcé. */
const CAGEOT_IMAGE = { bord: 5, bois: 31, coin: 95 } as const;

/** Un rectangle calé sur des pixels entiers : deux morceaux voisins se touchent sans couture. */
const pixels = (x: number, y: number, l: number, h: number) => {
  const [a, b] = [Math.round(x), Math.round(y)];
  return [a, b, Math.round(x + l) - a, Math.round(y + h) - b] as const;
};

/** Le plateau vivant : dessine la partie, joue les animations et lit les gestes. */
export class Scene {
  calme = false;
  /** Fige le jeu (pause, fenêtre ouverte). */
  gele = true;
  private readonly p: CanvasRenderingContext2D;
  private readonly fond = document.createElement('canvas');
  private d: Disposition = disposer(390, 844);
  private partie: Partie | null = null;
  /** Les échanges de la partie, dans l'ordre : de quoi la rejouer (défis). */
  coups: CoupsPop = [];
  private convives: readonly Convive[] = [];
  private jauges: number[] = [];
  private feuilles: readonly boolean[] = [];
  private sens: Sens = 'bas';
  /** Ce qu'il reste à faire dans la mission, tel qu'on le voit. */
  private reste = 0;
  private vues = new Map<number, Vue>();
  private vols: Vol[] = [];
  /** Le robot joue tout seul (essais). */
  robot = false;
  private grains: Grain[] = [];
  private roules: Roule[] = [];
  private mots: Mot[] = [];
  private animations: {
    debut: number;
    duree: number;
    pas: (t: number) => void;
    fin: () => void;
  }[] = [];
  private saut: { convive: number; x: number; y: number; taille: number } | null = null;
  private joies: number[] = [];
  private choisie: number | null = null;
  private curseur: number | null = null;
  private appui: { i: number; x: number; y: number; deja: boolean } | null = null;
  private occupe = false;
  private secousse = 0;
  private dernierGeste = 0;
  private indice: [number, number] | null = null;
  private temps = 0;
  private image = 0;

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly images: Planche,
    private readonly sons: Sons,
    private readonly ecoute: Ecoute,
  ) {
    this.p = toile.getContext('2d')!;
    toile.addEventListener('pointerdown', (e) => this.appuyer(e));
    toile.addEventListener('pointermove', (e) => this.glisser(e));
    for (const fin of ['pointerup', 'pointercancel'] as const)
      toile.addEventListener(fin, () => (this.appui = null));
    toile.addEventListener('keydown', (e) => this.touche(e));
    toile.addEventListener('blur', () => (this.curseur = null));
    new ResizeObserver(() => this.ajuster()).observe(toile);
  }

  /** L'état lisible par les tests et les outils d'essai. */
  get etat(): { partie: Partie | null; occupe: boolean; disposition: Disposition } {
    return { partie: this.partie, occupe: this.occupe, disposition: this.d };
  }

  /** Un bon coup à jouer maintenant (essais). */
  readonly indiquer = (): [number, number] | null =>
    this.partie ? choisirCoup(this.partie, null) : null;

  /** `cadeau` : les aliments spéciaux du cadeau du jour, déjà sur le plateau. */
  ouvrir(niveau: Niveau, coupsEnPlus: number, cadeau: readonly SpecialCadeau[] = []): void {
    const partie = poserCadeau(commencer(niveau, coupsEnPlus), cadeau);
    this.partie = partie;
    this.coups = [];
    this.convives = partie.convives;
    this.feuilles = partie.feuilles;
    this.sens = partie.sens;
    this.jauges = partie.convives.map(() => 0);
    this.joies = partie.convives.map(() => -Infinity);
    this.animations = [];
    [this.vols, this.grains, this.roules, this.mots] = [[], [], [], []];
    [this.saut, this.choisie, this.appui, this.indice] = [null, null, null, null];
    this.vues = new Map(
      partie.grille.flatMap((piece, i) =>
        piece ? [[piece.id, { piece, l: ligne(i), c: colonne(i), taille: 0 }] as const] : [],
      ),
    );
    this.occupe = true;
    this.ajuster();
    this.compter(partie);
    const vues = [...this.vues.values()];
    void this.animer(this.calme ? 200 : 520, (t) => {
      for (const v of vues)
        v.taille = ressort(Math.min(1, Math.max(0, t * 1.9 - (v.l + v.c) * 0.065)));
    }).then(() => {
      vues.forEach((v) => (v.taille = 1));
      if (this.partie !== partie) return;
      this.occupe = false;
      this.dernierGeste = this.temps;
    });
    this.demarrer();
  }
  /** Un goûter : la partie perdue repart avec des coups en plus. */
  reprendre(coups: number): void {
    const avant = this.partie;
    if (avant?.fin !== 'perdu') return;
    const partie = continuer(avant, coups);
    this.partie = partie;
    partie.grille.forEach((piece, i) => {
      const v = piece && this.vues.get(piece.id);
      if (v) [v.piece, v.l, v.c] = [piece, ligne(i), colonne(i)];
    });
    this.compter(partie);
    this.occupe = false;
    this.dernierGeste = this.temps;
  }
  private compter(
    e: Pick<Partie, 'coups' | 'gel' | 'score' | 'sens' | 'grille' | 'feuilles'>,
  ): void {
    this.reste = aFaire(this.partie?.niveau.mission ?? null, e);
    this.ecoute.compteurs({ ...e, reste: this.reste, manque: this.manque });
  }
  /** Tout le monde a mangé, mais la mission n'est pas finie : on montre ce qui manque. */
  private get manque(): boolean {
    return this.reste > 0 && this.convives.every((c) => c.tours === 0);
  }
  fermer(): void {
    this.partie = null;
    this.animations = [];
    cancelAnimationFrame(this.image);
    this.image = 0;
  }

  // --- Temps ------------------------------------------------------------------------------------

  private demarrer(): void {
    if (this.image) return;
    let avant = performance.now();
    const boucle = (t: number): void => {
      this.image = requestAnimationFrame(boucle);
      // Après une pause de l'onglet, on ne rattrape pas le temps perdu.
      const dt = Math.min(50, Math.max(0, t - avant));
      avant = t;
      if (!this.gele) this.avancer(dt);
      this.dessiner();
    };
    this.image = requestAnimationFrame(boucle);
  }
  private avancer(dt: number): void {
    this.temps += dt;
    for (const a of [...this.animations]) {
      const t = Math.min(1, (this.temps - a.debut) / a.duree);
      a.pas(t);
      if (t >= 1) {
        this.animations.splice(this.animations.indexOf(a), 1);
        a.fin();
      }
    }
    const s = dt / 1000;
    for (const g of this.grains) {
      g.vie += dt;
      g.vy += 900 * s;
      g.x += g.vx * s;
      g.y += g.vy * s;
      g.angle += g.vx * s * 0.02;
    }
    this.grains = this.grains.filter((g) => g.vie < g.duree);
    this.vols = this.vols.filter((v) => {
      if (this.temps - v.debut < DUREE.vol) return true;
      this.joies[v.convive] = this.temps;
      return false;
    });
    this.roules = this.roules.filter((r) => this.temps - r.debut < 380);
    this.mots = this.mots.filter((m) => this.temps - m.debut < m.duree);
    this.convives.forEach((c, k) => {
      const but = c.tours === 0 ? 1 : c.recu / c.faim;
      this.jauges[k] = entre(this.jauges[k] ?? 0, but, Math.min(1, s * 9));
    });
    this.secousse = Math.max(0, this.secousse - dt / 260);
    if (this.robot && !this.occupe && this.partie && !this.partie.fin) {
      const coup = choisirCoup(this.partie, null);
      if (coup) void this.tenter(...coup);
    }
    const attend = !this.occupe && this.temps - this.dernierGeste > INDICE_MS;
    if (attend && !this.indice && this.partie) this.indice = choisirCoup(this.partie, null);
    if (!attend) this.indice = null;
  }
  private animer(duree: number, pas: (t: number) => void): Promise<void> {
    return new Promise((fin) => this.animations.push({ debut: this.temps, duree, pas, fin }));
  }
  private attendre(ms: number): Promise<void> {
    return this.animer(ms, () => undefined);
  }

  // --- Gestes -----------------------------------------------------------------------------------

  private position(e: PointerEvent): { x: number; y: number } {
    const r = this.toile.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private appuyer(e: PointerEvent): void {
    if (this.gele || this.occupe || !this.partie || !e.isPrimary) return;
    const { x, y } = this.position(e);
    const i = caseSous(this.d, x, y);
    this.curseur = null;
    this.dernierGeste = this.temps;
    if (i === null || !this.partie.grille[i]) {
      this.choisie = null;
      return;
    }
    if (this.choisie !== null && voisines(this.choisie, i)) {
      void this.tenter(this.choisie, i);
      return;
    }
    this.appui = { i, x, y, deja: this.choisie === i };
    this.choisie = this.choisie === i ? null : i;
  }
  private glisser(e: PointerEvent): void {
    if (!this.appui || !e.isPrimary || this.occupe || this.gele) return;
    const { x, y } = this.position(e);
    const [dx, dy] = [x - this.appui.x, y - this.appui.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < this.d.cote * 0.38) return;
    const { i } = this.appui;
    this.appui = null;
    const vers =
      Math.abs(dx) > Math.abs(dy)
        ? this.voisine(i, 0, Math.sign(dx))
        : this.voisine(i, Math.sign(dy), 0);
    if (vers !== null) void this.tenter(i, vers);
  }
  private voisine(i: number, dl: number, dc: number): number | null {
    const [l, c] = [ligne(i) + dl, colonne(i) + dc];
    return l >= 0 && l < LIGNES && c >= 0 && c < COLONNES ? l * COLONNES + c : null;
  }
  private touche(e: KeyboardEvent): void {
    if (this.gele || this.occupe || !this.partie) return;
    const sens = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[
      e.key
    ];
    if (!sens && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.dernierGeste = this.temps;
    if (this.curseur === null) {
      this.curseur = 24;
      return;
    }
    if (!sens) {
      this.choisie = this.choisie === null ? this.curseur : null;
      return;
    }
    const vers = this.voisine(this.curseur, sens[0]!, sens[1]!);
    if (vers === null) return;
    if (this.choisie !== null) void this.tenter(this.choisie, vers);
    this.curseur = vers;
  }

  /** Joue un coup, puis ses étapes une par une. */
  async tenter(a: number, b: number): Promise<void> {
    const avant = this.partie;
    if (!avant || this.occupe || avant.fin) return;
    this.occupe = true;
    this.choisie = null;
    this.appui = null;
    if (!permis(avant.grille, a, b)) {
      await this.refuser(a, b);
      this.occupe = false;
      return;
    }
    const { partie, etapes } = jouer(avant, a, b)!;
    this.coups.push([a, b]);
    const manquait = this.manque;
    if (partie.fin) this.ecoute.conclu(partie);
    let suite = 0;
    for (const e of etapes) {
      if (e.genre === 'eclat' || e.genre === 'pouvoir') suite++;
      await this.montrer(e, suite);
      if (this.partie !== avant) return;
      this.compter({ ...e, coups: partie.coups });
    }
    this.partie = partie;
    this.sens = partie.sens;
    this.compter(partie);
    if (partie.fin) {
      if (partie.fin === 'gagne') await this.feter(partie.coups);
      if (this.partie !== partie) return;
      this.ecoute.fini(partie);
      return;
    }
    if (this.manque && !manquait) {
      this.dire(CRIS.reste(this.reste), 0.8, 1600);
      this.sons.special();
    }
    this.occupe = false;
    this.dernierGeste = this.temps;
  }
  private async refuser(a: number, b: number): Promise<void> {
    const [va, vb] = [a, b].map((i) => this.vueDe(this.partie?.grille[i] ?? null));
    this.sons.refus();
    const [dl, dc] = [ligne(b) - ligne(a), colonne(b) - colonne(a)];
    const [la, ca] = [ligne(a), colonne(a)];
    // Un pot, un grain ou une pièce prise ne bouge pas du tout : seule l'autre se cogne.
    const mobile = (v: Vue | undefined) =>
      v && v.piece.objet !== 'pot' && v.piece.objet !== 'grain' && !v.piece.prise;
    await this.animer(230, (t) => {
      const e = Math.sin(t * Math.PI) * 0.32;
      if (mobile(va)) [va!.l, va!.c] = [la + dl * e, ca + dc * e];
      if (mobile(vb)) [vb!.l, vb!.c] = [la + dl * (1 - e), ca + dc * (1 - e)];
    });
  }
  private vueDe(p: Piece | null): Vue | undefined {
    return p ? this.vues.get(p.id) : undefined;
  }

  // --- Étapes -----------------------------------------------------------------------------------

  private async montrer(e: Etape, suite: number): Promise<void> {
    if (e.genre === 'pouvoir') await this.sauter(e);
    if (e.genre === 'eclat' || e.genre === 'pouvoir') return this.eclater(e, suite);
    if (e.genre === 'liane') return this.pousser(e);
    this.convives = e.convives;
    const bouge: { v: Vue; l: number; c: number; l0: number; c0: number }[] = [];
    const neuves = new Array<number>(COLONNES).fill(0);
    for (const p of e.grille)
      if (p && !this.vues.has(p.id)) neuves[colonne(e.grille.indexOf(p))]!++;
    e.grille.forEach((piece, i) => {
      if (!piece) return;
      const [l, c] = [ligne(i), colonne(i)];
      let v = this.vues.get(piece.id);
      if (!v) {
        // Les nouvelles arrivent d'au-delà du cageot, dans l'ordre.
        v = { piece, l: l - (neuves[c]! + 0.6) * (e.sens === 'bas' ? 1 : -1), c, taille: 1 };
        this.vues.set(piece.id, v);
      }
      v.piece = piece;
      if (v.l !== l || v.c !== c) bouge.push({ v, l, c, l0: v.l, c0: v.c });
    });
    if (e.genre === 'echange') this.sons.echange();
    const duree = DUREE[e.genre as 'echange' | 'chute' | 'melange'];
    const courbe = e.genre === 'chute' ? rebond : doux;
    const plusLoin = Math.max(1, ...bouge.map((b) => Math.abs(b.l - b.l0)));
    await this.animer(duree + (e.genre === 'chute' ? plusLoin * 22 : 0), (t) => {
      for (const b of bouge) {
        // Ce qui tombe de moins haut arrive plus tôt.
        const vite =
          e.genre === 'chute' ? Math.sqrt(plusLoin / Math.max(1, Math.abs(b.l - b.l0))) : 1;
        const u = courbe(Math.min(1, t * vite));
        b.v.l = entre(b.l0, b.l, u);
        b.v.c = entre(b.c0, b.c, u);
      }
    });
    for (const b of bouge) [b.v.l, b.v.c] = [b.l, b.c];
    if (e.genre === 'chute' && bouge.length > 0) this.sons.chute();
  }

  /** Une liane gagne une case : la pièce sursaute, prise dedans. */
  private async pousser(e: Etape): Promise<void> {
    const piece = e.grille[e.centre!]!;
    const v = this.vues.get(piece.id)!;
    v.piece = piece;
    const { x, y } = centreCase(this.d, e.centre!);
    this.brins(x, y, '#6fb23f', 6);
    this.sons.refus();
    await this.animer(DUREE.eclat, (t) => (v.taille = 1 + 0.2 * Math.sin(t * Math.PI)));
    v.taille = 1;
  }

  private async eclater(e: Etape, suite: number): Promise<void> {
    this.sons.pop(suite - 1);
    this.feuilles.forEach((avant, i) => {
      if (!avant || e.feuilles[i]) return;
      const { x, y } = centreCase(this.d, i);
      this.brins(x, y, i % 2 ? '#e58a2b' : '#f0b53a', 6);
    });
    this.feuilles = e.feuilles;
    for (const f of e.effets) {
      const { x, y } = centreCase(this.d, f.i);
      if (f.genre === 'botte') this.roules.push({ i: f.i, sens: f.sens, debut: this.temps });
      if (f.genre === 'mais') {
        this.gerbe(x, y, 12 * f.rayon, this.d.cote * (3 + f.rayon * 2));
        this.trembler(0.5);
      }
      if (f.genre === 'arc') {
        const teintes = Object.values(COULEURS);
        f.cases.forEach((i, k) => {
          const c = centreCase(this.d, i);
          this.brins(c.x, c.y, teintes[k % teintes.length]!, 4);
        });
        this.trembler(0.4);
      }
    }
    if (e.effets.length > 0) this.sons.special();
    const parties: Vue[] = [];
    e.manges.forEach((m, k) => {
      const v = this.vues.get(m.id);
      if (!v) return;
      const { x, y } = centreCase(this.d, m.i);
      this.vues.delete(m.id);
      const p = v.piece;
      if (m.pour !== null && this.vols.length < 40)
        this.vols.push({
          image: imageDe(p),
          de: { x, y },
          convive: m.pour,
          debut: this.temps + (k % 6) * 35,
        });
      else parties.push(v);
      const couleur = p.objet ? BRINS_OBJETS[p.objet] : p.aliment ? BRINS[p.aliment] : '#fff4cf';
      this.brins(x, y, couleur, 5);
      if (p.objet === 'pasteque' || p.objet === 'etoile') {
        this.gerbe(x, y, 8, this.d.cote * 4);
        this.sons.special();
      }
    });
    // Les spéciales qui naissent, et ce qui se libère.
    const naissent: Vue[] = [];
    e.grille.forEach((piece, i) => {
      if (!piece) return;
      const v = this.vues.get(piece.id);
      if (!v) {
        const neuve = { piece, l: ligne(i), c: colonne(i), taille: 0 };
        this.vues.set(piece.id, neuve);
        naissent.push(neuve);
      } else if (v.piece.prise && !piece.prise) {
        const { x, y } = centreCase(this.d, i);
        this.brins(x, y, v.piece.prise === 'glace' ? '#bfe3f5' : '#6fb23f', 8);
      }
      this.vues.get(piece.id)!.piece = piece;
    });
    if (naissent.length > 0) this.sons.special();
    if (suite >= 3 && e.genre === 'eclat') this.dire(suite >= 6 ? CRIS.festin : CRIS.miam, 0.5);
    const cle = -1 - this.temps;
    parties.forEach((v, k) => this.vues.set(cle - k * 1e-3, v));
    await this.animer(DUREE.eclat, (t) => {
      for (const v of parties) v.taille = t < 0.35 ? 1 + t * 0.6 : 1.21 * (1 - (t - 0.35) / 0.65);
      for (const v of naissent) v.taille = ressort(t);
    });
    parties.forEach((_, k) => this.vues.delete(cle - k * 1e-3));
    naissent.forEach((v) => (v.taille = 1));
    this.convives = e.convives;
    // Le dernier grand pop peut aussi finir la mission : les cœurs tout de suite.
    this.reste = aFaire(this.partie!.niveau.mission, e);
    if (e.genre === 'pouvoir') await this.rentrer(e.convive!);
  }

  /** Le convive au ventre plein saute du banc au milieu du plateau. */
  private async sauter(e: Etape): Promise<void> {
    const k = e.convive!;
    const qui = this.convives[k]!.qui;
    await this.attendre(180);
    this.jauges[k] = 1;
    const de = centreConvive(this.d, k, this.convives.length);
    const surPlace = qui === 'poupi';
    const vers = surPlace ? de : centreCase(this.d, e.centre!);
    const taille = this.d.cochon;
    this.sons.saut();
    this.saut = { convive: k, x: de.x, y: de.y - taille / 2, taille };
    await this.animer(DUREE.saut, (t) => {
      const u = doux(t);
      Object.assign(this.saut!, {
        x: entre(de.x, vers.x, u),
        y:
          entre(de.y - taille / 2, surPlace ? de.y - taille / 2 : vers.y, u) -
          Math.sin(t * Math.PI) * taille * 0.9,
        taille: taille * (1 + 0.35 * Math.sin((t * Math.PI) / (surPlace ? 1 : 1.6))),
      });
    });
    this.sons.grandPop();
    this.trembler(1);
    const { x, y } = this.saut;
    this.gerbe(x, y, this.calme ? 10 : 30, this.d.cote * 7);
    this.dire(qui === 'poupi' ? CRIS.poupi : CRIS.pop, 1);
  }
  private async rentrer(k: number): Promise<void> {
    if (!this.saut) return;
    await this.attendre(140);
    const { x, y, taille } = this.saut;
    const vers = centreConvive(this.d, k, this.convives.length);
    await this.animer(DUREE.retour, (t) => {
      const u = doux(t);
      Object.assign(this.saut!, {
        x: entre(x, vers.x, u),
        y: entre(y, vers.y - this.d.cochon / 2, u) - Math.sin(t * Math.PI) * this.d.cochon * 0.5,
        taille: entre(taille, this.d.cochon, u),
      });
    });
    this.saut = null;
    this.jauges[k] = this.convives[k]!.tours === 0 ? 1 : 0;
  }
  /** Fin du niveau : chaque coup restant éclate en popcorn. */
  private async feter(coups: number): Promise<void> {
    this.sons.gagne();
    this.joies = this.joies.map(() => this.temps + 1e6);
    const n = Math.min(this.calme ? 3 : 10, Math.max(4, coups));
    for (let k = 0; k < n; k++) {
      const b = this.d.cageot;
      const x = b.x + b.l * (0.15 + 0.7 * ((k * 0.618) % 1));
      this.gerbe(x, b.y + b.h * (0.25 + 0.5 * ((k * 0.37) % 1)), 9, this.d.cote * 6);
      this.sons.pop(k);
      await this.attendre(95);
    }
    await this.attendre(500);
  }

  // --- Effets -----------------------------------------------------------------------------------

  private trembler(force: number): void {
    if (!this.calme) this.secousse = Math.max(this.secousse, force);
  }
  private dire(texte: string, force: number, duree = 950): void {
    const b = this.d.cageot;
    const taille = Math.min(b.l * (0.13 + 0.1 * force), (b.l * 1.5) / texte.length);
    this.mots = [{ texte, x: b.x + b.l / 2, y: b.y + b.h * 0.2, taille, debut: this.temps, duree }];
  }
  /** Des popcorns qui sautent de tous les côtés. */
  private gerbe(x: number, y: number, nombre: number, vitesse: number): void {
    for (let k = 0; k < nombre && this.grains.length < 220; k++) {
      const a = (k / nombre) * TAU + Math.random() * 0.4;
      const v = vitesse * (0.5 + Math.random() * 0.6);
      this.grains.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - vitesse * 0.45,
        vie: 0,
        duree: 700 + Math.random() * 350,
        taille: this.d.cote * (0.38 + Math.random() * 0.34),
        angle: Math.random() * TAU,
        quoi: { image: 'popcorn-grain' },
      });
    }
  }
  private brins(x: number, y: number, couleur: string, nombre: number): void {
    const n = this.calme ? 2 : nombre;
    for (let k = 0; k < n && this.grains.length < 220; k++) {
      const a = Math.random() * TAU;
      const v = this.d.cote * (1.5 + Math.random() * 2.5);
      this.grains.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - this.d.cote * 2,
        vie: 0,
        duree: 420 + Math.random() * 200,
        taille: this.d.cote * (0.09 + Math.random() * 0.09),
        angle: a,
        quoi: { couleur },
      });
    }
  }

  // --- Dessin -----------------------------------------------------------------------------------

  private ajuster(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (l === 0 || h === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.toile.width = Math.round(l * dpr);
    this.toile.height = Math.round(h * dpr);
    const style = getComputedStyle(this.toile);
    const [haut = 0, bas = 0, contre = 0] = ['--haut', '--bas', '--contre'].map(
      (v) => parseFloat(style.getPropertyValue(v)) || 0,
    );
    this.d = disposer(l, h, haut + contre, bas);
    if (this.partie) this.preparerFond(dpr);
    this.dessiner();
  }

  private poser(nom: NomImage, x: number, y: number, taille: number, angle = 0): void {
    const img = this.images.get(nom)!;
    const { p } = this;
    if (taille <= 0) return;
    if (angle === 0) {
      p.drawImage(img, x - taille / 2, y - taille / 2, taille, taille);
      return;
    }
    p.save();
    p.translate(x, y);
    p.rotate(angle);
    p.drawImage(img, -taille / 2, -taille / 2, taille, taille);
    p.restore();
  }
  private ombre(x: number, y: number, l: number, force = 0.16): void {
    this.p.fillStyle = `rgba(74, 59, 44, ${force})`;
    this.p.beginPath();
    this.p.ellipse(x, y, l / 2, l * 0.13, 0, 0, TAU);
    this.p.fill();
  }
  private pilule(b: Boite, r = b.h / 2): void {
    this.p.beginPath();
    this.p.roundRect(b.x, b.y, b.l, b.h, Math.max(0, r));
  }

  private dessiner(): void {
    if (!this.partie) return;
    const { p, d } = this;
    const dpr = this.toile.width / d.largeur;
    p.setTransform(dpr, 0, 0, dpr, 0, 0);
    p.clearRect(0, 0, d.largeur, d.hauteur);
    const s = this.secousse ** 2 * d.cote * 0.12;
    if (s > 0) p.translate(Math.sin(this.temps * 0.09) * s, Math.cos(this.temps * 0.11) * s);
    this.dessinerPlateau();
    this.dessinerConvives();
    this.dessinerEffets();
  }

  /**
   * Le cageot vide et ses cases ne changent pas pendant un niveau : dessinés une fois (l'ombre
   * floue coûte cher), puis recopiés à chaque image.
   */
  private preparerFond(dpr: number): void {
    const { d } = this;
    this.fond.width = this.toile.width;
    this.fond.height = this.toile.height;
    const p = this.fond.getContext('2d')!;
    p.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { cote } = d;
    p.save();
    p.shadowColor = 'rgba(74, 59, 44, 0.3)';
    p.shadowBlur = 18 * (p.getTransform().a || 1);
    p.shadowOffsetY = 8 * (p.getTransform().a || 1);
    this.dessinerCageot(p);
    p.restore();

    const niveau = this.partie!.niveau;
    niveau.trous.forEach((trou, i) => {
      const { x, y } = centreCase(d, i);
      const c = { x: x - cote / 2 + 1, y: y - cote / 2 + 1, l: cote - 2, h: cote - 2 };
      p.beginPath();
      p.roundRect(c.x, c.y, c.l, c.h, cote * 0.2);
      if (trou) {
        p.fillStyle = '#c99a63';
        p.fill();
        p.strokeStyle = 'rgba(110, 72, 36, 0.35)';
        p.lineWidth = 1.5;
        for (const k of [0.33, 0.66]) {
          p.beginPath();
          p.moveTo(c.x + 4, c.y + c.h * k);
          p.lineTo(c.x + c.l - 4, c.y + c.h * k);
          p.stroke();
        }
      } else {
        p.fillStyle =
          (ligne(i) + colonne(i)) % 2 ? 'rgba(150, 108, 66, 0.13)' : 'rgba(255, 255, 255, 0.22)';
        p.fill();
      }
    });
  }

  /** Coins à leur taille, bords et toile étirés : les planches gardent la même épaisseur partout. */
  private dessinerCageot(p: CanvasRenderingContext2D): void {
    const image = this.images.get('cageot')!;
    const { cageot: b, bois } = this.d;
    const f = bois / CAGEOT_IMAGE.bois;
    const { bord, coin } = CAGEOT_IMAGE;
    const pose = document.createElement('canvas');
    const dpr = p.getTransform().a;
    pose.width = Math.round(b.l * dpr);
    pose.height = Math.round(b.h * dpr);
    const q = pose.getContext('2d')!;
    const c = coin * f * dpr;
    const bandes = (source: number, but: number) =>
      [
        [bord, coin, 0, c],
        [bord + coin, source - 2 * (bord + coin), c, but - 2 * c],
        [source - bord - coin, coin, but - c, c],
      ] as const;
    for (const [sy, sh, dy, dh] of bandes(image.height, pose.height)) {
      for (const [sx, sl, dx, dl] of bandes(image.width, pose.width)) {
        q.drawImage(image, sx, sy, sl, sh, ...pixels(dx, dy, dl, dh));
      }
    }
    p.drawImage(pose, b.x, b.y, b.l, b.h);
  }

  private dessinerPlateau(): void {
    const { p, d } = this;
    const { cageot: b, cote } = d;
    p.drawImage(this.fond, 0, 0, d.largeur, d.hauteur);
    // Un peu effacées : l'aliment posé dessus se lit d'abord.
    p.globalAlpha = 0.72;
    this.feuilles.forEach((oui, i) => {
      if (!oui) return;
      const { x, y } = centreCase(d, i);
      p.drawImage(this.images.get('tas')!, x - cote / 2, y - cote / 2, cote, cote);
    });
    p.globalAlpha = 1;
    if (this.partie!.niveau.mission === 'etoiles') this.dessinerSens();
    for (const [i, couleur] of [
      [this.curseur, '#2f6fd6'],
      [this.choisie, '#ffffff'],
    ] as const) {
      if (i === null) continue;
      const { x, y } = centreCase(d, i);
      this.pilule(
        { x: x - cote / 2 + 2, y: y - cote / 2 + 2, l: cote - 4, h: cote - 4 },
        cote * 0.22,
      );
      p.strokeStyle = couleur;
      p.lineWidth = 4;
      p.stroke();
    }

    if (this.manque) this.montrerCibles();

    // Les pièces : celles qui arrivent restent cachées par le bord du cageot.
    p.save();
    p.beginPath();
    p.rect(b.x, d.y0 - cote * 0.12, b.l, cote * (LIGNES + 0.24));
    p.clip();
    const onde = Math.sin(this.temps * 0.009);
    const choisie = this.choisie === null ? null : this.partie!.grille[this.choisie]?.id;
    const indices = this.indice?.map((i) => this.partie!.grille[i]?.id) ?? [];
    for (const v of this.vues.values()) {
      const x = d.x0 + (v.c + 0.5) * cote;
      const y = d.y0 + (v.l + 0.5) * cote;
      let taille = cote * 0.88 * v.taille;
      let angle = 0;
      if (v.piece.id === choisie) taille *= 1.1 + 0.03 * onde;
      if (indices.includes(v.piece.id)) angle = 0.16 * onde;
      if (v.taille > 0.4) this.ombre(x, y + cote * 0.36, cote * 0.56 * v.taille);
      this.dessinerPiece(v.piece, x, y, taille, angle);
    }
    p.restore();
  }

  /** Un halo doré sous ce qui manque ; sous une pastèque, des flèches vers la sortie. */
  private montrerCibles(): void {
    const { p, d } = this;
    const { cote } = d;
    const mission = this.partie!.niveau.mission!;
    const bat = this.calme ? 0.5 : 0.5 + 0.5 * Math.sin(this.temps * 0.006);
    const halo = (l: number, c: number): void => {
      const t = cote * (0.94 + 0.08 * bat);
      const [x, y] = [d.x0 + (c + 0.5) * cote, d.y0 + (l + 0.5) * cote];
      this.pilule({ x: x - t / 2, y: y - t / 2, l: t, h: t }, t * 0.26);
      p.fillStyle = `rgba(255, 205, 60, ${0.45 + 0.3 * bat})`;
      p.fill();
      p.strokeStyle = '#f0a01e';
      p.lineWidth = cote * 0.07;
      p.stroke();
    };
    if (mission === 'feuilles')
      this.feuilles.forEach((oui, i) => {
        if (oui) halo(ligne(i), colonne(i));
      });
    for (const v of this.vues.values()) {
      if (!aViser(mission, v.piece)) continue;
      halo(v.l, v.c);
      if (mission === 'pasteques') this.flecheVersLeBas(v.l, v.c);
    }
  }
  /** De la pastèque jusqu'à la dernière case de sa colonne : le chemin à vider, au fond des cases. */
  private flecheVersLeBas(l: number, c: number): void {
    const { p, d } = this;
    const { cote } = d;
    const x = d.x0 + (c + 0.5) * cote;
    const { trous } = this.partie!.niveau;
    let fin = LIGNES;
    while (fin > 0 && trous[(fin - 1) * COLONNES + Math.round(c)]) fin--;
    const [haut, bas] = [d.y0 + (l + 1) * cote, d.y0 + fin * cote];
    if (bas - haut < 1) return;
    p.save();
    p.beginPath();
    p.rect(x - cote / 2, haut, cote, bas - haut);
    p.clip();
    p.fillStyle = 'rgba(255, 205, 60, 0.32)';
    p.fillRect(x - cote / 2 + 1, haut, cote - 2, bas - haut);
    p.lineJoin = 'round';
    p.lineWidth = cote * 0.13;
    p.strokeStyle = 'rgba(240, 160, 30, 0.75)';
    const pas = cote;
    const glisse = this.calme ? 0 : (this.temps * 0.03) % pas;
    for (let y = haut - pas + glisse; y < bas + pas; y += pas) {
      p.beginPath();
      p.moveTo(x - cote * 0.44, y - cote * 0.14);
      p.lineTo(x, y + cote * 0.14);
      p.lineTo(x + cote * 0.44, y - cote * 0.14);
      p.stroke();
    }
    p.restore();
  }

  private dessinerPiece(piece: Piece, x: number, y: number, taille: number, angle: number): void {
    const { p } = this;
    const { special } = piece;
    if (special === 'botte-h' || special === 'botte-v') {
      // La botte porte son aliment, et deux flèches disent où elle va rouler.
      this.poser('botte', x, y, taille * 1.06, angle + (special === 'botte-v' ? Math.PI / 2 : 0));
      this.poser(piece.aliment!, x, y, taille * 0.52, angle);
      p.fillStyle = '#ffffff';
      p.strokeStyle = ENCRE;
      p.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        p.save();
        p.translate(x, y);
        p.rotate((special === 'botte-v' ? Math.PI / 2 : 0) + (s < 0 ? Math.PI : 0));
        p.beginPath();
        p.moveTo(taille * 0.5, 0);
        p.lineTo(taille * 0.36, -taille * 0.12);
        p.lineTo(taille * 0.36, taille * 0.12);
        p.closePath();
        p.fill();
        p.stroke();
        p.restore();
      }
    } else if (special === 'mais') {
      this.poser('mais', x, y, taille * 1.04, angle);
      this.poser(piece.aliment!, x, y + taille * 0.08, taille * 0.5, angle);
    } else if (piece.objet === 'grain') this.dessinerGrain(piece, x, y, taille, angle);
    else this.poser(imageDe(piece), x, y, special === 'arc' ? taille * 1.05 : taille, angle);
    if (piece.prise === 'liane') this.poser('liane', x, y, taille * 1.12, 0);
    if (piece.prise === 'glace') {
      const c = taille * 0.96;
      this.pilule({ x: x - c / 2, y: y - c / 2, l: c, h: c }, c * 0.24);
      p.fillStyle = 'rgba(176, 222, 245, 0.42)';
      p.fill();
      p.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      p.lineWidth = 3;
      p.stroke();
      p.beginPath();
      p.moveTo(x - c * 0.32, y - c * 0.12);
      p.lineTo(x - c * 0.12, y - c * 0.32);
      p.moveTo(x - c * 0.3, y + c * 0.1);
      p.lineTo(x + c * 0.1, y - c * 0.3);
      p.stroke();
    }
  }

  /** Un grain de maïs : plus il chauffe, plus il gonfle et tremble ; trois points le comptent. */
  private dessinerGrain(piece: Piece, x: number, y: number, taille: number, angle: number): void {
    const { p } = this;
    const { chaleur } = piece;
    const tremble = this.calme ? 0 : Math.sin(this.temps * 0.03 + piece.id) * 0.05 * chaleur;
    this.poser(
      'grain-ferme',
      x,
      y - taille * 0.06,
      taille * (0.78 + 0.08 * chaleur),
      angle + tremble,
    );
    // Trop petit : il arrive ou s'en va.
    if (taille < this.d.cote * 0.4) return;
    for (let k = 0; k < CHALEUR; k++) {
      p.beginPath();
      p.arc(x + (k - (CHALEUR - 1) / 2) * taille * 0.26, y + taille * 0.42, taille * 0.09, 0, TAU);
      p.fillStyle = k < chaleur ? '#f0641e' : '#fff';
      p.fill();
      p.strokeStyle = ENCRE;
      p.lineWidth = 1.5;
      p.stroke();
    }
  }

  /** L'espace : de grands chevrons glissent sur la toile, du côté où ça va tomber. */
  private dessinerSens(): void {
    const { p, d } = this;
    const { cote } = d;
    const s = this.sens === 'bas' ? 1 : -1;
    const [h, pas] = [cote * LIGNES, cote * 2];
    const glisse = this.calme ? 0 : ((this.temps * 0.00035) % 1) * pas;
    p.save();
    p.beginPath();
    p.rect(d.x0, d.y0, cote * COLONNES, h);
    p.clip();
    p.lineWidth = cote * 0.5;
    p.lineJoin = 'round';
    p.strokeStyle = 'rgba(122, 88, 200, 0.2)';
    const centre = d.x0 + (cote * COLONNES) / 2;
    for (let k = -1; k <= LIGNES / 2; k++) {
      const y = d.y0 + h / 2 + s * (k * pas + glisse - h / 2);
      p.beginPath();
      p.moveTo(centre - cote * 3.2, y - s * cote * 0.9);
      p.lineTo(centre, y + s * cote * 0.4);
      p.lineTo(centre + cote * 3.2, y - s * cote * 0.9);
      p.stroke();
    }
    p.restore();
  }

  private dessinerConvives(): void {
    const { p, d } = this;
    const { banc } = d;
    if (banc) {
      this.ombre(banc.x + banc.l / 2, banc.y + banc.h * 0.97, banc.l * 0.8, 0.12);
      p.drawImage(this.images.get('banc')!, banc.x, banc.y, banc.l, banc.h);
    }
    const n = this.convives.length;
    this.convives.forEach((c, k) => {
      const { x, y } = centreConvive(d, k, n);
      const t = d.cochon;
      const joie = this.temps - this.joies[k]!;
      const content = joie < 260 || c.tours === 0;
      if (this.saut?.convive !== k) {
        const souffle = this.calme ? 0 : Math.sin(this.temps * 0.0028 + k * 2) * 0.012;
        const saut = joie >= 0 && joie < 260 ? Math.sin((joie / 260) * Math.PI) * t * 0.09 : 0;
        this.ombre(x, y - t * 0.02, t * 0.8, 0.2);
        const img = this.images.get(content ? `${c.qui}-saute` : c.qui)!;
        const h = t * (1 + souffle);
        p.drawImage(img, x - t / 2, y - h - saut + t * 0.06, t, h);
      }
      this.dessinerEnvie(c, k, x, y);
    });
  }

  private dessinerEnvie(c: Convive, k: number, x: number, y: number): void {
    const { p, d } = this;
    // La bulle : ce qu'il veut, puis un cœur quand il a bien mangé. Le cœur dirait « fini » : tant
    // que la mission ne l'est pas, tous montrent ce qu'il reste à faire.
    const { r } = d.bulle;
    const [bx, by] = [x + d.bulle.dx, y + d.bulle.dy];
    p.fillStyle = 'rgba(255, 255, 255, 0.97)';
    p.beginPath();
    p.arc(bx, by, r, 0, TAU);
    p.fill();
    // La pointe montre le cochon : en dessous, ou à côté.
    p.save();
    p.translate(bx, by);
    if (d.bulle.dx > 0) p.rotate(Math.PI / 2.6);
    p.beginPath();
    p.moveTo(-r * 0.3, r * 0.88);
    p.lineTo(0, r * 1.3);
    p.lineTo(r * 0.3, r * 0.88);
    p.fill();
    p.restore();
    // Le tour de la bulle se remplit à mesure qu'il mange.
    const plein = this.jauges[k]!;
    p.lineCap = 'round';
    p.lineWidth = r * 0.2;
    p.strokeStyle = '#f1e6d3';
    p.beginPath();
    p.arc(bx, by, r * 0.86, 0, TAU);
    p.stroke();
    if (plein > 0.01) {
      p.strokeStyle = c.tours === 0 ? '#d6487a' : TOURS[c.envie];
      p.beginPath();
      p.arc(bx, by, r * 0.86, -TAU / 4, -TAU / 4 + TAU * plein);
      p.stroke();
    }
    if (c.tours > 0) this.poser(c.envie, bx, by, r * 1.3);
    else if (this.manque) {
      const bat = this.calme ? 0 : Math.sin(this.temps * 0.006) * 0.08;
      this.poser(MISSIONS_TEXTES[this.partie!.niveau.mission!].image, bx, by, r * (1.25 + bat));
    } else this.coeur(bx, by, r * 0.9);
    // Combien de fois il a encore faim.
    if (c.tours > 1) {
      const [px, py, pr] = [bx + r * 0.68, by - r * 0.76, r * 0.44];
      p.fillStyle = '#c25810';
      p.beginPath();
      p.arc(px, py, pr, 0, TAU);
      p.fill();
      p.strokeStyle = '#fff';
      p.lineWidth = 2;
      p.stroke();
      p.fillStyle = '#fff';
      p.font = `900 ${pr * 1.25}px 'Nunito Variable', sans-serif`;
      p.textAlign = 'center';
      p.textBaseline = 'middle';
      p.fillText(`×${c.tours}`, px, py + pr * 0.06);
    }
  }
  private coeur(x: number, y: number, t: number): void {
    const { p } = this;
    p.fillStyle = '#e2628a';
    p.beginPath();
    p.moveTo(x, y + t * 0.48);
    p.bezierCurveTo(x - t * 0.9, y - t * 0.1, x - t * 0.4, y - t * 0.75, x, y - t * 0.22);
    p.bezierCurveTo(x + t * 0.4, y - t * 0.75, x + t * 0.9, y - t * 0.1, x, y + t * 0.48);
    p.fill();
  }

  private dessinerEffets(): void {
    const { p, d } = this;
    for (const r of this.roules) {
      const t = (this.temps - r.debut) / 380;
      const c = centreCase(d, r.i);
      const loin = d.cote * 7 * t;
      for (const s of [-1, 1]) {
        const [x, y] = r.sens === 'h' ? [c.x + s * loin, c.y] : [c.x, c.y + s * loin];
        if (x < d.cageot.x || x > d.cageot.x + d.cageot.l) continue;
        if (y < d.cageot.y || y > d.cageot.y + d.cageot.h) continue;
        this.poser('botte', x, y, d.cote * 1.05, s * t * 9);
      }
    }
    for (const v of this.vols) {
      const t = (this.temps - v.debut) / DUREE.vol;
      const vers = centreConvive(d, v.convive, this.convives.length);
      const u = Math.max(0, t) ** 1.6;
      const x = entre(v.de.x, vers.x, u);
      const y = entre(v.de.y, vers.y - d.cochon * 0.35, u) - Math.sin(u * Math.PI) * d.cote * 0.7;
      this.poser(v.image, x, y, d.cote * entre(0.95, 0.4, u), u * 2);
    }
    for (const g of this.grains) {
      p.globalAlpha = Math.min(1, (g.duree - g.vie) / 180);
      if ('image' in g.quoi) this.poser(g.quoi.image, g.x, g.y, g.taille, g.angle || 0.01);
      else {
        p.fillStyle = g.quoi.couleur;
        p.beginPath();
        p.arc(g.x, g.y, g.taille, 0, TAU);
        p.fill();
      }
    }
    p.globalAlpha = 1;
    // Le héros du grand pop passe devant son popcorn.
    if (this.saut) {
      const { x, y, taille, convive } = this.saut;
      const img = this.images.get(`${this.convives[convive]!.qui}-saute`)!;
      p.drawImage(img, x - taille / 2, y - taille / 2, taille, taille);
    }
    for (const m of this.mots) {
      const t = (this.temps - m.debut) / m.duree;
      p.save();
      p.globalAlpha = Math.min(1, (1 - t) * 5);
      p.translate(m.x, m.y);
      const e = this.calme ? 1 : ressort(Math.min(1, t * 4));
      p.scale(e, e);
      p.rotate(-0.05);
      p.font = `1000 ${m.taille}px 'Nunito Variable', sans-serif`;
      p.textAlign = 'center';
      p.textBaseline = 'middle';
      p.lineJoin = 'round';
      p.strokeStyle = '#7a4a26';
      p.lineWidth = m.taille * 0.24;
      p.strokeText(m.texte, 0, 0);
      p.fillStyle = '#fff6e2';
      p.fillText(m.texte, 0, 0);
      p.restore();
    }
  }
}
