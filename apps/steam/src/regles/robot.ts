import { POPCORN, USINE } from './reglages';
import { choisirMachine, dessus, machinesConnues, prendreBonus, reste } from './partie';
import type { GenreMachine, Manette, Partie } from './types';

export interface Caractere {
  /** Secondes entre deux décisions : un débutant réfléchit plus longtemps. */
  readonly reflexe: number;
  /** Construit dès qu'il peut ; un débutant oublie, et garde ses rouages plus longtemps. */
  readonly epargne: number;
  /** Va chercher les rouages par terre jusqu'à cette distance. */
  readonly courage: number;
  /** Ses machines, dans l'ordre où il les bâtit. */
  readonly plan: readonly GenreMachine[];
}
export const EXPERT: Caractere = {
  reflexe: 0.1,
  epargne: 0,
  courage: 900,
  plan: ['tour', 'catapulte', 'atelier', 'eclair', 'theiere'],
};
export const DEBUTANT: Caractere = {
  reflexe: 0.9,
  epargne: 18,
  courage: 260,
  plan: ['tour', 'theiere', 'atelier', 'eclair', 'tour'],
};

/** Un joueur automatique : il sert à vérifier que chaque niveau se gagne. */
export class Robot {
  private attente = 0;
  private but: { x: number; y: number } | null = null;
  constructor(private readonly c: Caractere) {}

  jouer(p: Partie, dt: number): Manette {
    if (p.choix) prendreBonus(p, p.choix[0]!);
    const connues = machinesConnues(p.niveau.numero);
    for (const [i, m] of p.machines.entries()) {
      const voulue = this.c.plan[i % this.c.plan.length]!;
      if (!m.genre) choisirMachine(m, connues.includes(voulue) ? voulue : 'tour');
    }
    this.attente -= dt;
    if (this.attente <= 0) {
      this.attente = this.c.reflexe;
      this.but = this.choisir(p);
    }
    const h = p.heros;
    if (!this.but) return { x: 0, y: 0 };
    const [dx, dy] = [this.but.x - h.x, this.but.y - h.y];
    const l = Math.hypot(dx, dy);
    return l < 25 ? { x: 0, y: 0 } : { x: dx / l, y: dy / l };
  }

  private choisir(p: Partie): { x: number; y: number } | null {
    const h = p.heros;
    // On verse : on ne bouge plus.
    const ici = p.machines.find((m) => m.ouvert && dessus(h, m));
    if (ici && p.poche > 0 && h.immobile >= 0 && (reste(ici) ?? 0) > 0) return null;
    const achat = p.machines
      .filter((m) => m.ouvert && (reste(m) ?? Infinity) <= p.poche - this.c.epargne)
      .sort((a, b) => a.taille - b.taille || reste(a)! - reste(b)!)[0];
    if (achat) {
      // Encore dessus après un achat : un pas de côté, puis on revient.
      if (dessus(h, achat) && h.immobile < 0) return { x: achat.x, y: achat.y + 130 };
      return achat;
    }
    const rouage = p.rouages
      .filter(
        (r) =>
          Math.hypot(r.x - h.x, r.y - h.y) < this.c.courage &&
          p.zombies.every((z) => Math.hypot(z.x - r.x, z.y - r.y) > 110),
      )
      .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    if (rouage) return rouage;
    const premier = p.zombies.reduce<(typeof p.zombies)[number] | undefined>(
      (a, z) => (!a || z.d > a.d ? z : a),
      undefined,
    );
    // Devant la colonne, d'assez loin pour ne pas se faire marcher dessus.
    const devant = (premier?.route ?? p.terrain.routes[0]!).sur(
      (premier?.d ?? 0) + POPCORN.portee * 0.7,
      0,
    );
    return { x: devant.x, y: Math.min(devant.y, USINE.y - 180) };
  }
}
