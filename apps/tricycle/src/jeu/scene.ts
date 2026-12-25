import type { NomImage, Planche } from '../images';
import {
  avancer,
  BON,
  CLIENT,
  commencer,
  milieu,
  placeChose,
  placeClient,
  POPCORN,
  ROUTE,
  servis,
  TRICYCLE,
  viser,
  vitesse,
  type Evenement,
  type Niveau,
  type Partie,
} from '../regles';
import type { Sons } from '../sons';
import { Decor, ombre } from './decor';

/** Largeur et hauteur du monde toujours visibles, en pas. */
const VUE = { large: 412, haut: 640 } as const;
/** Hauteur du tricycle à l'écran : 1 est tout en bas. */
const PLACE = 0.72;
/** Le pouce bouge un peu moins que le tricycle. */
const PRISE = 1.35;
const CLAVIER = 300;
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

export class Scene {
  partie: Partie | null = null;
  gele = false;
  calme = false;
  robot = false;
  private readonly ctx: CanvasRenderingContext2D;
  private decor!: Decor;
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
  private doigt: { id: number; depuis: number; cible: number } | null = null;
  private readonly touches = new Set<string>();

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly images: Planche,
    private readonly sons: Sons,
    private readonly suivi: Suivi,
  ) {
    this.ctx = toile.getContext('2d')!;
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
    this.doigt = null;
    this.touches.clear();
    this.mesurer();
    this.suivi.compteurs(this.partie);
    this.avant = performance.now();
    this.boucle = requestAnimationFrame(this.image);
  }
  fermer(): void {
    cancelAnimationFrame(this.boucle);
    this.partie = null;
  }

  // --- Le pouce et le clavier ---------------------------------------------------------------------

  private ecouter(): void {
    const { toile } = this;
    toile.addEventListener('pointerdown', (e) => {
      const p = this.partie;
      if (!p || this.doigt) return;
      this.sons.reveiller();
      toile.setPointerCapture(e.pointerId);
      this.doigt = { id: e.pointerId, depuis: e.clientX, cible: p.x };
      p.cible = p.x;
    });
    toile.addEventListener('pointermove', (e) => {
      const { doigt, partie: p } = this;
      if (!p || doigt?.id !== e.pointerId) return;
      const voulu = doigt.cible + ((e.clientX - doigt.depuis) / this.k) * PRISE;
      const m = milieu(p.niveau, p.s);
      const max = ROUTE.demi + ROUTE.herbe;
      p.cible = Math.min(m + max, Math.max(m - max, voulu));
      // Trop loin : le pouce repart d'ici, le retour répond donc tout de suite.
      if (p.cible !== voulu) {
        doigt.depuis = e.clientX;
        doigt.cible = p.cible;
      }
    });
    const lacher = (e: PointerEvent): void => {
      if (this.doigt?.id === e.pointerId) this.doigt = null;
    };
    toile.addEventListener('pointerup', lacher);
    toile.addEventListener('pointercancel', lacher);
    toile.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      this.touches.add(e.key);
    });
    toile.addEventListener('keyup', (e) => this.touches.delete(e.key));
    toile.addEventListener('blur', () => this.touches.clear());
  }

  private diriger(p: Partie, dt: number): void {
    if (this.robot) p.cible = viser(p, BON.vue);
    const sens = Number(this.touches.has('ArrowRight')) - Number(this.touches.has('ArrowLeft'));
    if (sens) p.cible = p.x + sens * CLAVIER * Math.max(dt, 0.2);
  }

  // --- La boucle ----------------------------------------------------------------------------------

  private mesurer(): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    if (!l || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.toile.width = Math.round(l * dpr);
    this.toile.height = Math.round(h * dpr);
    this.k = Math.min(l / VUE.large, h / VUE.haut);
    this.large = l / this.k;
    this.haut = h / this.k;
    this.ctx.setTransform(this.k * dpr, 0, 0, this.k * dpr, (l * dpr) / 2, h * dpr * PLACE);
    if (this.partie) this.dessiner(this.partie);
  }

  private readonly image = (maintenant: number): void => {
    this.boucle = requestAnimationFrame(this.image);
    const p = this.partie;
    let reste = Math.min(0.1, (maintenant - this.avant) / 1000);
    this.avant = maintenant;
    if (!p || this.gele) return;
    while (reste > 0) {
      const dt = Math.min(reste, 1 / 60);
      reste -= dt;
      this.temps += dt;
      this.diriger(p, dt);
      avancer(p, dt);
      for (const e of p.evenements.splice(0)) this.montrer(p, e);
      this.animer(p, dt);
    }
    this.dessiner(p);
    if (p.etat === 'arrive' && p.depuis > FETE && !this.conclue) {
      this.conclue = true;
      this.suivi.fini(p);
    }
  };

  private animer(p: Partie, dt: number): void {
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
      case 'alerte':
        sons.alerte();
        break;
      case 'tombe':
        this.doigt = null;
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
    const demi = this.large / 2 + 2;
    const bas = p.s - this.haut * (1 - PLACE) - 2;
    const haut = p.s + this.haut * PLACE + 2;
    ctx.save();
    ctx.translate(0, p.s);
    this.decor.sol(ctx, bas, haut, demi);
    this.choses(p, false);
    this.ronds(p, bas, haut);
    this.decor.village(ctx, bas, haut, demi);
    this.clients(p, bas, haut);
    this.choses(p, true);
    if (p.etat === 'tombe') this.chute(p);
    else this.tricycle(p);
    this.porte(p, haut);
    for (const e of this.envols) this.envol(e);
    ctx.restore();
  }

  private ronds(p: Partie, bas: number, haut: number): void {
    const { ctx } = this;
    p.niveau.clients.forEach((c, i) => {
      if (p.clients[i] !== 'attend' || c.s < bas - 80 || c.s > haut + 80) return;
      const x = placeClient(p.niveau, c);
      const r = CLIENT.rayon * (this.calme ? 1 : 1 + 0.05 * Math.sin(this.temps * 4 + i));
      const lueur = ctx.createRadialGradient(x, -c.s, r * 0.3, x, -c.s, r * 1.25);
      lueur.addColorStop(0, 'rgba(255, 226, 110, 0.75)');
      lueur.addColorStop(0.75, 'rgba(255, 210, 70, 0.55)');
      lueur.addColorStop(1, 'rgba(255, 210, 70, 0)');
      ctx.fillStyle = lueur;
      ctx.beginPath();
      ctx.arc(x, -c.s, r * 1.25, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#ffc52e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, -c.s, r, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = '#fff3bf';
      ctx.lineWidth = 2;
      ctx.stroke();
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
      else if (c.genre === 'sac') {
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
    const alerte = p.glisse > 0 || Math.abs(p.penche) >= TRICYCLE.alerte;
    const cap = this.cap(p) + (p.glisse > 0 && !this.calme ? Math.sin(p.glisse * 22) * 0.16 : 0);
    const roule = this.calme ? 0 : Math.sin(this.temps * 19) * 0.7;
    const penche = Math.max(-1.1, Math.min(1.1, p.penche));
    ctx.save();
    ctx.translate(p.x, -p.s);
    ctx.save();
    ctx.rotate(cap);
    ctx.drawImage(ombre, -28, -52, 66, 92);
    this.poser(alerte ? 'avant-surpris' : 'avant', 0, -20 - roule * 0.5, 74, penche * 0.05);
    ctx.restore();
    // La carriole, par-dessus son derrière, tourne autour de l'attache.
    ctx.save();
    ctx.translate(0, 6);
    ctx.rotate(this.angleCarriole);
    ctx.drawImage(ombre, -44 + penche * -8, 4, 98, 78);
    ctx.translate(penche * 9, 40 + roule);
    ctx.rotate(penche * 0.2);
    ctx.scale(1 - Math.abs(penche) * 0.12, 1);
    this.poser('carriole', 0, 0, 92);
    for (let i = 0; i < Math.min(p.popcorn, POPCORN.plein); i++) {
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
