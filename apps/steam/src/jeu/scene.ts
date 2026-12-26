import type { NomImage, Planche } from '../images';
import {
  avancer,
  CHANTIER,
  commencer,
  dessus,
  EXPERT,
  MONDE,
  reste,
  Robot,
  THEIERE,
  USINE,
  ZOMBIES,
  type GenreZombie,
  type Machine,
  type Manette,
  type Niveau,
  type Partie,
  type Zombie,
} from '../regles';
import type { Sons } from '../sons';
import { Effets } from './effets';
import { Pinceau } from './pinceau';

/** La bande du dessin où l'on joue : sur un téléphone étroit, la vue y reste. */
const BANDE = { gauche: 944, droite: 1808 } as const;
/** Téléphone couché : on ne montre pas toute la hauteur, sinon tout serait minuscule. */
const COUCHE = { hauteur: 500, vue: 1080 } as const;
/** Du centre de la manette à la pousser à fond, en pixels. */
const COURSE = 44;
/** Assez net sur tous les écrans, sans en demander trop aux grandes tablettes. */
const PIXELS = 2_400_000;
const PAS = 1 / 60;
/** Entre la dernière soupe et la fenêtre de fin. */
const FETE = 1.6;

/** Hauteurs à l'écran, en pas du village. */
const HAUTEURS: Readonly<Record<GenreZombie, number>> = {
  tomate: 92,
  'petit-pois': 66,
  carotte: 128,
  oignon: 118,
  aubergine: 142,
  patate: 116,
  citrouille: 330,
};
const MACHINES: Readonly<Record<Machine['genre'], readonly [number, number, number]>> = {
  tour: [200, 250, 285],
  theiere: [140, 185, 225],
  eclair: [170, 220, 275],
  atelier: [120, 140, 215],
};
const image = (m: Machine): NomImage =>
  m.genre === 'tour'
    ? `tour-${m.taille === 3 ? 3 : 2}`
    : `${m.genre}-${Math.max(1, m.taille) as 1 | 2 | 3}`;

export interface Suivi {
  compteur(rouages: number): void;
  fini(partie: Partie): void;
}

export class Scene {
  partie: Partie | null = null;
  calme = false;
  robot = false;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly p: Pinceau;
  private readonly effets: Effets;
  private joueur = new Robot(EXPERT);
  private fige = true;
  private dpr = 1;
  private k = 1;
  private vue = { x: BANDE.gauche, y: 0, large: 0, haut: 0 };
  private temps = 0;
  private avant = 0;
  private boucle = 0;
  private fin = 0;
  private annoncee = false;
  /** Quand chaque machine a grandi, pour qu'elle rebondisse. */
  private readonly pousses = new Map<Machine, number>();
  private suite = 0;
  private doigt: { id: number; x: number; y: number } | null = null;
  private pousse: Manette = { x: 0, y: 0 };
  private readonly touches = new Set<string>();

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly manette: HTMLElement,
    images: Planche,
    private readonly sons: Sons,
    private readonly suivi: Suivi,
  ) {
    this.ctx = toile.getContext('2d', { alpha: false })!;
    this.p = new Pinceau(this.ctx, images);
    this.effets = new Effets(this.p);
    new ResizeObserver(() => this.mesurer()).observe(toile);
    this.ecouter();
  }

  /** `rouages` : pour les essais, une poche déjà pleine. */
  ouvrir(niveau: Niveau, rouages = 0): void {
    this.partie = commencer(niveau);
    this.partie.poche = rouages;
    this.joueur = new Robot(EXPERT);
    this.effets.vider();
    this.pousses.clear();
    this.temps = this.fin = 0;
    this.annoncee = false;
    this.lacher();
    this.touches.clear();
    this.mesurer();
    this.suivi.compteur(rouages);
  }
  /** Figé, plus rien ne tourne : une pause ne coûte rien au téléphone. */
  set gele(oui: boolean) {
    this.fige = oui;
    if (oui) {
      this.lacher();
      this.touches.clear();
    }
    cancelAnimationFrame(this.boucle);
    if (oui || !this.partie) return;
    this.avant = performance.now();
    this.boucle = requestAnimationFrame(this.image);
  }

  // --- Le doigt et le clavier ---------------------------------------------------------------------

  private ecouter(): void {
    const { toile } = this;
    toile.addEventListener('pointerdown', (e) => {
      this.sons.reveiller();
      if (this.doigt) return;
      toile.setPointerCapture(e.pointerId);
      this.doigt = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.manette.hidden = false;
      this.suivreDoigt(e);
    });
    toile.addEventListener('pointermove', (e) => {
      if (this.doigt?.id === e.pointerId) this.suivreDoigt(e);
    });
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      toile.addEventListener(fin, (e) => {
        if (this.doigt?.id === e.pointerId) this.lacher();
      });
    toile.addEventListener('contextmenu', (e) => e.preventDefault());
    toile.addEventListener('keydown', (e) => {
      if (!/^(Arrow|Key[WASD])/.test(e.code)) return;
      e.preventDefault();
      this.touches.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.touches.delete(e.code));
    window.addEventListener('blur', () => this.touches.clear());
  }
  private suivreDoigt(e: PointerEvent): void {
    const d = this.doigt!;
    let [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    const l = Math.hypot(dx, dy);
    if (l > COURSE) {
      // Le doigt va plus loin : la manette le suit, il n'a jamais à revenir en arrière.
      d.x += dx * (1 - COURSE / l);
      d.y += dy * (1 - COURSE / l);
      [dx, dy] = [(dx * COURSE) / l, (dy * COURSE) / l];
    }
    this.pousse = { x: dx / COURSE, y: dy / COURSE };
    this.manette.style.transform = `translate(${d.x}px, ${d.y}px)`;
    (this.manette.firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
  }
  private lacher(): void {
    this.doigt = null;
    this.pousse = { x: 0, y: 0 };
    this.manette.hidden = true;
  }
  private diriger(): Manette {
    if (this.robot && this.partie) return this.joueur.jouer(this.partie, PAS);
    const tient = (...codes: string[]): number => Number(codes.some((c) => this.touches.has(c)));
    const x = tient('ArrowRight', 'KeyD') - tient('ArrowLeft', 'KeyA');
    const y = tient('ArrowDown', 'KeyS') - tient('ArrowUp', 'KeyW');
    const l = Math.hypot(x, y);
    return l ? { x: x / l, y: y / l } : this.pousse;
  }

  // --- La vue -------------------------------------------------------------------------------------

  private mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    this.dpr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(PIXELS / (l * h)));
    this.toile.width = Math.round(l * this.dpr);
    this.toile.height = Math.round(h * this.dpr);
    const vue = h < COUCHE.hauteur && l > h ? COUCHE.vue : MONDE.hauteur;
    this.k = Math.max((h * this.dpr) / vue, (l * this.dpr) / MONDE.largeur);
    this.vue.large = this.toile.width / this.k;
    this.vue.haut = this.toile.height / this.k;
    this.p.echelle(this.k);
    this.cadrer(1);
    if (this.fige) this.peindre();
  }
  /** La vue glisse vers Popcorn quand le village ne tient pas en entier. */
  private cadrer(part: number): void {
    if (!this.partie) return;
    const { heros: h } = this.partie;
    const { vue } = this;
    const milieu = (BANDE.gauche + BANDE.droite) / 2;
    const jeu = Math.max(0, (BANDE.droite - BANDE.gauche - vue.large) / 2);
    const x = milieu + Math.max(-jeu, Math.min(jeu, h.x - milieu)) - vue.large / 2;
    const y = Math.max(0, Math.min(MONDE.hauteur - vue.haut, h.y - vue.haut * 0.55));
    vue.x += (Math.max(0, Math.min(MONDE.largeur - vue.large, x)) - vue.x) * part;
    vue.y += (y - vue.y) * part;
  }

  // --- Une image ----------------------------------------------------------------------------------

  private readonly image = (maintenant: number): void => {
    this.boucle = requestAnimationFrame(this.image);
    const p = this.partie;
    if (!p) return;
    // Au plus quatre pas : après un à-coup, le jeu ralentit au lieu de sauter.
    let retard = Math.min(PAS * 4, (maintenant - this.avant) / 1000);
    if (retard < PAS * 0.6) return;
    this.avant = maintenant;
    const n = Math.max(1, Math.round(retard / PAS));
    retard = n * PAS;
    for (let i = 0; i < n; i++) avancer(p, this.diriger(), PAS);
    this.temps += retard;
    this.raconter(p);
    this.effets.avancer(retard);
    this.cadrer(1 - Math.exp(-5 * retard));
    this.suivi.compteur(p.poche);
    this.peindre();
    if (p.etat === 'joue' || this.annoncee) return;
    this.fin += retard;
    if (this.fin < FETE) return;
    this.annoncee = true;
    this.suivi.fini(p);
  };

  /** Les événements des règles deviennent des bruits et des éclaboussures. */
  private raconter(p: Partie): void {
    const { effets, sons } = this;
    for (const e of p.evenements) {
      if (e.quoi === 'tir') {
        sons.tir();
        effets.souffle(e.x, e.y, e.angle);
      } else if (e.quoi === 'eclate') {
        const { x, y, genre } = e.zombie;
        const gros = genre === 'citrouille';
        effets.soupe(x, y, genre === 'petit-pois' ? 'verte' : 'orange', gros ? 5 : 1);
        effets.cle(x, y - HAUTEURS[genre] / 2, gros ? 110 : 44);
        if (gros) effets.fete(x, y - 120, 40);
        sons.eclate();
      } else if (e.quoi === 'rouage') {
        effets.brille(e.x, e.y);
        sons.rouage(this.suite++);
      } else if (e.quoi === 'verse') {
        effets.verser(p.heros.x, p.heros.y - 70, e.x, e.y);
        sons.verse(p.machines.find((m) => m.x === e.x && m.y === e.y)?.verse ?? 0);
      } else if (e.quoi === 'construit') {
        this.pousses.set(e.machine, this.temps);
        effets.fete(e.machine.x, e.machine.y - 60, 18);
        sons.construit();
      } else if (e.quoi === 'eclair') {
        const [m, ...cibles] = e.points;
        const taille = p.machines.find((q) => q.genre === 'eclair')!.taille;
        effets.foudre([
          { x: m!.x, y: m!.y + 50 - MACHINES.eclair[taille - 1]! * 0.85 },
          ...cibles.map(({ x, y }) => ({ x, y: y - 40 })),
        ]);
        sons.eclair();
      } else if (e.quoi === 'mange') {
        effets.fete(USINE.x, USINE.y - 160, 6);
        effets.secouer(this.calme ? 0 : 0.3);
        sons.mange();
      } else if (e.quoi === 'sifflet') {
        const c = p.zombies.find((z) => z.genre === 'citrouille');
        if (c) for (let i = 0; i < 12; i++) effets.vapeur(c.x, c.y - 300, i * 0.52, 190, 70);
        sons.sifflet();
      } else if (e.quoi === 'patron') sons.patron();
      else if (e.quoi === 'etourdi') sons.etourdi();
      else if (e.quoi === 'gagne') effets.fete(USINE.x, USINE.y - 250, 50);
    }
    p.evenements.length = 0;
    const theiere = p.machines.find((m) => m.genre === 'theiere' && m.taille);
    if (theiere) {
      const k = theiere.taille - 1;
      const portee = THEIERE.portee[k]!;
      const proche = p.zombies.some((z) => Math.hypot(z.x - theiere.x, z.y - theiere.y) < portee);
      const bec = theiere.y + 60 - MACHINES.theiere[k]! * 0.6;
      if (proche && effets.rythme('theiere', 0.07))
        effets.vapeur(theiere.x - 40, bec, effets.sort() * 2 * Math.PI, portee * 0.95, 62);
    }
    if (effets.rythme('cheminee', 0.35))
      effets.vapeur(USINE.x + 92, USINE.y - 285, -1.3 + effets.sort() * 0.5, 110, 34);
  }

  private peindre(): void {
    const p = this.partie;
    if (!p) return;
    const { ctx, vue, k, effets } = this;
    const [sx, sy] = effets.secousse();
    this.p.placer(-vue.x * k + sx * k, -vue.y * k + sy * k);
    this.p.fond('village', MONDE.largeur, MONDE.hauteur, vue);
    effets.auSol();
    for (const m of p.machines) if (m.ouvert) this.carre(p, m);
    for (const r of p.rouages) {
      // Avant de disparaître, il clignote.
      if (r.vie < 3 && Math.sin(r.vie * 14) < -0.2) continue;
      const saut = Math.abs(Math.sin(this.temps * 3 + r.id)) * 8;
      this.p.ombre(r.x, r.y + 14, 38);
      this.p.poser(r.id % 2 ? 'rouage' : 'rouage-penche', r.x, r.y + 16 - saut, 44);
    }
    // Du plus loin au plus près : ce qui est devant cache ce qui est derrière.
    const debout: { y: number; peindre: () => void }[] = [
      { y: USINE.y + 60, peindre: () => this.usine(p) },
      { y: p.heros.y, peindre: () => this.heros(p) },
    ];
    for (const m of p.machines)
      if (m.taille) debout.push({ y: m.y + 40, peindre: () => this.machine(m) });
    for (const z of p.zombies) debout.push({ y: z.y, peindre: () => this.zombie(z) });
    for (const c of p.copains)
      debout.push({
        y: c.y,
        peindre: () => {
          const pas = Math.sin(this.temps * 16 + c.x * 0.05);
          this.p.ombre(c.x, c.y, 50);
          this.p.copain(c.x, c.y - Math.abs(pas) * 7, c.sens, pas * 0.1);
        },
      });
    debout.sort((a, b) => a.y - b.y);
    for (const d of debout) d.peindre();
    for (const t of p.tirs)
      this.p.poser(
        `mais-${((Math.round(t.vie * 50) % 3) + 1) as 1 | 2 | 3}`,
        t.x,
        t.y + 17,
        34,
        t.vie * 22,
      );
    effets.enLAir();
    for (const m of p.machines) if (m.ouvert) this.prix(p, m);
    for (const z of p.zombies)
      if (z.genre === 'citrouille')
        this.p.jauge(
          z.x,
          Math.max(this.vue.y + 34, z.y - HAUTEURS.citrouille - 26),
          190,
          z.pv / ZOMBIES.citrouille.pv,
        );
    this.p.jauge(USINE.x + 18, USINE.y + 128, 190, p.popcorn / USINE.popcorn, 'mais-1');
    this.fleche(p);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private zombie(z: Zombie): void {
    const h = HAUTEURS[z.genre];
    const gros = z.genre === 'citrouille';
    const rythme = this.temps * (gros ? 4 : z.elan ? 15 : 7.5) + z.id * 1.7;
    // Un coup reçu : il s'aplatit un instant.
    const coup = z.touche < 0.12 ? 1 - z.touche / 0.12 : 0;
    this.p.ombre(z.x, z.y, h * 0.62);
    this.p.poser(z.genre, z.x, z.y - Math.abs(Math.sin(rythme)) * h * 0.05, h, {
      angle: Math.sin(rythme) * (gros ? 0.04 : 0.1),
      // Le petit pois est dessiné dans l'autre sens.
      miroir: z.sens > 0 !== (z.genre === 'petit-pois'),
      large: 1 + coup * (gros ? 0.05 : 0.22),
      haut: 1 - coup * (gros ? 0.04 : 0.18),
    });
  }

  private heros(p: Partie): void {
    const h = p.heros;
    const [c, s] = [Math.cos(h.angle), Math.sin(h.angle)];
    const cote = s < -0.5 ? 'dos' : s > 0.5 ? 'face' : 'cote';
    const pas = h.marche && Math.sin(this.temps * 14) > 0 ? 2 : 1;
    const saut = h.marche ? Math.abs(Math.cos(this.temps * 14)) * 9 : Math.sin(this.temps * 3) * 2;
    // Tranquille après un choc : il clignote, les zombies l'ignorent.
    if (h.tranquille && !h.etourdi && Math.sin(this.temps * 30) < -0.3) return;
    this.p.ombre(h.x, h.y, 92);
    this.p.poser(`popcorn-${cote}-${pas}`, h.x, h.y - saut, 156, {
      miroir: c < 0,
      angle: h.etourdi ? Math.sin(this.temps * 22) * 0.16 : 0,
    });
    if (h.etourdi)
      for (let i = 0; i < 3; i++) {
        const a = this.temps * 7 + (i * 2 * Math.PI) / 3;
        this.p.poser('mais-2', h.x + Math.cos(a) * 54, h.y - 145 + Math.sin(a) * 16, 26);
      }
  }

  private usine(p: Partie): void {
    this.p.ombre(USINE.x, USINE.y + 52, 270);
    const souffle = 1 + Math.sin(this.temps * 2.4) * 0.008;
    this.p.poser('usine', USINE.x, USINE.y + 90, 350, { haut: souffle });
    if (p.popcorn / USINE.popcorn < 0.35 && this.effets.rythme('alerte', 0.25))
      this.effets.vapeur(USINE.x - 60, USINE.y - 60, -1.6, 120, 40);
  }

  private machine(m: Machine): void {
    const age = this.temps - (this.pousses.get(m) ?? -9);
    const elan = this.calme || age > 0.7 ? 1 : 1 + Math.sin(age * 16) * 0.22 * (1 - age / 0.7);
    this.p.poser(image(m), m.x, m.y + 62, MACHINES[m.genre][m.taille - 1]!, {
      haut: elan,
      large: 2 - elan,
    });
  }

  /** L'emplacement au sol : des tirets, et une lueur qui monte avec les rouages versés. */
  private carre(p: Partie, m: Machine): void {
    if (reste(m) === null) return;
    const c = CHANTIER.cote;
    this.p.carre(m.x, m.y, c, m.verse / m.prix[m.taille]!, dessus(p.heros, m));
    if (!m.taille)
      this.p.poser(image(m), m.x, m.y + 26, MACHINES[m.genre][0] * 0.62, { voile: 0.55 });
  }
  private prix(p: Partie, m: Machine): void {
    const n = reste(m);
    if (n !== null) this.p.etiquette(m.x, m.y + (m.taille ? 88 : 54), n, p.poche >= n);
  }

  /** Tant que rien n'est construit, une flèche montre où dépenser. */
  private fleche(p: Partie): void {
    const m = p.machines[0]!;
    if (m.taille || p.poche < reste(m)! || dessus(p.heros, m)) return;
    this.p.fleche(m.x, m.y - 90 - Math.abs(Math.sin(this.temps * 5)) * 26);
  }
}
