import type { NomImage, Planche } from '../images';
import {
  avancer,
  BON,
  doitSauter,
  piloter,
  sauter,
  SAUT,
  CLIENT,
  commencer,
  milieu,
  placeChose,
  placeClient,
  POPCORN,
  servis,
  TRICYCLE,
  viser,
  vitesse,
  type Evenement,
  type Niveau,
  type Partie,
} from '../regles';
import type { Sons } from '../sons';
import { Decor, Fond, ombre } from './decor';

/** Largeur et hauteur du monde toujours visibles, en pas. */
const VUE = { large: 412, haut: 640 } as const;
/** Place gardée sous le tricycle pour les pouces, en pas ; et sa hauteur la plus basse (1 : en bas). */
const POUCES = 215;
const PLACE = 0.76;
/** Du milieu de la manette jusqu'à la braquer à fond, en pixels. */
const COURSE = 46;
/** Assez net sur tous les écrans, sans en demander trop aux grandes tablettes. */
const PIXELS = 2_400_000;
/** Entre la ligne d'arrivée et la fenêtre de fin. */
const FETE = 1.7;

/** Les places du popcorn dans la carriole : on voit d'un coup d'œil ce qu'il reste. */
const PLACES: readonly (readonly [number, number])[] = [
  [-14, 12],
  [12, 14],
  [0, 3],
  [-15, -7],
  [14, -6],
  [0, 17],
  [-5, -14],
  [8, -15],
  [-8, 6],
  [9, 5],
  [-1, -5],
  [2, 11],
];

interface Envol {
  nom: NomImage;
  x: number;
  y: number;
  vx: number;
  vy: number;
  taille: number;
  tourne: number;
  age: number;
  vie: number;
  /** Popcorn servi : il file vers ce point au lieu de retomber. */
  vers?: readonly [number, number];
}

export interface Suivi {
  /** Le popcorn ou les clients servis ont changé. */
  compteurs(partie: Partie): void;
  /** La ligne est passée : on sauvegarde tout de suite. */
  conclu(partie: Partie): void;
  /** La fête est finie : place à la fenêtre. */
  fini(partie: Partie): void;
}

/** Le rond jaune d'un client, peint une fois. */
const rond = ((): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = 260;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(130, 130, 30, 130, 130, 128);
  d.addColorStop(0, 'rgba(255, 226, 110, 0.75)');
  d.addColorStop(0.72, 'rgba(255, 210, 70, 0.55)');
  d.addColorStop(1, 'rgba(255, 210, 70, 0)');
  g.fillStyle = d;
  g.fillRect(0, 0, 260, 260);
  g.beginPath();
  g.arc(130, 130, 100, 0, 7);
  g.strokeStyle = '#ffc52e';
  g.lineWidth = 13;
  g.stroke();
  g.strokeStyle = '#fff3bf';
  g.lineWidth = 4;
  g.stroke();
  return c;
})();

export class Scene {
  partie: Partie | null = null;
  calme = false;
  robot = false;
  private readonly ctx: CanvasRenderingContext2D;
  private decor!: Decor;
  private fond: Fond | null = null;
  private fige = false;
  private dpr = 1;
  private place = PLACE;
  private k = 1;
  private large = 0;
  private haut = 0;
  private temps = 0;
  private avant = 0;
  private boucle = 0;
  private conclue = false;
  /** L'angle de la carriole suit celui du guidon avec un peu de retard. */
  private angleCarriole = 0;
  private envols: Envol[] = [];
  private joies: number[] = [];
  private pouce: number | null = null;
  private braque = 0;
  private readonly touches = new Set<string>();

  constructor(
    private readonly toile: HTMLCanvasElement,
    /** Le rond du coin, en bas à gauche, et son bouton qui suit le pouce. */
    private readonly manette: HTMLElement,
    private readonly images: Planche,
    private readonly sons: Sons,
    private readonly suivi: Suivi,
  ) {
    this.ctx = toile.getContext('2d', { alpha: false })!;
    new ResizeObserver(() => this.mesurer()).observe(toile);
    this.ecouter();
  }

  ouvrir(niveau: Niveau): void {
    this.fermer();
    this.partie = commencer(niveau);
    this.decor = new Decor(niveau, this.images, this.ctx, [
      ...niveau.clients,
      // La porte d'arrivée a besoin de place des deux côtés.
      { s: niveau.longueur, cote: -1 },
      { s: niveau.longueur, cote: 1 },
    ]);
    this.envols = [];
    this.joies = niveau.clients.map(() => -1);
    this.angleCarriole = this.temps = 0;
    this.conclue = false;
    this.lacher();
    this.touches.clear();
    this.mesurer();
    this.suivi.compteurs(this.partie);
    this.relancer();
  }
  fermer(): void {
    cancelAnimationFrame(this.boucle);
    this.partie = null;
    this.fond = null;
  }
  /** Figé, plus rien ne tourne : une pause ne coûte rien au téléphone. */
  set gele(oui: boolean) {
    this.fige = oui;
    if (oui) this.lacher();
    this.relancer();
  }
  private relancer(): void {
    cancelAnimationFrame(this.boucle);
    if (this.fige || !this.partie) return;
    this.avant = performance.now();
    this.boucle = requestAnimationFrame(this.image);
  }

  // --- Le pouce et le clavier ---------------------------------------------------------------------

  private ecouter(): void {
    const { toile } = this;
    toile.addEventListener('pointerdown', (e) => {
      if (!this.partie) return;
      this.sons.reveiller();
      toile.setPointerCapture(e.pointerId);
      // La moitié gauche tient le guidon, la droite saute : le pouce ne quitte jamais son coin.
      if (e.clientX > toile.clientWidth / 2) this.sauter();
      else if (this.pouce === null) {
        this.pouce = e.pointerId;
        this.tenir(e.clientX);
      }
    });
    toile.addEventListener('pointermove', (e) => {
      if (this.pouce === e.pointerId) this.tenir(e.clientX);
    });
    const lever = (e: PointerEvent): void => {
      if (this.pouce === e.pointerId) this.lacher();
    };
    toile.addEventListener('pointerup', lever);
    toile.addEventListener('pointercancel', lever);
    toile.addEventListener('keydown', (e) => {
      if (![' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') this.touches.add(e.key);
      else if (!e.repeat) this.sauter();
    });
    toile.addEventListener('keyup', (e) => this.touches.delete(e.key));
    toile.addEventListener('blur', () => this.touches.clear());
  }

  private sauter(): void {
    if (this.partie) sauter(this.partie);
  }
  /** Le pouce à `x` : plus il est loin du milieu de la manette, plus on tourne. */
  private tenir(x: number): void {
    const r = this.manette.getBoundingClientRect();
    const d = Math.min(1, Math.max(-1, (x - r.left - r.width / 2) / COURSE));
    // Un petit creux au milieu : le pouce posé ne fait pas zigzaguer.
    this.braque = Math.abs(d) < 0.08 ? 0 : d;
    this.manette.style.setProperty('--braque', `${d * COURSE * 0.8}px`);
  }
  private lacher(): void {
    this.pouce = null;
    this.braque = 0;
    this.manette.style.setProperty('--braque', '0px');
  }

  private diriger(p: Partie): void {
    if (this.robot) {
      piloter(p, (viser(p, BON.vue) - p.x) / 60);
      if (doitSauter(p)) sauter(p);
      return;
    }
    const sens = Number(this.touches.has('ArrowRight')) - Number(this.touches.has('ArrowLeft'));
    piloter(p, sens || this.braque);
  }

  // --- La boucle ----------------------------------------------------------------------------------

  private mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(PIXELS / (l * h)));
    this.toile.width = Math.round(l * this.dpr);
    this.toile.height = Math.round(h * this.dpr);
    this.k = Math.min(l / VUE.large, h / VUE.haut);
    this.large = l / this.k;
    this.haut = h / this.k;
    // Sur un téléphone debout, il roule plus haut, au-dessus des pouces.
    this.place = this.large < this.haut ? Math.min(PLACE, 1 - POUCES / this.haut) : PLACE;
    if (!this.partie) return;
    this.fond = new Fond(this.decor, this.toile.width, this.k * this.dpr);
    this.dessiner(this.partie);
  }

  private readonly image = (maintenant: number): void => {
    this.boucle = requestAnimationFrame(this.image);
    const p = this.partie;
    // Un écran à 120 images par seconde n'en demande pas tant : une sur deux suffit.
    if (!p || maintenant - this.avant < 10) return;
    let reste = Math.min(0.1, (maintenant - this.avant) / 1000);
    this.avant = maintenant;
    while (reste > 0) {
      const dt = Math.min(reste, 1 / 60);
      reste -= dt;
      this.temps += dt;
      this.diriger(p);
      avancer(p, dt);
      for (const e of p.evenements.splice(0)) this.montrer(p, e);
      this.animer(p, dt);
    }
    this.dessiner(p);
    if (this.conclue) return;
    if (p.etat === 'panne' || (p.etat === 'arrive' && p.depuis > FETE)) {
      this.conclue = true;
      this.suivi.fini(p);
    }
  };

  private animer(p: Partie, dt: number): void {
    // En turbo, le popcorn saute de la carriole… sans jamais en manquer.
    if (p.turbo > 0 && !this.calme && Math.random() < dt * 16)
      this.envoyer(this.grain(Math.floor(Math.random() * 4)), p.x, p.s - 60, {
        vx: (Math.random() - 0.5) * 160,
        vy: -vitesse(p) * 0.4,
      });
    const cap = this.cap(p);
    this.angleCarriole += (cap * 0.6 - this.angleCarriole) * Math.min(1, dt * 5);
    for (const e of this.envols) {
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (!e.vers) e.vy += 420 * dt;
    }
    this.envols = this.envols.filter((e) => e.age < e.vie);
  }

  private envoyer(nom: NomImage, x: number, s: number, plus: Partial<Envol> = {}): void {
    this.envols.push({
      nom,
      x,
      y: -s,
      vx: 0,
      vy: 0,
      taille: 20,
      tourne: Math.random() * 6,
      age: 0,
      vie: 0.8,
      ...plus,
    });
  }
  private gerbe(p: Partie, combien: number): void {
    for (let i = 0; i < combien; i++)
      this.envoyer(this.grain(i), p.x, p.s - 50, {
        vx: (Math.random() - 0.5) * 260,
        vy: -120 - Math.random() * 160 - vitesse(p) * 0.6,
      });
  }
  private readonly grain = (i: number): NomImage => `popcorn-${((i % 4) + 1) as 1 | 2 | 3 | 4}`;

  private montrer(p: Partie, e: Evenement): void {
    const { sons, suivi } = this;
    switch (e.quoi) {
      case 'servi': {
        const c = p.niveau.clients[e.client]!;
        const x = placeClient(p.niveau, c) + c.cote * 14;
        this.joies[e.client] = this.temps;
        for (let i = 0; i < 3; i++)
          this.envoyer(this.grain(i), p.x, p.s - 40, {
            vers: [x, -c.s - 40],
            vie: 0.34 + i * 0.07,
            taille: 22,
          });
        this.envoyer('coeur', x, c.s + 70, {
          vy: -60,
          vers: [x, -c.s - 130],
          vie: 1,
          tourne: 0,
          taille: 30,
        });
        sons.servi(e.suite);
        break;
      }
      case 'flaque':
        this.gerbe(p, 3);
        sons.plouf();
        break;
      case 'pigeon':
        this.gerbe(p, 2);
        sons.pigeon();
        break;
      case 'sac':
        this.gerbe(p, 6);
        sons.sac();
        break;
      case 'grain': {
        sons.grain(e.chose);
        break;
      }
      case 'buche': {
        const c = p.niveau.choses[e.chose]!;
        // En turbo, elle vole ; sinon elle roule et lui tombe.
        if (p.turbo > 0)
          this.envoyer('buche', placeChose(p.niveau, c, 0), c.s, {
            vx: 160,
            vy: -vitesse(p) - 260,
            taille: 2 * c.demi!,
            tourne: 0,
          });
        sons.buche();
        break;
      }
      case 'saute':
        sons.saute();
        break;
      case 'turbo':
        this.gerbe(p, this.calme ? 4 : 14);
        sons.turbo();
        break;
      case 'alerte':
        sons.alerte();
        break;
      case 'tombe':
        this.gerbe(p, this.calme ? 4 : 12);
        sons.tombe();
        break;
      case 'arrive':
        this.gerbe(p, this.calme ? 6 : 24);
        sons.arrive();
        suivi.conclu(p);
        break;
      case 'repart':
        this.angleCarriole = 0;
        break;
      default:
    }
    suivi.compteurs(p);
  }

  // --- Le dessin ----------------------------------------------------------------------------------

  private cap(p: Partie): number {
    return Math.atan2(p.vx, Math.max(120, vitesse(p))) * 0.8;
  }
  /** Dessine une image, son milieu en `x`, `y`, sur `large` pas. */
  private poser(nom: NomImage, x: number, y: number, large: number, angle = 0): void {
    const img = this.images.prendre(nom);
    const h = (large * img.naturalHeight) / img.naturalWidth;
    const { ctx } = this;
    if (!angle) {
      ctx.drawImage(img, x - large / 2, y - h / 2, large, h);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(img, -large / 2, -h / 2, large, h);
    ctx.restore();
  }

  private dessiner(p: Partie): void {
    const { ctx } = this;
    const bas = p.s - this.haut * (1 - this.place) - 2;
    const haut = p.s + this.haut * this.place + 2;
    const echelle = this.k * this.dpr;
    // Au pixel près : le fond glisse sans trembler.
    const origine = Math.round((p.s + this.haut * this.place) * echelle);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.fond!.dessiner(ctx, origine, this.toile.height);
    ctx.setTransform(echelle, 0, 0, echelle, this.toile.width / 2, origine);
    this.choses(p, false);
    this.ronds(p, bas, haut);
    this.clients(p, bas, haut);
    this.choses(p, true);
    if (p.etat === 'tombe' || p.etat === 'panne') this.chute(p);
    else this.tricycle(p);
    this.porte(p, haut);
    for (const e of this.envols) this.envol(e);
  }

  private ronds(p: Partie, bas: number, haut: number): void {
    const { ctx } = this;
    p.niveau.clients.forEach((c, i) => {
      if (p.clients[i] !== 'attend' || c.s < bas - 80 || c.s > haut + 80) return;
      const x = placeClient(p.niveau, c);
      const r = CLIENT.rayon * (this.calme ? 1 : 1 + 0.05 * Math.sin(this.temps * 4 + i));
      ctx.drawImage(rond, x - r * 1.3, -c.s - r * 1.3, r * 2.6, r * 2.6);
    });
  }

  private clients(p: Partie, bas: number, haut: number): void {
    const { ctx } = this;
    for (let i = p.niveau.clients.length - 1; i >= 0; i--) {
      const c = p.niveau.clients[i]!;
      if (c.s < bas - 40 || c.s > haut + 120) continue;
      const x = placeClient(p.niveau, c) + c.cote * 14;
      const joie = this.joies[i]! < 0 ? -1 : this.temps - this.joies[i]!;
      const bond = this.calme
        ? 0
        : joie >= 0
          ? Math.abs(Math.sin(joie * 9)) * 16 * Math.max(0, 1 - joie / 1.4)
          : Math.abs(Math.sin(this.temps * 3 + i * 1.7)) * 4;
      const img = this.images.prendre(joie > 0.2 ? `${c.qui}-content` : c.qui);
      const h = 92;
      const l = (h * img.naturalWidth) / img.naturalHeight;
      ctx.drawImage(ombre, x - l * 0.5, -c.s - 4, l * 1.1, 26);
      ctx.save();
      ctx.translate(x, -c.s + 14 - bond);
      // Dessinés tournés vers la droite : à droite de la route, ils se retournent vers elle.
      if (c.cote > 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -l / 2, -h, l, h);
      ctx.restore();
    }
  }

  private choses(p: Partie, debout: boolean): void {
    const { ctx } = this;
    p.niveau.choses.forEach((c, i) => {
      if ((c.genre !== 'flaque') !== debout) return;
      if (c.s < p.s - 300 || c.s > p.s + this.haut) return;
      const x = placeChose(p.niveau, c, p.pas[i]!);
      const touchee = p.touchees[i];
      if (c.genre === 'flaque') this.poser(i % 2 ? 'flaque-1' : 'flaque-2', x, -c.s, 84);
      else if (c.genre === 'grain') {
        if (touchee) return;
        const bond = this.calme ? 0 : Math.sin(this.temps * 6 + c.s) * 2;
        ctx.drawImage(ombre, x - 12, -c.s + 3, 28, 14);
        this.poser(this.grain(i), x, -c.s - 4 + bond, 27, i);
      } else if (c.genre === 'buche') {
        if (touchee) return;
        const l = 2 * c.demi! + 12;
        ctx.drawImage(ombre, x - l / 2, -c.s - 4, l * 1.04, 34);
        this.poser('buche', x, -c.s - 6, l);
      } else if (c.genre === 'sac') {
        if (touchee) return;
        const bond = this.calme ? 0 : Math.sin(this.temps * 5) * 3;
        ctx.drawImage(ombre, x - 30, -c.s + 6, 66, 30);
        this.poser('sac', x, -c.s - 6 + bond, 58);
      } else if (touchee) {
        // Il s'envole, un popcorn dans le bec.
        const loin = (p.s - c.s + 60) * 0.9;
        this.poser('pigeon-vole', x + loin * 0.7, -c.s - loin * 1.2 - 20, 64);
      } else {
        const pas = c.marche && p.pas[i]! > 0 && !this.calme ? Math.sin(this.temps * 16) : 0;
        ctx.drawImage(ombre, x - 24, -c.s + 2, 54, 24);
        ctx.save();
        ctx.translate(x, -c.s - 8);
        if (c.marche === -1) ctx.scale(-1, 1);
        this.poser('pigeon', 0, pas, 48, pas * 0.07);
        ctx.restore();
      }
    });
  }

  private tricycle(p: Partie): void {
    const { ctx } = this;
    // Après une chute ou un choc, il clignote : rien ne peut lui arriver.
    if (p.abri > 0 && !this.calme && Math.sin(p.abri * 26) > 0.55) ctx.globalAlpha = 0.55;
    const alerte = p.glisse > 0 || p.air >= 0 || Math.abs(p.penche) >= TRICYCLE.alerte;
    const cap = this.cap(p) + (p.glisse > 0 && !this.calme ? Math.sin(p.glisse * 22) * 0.16 : 0);
    const roule = this.calme ? 0 : Math.sin(this.temps * 19) * 0.7;
    const penche = Math.max(-1.1, Math.min(1.1, p.penche));
    // En l'air, il grandit et son ombre reste au sol.
    const vol = p.air < 0 ? 0 : Math.sin((Math.min(p.air, SAUT.duree) / SAUT.duree) * Math.PI);
    ctx.save();
    ctx.translate(p.x, -p.s);
    if (p.turbo > 0) {
      // La lueur clignote quand le turbo va finir.
      if (p.turbo > 1 || this.calme || Math.sin(p.turbo * 24) > -0.2)
        ctx.drawImage(rond, -92, -92, 184, 196);
    }
    if (vol > 0) {
      ctx.globalAlpha = 0.75;
      ctx.drawImage(ombre, -44 + vol * 16, -44 + vol * 34, 98, 128);
      ctx.globalAlpha = 1;
      ctx.translate(0, -vol * 34);
      ctx.scale(1 + vol * 0.24, 1 + vol * 0.24);
    }
    ctx.save();
    ctx.rotate(cap);
    if (!vol) ctx.drawImage(ombre, -28, -52, 66, 92);
    this.poser(alerte ? 'avant-surpris' : 'avant', 0, -20 - roule * 0.5, 74, penche * 0.05);
    ctx.restore();
    // La carriole, par-dessus son derrière, tourne autour de l'attache.
    ctx.save();
    ctx.translate(0, 6);
    ctx.rotate(this.angleCarriole);
    if (!vol) ctx.drawImage(ombre, -44 + penche * -8, 4, 98, 78);
    ctx.translate(penche * 9, 40 + roule);
    ctx.rotate(penche * 0.2);
    ctx.scale(1 - Math.abs(penche) * 0.12, 1);
    this.poser('carriole', 0, 0, 92);
    for (let i = 0; i < Math.ceil((p.popcorn / POPCORN.plein) * PLACES.length); i++) {
      const [gx, gy] = PLACES[i]!;
      this.poser(this.grain(i), gx + penche * 5, gy + (i % 2 ? roule : -roule), 25, i * 1.3);
    }
    ctx.restore();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private chute(p: Partie): void {
    const t = Math.min(1, p.depuis / 0.35);
    const rire = this.calme ? 0 : Math.sin(p.depuis * 15) * 0.02;
    const grand = 1 + 0.12 * Math.sin(t * Math.PI);
    this.ctx.drawImage(ombre, p.x - 84, -p.s - 40, 180, 130);
    this.poser('chute', p.x, -p.s, 168 * grand, rire);
  }

  private porte(p: Partie, haut: number): void {
    const { longueur } = p.niveau;
    if (longueur > haut + 160 || longueur < p.s - 400) return;
    const m = milieu(p.niveau, longueur);
    this.ctx.drawImage(ombre, m - 160, -longueur - 10, 60, 26);
    this.ctx.drawImage(ombre, m + 100, -longueur - 10, 60, 26);
    const img = this.images.prendre('arrivee');
    const l = 300;
    const h = (l * img.naturalHeight) / img.naturalWidth;
    this.ctx.drawImage(img, m - l / 2, -longueur - h + 10, l, h);
  }

  private envol(e: Envol): void {
    const part = e.age / e.vie;
    let { x, y } = e;
    if (e.vers) {
      x += (e.vers[0] - x) * part;
      y += (e.vers[1] - y) * part - (e.nom === 'coeur' ? 0 : Math.sin(part * Math.PI) * 40);
    }
    this.ctx.globalAlpha = Math.min(1, (1 - part) * 3);
    this.poser(e.nom, x, y, e.taille, e.tourne + (e.nom === 'coeur' ? 0 : e.age * 5));
    this.ctx.globalAlpha = 1;
  }

  /** Clients servis, pour les essais automatiques. */
  get servis(): number {
    return this.partie ? servis(this.partie) : 0;
  }
}
