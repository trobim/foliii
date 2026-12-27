import {
  aChoisir,
  allerVers,
  avancer,
  CHANTIER,
  commencer,
  dessus,
  enChemin,
  gros,
  EXPERT,
  MONDE,
  PRIX_MACHINES,
  reste,
  Robot,
  THEIERE,
  tracer,
  USINE,
  VENTILO,
  type GenreMachine,
  type GenreZombie,
  type Machine,
  type Manette,
  type Niveau,
  type Partie,
  type Zombie,
} from '../regles';
import { COUCHE, DEBOUT, type NomImage, type Paysage, type Planche } from '../images';
import type { Sons } from '../sons';
import { Effets } from './effets';
import { compterPas, PAS } from './pas';
import { Pinceau } from './pinceau';

/** Le champ de bataille : l'écran le montre en entier. S'il ne tient pas, la vue suit Popcorn. */
const CHAMP = { gauche: 876, droite: 1876, haut: 0, bas: 1500 } as const;
/** Le doigt a bougé d'autant de pixels : il ne touche plus, il guide. */
const GLISSE = 14;
/** La fête d'une machine qui grandit, en secondes. */
const EVEIL = 1;
/** Assez net sur tous les écrans, sans en demander trop aux grandes tablettes. */
const PIXELS = 2_400_000;
/** De combien, sur la route, on voit les légumes avant leur départ : de quoi dépasser le haut de l'écran. */
const APERCU = 800;
/** Pixels par pas du village sous lesquels les prix seraient trop petits. */
const PRIX_LISIBLE = 0.4;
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
  radis: 128,
  chou: 158,
  bruxelles: 68,
};
/** Ceux qui sont dessinés dans l'autre sens. */
const RETOURNES: ReadonlySet<GenreZombie> = new Set(['petit-pois']);
/** Ceux qui font de la soupe verte. */
const VERTS: ReadonlySet<GenreZombie> = new Set(['petit-pois', 'chou', 'bruxelles']);
/** Un géant est un légume ordinaire, vu de très près. */
const hauteur = (z: Zombie): number =>
  z.geant ? 190 + HAUTEURS[z.genre] * 0.75 : HAUTEURS[z.genre];
const MACHINES: Readonly<Record<GenreMachine, readonly [number, number, number]>> = {
  tour: [185, 260, 340],
  theiere: [130, 190, 260],
  eclair: [160, 230, 315],
  atelier: [110, 155, 240],
  catapulte: [140, 195, 260],
  caramel: [135, 195, 265],
  ventilo: [135, 195, 265],
};
const image = (m: Machine): NomImage => `${m.genre!}-${Math.max(1, m.taille) as 1 | 2 | 3}`;

export interface Suivi {
  compteur(rouages: number): void;
  /** À chaque image. */
  temps(partie: Partie): void;
  /** On a touché un carré libre : quelle machine y mettre ? */
  choisir(machine: Machine): void;
  /** Le jeu attend un bonus. */
  bonus(partie: Partie): void;
  /** Gagné, tout de suite : la page peut se fermer pendant la fête. */
  gagne(partie: Partie): void;
  /** Gagné ou perdu, une fois la fête finie. */
  fini(partie: Partie): void;
}

export class Scene {
  partie: Partie | null = null;
  /** Le relevé de la partie, seconde après seconde, pour un défi. */
  releve: number[] = [];
  calme = false;
  robot = false;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly p: Pinceau;
  private readonly effets: Effets;
  private joueur = new Robot(EXPERT);
  private paysage!: Paysage;
  /** Le clavier mène Popcorn, pas le doigt. */
  private clavier = false;
  private fige = true;
  private dpr = 1;
  /** Ce que les boutons du haut cachent, en pas du village. */
  private bandeau = 0;
  /** Écran debout : le paysage continue en haut et en bas ; couché, sur les côtés. */
  private debout = true;
  private k = 1;
  private vue = { x: CHAMP.gauche, y: 0, large: 0, haut: 0 };
  private temps = 0;
  private avant = 0;
  private boucle = 0;
  private fin = 0;
  private annoncee = false;
  /** Le temps écoulé qui ne fait pas encore un pas. */
  private reste = 0;
  /** Quand chaque machine a grandi, pour qu'elle rebondisse. */
  private readonly pousses = new Map<Machine, number>();
  private suite = 0;
  /** Le doigt posé : là où il a touché, et s'il a glissé depuis. */
  private doigt: { id: number; x: number; y: number; guide: boolean } | null = null;
  /** Quand l'endroit visé a été touché, pour le rond qui rebondit. */
  private vise = 0;
  private readonly touches = new Set<string>();

  constructor(
    private readonly toile: HTMLCanvasElement,
    images: Planche,
    private readonly sons: Sons,
    private readonly suivi: Suivi,
    /** Les boutons du haut : le champ se montre en dessous. */
    private readonly barre: HTMLElement,
  ) {
    this.ctx = toile.getContext('2d', { alpha: false })!;
    this.p = new Pinceau(this.ctx, images);
    this.effets = new Effets(this.p);
    new ResizeObserver(() => this.mesurer()).observe(toile);
    this.ecouter();
  }

  /** `rouages` : pour les essais, une poche déjà pleine. */
  ouvrir(niveau: Niveau, paysage: Paysage, rouages = 0): void {
    this.paysage = paysage;
    this.partie = commencer(niveau);
    this.partie.poche += rouages;
    this.releve = [];
    this.joueur = new Robot(EXPERT);
    this.effets.vider();
    this.pousses.clear();
    this.temps = this.fin = 0;
    this.annoncee = false;
    this.lacher();
    this.touches.clear();
    this.mesurer();
    this.suivi.compteur(this.partie.poche);
  }
  /** Le niveau est fini ou quitté : on revient à la carte. */
  fermer(): void {
    this.gele = true;
    this.partie = null;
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
    this.reste = 0;
    this.boucle = requestAnimationFrame(this.image);
  }

  // --- Le doigt et le clavier ---------------------------------------------------------------------

  private ecouter(): void {
    const { toile } = this;
    toile.addEventListener('pointerdown', (e) => {
      this.sons.reveiller();
      this.clavier = false;
      if (this.doigt) return;
      toile.setPointerCapture(e.pointerId);
      this.doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, guide: false };
      this.sons.vise();
      this.viser(e, true);
      this.vise = this.temps;
    });
    // Le doigt reste posé et glisse : Popcorn le suit.
    toile.addEventListener('pointermove', (e) => {
      const d = this.doigt;
      if (d?.id !== e.pointerId) return;
      d.guide ||= Math.hypot(e.clientX - d.x, e.clientY - d.y) > GLISSE;
      if (d.guide) this.viser(e, false);
    });
    for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      toile.addEventListener(fin, (e) => {
        if (this.doigt?.id === e.pointerId) this.lacher();
      });
    toile.addEventListener('contextmenu', (e) => e.preventDefault());
    toile.addEventListener('keydown', (e) => {
      if (!/^(Arrow|Key[WASD])/.test(e.code)) return;
      e.preventDefault();
      this.clavier = true;
      this.touches.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.touches.delete(e.code));
    window.addEventListener('blur', () => this.touches.clear());
  }
  private viser(e: PointerEvent, touche: boolean): void {
    const p = this.partie;
    if (!p || p.etat !== 'joue') return;
    const x = this.vue.x + (e.offsetX * this.dpr) / this.k;
    const y = this.vue.y + (e.offsetY * this.dpr) / this.k;
    // Une machine se touche en entier, de sa pointe à son prix.
    const machine = touche
      ? p.machines
          .filter((m) => {
            const h = m.taille ? MACHINES[m.genre!][m.taille - 1]! : 130;
            return m.ouvert && Math.abs(x - m.x) < 100 && y > m.y + 50 - h && y < m.y + 135;
          })
          .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]
      : undefined;
    if (machine && aChoisir(p, machine)) this.suivi.choisir(machine);
    else allerVers(p, x, y, machine);
  }
  /** Le choix est fait : Popcorn va bâtir. */
  batir(m: Machine): void {
    if (!this.partie) return;
    allerVers(this.partie, m.x, m.y, m);
    this.vise = this.temps;
  }
  private lacher(): void {
    this.doigt = null;
  }
  private diriger(): Manette {
    if (this.robot && this.partie) return this.joueur.jouer(this.partie, PAS);
    const tient = (...codes: string[]): number => Number(codes.some((c) => this.touches.has(c)));
    const x = tient('ArrowRight', 'KeyD') - tient('ArrowLeft', 'KeyA');
    const y = tient('ArrowDown', 'KeyS') - tient('ArrowUp', 'KeyW');
    const l = Math.hypot(x, y);
    return l ? { x: x / l, y: y / l } : { x: 0, y: 0 };
  }

  // --- La vue -------------------------------------------------------------------------------------

  private mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    this.dpr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(PIXELS / (l * h)));
    this.toile.width = Math.round(l * this.dpr);
    this.toile.height = Math.round(h * this.dpr);
    // Tout le champ, sous les boutons ; sans jamais dépasser ce qui est peint.
    const debout = h > l;
    const boutons = debout ? this.barre.offsetTop + this.barre.offsetHeight : 0;
    const peint = debout
      ? { large: DEBOUT.large, haut: DEBOUT.haut + MONDE.hauteur + DEBOUT.bas }
      : { large: MONDE.largeur + 2 * COUCHE.cote, haut: MONDE.hauteur };
    const k = Math.max(
      Math.min(l / (CHAMP.droite - CHAMP.gauche), (h - boutons) / (CHAMP.bas - CHAMP.haut)),
      l / peint.large,
      h / peint.haut,
    );
    this.k = k * this.dpr;
    this.bandeau = boutons / k;
    this.debout = debout;
    this.vue.large = this.toile.width / this.k;
    this.vue.haut = this.toile.height / this.k;
    this.p.echelle(this.k);
    this.cadrer(1);
    if (this.fige) this.peindre();
  }
  /** Le champ au milieu de l'écran ; la vue glisse vers Popcorn quand il ne tient pas en entier. */
  private cadrer(part: number): void {
    if (!this.partie) return;
    const { heros } = this.partie;
    const { vue, bandeau, debout } = this;
    const viser = (de: number, a: number, voit: number, suivi: number): number => {
      const jeu = Math.max(0, (a - de - voit) / 2);
      const milieu = (de + a) / 2;
      return milieu + Math.max(-jeu, Math.min(jeu, suivi - milieu)) - voit / 2;
    };
    const dans = (v: number, de: number, a: number): number => Math.max(de, Math.min(a, v));
    const [haut, bas, cote] = debout ? [DEBOUT.haut, DEBOUT.bas, 0] : [0, 0, COUCHE.cote];
    const x = viser(CHAMP.gauche, CHAMP.droite, vue.large, heros.x);
    const y = viser(CHAMP.haut, CHAMP.bas, vue.haut - bandeau, heros.y) - bandeau;
    vue.x += (dans(x, -cote, MONDE.largeur + cote - vue.large) - vue.x) * part;
    vue.y += (dans(y, -haut, MONDE.hauteur + bas - vue.haut) - vue.y) * part;
  }

  // --- Une image ----------------------------------------------------------------------------------

  private readonly image = (maintenant: number): void => {
    this.boucle = requestAnimationFrame(this.image);
    const p = this.partie;
    if (!p) return;
    const { n, reste } = compterPas(this.reste, Math.max(0, maintenant - this.avant) / 1000);
    this.avant = maintenant;
    this.reste = reste;
    if (!n) return;
    const retard = n * PAS;
    for (let i = 0; i < n; i++) {
      avancer(p, this.diriger(), PAS);
      tracer(this.releve, p);
    }
    this.temps += retard;
    this.raconter(p);
    this.effets.avancer(retard);
    this.cadrer(1 - Math.exp(-5 * retard));
    this.suivi.compteur(p.poche);
    this.suivi.temps(p);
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
        const enorme = gros(e.zombie);
        effets.soupe(x, y, VERTS.has(genre) ? 'verte' : 'orange', enorme ? 5 : 1);
        effets.cle(x, y - hauteur(e.zombie) / 2, enorme ? 110 : 44);
        if (enorme) effets.fete(x, y - 120, 40);
        sons.eclate();
      } else if (e.quoi === 'rouage') {
        effets.brille(e.x, e.y);
        sons.rouage(this.suite++);
      } else if (e.quoi === 'verse') {
        effets.verser(p.heros.x, p.heros.y - 70, e.x, e.y);
        sons.verse(p.machines.find((m) => m.x === e.x && m.y === e.y)?.verse ?? 0);
      } else if (e.quoi === 'construit') {
        this.pousses.set(e.machine, this.temps);
        effets.fete(e.machine.x, e.machine.y - 90, 14 + e.machine.taille * 14);
        effets.onde(e.machine.x, e.machine.y, 190 + e.machine.taille * 110);
        effets.secouer(this.calme ? 0 : 0.12 + e.machine.taille * 0.06);
        sons.construit(e.machine.taille);
      } else if (e.quoi === 'eclair') {
        const [m, ...cibles] = e.points;
        const taille = p.machines.find((q) => q.x === m!.x && q.y === m!.y)!.taille;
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
      } else if (e.quoi === 'lance') {
        effets.souffle(e.x + 20, e.y - 110, -1.2);
        sons.lance();
      } else if (e.quoi === 'boum') {
        effets.onde(e.x, e.y, 150);
        effets.fete(e.x, e.y - 20, 9);
        sons.boum();
      } else if (e.quoi === 'caramel') sons.caramel();
      else if (e.quoi === 'souffle') {
        const { x, y, taille } = e.machine;
        const loin = VENTILO.portee[taille - 1]!;
        effets.onde(x, y, loin);
        for (let i = 0; i < 12; i++) effets.vapeur(x, y - 60, i * 0.52, loin, 40);
        sons.vent();
      } else if (e.quoi === 'choisir') {
        if (this.clavier) this.suivi.choisir(e.machine);
      } else if (e.quoi === 'bonus') {
        if (!this.robot) this.suivi.bonus(p);
      } else if (e.quoi === 'gele') sons.gele();
      else if (e.quoi === 'tresor') sons.tresor();
      else if (e.quoi === 'patron') sons.patron();
      else if (e.quoi === 'etourdi') sons.etourdi();
      else if (e.quoi === 'gagne') {
        effets.fete(USINE.x, USINE.y - 250, 50);
        this.suivi.gagne(p);
      }
    }
    p.evenements.length = 0;
    for (const theiere of p.machines) {
      if (theiere.genre !== 'theiere' || !theiere.taille) continue;
      const k = theiere.taille - 1;
      const portee = THEIERE.portee[k]!;
      const proche = p.zombies.some((z) => Math.hypot(z.x - theiere.x, z.y - theiere.y) < portee);
      const bec = theiere.y + 60 - MACHINES.theiere[k]! * 0.6;
      if (proche && effets.rythme(`theiere-${theiere.x}-${theiere.y}`, 0.07))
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
    this.p.fond(this.paysage, this.debout, vue);
    effets.auSol();
    for (const f of p.flaques) this.p.flaque(f.x, f.y, f.rayon, Math.min(1, f.vie));
    for (const m of p.machines) if (m.ouvert) this.carre(p, m);
    this.but(p);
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
    // Au-dessus du départ de la route, on voit déjà arriver les suivants.
    for (const z of [...enChemin(p, APERCU), ...p.zombies])
      debout.push({ y: z.y, peindre: () => this.zombie(z) });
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
        p.bonus.has('gros') && t.degats > 1 ? 58 : 34,
        t.vie * 22,
      );
    // Le gros popcorn de la catapulte monte, puis retombe sur son ombre.
    for (const o of p.obus) {
      const part = o.age / o.duree;
      const x = o.de.x + (o.x - o.de.x) * part;
      const y = o.de.y + (o.y - o.de.y) * part - Math.sin(part * Math.PI) * 190;
      this.p.ombre(o.x, o.y, o.rayon * (0.4 + part * 0.8));
      this.p.poser('mais-1', x, y + 38, 76, part * 9);
    }
    effets.enLAir();
    for (const m of p.machines) if (m.ouvert) this.prix(p, m);
    for (const z of p.zombies)
      if (gros(z))
        this.p.jauge(
          z.x,
          Math.max(this.vue.y + this.bandeau + 34, z.y - hauteur(z) - 26),
          190,
          z.pv / z.fiche.pv,
        );
    this.p.jauge(USINE.x + 18, USINE.y + 128, 190, p.popcorn / USINE.popcorn, 'mais-1');
    this.fleche(p);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private zombie(z: Zombie): void {
    const h = hauteur(z);
    const enorme = gros(z);
    const gele = this.partie!.gel > 0;
    const rythme = (gele ? 0 : this.temps) * (enorme ? 4 : z.elan ? 15 : 7.5) + z.id * 1.7;
    // Un coup reçu : il s'aplatit un instant.
    const coup = z.touche < 0.12 ? 1 - z.touche / 0.12 : 0;
    this.p.ombre(z.x, z.y, h * 0.62);
    this.p.poser(z.genre, z.x, z.y - Math.abs(Math.sin(rythme)) * h * 0.05, h, {
      angle: Math.sin(rythme) * (enorme ? 0.04 : 0.1),
      miroir: z.sens > 0 !== RETOURNES.has(z.genre),
      large: 1 + coup * (enorme ? 0.05 : 0.22),
      haut: 1 - coup * (enorme ? 0.04 : 0.18),
      // Gelé : tout givré.
      ...(gele && { blanc: 0.5 }),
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

  /** Où en est la fête de cette machine : de 0 à 1, ou 1 quand elle est finie. */
  private eveil(m: Machine): number {
    return Math.min(1, (this.temps - (this.pousses.get(m) ?? -9)) / EVEIL);
  }
  private machine(m: Machine): void {
    const t = this.eveil(m);
    const h = MACHINES[m.genre!][m.taille - 1]!;
    if (t < 1) this.p.rayons(m.x, m.y + 40 - h / 2, h * 0.95, this.temps, 1 - t);
    // Elle jaillit du sol toute blanche, dépasse sa taille, puis se pose en rebondissant.
    const elan =
      t === 1 || this.calme
        ? 1
        : 1 - Math.exp(-7 * t) * Math.cos(t * 15) * (m.taille > 1 ? 0.5 : 1);
    this.p.poser(image(m), m.x, m.y + 62, h, {
      haut: elan,
      large: 0.5 + elan / 2,
      blanc: Math.max(0, 1 - t * 2.2),
    });
  }

  /** L'emplacement au sol : des tirets, et une lueur qui monte avec les rouages versés. */
  private carre(p: Partie, m: Machine): void {
    const c = CHANTIER.cote;
    if (!m.genre) {
      this.p.carre(m.x, m.y, c, 0, dessus(p.heros, m));
      this.p.plus(m.x, m.y);
      return;
    }
    if (reste(m) === null) return;
    this.p.carre(m.x, m.y, c, m.verse / m.prix[m.taille]!, dessus(p.heros, m));
    if (!m.taille)
      this.p.poser(image(m), m.x, m.y + 26, MACHINES[m.genre][0] * 0.62, { voile: 0.55 });
  }
  /** Sous la machine : trois petits rouages pour sa taille, et le prix de la suivante. */
  private prix(p: Partie, m: Machine): void {
    const n = reste(m);
    const y = m.y + (m.taille ? 84 : 54);
    if (m.taille) this.p.tailles(m.x, y, m.taille, this.eveil(m));
    if (n === null) return;
    const assez = p.poche >= n;
    const bat = assez && !this.calme ? 1 + Math.sin(this.temps * 7) * 0.07 : 1;
    // De loin, le prix grossit : il se lit sur tous les écrans.
    const loupe = Math.max(1, Math.min(1.6, PRIX_LISIBLE / (this.k / this.dpr)));
    this.p.etiquette(m.x, y + (m.taille ? 44 : 0) + (loupe - 1) * 25, n, assez, bat * loupe);
    // De quoi la faire grandir : une flèche verte saute au-dessus d'elle.
    if (assez && m.taille && !dessus(p.heros, m) && this.eveil(m) === 1)
      this.p.grandir(
        m.x,
        m.y + 40 - MACHINES[m.genre!][m.taille - 1]! - Math.abs(Math.sin(this.temps * 4)) * 16,
      );
  }

  /** L'endroit touché, et le chemin jusqu'à lui. */
  private but(p: Partie): void {
    const { but, x, y } = p.heros;
    if (!but || p.etat !== 'joue') return;
    this.p.chemin(x, y, but.x, but.y, this.temps);
    this.p.cible(but.x, but.y, this.temps - this.vise);
  }

  /** Tant que rien n'est construit, une flèche montre où dépenser. */
  private fleche(p: Partie): void {
    const m = p.machines[0]!;
    if (p.machines.some((q) => q.taille) || p.poche < PRIX_MACHINES.tour[0]! || dessus(p.heros, m))
      return;
    this.p.fleche(m.x, m.y - 90 - Math.abs(Math.sin(this.temps * 5)) * 26);
  }
}
