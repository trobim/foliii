import type { Vue } from './dessin';
import type { Etape, Etat } from './regles';

/** Cases par seconde, au début d'une chute puis par seconde de plus. */
const CHUTE = 4;
const PESANTEUR = 14;
const parcouru = (age: number): number => CHUTE * age + (PESANTEUR * age * age) / 2;
const DUREES = { fond: 0.9, balance: 1.1, leve: 0.9, coupe: 0.35 } as const;

export const finie = (e: Etape, age: number): boolean =>
  e.quoi === 'tombe' ? parcouru(age) >= e.chemin.length : age >= DUREES[e.quoi];

/** Ce qu'on voit d'une étape des règles, `age` secondes après son début ; `etat` est celui d'avant. */
export function mouvement(e: Etape, etat: Etat, age: number): Partial<Vue> & { etat: Etat } {
  if (e.quoi === 'tombe') {
    const { rang, chemin } = e;
    const points = [etat.mobiles[rang]!, ...chemin];
    const d = Math.min(parcouru(age), chemin.length);
    const i = Math.min(Math.floor(d), chemin.length - 1);
    const [a, b] = [points[i]!, points[i + 1]!];
    return {
      etat,
      vol: { rang, x: a.x + (b.x - a.x) * (d - i), y: a.y + (b.y - a.y) * (d - i) },
    };
  }
  const part = Math.min(1, age / DUREES[e.quoi]);
  switch (e.quoi) {
    case 'fond':
      return { etat: e.etat, fonte: { glaces: e.glaces, part } };
    case 'leve':
      // Un départ et une arrivée en douceur.
      return { etat, monte: { rang: e.rang, part: part * part * (3 - 2 * part), apres: e.etat } };
    case 'coupe':
      // Les lames claquent, puis la corde lâche.
      return part < 0.5
        ? { etat, rebond: { piece: e.corde.clou, force: part * 2 } }
        : { etat: e.etat };
    case 'balance': {
      const { clou, longueur } = e.corde;
      const m = etat.mobiles[e.rang]!;
      const de = Math.atan2(m.y - clou.y, m.x - clou.x);
      const arrive = Math.atan2(e.fin.y - clou.y, e.fin.x - clou.x);
      // Bien pendu, il dépasse un peu et revient ; contre un obstacle, il s'arrête net.
      const pendu = e.fin.x === clou.x;
      const reste = pendu
        ? Math.exp(-3.4 * part) * Math.cos(part * Math.PI * 2.5) * (1 - part ** 4)
        : 1 - Math.min(1, part * 1.6) ** 2;
      // Jamais plus d'un quart de case au-delà : il ne traverse pas ce qui est à côté.
      const ecart = (de - arrive) * reste;
      const large = 0.25 / longueur;
      const a = arrive + (reste < 0 ? Math.max(-large, Math.min(large, ecart)) : ecart);
      const colle = part ** 3;
      const [x, y] = [clou.x + Math.cos(a) * longueur, clou.y + Math.sin(a) * longueur];
      return {
        etat,
        vol: { rang: e.rang, x: x + (e.fin.x - x) * colle, y: y + (e.fin.y - y) * colle },
      };
    }
  }
}
