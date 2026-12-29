import type { Images, NomImage } from '../images';
import { cestLaFete, decorerToits, enFete, ilNeige, neiger } from './fete';
import {
  ANGLE_MAX,
  ANGLE_MIN,
  AXE,
  BLOC,
  COLONNE_CHAUDE,
  EAU,
  FORCE_MIN,
  Hasard,
  HAUTEUR,
  LARG,
  LARGEUR,
  MARGE,
  OBUS,
  PAS,
  PLUIE,
  PV,
  SOL,
  avancer,
  canonActif,
  audessus,
  bordDe,
  canonsDe,
  choisirPlace,
  courseDe,
  creerDuel,
  creerPartie,
  debutDeCourbe,
  dome,
  enFalaise,
  erreurDesRenards,
  guider,
  hauteurDe,
  jouerTir,
  murDe,
  piedDe,
  reprendreTour,
  milieuDe,
  places,
  porteOuverte,
  ROUES,
  rouler,
  sens,
  surRoues,
  tirer,
  viser,
  type Bloc,
  type Camp,
  type Heros,
  type Niveau,
  type Obus,
  type Partie,
  type Porte,
  type Sorte,
  type Style,
  type TirDuel,
  type Visee,
} from '../regles';
import type { Sons } from '../sons';
import {
  COULEURS,
  dessinerDome,
  dessinerDrapeau,
  dessinerVentilateur,
  habillerBloc,
  teinter,
} from './chateau';
import { FEU, GLACE, Grains } from './grains';
import { HABITS } from './mondes';
import { dessinerPorte } from './portes';
import { Camera, Ravage } from './ravage';
import { bordsDuChariot, dessinerChariot, dessinerFleches, dessinerPlanches } from './socles';
import { Terrain } from './terrain';
import { Tourne } from './tourner';

/** Jusqu'où tirer le doigt pour la pleine puissance, en pixels du jeu. */
const LONGUEUR_DOIGT = 92;
const ORANGE = ['#ffd9a0', '#ffb066', '#e88a4a', '#b9a09a'];
/** Les étincelles de chaque porte. */
const ECLATS = {
  2: ['#eaffea', '#8dffa0', '#35c45a'],
  5: ['#eaf6ff', '#8fd4ff', '#3a9cf0'],
  10: ['#fffbe0', '#ffe06a', '#ffb01f'],
};
const MORCEAUX: Record<Bloc['matiere'], readonly string[]> = {
  foin: ['#ffe07a', '#e3ac3b', '#b9822a'],
  bois: ['#c98a4b', '#8f5a2e', '#5b371b'],
  pierre: ['#b6b8c4', '#8a8d9c', '#5d6070'],
  metal: ['#dfe6ee', '#9aa6b4', '#66717f'],
  or: ['#ffe27a', '#f2b51c', '#a86a08'],
  cristal: ['#c9f6ff', '#4fc3f5', '#2369bd'],
  toit: ['#5fb4ff', '#8a58c4', '#3b3a80'],
  cloche: ['#fff0a0', '#ffc933', '#d8901c'],
};

export interface Retour {
  /** Quelque chose a changé : munitions, vent, tour. */
  etat(p: Partie, sorte: Sorte): void;
  dire(
    quoi:
      | 'atoi'
      | 'alui'
      | 'coince'
      | 'coinces'
      | 'coinceUn'
      | 'coincesUn'
      | 'gele'
      | 'geleMoi'
      | 'touche'
      | 'riposte'
      | 'riposteLui'
      | 'passera'
      | 'passeraLui'
      | 'bouclier'
      | 'bouclierEux',
  ): void;
  /** Un tir part : l'annonce s'efface. */
  tire(): void;
  /** Le tir du joueur, complet, à envoyer à son ami. */
  tirDuel(t: TirDuel): void;
  /** La vue a changé de taille. */
  cadre(): void;
  /** La cloche sonne : le résultat est connu, la fête commence. */
  sonne(p: Partie): void;
  fini(p: Partie): void;
}
interface Perso {
  camp: Camp;
  qui: string;
  /** Sa place au départ : le chariot l'emmène avec lui. */
  depart: number;
  x: number;
  y: number;
  joie: number;
}
interface Plante {
  img: HTMLImageElement;
  x: number;
  y: number;
}

/** Un duel vu par un des deux joueurs. */
export interface DuelVu {
  graine: number;
  camp: Camp;
  tirs: readonly TirDuel[];
  styles?: readonly [Style, Style] | undefined;
}

export class Scene {
  partie: Partie | null = null;
  /** Le camp du joueur. Au camp 1, tout se dessine en miroir : on se voit toujours à gauche. */
  moi: Camp = 0;
  /** Les tirs de l'ami, à regarder ; null hors d'un duel. */
  private arrives: TirDuel[] | null = null;
  /** Le tir de l'ami en cours, et le mien tant qu'il n'est pas envoyé. */
  private leSien: TirDuel | null = null;
  private leMien: TirDuel | null = null;
  /** En duel : l'ami est là, on se voit viser. */
  direct = false;
  /** Sa visée en ce moment, et celle qu'on dessine, qui la rejoint en douceur. */
  private viseLui: Visee | null = null;
  private viseVue: Visee | null = null;
  /** Le joueur a touché à sa visée depuis son dernier tir. */
  private vise = false;
  /** Soixantièmes de seconde depuis le dernier tir. */
  private pas = 0;
  private readonly img: Images;
  gele = false;
  calme = false;
  /** Joue tout seul (essais). */
  robot = false;
  sorte: Sorte = 'boulet';
  /** La visée du joueur, tant qu'il n'a pas tiré. */
  angle = 0.8;
  force = 0.7;
  private doigt: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private clavier = false;
  /** Le doigt qui pousse mon chariot, et où chaque chariot va. */
  private pousse: { id: number; x: number; avant: boolean; de: number; bouge: boolean } | null =
    null;
  private vers: [number, number] = [0, 0];
  private roulis = 0;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly grains = new Grains();
  private readonly ravage = new Ravage<Bloc>(this.grains);
  private readonly camera: Camera;
  /** La dernière explosion : les blocs s'envolent loin d'elle. */
  private foyer: { x: number; y: number } | null = null;
  /** Blocs cassés par ce tir, et secondes de ralenti qui restent. */
  private casses = 0;
  private ralenti = 0;
  private readonly obus: Record<Sorte | 'carotte', Tourne>;
  /** Les fêtes d'hiver : bonnets, neige et guirlandes. */
  private readonly fete = cestLaFete();
  /** De combien le vent a poussé la neige. */
  private derive = 0;
  /** Un tir vient de traverser cette porte : elle brille. */
  private eclat: { porte: Porte; reste: number } | null = null;
  private readonly tubes = new Map<string, Tourne>();
  private terrain: Terrain | null = null;
  private plantes: Plante[] = [];
  private persos: Perso[] = [];
  /** Le trajet du dernier tir de chacun de mes canons, et de celui d'avant. */
  private traces: { x: number; y: number }[][] = [];
  private tracesAvant: { x: number; y: number }[][] = [];
  /** Ma dernière visée, canon par canon. */
  private visees: { angle: number; force: number }[] = [];
  /** L'angle de chaque canon, tel qu'il a tiré. */
  private angles: [number[], number[]] = [[], []];
  private styles: [Style | null, Style | null] = [null, null];
  private h = new Hasard(1);
  /** Les renards réfléchissent, tournent leur canon, puis tirent. */
  private plan: { v: Visee; quand: number } | null = null;
  private angleRenard = 0.8;
  /** Les renards ont choisi où se mettre pour ce tir. */
  private place = false;
  private t = 0;
  private reste = 0;
  private dernier = 0;
  private secousse = 0;
  private eclair = 0;
  private recul: [number, number] = [0, 0];
  /** Un bouclier vient de prendre un coup : il brille. */
  private choc: [number, number] = [0, 0];
  private finDans = 0;
  /** Largeur, hauteur et coin de la vue, en pixels du jeu. */
  private vl = LARGEUR;
  private vh = HAUTEUR;
  private ox = 0;
  private oy = 0;

  constructor(
    private readonly toile: HTMLCanvasElement,
    images: Images,
    private readonly sons: Sons,
    private readonly retour: Retour,
  ) {
    this.ctx = toile.getContext('2d')!;
    this.camera = new Camera(toile);
    this.img = (nom) => images(enFete(nom, this.fete));
    const o = (s: Sorte, l: number): Tourne => {
      const i = this.img(`obus/${s}`);
      return new Tourne(i, l / i.width);
    };
    this.obus = {
      boulet: o('boulet', 13),
      mortier: o('mortier', 23),
      foreuse: o('foreuse', 25),
      grappe: o('grappe', 25),
      fusee: o('fusee', 27),
      rebond: o('rebond', 15),
      guide: o('guide', 25),
      carotte: o('foreuse', 21),
    };
    new ResizeObserver(() => this.mesurer()).observe(toile);
    toile.addEventListener('pointerdown', (e) => this.poser(e));
    toile.addEventListener('pointermove', (e) => this.glisser(e));
    toile.addEventListener('pointerup', (e) => this.lever(e));
    toile.addEventListener('pointercancel', () => (this.doigt = this.pousse = null));
    toile.addEventListener('keydown', (e) => this.touche(e));
    requestAnimationFrame((ms) => this.image(ms));
  }

  private mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    const r = l / h;
    // Tout le champ de bataille se voit toujours ; un écran plus large ou plus haut montre plus de décor.
    this.vl = Math.min(LARG, Math.max(LARGEUR, Math.ceil(HAUTEUR * r)));
    this.vh = Math.ceil(this.vl / r);
    this.ox = Math.round((LARGEUR - this.vl) / 2);
    const trop = this.vh - HAUTEUR;
    this.oy = Math.round(trop > 0 ? -trop * 0.68 : 0);
    this.toile.width = this.vl;
    this.toile.height = this.vh;
    this.ctx.imageSmoothingEnabled = false;
    this.retour.cadre();
    if (this.partie) this.dessiner();
  }
  /** Un point du champ de bataille, en pixels de la page, quand la caméra est au repos. */
  lieuEcran(x: number, y: number): { x: number; y: number } {
    const r = this.toile.parentElement!.getBoundingClientRect();
    return {
      x: r.left + ((x - this.ox) / this.vl) * r.width,
      y: r.top + ((y - this.oy) / this.vh) * r.height,
    };
  }

  /** `jauge` : la pluie de carottes déjà gagnée. `tour` : ce qui reste de la tour géante. */
  ouvrir(
    n: Niveau,
    equipe: Heros[],
    style: Style,
    jauge = 0,
    tour: readonly number[] | null = null,
  ): void {
    this.moi = 0;
    this.arrives = null;
    const p = creerPartie(n, [equipe, []], jauge);
    if (tour) reprendreTour(p, tour);
    this.preparer(p, [style, null]);
  }
  /**
   * Reprend un duel là où il en est. Les derniers tirs de l'ami se regardent d'abord : rend combien.
   */
  ouvrirDuel(d: DuelVu): number {
    const p = creerDuel(d.graine);
    // Qui a fait chaque tir : un canon coincé passe son tour, on ne peut pas juste compter.
    let vus = 0;
    const essai = creerDuel(d.graine);
    d.tirs.forEach((t, i) => {
      if (essai.tour === d.camp) vus = i + 1;
      jouerTir(essai, t);
    });
    for (const t of d.tirs.slice(0, vus)) jouerTir(p, t);
    this.moi = d.camp;
    this.arrives = d.tirs.slice(vus);
    this.preparer(p, d.styles ? [...d.styles] : [null, null]);
    return this.arrives.length;
  }
  /** L'ami vient de tirer. */
  recevoir(tirs: readonly TirDuel[]): void {
    this.arrives?.push(...tirs);
  }
  private preparer(p: Partie, styles: [Style | null, Style | null]): void {
    const n = p.niveau;
    this.styles = styles;
    this.partie = p;
    this.leSien = this.leMien = null;
    this.reste = 0;
    this.h = new Hasard(n.graine + Math.floor(Math.random() * 1e6));
    this.terrain = new Terrain(p.relief, n.monde, this.img(`mondes/matiere-${n.monde}`));
    this.grains.vider();
    this.ravage.vider();
    this.camera.remettre();
    this.foyer = null;
    this.ralenti = this.casses = 0;
    this.traces = [];
    this.tracesAvant = [];
    this.visees = [];
    this.angles = [[], []];
    this.choc = [0, 0];
    this.eclat = null;
    this.plan = null;
    this.place = false;
    this.sorte = 'boulet';
    this.angle = this.angleRenard = 0.8;
    this.force = 0.7;
    this.doigt = this.pousse = null;
    this.vers = [0, 0];
    this.direct = this.vise = false;
    this.viseLui = this.viseVue = null;
    this.finDans = 0;
    this.planter(p);
    const pl = places(n.bases[0]);
    const pr = places(n.bases[1]);
    // Debout, on tombe sur son toit au premier instant ; couché, on y est déjà.
    const debout = (camp: Camp, i: number): { depart: number; x: number; y: number } => {
      const { x, y } = piedDe(n, camp, i, hauteurDe(n.bases[camp], i));
      return { depart: x, x, y: enFalaise(n) ? y : 0 };
    };
    const poste = (camp: Camp, i: number, qui: string): Perso => ({
      camp,
      qui,
      ...debout(camp, i),
      joie: 0,
    });
    this.persos = [
      ...p.equipes[0].map((q, i) => poste(0, pl.amis[i % 2]!, q)),
      ...p.equipes[1].map((q, i) => poste(1, pr.amis[i % 2]!, q)),
      ...(n.duel ? [] : [...new Set(pr.amis)])
        .filter((i) => !pr.canons.includes(i))
        .map((i, k) => poste(1, i, n.chef && k === 0 ? 'chef' : 'renard')),
    ];
    this.retour.etat(p, this.sorte);
    this.mesurer();
  }
  fermer(): void {
    this.partie = null;
  }
  choisir(s: Sorte): void {
    const p = this.partie;
    if (!p || (s !== 'boulet' && !p.munitions[this.moi][s])) return;
    this.sorte = s;
    this.sons.clic();
    this.retour.etat(p, s);
  }

  /** La jauge est pleine, et c'est à moi : toutes les carottes d'un coup. */
  pleuvoir(): void {
    const p = this.partie;
    if (!p || this.gele || !this.aMoi(p) || p.jauges[this.moi] < PLUIE.pleine) return;
    this.doigt = null;
    this.clavier = false;
    const v: TirDuel = { sorte: 'boulet', angle: 0.8, force: 1, pluie: true };
    if (!tirer(p, this.moi, v)) return;
    this.pas = 0;
    this.vise = false;
    this.leMien = v;
    this.envoyer();
    this.retour.tire();
    this.retour.etat(p, this.sorte);
  }

  /** Des arbres et des fleurs, là où ils ne gênent ni les bases ni les tirs. */
  private planter(p: Partie): void {
    const h = new Hasard(p.niveau.graine + 5);
    const habit = HABITS[p.niveau.monde];
    const blanc = this.fete && ilNeige(p.niveau.monde);
    const grands = blanc ? ['fete/sapin', 'fete/sapin-blanc'] : habit.grands;
    const petits = blanc
      ? ['fete/cadeaux', 'fete/bonhomme', 'fete/sucre', ...habit.petits]
      : habit.petits;
    this.plantes = [];
    const mettre = (x: number, nom: string): void => {
      // La route reste libre pour les roues.
      const loin = Math.min(x, LARGEUR - x);
      if (surRoues(p.niveau) && loin > -20 && loin < ROUES.route) return;
      const img = this.img((nom.includes('/') ? nom : `decor/${nom}`) as NomImage);
      let y = p.relief.sommet(x - 2, 4, p.niveau.monde === 'grotte' ? 90 : 0);
      if (y > (p.niveau.monde === 'mer' ? EAU - 3 : HAUTEUR - 4)) return;
      // Sur une pente raide, il pousserait de travers.
      const pente = Math.abs(p.relief.sommet(x + 6, 3, y - 20) - p.relief.sommet(x - 9, 3, y - 20));
      if (pente > 9) return;
      // Rien ne pousse devant une porte.
      if (p.portes.some((q) => Math.abs(q.x - x) < 24 && y - img.height < q.y + q.haut / 2)) return;
      y += 2;
      this.plantes.push({ img, x, y });
    };
    for (const x of [-68, -38, -8, 129, 351, 488, 519, 548])
      mettre(x + h.tirer() * 10 - 5, h.parmi(grands));
    for (const x of [
      -54, -22, 8, 122, 143, 160, 178, 210, 240, 270, 300, 322, 338, 358, 470, 502, 534,
    ])
      if (h.tirer() < 0.8) mettre(x + h.tirer() * 12 - 6, h.parmi(petits));
  }

  // --- Le doigt et le clavier --------------------------------------------------------------------

  /** `cadre` : la toile suit la caméra, son parent ne bouge jamais. */
  private lieu(e: PointerEvent, cadre: Element = this.toile): { x: number; y: number } {
    const r = cadre.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * this.vl;
    return {
      x: (this.moi === 1 ? this.vl - x : x) + this.ox,
      y: ((e.clientY - r.top) / r.height) * this.vh + this.oy,
    };
  }
  private poser(e: PointerEvent): void {
    this.sons.reveiller();
    const p = this.partie;
    if (!p || this.gele || this.robot) return;
    const l = this.lieu(e);
    if (p.phase === 'vol' && p.obus.some((o) => o.guide && o.camp === this.moi)) {
      const touche = { pas: this.pas, x: Math.round(l.x), y: Math.round(l.y) };
      if (guider(p, touche.x, touche.y)) {
        this.envoyer(touche);
        this.sons.guide();
        this.grains.eclats(l.x, l.y, ['#ff5a50', '#ffd23f'], 8, 40);
      }
      return;
    }
    if (!this.aMoi(p) || this.doigt || this.pousse) return;
    this.toile.setPointerCapture(e.pointerId);
    if (surRoues(p.niveau)) {
      const [a, b] = bordsDuChariot(p, this.moi);
      if (l.y > SOL - ROUES.haut - 4 && l.x > a - 30 && l.x < b + 30) {
        // La caméra recule peut-être encore : on mesure sur ce qui ne bouge pas.
        const { x } = this.lieu(e, this.toile.parentElement!);
        this.pousse = {
          id: e.pointerId,
          x,
          avant: l.x > (a + b) / 2,
          de: p.roule[this.moi],
          bouge: false,
        };
        return;
      }
    }
    // La caméra recule peut-être encore : le geste se mesure sur ce qui ne bouge pas.
    const ici = this.lieu(e, this.toile.parentElement!);
    this.doigt = { id: e.pointerId, ...ici, dx: 0, dy: 0 };
    this.clavier = false;
  }
  private glisser(e: PointerEvent): void {
    const r = this.pousse;
    if (r && r.id === e.pointerId) {
      const x = this.lieu(e, this.toile.parentElement!).x - r.x;
      r.bouge ||= Math.abs(x) > 3;
      if (r.bouge) this.allerA(r.de + x * sens(this.moi));
      return;
    }
    const d = this.doigt;
    if (!d || d.id !== e.pointerId) return;
    const l = this.lieu(e, this.toile.parentElement!);
    d.dx = d.x - l.x;
    d.dy = l.y - d.y;
    const force = Math.hypot(d.dx, d.dy) / LONGUEUR_DOIGT;
    if (force < FORCE_MIN) return;
    this.vise = true;
    const avant = Math.floor(this.force * 12);
    this.force = Math.min(1, force);
    this.angle = Math.max(
      ANGLE_MIN,
      Math.min(ANGLE_MAX, Math.atan2(d.dy, Math.max(0.01, d.dx * sens(this.moi)))),
    );
    if (Math.floor(this.force * 12) !== avant) this.sons.tend(this.force);
  }
  /** Mon chariot ira jusque-là, à sa vitesse. */
  private allerA(ou: number): void {
    const p = this.partie;
    if (!p || !surRoues(p.niveau) || !this.aMoi(p)) return;
    const [min, max] = courseDe(p.niveau, this.moi);
    this.vers[this.moi] = Math.max(min, Math.min(max, Math.round(ou)));
  }
  private lever(e: PointerEvent): void {
    const r = this.pousse;
    if (r && r.id === e.pointerId) {
      this.pousse = null;
      const p = this.partie;
      if (!p || r.bouge) return;
      // Un simple toucher : un petit pas du côté touché.
      this.allerA(r.de + (r.avant ? 10 : -10) * sens(this.moi));
      return;
    }
    const d = this.doigt;
    if (!d || d.id !== e.pointerId) return;
    this.doigt = null;
    // Revenu à son point de départ : il a changé d'avis.
    if (!this.gele && Math.hypot(d.dx, d.dy) / LONGUEUR_DOIGT >= FORCE_MIN) this.tirer();
  }
  private touche(e: KeyboardEvent): void {
    const p = this.partie;
    if (!p || this.gele || !this.aMoi(p)) return;
    const pas = e.shiftKey ? 0.004 : 0.02;
    const touche = e.key.toLowerCase();
    if (e.key === 'ArrowUp') this.angle = Math.min(ANGLE_MAX, this.angle + pas);
    else if (e.key === 'ArrowDown') this.angle = Math.max(ANGLE_MIN, this.angle - pas);
    else if (e.key === 'ArrowRight') this.force = Math.min(1, this.force + pas);
    else if (e.key === 'ArrowLeft') this.force = Math.max(FORCE_MIN, this.force - pas);
    else if (touche === 'a' || touche === 'q') this.allerA(p.roule[this.moi] - 6);
    else if (touche === 'd') this.allerA(p.roule[this.moi] + 6);
    else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) this.tirer();
    else return;
    // Rouler ne cache pas la visée : on voit ce que ça change.
    if (!'aqd'.includes(touche)) this.clavier = e.key.startsWith('Arrow');
    this.vise ||= this.clavier;
    e.preventDefault();
  }
  private tirer(): void {
    const p = this.partie!;
    this.clavier = false;
    const { actif } = p;
    // Arrondi avant de tirer : l'ami reçoit exactement ce tir.
    const rond = (x: number): number => Math.round(x * 1e4) / 1e4;
    const v = { sorte: this.sorte, angle: rond(this.angle), force: rond(this.force) };
    v.angle = Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, v.angle));
    if (!tirer(p, this.moi, v)) return;
    this.pousse = null;
    this.tracesAvant[actif] = this.traces[actif] ?? [];
    this.traces[actif] = [];
    this.visees[actif] = { angle: this.angle, force: this.force };
    this.pas = 0;
    this.leMien = v;
    this.vise = false;
    // Un piment attend d'être guidé.
    if (v.sorte !== 'guide') this.envoyer();
    this.retour.tire();
    if (this.sorte !== 'boulet' && !p.munitions[this.moi][this.sorte]) this.sorte = 'boulet';
    this.retour.etat(p, this.sorte);
  }

  /** Chaque canon repart de sa dernière visée. */
  private reprendreVisee(p: Partie): void {
    const v = this.visees[p.actif];
    if (v) ({ angle: this.angle, force: this.force } = v);
  }
  private envoyer(touche?: TirDuel['touche']): void {
    const t = this.leMien;
    this.leMien = null;
    if (t && this.arrives) this.retour.tirDuel(touche ? { ...t, touche } : t);
  }
  /** En duel : tout est montré, et c'est à l'ami. */
  get attend(): boolean {
    const p = this.partie;
    return p?.phase === 'vise' && p.tour !== this.moi && this.arrives?.length === 0;
  }
  /** Qui vise, une fois que tout est montré ; null : un tir vole, ou reste à regarder. */
  get viseur(): 'moi' | 'lui' | null {
    const p = this.partie;
    return !p ? null : this.aMoi(p) ? 'moi' : this.attend ? 'lui' : null;
  }
  /** À qui de tirer, même si un de ses tirs reste à regarder ; null : un tir vole, ou c'est fini. */
  get joueur(): 'moi' | 'lui' | null {
    const p = this.partie;
    return p?.phase !== 'vise' ? null : p.tour === this.moi ? 'moi' : 'lui';
  }
  /** La visée du joueur, pour l'ami ; null tant qu'il n'y a pas touché. */
  get maVisee(): Visee | null {
    if (!this.vise || this.viseur !== 'moi') return null;
    const { sorte, angle, force } = this;
    return { sorte, angle, force };
  }
  /** L'ami règle son canon : on le voit bouger. */
  voirViser(v: Visee | null): void {
    this.viseLui = v;
  }
  /** Le temps est écoulé : le tir part comme il est visé. */
  tirerSeul(): void {
    if (this.viseur !== 'moi') return;
    this.doigt = null;
    this.tirer();
  }
  /** C'est au joueur de viser, et il a tout vu. */
  private aMoi(p: Partie): boolean {
    return p.phase === 'vise' && p.tour === this.moi && !this.arrives?.length;
  }

  // --- Le temps ----------------------------------------------------------------------------------

  private image(ms: number): void {
    requestAnimationFrame((m) => this.image(m));
    const dt = Math.min(0.05, (ms - this.dernier) / 1000);
    this.dernier = ms;
    if (!this.partie || this.gele || document.hidden) return;
    this.passer(dt);
    this.dessiner();
  }
  /** Avance de `dt` secondes ; les essais automatiques l'appellent aussi. */
  passer(dt: number): void {
    const p = this.partie!;
    this.t += dt;
    this.derive += dt * (this.partie?.vent ?? 0);
    // La cloche a sonné : tout ralentit un instant.
    const vite = this.finDans > 1.6 ? 0.3 : this.ralenti > 0 && !this.calme ? 0.35 : 1;
    this.ralenti = Math.max(0, this.ralenti - dt);
    this.reste += dt * vite * (p.phase === 'vol' ? 1.15 : 1);
    while (this.reste >= PAS) {
      this.reste -= PAS;
      const touche = this.leSien?.touche;
      if (touche && touche.pas === this.pas && p.phase === 'vol') guider(p, touche.x, touche.y);
      avancer(p);
      this.pas++;
      // Le piment est tombé sans qu'on l'ait guidé.
      if (this.leMien && !p.obus.some((o) => o.guide)) this.envoyer();
      for (const f of p.faits.splice(0)) this.montrer(p, f);
      for (const o of p.obus) this.traine(o);
    }
    this.grains.avancer(dt * vite);
    this.ravage.avancer(
      dt * vite,
      (x, y) => p.relief.sommet(x - 3, 6, Math.max(0, y - 8)),
      (b) => p.blocs.includes(b),
    );
    this.camera.avancer(dt, this.cadrer(p), (this.doigt ?? this.pousse) !== null);
    this.toile.classList.toggle('vole', p.phase === 'vol' || p.phase === 'chute');
    this.secousse = Math.max(0, this.secousse - dt * 3);
    this.eclair = Math.max(0, this.eclair - dt * 5);
    if (this.eclat && (this.eclat.reste -= dt * 1.6) <= 0) this.eclat = null;
    this.choc = [Math.max(0, this.choc[0] - dt * 2), Math.max(0, this.choc[1] - dt * 2)];
    this.recul = [Math.max(0, this.recul[0] - dt * 16), Math.max(0, this.recul[1] - dt * 16)];
    this.faireRouler(p, dt);
    for (const q of this.persos) {
      q.joie = Math.max(0, q.joie - dt);
      if (enFalaise(p.niveau)) {
        // Couché, il suit son toit vers la roche.
        const s = sens(q.camp);
        const toit = Math.min(
          s * murDe(p.niveau, q.camp),
          ...p.blocs
            .filter((b) => b.camp === q.camp && Math.abs(b.y + BLOC / 2 - q.y) < 2)
            .map((b) => (s === 1 ? b.x : -b.x - BLOC)),
        );
        q.x = s * (toit < s * q.x ? toit : Math.min(toit, s * q.x + 150 * dt));
        continue;
      }
      q.x = q.depart + sens(q.camp) * p.roule[q.camp];
      const sol = Math.min(
        surRoues(p.niveau) ? SOL - ROUES.haut : p.relief.sommet(q.x - BLOC / 2, BLOC, 90),
        ...p.blocs
          .filter((b) => b.camp === q.camp && Math.abs(b.x + BLOC / 2 - q.x) < 2)
          .map((b) => b.y),
      );
      q.y = q.y === 0 || sol < q.y ? sol : Math.min(sol, q.y + 150 * dt);
    }
    this.plantes = this.plantes.filter((a) => {
      const tient = p.relief.lire(a.x, a.y + 2) || p.relief.lire(a.x, a.y);
      if (!tient) this.grains.eclats(a.x, a.y - 6, ['#7fbf5a', '#4f7d1c', '#e6d6bd'], 9, 60);
      return tient;
    });
    if (p.niveau.monde === 'volcan' && Math.random() < dt * 26) {
      const cx = milieuDe(p.niveau);
      this.grains.ajouter({
        x: cx + (Math.random() - 0.5) * COLONNE_CHAUDE.demi * 1.6,
        y: p.relief.sommet(cx - 3, 6, 0),
        vy: -90 - Math.random() * 60,
        poids: -30,
        duree: 1.3,
        couleurs: FEU,
      });
    }
    if (p.phase === 'vise') this.reflechir(p, dt);
    if (p.phase === 'fini' && this.finDans > 0) {
      this.finDans -= dt;
      if (this.finDans <= 0) this.retour.fini(p);
    } else if (this.finDans > 1.4) this.finDans -= dt;
  }
  /** Où la caméra regarde pendant qu'un tir vole ; null : tout le champ de bataille. */
  private cadrer(p: Partie): { x: number; y: number; z: number } | null {
    if (this.calme || p.phase === 'vise') return null;
    let vise = this.foyer;
    let z = 1.4;
    if (p.phase === 'vol') {
      const vol = p.obus.filter((o) => o.attend <= 0);
      const o = vol.find((u) => u.rang === 0) ?? vol[0];
      // Pour guider le piment, il faut tout voir.
      if (!o || vol.some((u) => u.guide)) return null;
      const lui = o.camp === 0 ? 1 : 0;
      const bord = bordDe(p, lui);
      const but = enFalaise(p.niveau) ? murDe(p.niveau, lui) : lui === 1 ? LARGEUR - bord : bord;
      // Plus l'obus approche de l'autre château, plus elle se rapproche.
      const pres = 1 - Math.min(1, Math.max(0, (but - o.x) * (lui ? 1 : -1)) / 190);
      if (p.pleut) vise = { x: but + (lui ? 40 : -40), y: 150 };
      else if (!this.foyer || pres < 1) vise = { x: o.x, y: Math.max(20, o.y) };
      z = p.pleut ? 1.25 : 1.1 + pres * 0.35;
    }
    if (!vise) return null;
    const x = (vise.x - this.ox) / this.vl;
    return { x: this.moi === 1 ? 1 - x : x, y: (vise.y - this.oy) / this.vh, z };
  }
  /** Les chariots avancent peu à peu jusqu'où on les pousse, dans la poussière. */
  private faireRouler(p: Partie, dt: number): void {
    const camp = p.tour;
    const reste = this.vers[camp] - p.roule[camp];
    if (p.phase !== 'vise' || !reste) {
      this.roulis = 0;
      // Un tir est parti en route : on s'arrête là.
      if (p.phase !== 'vise') this.vers = [...p.roule];
      return;
    }
    this.roulis += dt * 46;
    const pas = Math.min(Math.floor(this.roulis), Math.abs(reste));
    if (!pas) return;
    this.roulis -= pas;
    rouler(p, camp, p.roule[camp] + Math.sign(reste) * pas);
    const [a, b] = bordsDuChariot(p, camp);
    const droite = reste * sens(camp) > 0;
    this.grains.fumee(droite ? a + 4 : b - 4, SOL - 2, 1, 14);
    this.sons.roule();
  }
  private reflechir(p: Partie, dt: number): void {
    const robot = this.robot && p.tour === this.moi;
    if (this.arrives && !robot) {
      this.regarder(p, dt);
      return;
    }
    if (p.tour === this.moi && !robot) return;
    // Les renards roulent d'abord, puis visent de là où ils sont.
    if (!robot && !this.place) {
      this.place = true;
      this.vers[p.tour] = choisirPlace(p, p.tour, this.h);
    }
    if (this.vers[p.tour] !== p.roule[p.tour]) return;
    if (!this.plan) {
      this.plan = {
        v: viser(p, p.tour, robot ? 0.4 : erreurDesRenards(p), this.h, robot ? 0.1 : 0.5),
        quand: this.t + 1.1,
      };
      return;
    }
    const but = this.plan.v.angle;
    const vers = (a: number): number => a + Math.max(-dt * 1.6, Math.min(dt * 1.6, but - a));
    if (robot) this.angle = vers(this.angle);
    else this.angleRenard = vers(this.angleRenard);
    if (this.t < this.plan.quand || Math.abs((robot ? this.angle : this.angleRenard) - but) > 0.01)
      return;
    if (robot) {
      this.sorte = this.plan.v.sorte;
      this.force = this.plan.v.force;
      this.tirer();
    } else tirer(p, 1, this.plan.v);
    this.plan = null;
    this.place = false;
  }

  /** L'ami vise puis tire, comme s'il était là. */
  private regarder(p: Partie, dt: number): void {
    const t = this.arrives![0];
    if (!t) {
      this.suivre(dt);
      return;
    }
    // En direct, on l'a déjà vu viser : le tir part tout de suite.
    this.plan ??= { v: t, quand: this.t + (this.direct ? 0.15 : 1.6) };
    const pas = dt * (this.direct ? 6 : 1.6);
    this.angleRenard += Math.max(-pas, Math.min(pas, t.angle - this.angleRenard));
    if (this.t < this.plan.quand || Math.abs(this.angleRenard - t.angle) > 0.01) return;
    this.plan = null;
    this.arrives!.shift();
    this.leSien = t;
    this.viseLui = this.viseVue = null;
    this.pas = 0;
    this.retour.tire();
    tirer(p, p.tour, t);
  }

  /** Sa visée arrive par à-coups : on glisse de l'une à l'autre. */
  private suivre(dt: number): void {
    const but = this.direct && this.attend ? this.viseLui : null;
    if (!but) {
      this.viseVue = null;
      return;
    }
    const de = this.viseVue ?? { ...but, angle: this.angleRenard };
    const part = 1 - Math.exp(-dt * 5);
    this.angleRenard = de.angle + (but.angle - de.angle) * part;
    this.viseVue = {
      sorte: but.sorte,
      angle: this.angleRenard,
      force: de.force + (but.force - de.force) * part,
    };
  }

  private traine(o: Obus): void {
    if (o.attend > 0) return;
    if (o.sorte === 'carotte') {
      for (const [recul, couleurs] of [
        [0.05, FEU],
        [0.11, ORANGE],
      ] as const)
        if (Math.random() < 0.6)
          this.grains.fumee(o.x - o.vx * recul, o.y - o.vy * recul, 1, 5, couleurs);
      return;
    }
    // D'une porte sortent plusieurs obus : la trace suit le premier.
    if (o.camp === this.moi && o.rang === 0) {
      const trace = (this.traces[this.partie!.actif] ??= []);
      const d = trace[trace.length - 1];
      if (!d || Math.hypot(d.x - o.x, d.y - o.y) > 7) trace.push({ x: o.x, y: o.y });
    }
    const couleurs = o.feu ? FEU : o.glace ? GLACE : undefined;
    if (Math.random() < (o.sorte === 'fusee' ? 0.9 : 0.3))
      this.grains.fumee(o.x - o.vx * 0.03, o.y - o.vy * 0.03, 1, 6, couleurs);
    if (o.sorte === 'fusee')
      this.grains.ajouter({
        x: o.x - o.vx * 0.04,
        y: o.y - o.vy * 0.04,
        duree: 0.16,
        taille: 3,
        couleurs: FEU,
      });
  }
  private montrer(p: Partie, f: Partie['faits'][number]): void {
    const { grains, sons } = this;
    switch (f.quoi) {
      case 'tir':
        this.foyer = null;
        this.casses = 0;
        this.recul[f.camp] = 5;
        this.angles[f.camp][p.actif] = f.angle;
        grains.boum(f.x, f.y, 5);
        grains.fumee(f.x, f.y, 14, 46);
        this.secousse = 0.4;
        sons.tir();
        if (f.camp === this.moi && p.obus.some((o) => o.guide)) this.retour.dire('touche');
        break;
      case 'boum':
        grains.boum(f.x, f.y, f.r, f.glace ? GLACE : FEU);
        this.ravage.boum(f.x, f.y, f.r, f.glace);
        this.foyer = { x: f.x, y: f.y };
        if (!f.glace) this.incendier(p, f.x, f.y, f.r);
        this.secousse = Math.max(this.secousse, 0.5 + f.r / 30);
        this.eclair = f.r > 12 ? 1 : this.eclair;
        sons.boum(f.r);
        grains.eclats(
          f.x,
          f.y,
          HABITS[p.niveau.monde].dessus.map((c) => `rgb(${c.join()})`),
          7,
        );
        break;
      case 'casse': {
        const { bloc: b } = f;
        const de = this.foyer;
        const souffle = de && Math.hypot(b.x + 7 - de.x, b.y + 7 - de.y) < 45 ? de : null;
        // Un sur trois part en morceaux, les autres s'envolent entiers.
        if (b.id % 3 && !this.calme) this.ravage.jeter(this.dessinDe(b), b.x + 7, b.y + 7, souffle);
        else grains.morceaux(this.dessinDe(b), b.x, b.y, b.camp === 0 ? -0.6 : 0.6);
        this.casses++;
        // Un gros coup : tout ralentit un instant, une fois par tir.
        if (this.casses === 4) {
          this.ralenti = 0.5;
          this.secousse = 1.2;
          sons.croule();
        }
        grains.eclats(b.x + 7, b.y + 7, MORCEAUX[b.matiere], 8);
        sons.casse(b.matiere);
        for (const q of this.persos) if (q.camp !== b.camp) q.joie = 1.4;
        break;
      }
      case 'fele':
        grains.eclats(f.bloc.x + 7, f.bloc.y + 7, MORCEAUX[f.bloc.matiere], 5, 60);
        sons.fele();
        break;
      case 'chute':
        grains.fumee(f.bloc.x + 7, f.bloc.y + BLOC, 4, 20);
        sons.chute();
        break;
      case 'perce':
        grains.eclats(f.x, f.y, ['#8f7a66', '#6b5644', '#ffd23f'], 3, 60);
        sons.perce();
        break;
      case 'rebond':
        grains.fumee(f.x, f.y, 5, 24);
        sons.rebond();
        break;
      case 'ouvre':
        grains.fumee(f.x, f.y, 8, 30);
        sons.ouvre();
        break;
      case 'porte': {
        const { porte } = f;
        this.eclat = { porte, reste: 1 };
        grains.eclats(porte.x, porte.y, ECLATS[porte.multiple], 10 + porte.multiple * 3, 150);
        sons.porte(porte.multiple);
        for (const q of this.persos) if (q.camp === f.camp) q.joie = 1.2;
        break;
      }
      case 'pluie':
        this.foyer = null;
        this.casses = 0;
        sons.pluie();
        this.secousse = 0.6;
        for (const q of this.persos) if (q.camp === f.camp) q.joie = 2.6;
        break;
      case 'plouf':
        grains.eclats(f.x, EAU, ['#ffffff', '#c9f3ff', '#59d0e8'], 18, 120);
        sons.plouf();
        break;
      case 'eboule-fini':
        grains.fumee(f.x, f.y, 14, 60);
        this.secousse = 0.8;
        sons.boum(8);
        break;
      case 'repare':
        grains.eclats(f.x, f.y, ['#fff7c2', '#8fe06a'], 8, 40);
        sons.repare();
        break;
      case 'bouclier':
        this.choc[f.camp] = 1;
        this.secousse = 0.5;
        grains.eclats(f.x, f.y, GLACE, 26, 130);
        sons.bouclier();
        this.retour.dire(f.camp === this.moi ? 'bouclier' : 'bouclierEux');
        break;
      case 'bloque':
      case 'gele': {
        const gele = f.quoi === 'gele';
        const moi = f.camp === this.moi;
        if (gele) {
          grains.eclats(f.x, f.y - 8, GLACE, 16, 70);
          sons.gele();
        }
        // En duel, il tire encore cette manche, et passe la suivante.
        if (p.niveau.duel) this.retour.dire(moi ? 'passera' : 'passeraLui');
        else if (p.renforts[f.camp].length) this.retour.dire(moi ? 'coinceUn' : 'coincesUn');
        else if (gele) this.retour.dire(moi ? 'geleMoi' : 'gele');
        else this.retour.dire(moi ? 'coince' : 'coinces');
        break;
      }
      case 'cloche':
        if (!f.encore) {
          this.finDans = 2.6;
          this.retour.sonne(p);
        }
        grains.eclats(f.x, f.y, MORCEAUX.cloche, 40, 170);
        this.secousse = 1.2;
        sons.cloche();
        for (const q of this.persos) if (q.camp !== f.camp) q.joie = f.encore ? 1.4 : 9;
        break;
      case 'riposte':
        this.retour.dire(f.camp === this.moi ? 'riposte' : 'riposteLui');
        break;
      case 'fin':
        this.finDans = 1.6;
        this.retour.sonne(p);
        for (const q of this.persos) if (p.egalite || q.camp === p.gagnant) q.joie = 9;
        break;
      case 'canon':
        // Le canon suivant du même camp.
        if (f.camp === this.moi) this.reprendreVisee(p);
        this.retour.etat(p, this.sorte);
        // À chaque tir, même deux fois de suite (demande de Fabio).
        if (this.aMoi(p)) this.retour.dire('atoi');
        break;
      case 'tour':
        if (f.camp === this.moi) this.reprendreVisee(p);
        this.retour.etat(p, this.sorte);
        if (this.aMoi(p)) this.retour.dire('atoi');
        else if (this.arrives) this.retour.dire('alui');
        break;
    }
  }

  /** Le haut du mur prend feu, tout près de l'explosion. */
  private incendier(p: Partie, x: number, y: number, r: number): void {
    const pres = (q: { x: number; y: number }, b: Bloc, d: number): boolean =>
      Math.abs(q.x - b.x - 7) < d && (!enFalaise(p.niveau) || Math.abs(q.y - b.y - 7) < d + 8);
    const hauts = p.blocs.filter(
      (b) =>
        b.matiere !== 'cloche' &&
        Math.hypot(b.x + 7 - x, b.y + 7 - y) < r + 24 &&
        !p.blocs.some((c) => c.camp === b.camp && c.x === b.x && c.y < b.y) &&
        // Personne n'a les pieds dans le feu.
        !this.persos.some((q) => pres(q, b, 16)) &&
        !canonsDe(p, b.camp).some((c) => pres(c, b, 12)),
    );
    for (const b of hauts.slice(0, 3)) if (Math.random() < 0.6) this.ravage.bruler(b);
  }

  // --- Le dessin ---------------------------------------------------------------------------------

  /** Un château de cochons d'Inde : le mien, ou celui d'un ami qui a choisi son style. */
  private aSonStyle(camp: Camp): boolean {
    return camp === this.moi || this.styles[camp] !== null;
  }
  private dessinDe(b: Bloc): HTMLImageElement | HTMLCanvasElement {
    const ami = this.aSonStyle(b.camp);
    const n = b.id * 7 + Math.round(b.x);
    const nom: Record<Bloc['matiere'], string> = {
      foin: ami ? 'foin' : n % 3 ? 'valise' : 'tonneau',
      bois: ami ? 'bois' : n % 3 === 0 ? 'machine' : n % 3 === 1 ? 'bois' : 'tonneau',
      pierre: ami ? 'pierre' : 'brique',
      metal: 'metal',
      or: 'or',
      cristal: 'cristal',
      toit: ami ? 'toit-bleu' : 'toit-violet',
      cloche: 'cloche',
    };
    return habillerBloc(
      this.img(`blocs/${nom[b.matiere]}` as NomImage),
      b.matiere,
      this.styles[b.camp],
    );
  }

  dessiner(): void {
    const { ctx, partie: p, terrain } = this;
    if (!p || !terrain) return;
    const { monde } = p.niveau;
    if (this.moi === 1) ctx.setTransform(-1, 0, 0, 1, this.vl, 0);
    else ctx.setTransform(1, 0, 0, 1, 0, 0);
    const fond = this.img(`mondes/${monde}`);
    const e = Math.max(this.vl / fond.width, (this.vh - 6) / fond.height, 1);
    // L'horizon du dessin passe un peu au-dessus du sol des bases.
    const fh = fond.height * e;
    const fy = Math.min(0, Math.max(this.vh - fh, 190 - this.oy - fh * 0.68));
    ctx.drawImage(
      fond,
      Math.round((this.vl - fond.width * e) / 2),
      Math.round(fy),
      Math.round(fond.width * e),
      Math.round(fh),
    );
    const s = this.calme ? 0 : this.secousse * 3;
    ctx.translate(
      -this.ox + Math.round((Math.random() - 0.5) * s),
      -this.oy + Math.round((Math.random() - 0.5) * s),
    );
    if (monde === 'mer') this.mer();
    for (const a of this.plantes)
      ctx.drawImage(a.img, Math.round(a.x - a.img.width / 2), Math.round(a.y - a.img.height));
    terrain.dessiner();
    ctx.drawImage(terrain.image, -MARGE, 0);
    this.deborder(monde === 'grotte');
    for (const porte of p.portes) {
      const eclat = this.eclat?.porte === porte ? this.eclat.reste : 0;
      // Elle a servi : elle s'efface dans un éclat.
      if (porte.servie[this.moi] && !eclat) continue;
      ctx.globalAlpha = porte.servie[this.moi] ? eclat : 1;
      dessinerPorte(ctx, this.img(`portes/${porte.multiple}`), porte, {
        ouverte: eclat > 0 || porteOuverte(p, p.tour, porte),
        t: this.calme ? 0 : this.t,
        eclat,
        miroir: this.moi === 1,
      });
      ctx.globalAlpha = 1;
    }
    for (const c of p.champignons) this.champignon(c);
    for (const b of p.eboulis) {
      ctx.fillStyle = '#6b5644';
      for (let y = 0; y < b.h; y++)
        for (let x = 0; x < b.l; x++)
          if (b.pixels[y * b.l + x]) {
            let l = 1;
            while (x + l < b.l && b.pixels[y * b.l + x + l]) l++;
            ctx.drawImage(
              terrain.matiere,
              (x + 30) % 60,
              y % 190,
              Math.min(l, 130),
              1,
              b.x + x,
              Math.round(b.y) + y,
              l,
              1,
            );
            x += l;
          }
    }
    if (p.phase !== 'vol' && p.tour === this.moi)
      this.pointilles(this.traces[p.actif] ?? [], 'rgba(255,255,255,.5)', 2);
    else if (p.phase === 'vol' && p.tour === this.moi)
      this.pointilles(this.tracesAvant[p.actif] ?? [], 'rgba(255,255,255,.28)', 3);
    for (const camp of [0, 1] as const) this.base(p, camp);
    this.ravage.dessinerFeu(ctx, this.calme ? 0 : this.t);
    if (this.aMoi(p) && (this.doigt || this.clavier)) this.visee(p, this.moi, this);
    if (this.viseVue && this.attend) this.visee(p, p.tour, this.viseVue);
    for (const o of p.obus) if (o.attend <= 0) this.dessinerObus(o);
    if (p.niveau.numero === 1 && p.tirs[0] === 0 && p.phase === 'vise' && !this.doigt)
      this.demontrer();
    this.ravage.dessiner(ctx);
    this.grains.dessiner(ctx);
    if (this.fete && ilNeige(monde))
      neiger(
        ctx,
        { x: this.ox, y: this.oy, l: this.vl, h: this.vh },
        this.calme ? 9 : this.t,
        this.derive,
      );
    if (this.doigt && p.phase === 'vise') this.elastique(this.doigt);
    if (this.eclair > 0.4 && !this.calme) {
      ctx.fillStyle = `rgba(255,250,220,${(this.eclair - 0.4) * 0.35})`;
      ctx.fillRect(this.ox, this.oy, this.vl, this.vh);
    }
  }
  private mer(): void {
    const { ctx } = this;
    ctx.fillStyle = '#1fb7d6';
    ctx.fillRect(this.ox, EAU, this.vl, this.vh);
    ctx.fillStyle = '#59dcec';
    ctx.fillRect(this.ox, EAU, this.vl, 3);
    ctx.fillStyle = '#e9ffff';
    for (let x = this.ox; x < this.ox + this.vl; x += 11) {
      const y = EAU + Math.round(Math.sin(x * 0.12 + this.t * 2) * 1.4);
      ctx.fillRect(x, y, 6, 1);
      ctx.fillRect(x + 4, EAU + 11 + Math.round(Math.sin(x * 0.2 - this.t) * 2), 5, 1);
    }
  }
  /** Sous le relief (écran haut) et au-dessus (grotte), la roche continue. */
  private deborder(plafond: boolean): void {
    const { matiere } = this.terrain!;
    const { ctx } = this;
    const couvrir = (y0: number, y1: number, ombre: string): void => {
      if (y1 <= y0) return;
      for (let y = Math.floor(y0 / 192) * 192; y < y1; y += 192)
        for (let x = -MARGE; x < LARGEUR + MARGE; x += 192) {
          const h0 = Math.max(y0, y);
          const h = Math.min(y1, y + 192) - h0;
          ctx.drawImage(matiere, 0, h0 - y, 192, h, x, h0, 192, h);
        }
      ctx.fillStyle = ombre;
      ctx.fillRect(this.ox, y0, this.vl, y1 - y0);
    };
    if (enFalaise(this.partie!.niveau)) {
      // Rien que la montagne : autour, c'est le vide.
      const [a, b] = [0, 1].map((c) => murDe(this.partie!.niveau, c as Camp)) as [number, number];
      ctx.save();
      ctx.beginPath();
      ctx.rect(a, HAUTEUR, b - a, this.vh);
      ctx.clip();
      couvrir(HAUTEUR, this.oy + this.vh, 'rgba(30,18,24,.26)');
      ctx.restore();
    } else couvrir(HAUTEUR, this.oy + this.vh, 'rgba(30,18,24,.26)');
    if (plafond) couvrir(this.oy, 0, 'rgba(20,14,40,.2)');
  }
  private champignon(c: { x: number; y: number; r: number }): void {
    const { ctx } = this;
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const rect = (couleur: string, a: number, b: number, l: number, h: number): void => {
      ctx.fillStyle = couleur;
      ctx.fillRect(x + a, y + b, l, h);
    };
    rect('#34201e', -4, 5, 8, 20);
    rect('#ffe9c4', -3, 5, 6, 19);
    rect('#e6c08c', 1, 5, 2, 19);
    for (let i = 0; i < 9; i++) {
      const l = Math.round(Math.sqrt(1 - ((8 - i) / 9) ** 2) * c.r);
      rect('#34201e', -l - 1, i - 3, l * 2 + 2, 1);
      if (i) rect(i > 6 ? '#b3261f' : '#ee4436', -l, i - 3, l * 2, 1);
    }
    rect('#fff3e2', -7, 0, 4, 3);
    rect('#fff3e2', 2, -1, 5, 3);
    rect('#fff3e2', -1, 3, 3, 2);
  }
  private pointilles(
    points: readonly { x: number; y: number }[],
    couleur: string,
    un: number,
  ): void {
    this.ctx.fillStyle = couleur;
    points.forEach((q, i) => {
      if (i % un === 0) this.ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
    });
  }

  /** Dessine autour de ce point ; sur une falaise, le haut du château pointe vers le vide. */
  private pencher(p: Partie, camp: Camp, x: number, y: number, dessin: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (enFalaise(p.niveau)) ctx.rotate((-sens(camp) * Math.PI) / 2);
    dessin();
    ctx.restore();
  }
  private base(p: Partie, camp: Camp): void {
    const { ctx } = this;
    dessinerPlanches(ctx, p, camp);
    dessinerChariot(ctx, p, camp);
    if (surRoues(p.niveau) && camp === this.moi && this.aMoi(p))
      dessinerFleches(ctx, p, camp, this.calme ? 0 : this.t);
    for (const b of p.blocs) {
      if (b.camp !== camp) continue;
      const penche = b.vy > 20 && !this.calme ? Math.round(Math.sin(this.t * 40 + b.id)) : 0;
      const x = Math.round(b.x) + penche;
      const y = Math.round(b.y);
      this.pencher(p, camp, x + BLOC / 2, y + BLOC / 2, () =>
        ctx.drawImage(this.dessinDe(b), -BLOC / 2, -BLOC / 2),
      );
      if (b.matiere === 'cloche') {
        // Un reflet qui bat : c'est le but du jeu, il doit sauter aux yeux.
        ctx.fillStyle = `rgba(255,230,120,${0.18 + 0.18 * Math.sin(this.t * 4)})`;
        ctx.fillRect(x - 1, y - 1, BLOC + 2, BLOC + 2);
      }
      const max = b.max ?? PV[b.matiere];
      if (b.pv < max) {
        ctx.fillStyle = '#34201e';
        const f = max - b.pv;
        for (const [a, c] of [
          [3, 2],
          [4, 3],
          [4, 4],
          [5, 5],
          [6, 5],
          [7, 6],
        ] as const)
          ctx.fillRect(x + a, y + c, 1, 1);
        if (f >= max / 2)
          for (const [a, c] of [
            [7, 7],
            [6, 8],
            [6, 9],
            [5, 10],
            [8, 8],
            [9, 9],
            [10, 9],
            [11, 10],
          ] as const)
            ctx.fillRect(x + a, y + c, 1, 1);
      }
    }
    if (this.fete) this.guirlandes(p, camp);
    const style = this.styles[camp];
    // Le drapeau tient sur le toit de la tour, tant qu'elle en a un.
    const toit = style && p.blocs.find((b) => b.camp === camp && b.matiere === 'toit');
    if (toit)
      this.pencher(p, camp, toit.x + BLOC / 2, toit.y + BLOC / 2, () =>
        dessinerDrapeau(ctx, 0, 1 - BLOC / 2, style.drapeau, 1, this.calme ? 0 : this.t * 5),
      );
    for (const q of this.persos) if (q.camp === camp) this.perso(p, q);
    canonsDe(p, camp).forEach((_, i) => this.canon(p, camp, i));
    // Sur une falaise, pas de sol où poser le ventilateur.
    if (p.atouts[camp].ventilateur && !enFalaise(p.niveau)) {
      const bord = bordDe(p, camp) + 18;
      const x = camp === 0 ? bord : LARGEUR - bord;
      dessinerVentilateur(
        ctx,
        x,
        p.relief.sommet(x - 4, 8, SOL - 30),
        camp === 0 ? 1 : -1,
        this.calme ? 0 : this.t,
      );
    }
    if (p.boucliers[camp] > 0 || this.choc[camp] > 0) {
      const reste = p.boucliers[camp] > 0 ? 0.8 : 0;
      ctx.globalAlpha = Math.min(1, reste + this.choc[camp] * 0.8);
      dessinerDome(ctx, dome(p, camp), camp);
      ctx.globalAlpha = 1;
    }
  }
  /** Neige et guirlande sur le haut de chaque colonne. */
  private guirlandes(p: Partie, camp: Camp): void {
    const couche = enFalaise(p.niveau);
    const s = sens(camp);
    const hauts = new Map<number, { x: number; y: number; toit: boolean }>();
    for (const b of p.blocs) {
      if (b.camp !== camp) continue;
      // Les mêmes blocs, vus par quelqu'un pour qui le château est debout.
      const [bx, by] = !couche ? [b.x, b.y] : s === 1 ? [-b.y - BLOC, b.x] : [b.y, -b.x - BLOC];
      const [x, y] = [Math.round(bx), Math.round(by)];
      const deja = hauts.get(x);
      if (!deja || y < deja.y) hauts.set(x, { x, y, toit: b.matiere === 'toit' });
    }
    this.pencher(p, camp, 0, 0, () =>
      decorerToits(this.ctx, [...hauts.values()], ilNeige(p.niveau.monde), this.calme ? 0 : this.t),
    );
  }
  private perso(p: Partie, q: Perso): void {
    const { ctx } = this;
    const perdu = p.gagnant !== null && p.gagnant !== q.camp;
    const duel = p.niveau.duel === true;
    if (perdu && q.camp === 1 && !duel) {
      // Personne ne se fait mal : les renards s'envolent sous leur parapluie.
      const u = this.img('renards/parapluie');
      const h = (2.6 - this.finDans) * 34;
      ctx.drawImage(
        u,
        Math.round(q.x - 12 - h * 0.5 + Math.sin(this.t * 2 + q.x) * 4),
        Math.round(q.y - 44 - h),
      );
      return;
    }
    let nom: NomImage;
    if (q.camp === 0 || duel) nom = `heros/${q.qui as Heros}-${q.joie > 0 ? 'joie' : 'calme'}`;
    else if (q.qui === 'chef') nom = 'renards/chef';
    else
      nom = `renards/${
        q.joie > 0
          ? 'rit'
          : p.phase === 'vol' && p.tour === 0
            ? 'panique'
            : p.tour === 1
              ? 'ordre'
              : 'fier'
      }`;
    const i = this.img(nom);
    const saute =
      q.joie > 0
        ? Math.abs(Math.sin(this.t * 9 + q.x)) * 6
        : Math.sin(this.t * 2.4 + q.x) > 0.6
          ? 1
          : 0;
    if (q.camp === 0 || !duel) {
      this.pencher(p, q.camp, q.x, q.y, () =>
        ctx.drawImage(i, Math.round(-i.width / 2), Math.round(2 - i.height - saute)),
      );
      return;
    }
    const y = Math.round(q.y - i.height + 2 - saute);
    // Les deux équipes se font face.
    ctx.save();
    ctx.translate(Math.round(q.x + i.width / 2), y);
    ctx.scale(-1, 1);
    ctx.drawImage(i, 0, 0);
    ctx.restore();
  }
  /** Le tube d'un canon, à ses couleurs, tourné d'avance. */
  private tube(p: Partie, camp: Camp): Tourne {
    const ami = this.aSonStyle(camp);
    const n = Math.min(2, Math.ceil(p.atouts[camp].puissance / 2)) + 1;
    const choisie = COULEURS.canon[this.styles[camp]?.canon ?? 0] ?? null;
    // Aux fêtes, du sucre d'orge ; une couleur choisie à la boutique se garde.
    const sucre = this.fete && ami && !choisie;
    const nom = ami ? (sucre ? 'fete/tube' : `canons/tube-${n}`) : 'canons/tube-renard';
    const couleur = choisie;
    const cle = `${nom} ${couleur}`;
    const deja = this.tubes.get(cle);
    if (deja) return deja;
    const t = new Tourne(teinter(this.img(nom as NomImage), couleur), 0.5, 0.36, 96);
    this.tubes.set(cle, t);
    return t;
  }
  private canon(p: Partie, camp: Camp, i: number): void {
    const { ctx } = this;
    const c = canonsDe(p, camp)[i]!;
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const ami = camp === this.moi;
    const actif = p.tour === camp && p.actif === i;
    const vise = ami && actif && this.aMoi(p);
    const tenu = this.angles[camp][i] ?? 0.8;
    // L'autre camp n'a qu'un angle en mouvement : celui du canon qui va tirer.
    const bouge = actif || (p.renforts[camp].length === 0 && !ami);
    let a = ami ? (vise ? this.angle : tenu) : bouge ? this.angleRenard : tenu;
    if (c.bloque) a = -0.25;
    const s = camp === 0 ? 1 : -1;
    const r = actif ? this.recul[camp] : 0;
    const angle = camp === 0 ? -a : Math.PI + a;
    if (vise && p.renforts[camp].length) {
      // Une flèche montre lequel de mes canons va tirer.
      const h = y - 34 - (this.calme ? 0 : Math.round(Math.abs(Math.sin(this.t * 4)) * 3));
      ctx.fillStyle = '#34201e';
      for (let k = 0; k < 7; k++) ctx.fillRect(x - 6 + k, h + k - 1, 13 - k * 2, 2);
      ctx.fillStyle = '#ffd23f';
      for (let k = 0; k < 5; k++) ctx.fillRect(x - 4 + k, h + k, 9 - k * 2, 1);
    }
    const axe = audessus(p.niveau, camp, { x, y }, AXE);
    this.tube(p, camp).dessiner(
      ctx,
      axe.x - Math.cos(a) * r * s,
      axe.y + Math.sin(a) * r,
      angle,
      camp === 1,
    );
    // L'affût : une cale de bois et sa roue, devant le tube.
    const roue = (cx: number, cy: number, t: number): void => {
      ctx.fillStyle = '#34201e';
      ctx.fillRect(cx - t + 1, cy - t, t * 2 - 2, t * 2);
      ctx.fillRect(cx - t, cy - t + 1, t * 2, t * 2 - 2);
      ctx.fillStyle = ami ? '#c98a4b' : '#8d6aa8';
      ctx.fillRect(cx - t + 2, cy - t + 1, t * 2 - 4, t * 2 - 2);
      ctx.fillRect(cx - t + 1, cy - t + 2, t * 2 - 2, t * 2 - 4);
      ctx.fillStyle = '#34201e';
      ctx.fillRect(cx - 1, cy - t + 1, 1, t * 2 - 2);
      ctx.fillRect(cx - t + 1, cy - 1, t * 2 - 2, 1);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(cx - 1, cy - 1, 2, 2);
    };
    if (enFalaise(p.niveau)) roue(x - s * 4, y, 5);
    else roue(x - s * 1, y - 4, 5);
    if (c.gele && c.bloque) {
      this.pencher(p, camp, x, y, () => {
        ctx.fillStyle = 'rgba(160,230,255,.62)';
        ctx.fillRect(-13, -20, 26, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-10, -17, 3, 7);
        ctx.fillRect(5, -9, 2, 5);
      });
    } else if ((c.bloque || c.bientot) && Math.random() < 0.12) this.grains.fumee(x, y - 12, 1, 8);
  }

  private visee(p: Partie, camp: Camp, v: Visee): void {
    const { ctx } = this;
    const { vigie, heros } = p.atouts[camp];
    const popcorn = p.equipes[camp].includes('popcorn');
    const loin = vigie + (popcorn ? 15 + 2 * (heros.popcorn ?? 0) : 7);
    const points = debutDeCourbe(p, camp, canonActif(p, camp), v, loin);
    points.forEach((q, i) => {
      const t = i < loin * 0.6 ? 3 : 2;
      ctx.fillStyle = '#34201e';
      ctx.fillRect(Math.round(q.x) - 2, Math.round(q.y) - 2, t + 2, t + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, t, t);
    });
    // La force, en couleurs, sous le canon.
    const { x, y } = canonActif(p, camp);
    const [bx, by] = [Math.round(x) - 22, Math.round(y) - 36];
    ctx.fillStyle = '#34201e';
    ctx.fillRect(bx - 1, by - 1, 46, 7);
    ctx.fillStyle = '#fff3e2';
    ctx.fillRect(bx, by, 44, 5);
    ctx.fillStyle = v.force > 0.8 ? '#e8452c' : v.force > 0.5 ? '#ff9a2a' : '#6fbf3a';
    const l = Math.round(44 * v.force);
    ctx.fillRect(this.moi === 1 ? bx + 44 - l : bx, by, l, 5);
  }
  /** Le premier geste, montré par un doigt fantôme : tirer en arrière, lâcher. */
  private demontrer(): void {
    const c = (this.t % 2.4) / 2.4;
    const u = c < 0.15 ? 0 : c < 0.65 ? (1 - Math.cos(((c - 0.15) / 0.5) * Math.PI)) / 2 : 1;
    if (c < 0.88) this.elastique({ x: 250, y: 96, dx: 62 * u, dy: 52 * u });
  }
  private elastique(d: { x: number; y: number; dx: number; dy: number }): void {
    const { ctx } = this;
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const x = Math.round(d.x - (d.dx * i) / n);
      const y = Math.round(d.y + (d.dy * i) / n);
      const t = i === 0 || i === n ? 5 : 2;
      ctx.fillStyle = 'rgba(52,32,30,.55)';
      ctx.fillRect(x - t / 2 - 1, y - t / 2 - 1, t + 2, t + 2);
      ctx.fillStyle = '#fff3e2';
      ctx.fillRect(x - t / 2, y - t / 2, t, t);
    }
  }
  private dessinerObus(o: Obus): void {
    const { ctx } = this;
    if (o.y < this.oy - 4) {
      // La pluie arrive de tout le ciel : pas de flèches.
      if (o.sorte === 'carotte') return;
      // Parti plus haut que l'écran : une flèche le suit.
      const x = Math.round(o.x);
      const y = this.oy + 4;
      ctx.fillStyle = '#34201e';
      for (let i = 0; i < 7; i++) ctx.fillRect(x - i - 1, y + i, i * 2 + 2, 2);
      ctx.fillStyle = '#ffd23f';
      for (let i = 1; i < 6; i++) ctx.fillRect(x - i, y + i, i * 2, 1);
      return;
    }
    if (o.sorte === 'pois') {
      const [x, y] = [Math.round(o.x), Math.round(o.y)];
      ctx.fillStyle = '#23401f';
      ctx.fillRect(x - 3, y - 2, 6, 4);
      ctx.fillRect(x - 2, y - 3, 4, 6);
      ctx.fillStyle = '#7fd45a';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#e4ffd0';
      ctx.fillRect(x - 1, y - 2, 1, 1);
      return;
    }
    const roule = o.sorte === 'boulet' || o.sorte === 'rebond';
    this.obus[o.sorte].dessiner(
      ctx,
      o.x,
      o.y,
      roule ? o.age * 7 * Math.sign(o.vx || 1) : Math.atan2(o.vy, o.vx),
      !roule && o.vx < 0,
    );
    if (o.glace || o.feu) {
      const r = OBUS[o.sorte].rayon;
      if (Math.random() < 0.4) this.grains.fumee(o.x, o.y, 1, r * 3, o.glace ? GLACE : FEU);
    }
  }
}
