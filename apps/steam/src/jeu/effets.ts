import type { NomImage } from '../images';
import type { Pinceau } from './pinceau';

/** Une image qui vole, tourne et retombe. */
interface Envol {
  nom: NomImage;
  x: number;
  y: number;
  vx: number;
  vy: number;
  poids: number;
  taille: number;
  angle: number;
  tourne: number;
  age: number;
  vie: number;
}
interface Tache {
  nom: NomImage;
  x: number;
  y: number;
  taille: number;
  angle: number;
  age: number;
}
interface Vapeur {
  x: number;
  y: number;
  vx: number;
  vy: number;
  taille: number;
  age: number;
  vie: number;
}
interface Onde {
  x: number;
  y: number;
  loin: number;
  age: number;
}
interface Foudre {
  points: { x: number; y: number }[];
  age: number;
}

const SECHE = 5;
/** Au plus tant de choses en l'air : un petit téléphone suit toujours. */
const MAX = 140;

/** Ce qui ne compte pas pour les règles : soupe, clés, vapeur, foudre. Le hasard y est libre. */
export class Effets {
  private envols: Envol[] = [];
  private taches: Tache[] = [];
  private vapeurs: Vapeur[] = [];
  private foudres: Foudre[] = [];
  private ondes: Onde[] = [];
  private temps = 0;
  private tremble = 0;
  private readonly prochains = new Map<string, number>();

  constructor(private readonly p: Pinceau) {}

  readonly sort = (): number => Math.random();
  private entre(a: number, b: number): number {
    return a + (b - a) * this.sort();
  }
  vider(): void {
    this.envols = [];
    this.taches = [];
    this.vapeurs = [];
    this.foudres = [];
    this.ondes = [];
    this.tremble = 0;
  }
  /** Vrai au plus une fois toutes les `ecart` secondes. */
  rythme(nom: string, ecart: number): boolean {
    if ((this.prochains.get(nom) ?? 0) > this.temps) return false;
    this.prochains.set(nom, this.temps + ecart);
    return true;
  }
  private voler(e: Omit<Envol, 'age' | 'angle'>): void {
    if (this.envols.length < MAX) this.envols.push({ ...e, age: 0, angle: this.entre(0, 6) });
  }

  soupe(x: number, y: number, couleur: 'orange' | 'verte', fois: number): void {
    const nom: NomImage = `soupe-${couleur}`;
    this.taches.push({ nom, x, y, taille: 74 * fois ** 0.7, angle: this.entre(0, 6), age: 0 });
    if (this.taches.length > 90) this.taches.shift();
    for (let i = 0; i < 2 + fois * 2; i++)
      this.voler({
        ...{ nom, x, y: y - 40, poids: 1500, taille: this.entre(20, 34), tourne: 6 },
        ...{ vx: this.entre(-260, 260), vy: this.entre(-520, -200), vie: 0.55 },
      });
  }
  /** La clé saute : le zombie n'a plus de ressort. */
  cle(x: number, y: number, taille: number): void {
    this.voler({
      ...{ nom: 'cle', x, y, poids: 1500, taille, tourne: 16, vie: 0.8 },
      ...{ vx: this.entre(-220, 220), vy: this.entre(-760, -560) },
    });
  }
  fete(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++)
      this.voler({
        nom: `mais-${((i % 3) + 1) as 1 | 2 | 3}`,
        ...{ x, y, poids: 1100, taille: this.entre(26, 44), tourne: this.entre(-9, 9), vie: 1.2 },
        ...{ vx: this.entre(-420, 420), vy: this.entre(-820, -260) },
      });
  }
  verser(x: number, y: number, versX: number, versY: number): void {
    this.voler({
      ...{ nom: 'rouage', x, y, poids: 1800, taille: 38, tourne: 12, vie: 0.3 },
      ...{ vx: (versX - x) / 0.3, vy: (versY - y) / 0.3 - 270 },
    });
  }
  brille(x: number, y: number): void {
    this.vapeurs.push({ x, y: y - 10, vx: 0, vy: -60, taille: 20, age: 0, vie: 0.25 });
  }
  souffle(x: number, y: number, angle: number): void {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.vapeurs.push({
      ...{ x: x + c * 58, y: y - 6 + s * 48, vx: c * 90, vy: s * 90 },
      ...{ taille: 17, age: 0, vie: 0.18 },
    });
  }
  /** Un nuage qui part de (x, y) et s'arrête à `loin`. */
  vapeur(x: number, y: number, angle: number, loin: number, taille: number): void {
    if (this.vapeurs.length > MAX) return;
    const vie = 1.1;
    const v = (loin / vie) * 1.5;
    this.vapeurs.push({
      ...{ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v * 0.85 },
      ...{ taille, age: 0, vie },
    });
  }
  foudre(points: { x: number; y: number }[]): void {
    this.foudres.push({ points, age: 0 });
  }
  /** Un grand rond doré qui s'ouvre au sol. */
  onde(x: number, y: number, loin: number): void {
    this.ondes.push({ x, y, loin, age: 0 });
  }
  secouer(duree: number): void {
    this.tremble = Math.max(this.tremble, duree);
  }
  secousse(): readonly [number, number] {
    const f = this.tremble * 34;
    return f ? [Math.sin(this.temps * 70) * f, Math.cos(this.temps * 83) * f] : [0, 0];
  }

  avancer(dt: number): void {
    this.temps += dt;
    this.tremble = Math.max(0, this.tremble - dt);
    for (const e of this.envols) {
      e.age += dt;
      e.vy += e.poids * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle += e.tourne * dt;
    }
    for (const v of this.vapeurs) {
      v.age += dt;
      const f = Math.exp(-1.6 * dt);
      v.vx *= f;
      v.vy *= f;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
    }
    for (const t of this.taches) t.age += dt;
    for (const f of this.foudres) f.age += dt;
    for (const o of this.ondes) o.age += dt;
    this.ondes = this.ondes.filter((o) => o.age < 0.7);
    this.envols = this.envols.filter((e) => e.age < e.vie);
    this.vapeurs = this.vapeurs.filter((v) => v.age < v.vie);
    this.taches = this.taches.filter((t) => t.age < SECHE);
    this.foudres = this.foudres.filter((f) => f.age < 0.2);
  }

  auSol(): void {
    const { ctx } = this.p;
    for (const t of this.taches) {
      ctx.globalAlpha = Math.min(0.85, (SECHE - t.age) / 2);
      this.p.poser(t.nom, t.x, t.y + t.taille / 2, t.taille, t.angle);
    }
    for (const o of this.ondes) {
      const part = 1 - (1 - o.age / 0.7) ** 3;
      ctx.globalAlpha = 1 - o.age / 0.7;
      ctx.beginPath();
      ctx.ellipse(o.x, o.y, o.loin * part, o.loin * part * 0.8, 0, 0, 7);
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 26 * (1 - part) + 6;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  enLAir(): void {
    const { ctx } = this.p;
    for (const v of this.vapeurs) {
      const part = v.age / v.vie;
      ctx.fillStyle = `rgba(255, 250, 240, ${(0.6 * (1 - part)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(v.x, v.y, v.taille * (0.45 + part * 0.75), 0, 7);
      ctx.fill();
    }
    for (const e of this.envols)
      this.p.poser(e.nom, e.x, e.y + e.taille / 2, Math.round(e.taille / 6) * 6, e.angle);
    ctx.lineJoin = 'round';
    for (const f of this.foudres) {
      ctx.beginPath();
      f.points.forEach((b, i) => {
        const a = f.points[i - 1];
        if (!a) return ctx.moveTo(b.x, b.y);
        for (let k = 1; k < 5; k++)
          ctx.lineTo(
            a.x + ((b.x - a.x) * k) / 5 + this.entre(-20, 20),
            a.y + ((b.y - a.y) * k) / 5 + this.entre(-20, 20),
          );
        ctx.lineTo(b.x, b.y);
      });
      ctx.globalAlpha = 1 - f.age / 0.25;
      ctx.strokeStyle = '#59b8ff';
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.strokeStyle = '#f2fbff';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
