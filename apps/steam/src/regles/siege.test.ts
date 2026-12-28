import { describe, expect, it } from 'vitest';
import {
  avancer,
  commencer,
  conclure,
  creerSiege,
  DEBUTANT,
  EXPERT,
  lireSiege,
  prendreBonus,
  Robot,
  SIEGE,
  tenu,
  tracer,
  USINE,
  type Caractere,
  type Partie,
} from './index';

const DT = 1 / 30;
function tenir(
  niveau: number,
  c: Caractere | null,
): { p: Partie; releve: number[]; foule: number } {
  const p = commencer(creerSiege(niveau));
  const robot = c && new Robot(c);
  const trace: number[] = [];
  let foule = 0;
  while (p.etat === 'joue') {
    if (p.choix) prendreBonus(p, p.choix[0]!);
    avancer(p, robot?.jouer(p, DT) ?? { x: 0, y: 0 }, DT);
    tracer(trace, p);
    p.evenements.length = 0;
    foule = Math.max(foule, p.zombies.length);
  }
  return { p, releve: conclure(trace, p), foule };
}
/** Les trois dessins de chaque monde, et un niveau très lointain. */
const NIVEAUX = [1, 3, 4, 6, 7, 8, 11, 12, 13, 1000];

describe('le siège d’un défi', () => {
  it.each(NIVEAUX)('niveau %i : l’usine tombe toujours, plus tard pour qui se défend', (n) => {
    const rien = tenir(n, null);
    for (const c of [EXPERT, DEBUTANT]) {
      const { p, releve, foule } = tenir(n, c);
      expect(p.etat).toBe('perdu');
      expect(tenu(p)).toBeGreaterThan(tenu(rien.p) * 1.3);
      expect(tenu(p)).toBeGreaterThan(140);
      expect(tenu(p)).toBeLessThan(400);
      // Pas plus que ce qu'un téléphone dessine sans ralentir.
      expect(foule).toBeLessThan(180);
      expect(lireSiege(n, releve)).toBe(tenu(p));
    }
    expect(lireSiege(n, rien.releve)).toBe(tenu(rien.p));
  });

  it('est le même pour les deux amis, et le niveau 1 prend la route du 2', () => {
    expect(creerSiege(7)).toEqual(creerSiege(7));
    expect(creerSiege(1)).toEqual(creerSiege(2));
  });

  it('refuse un temps impossible', () => {
    const plein = (n: number): number[] => Array<number>(n).fill(USINE.popcorn);
    expect(lireSiege(3, [])).toBeNull();
    // Tombée avant l'arrivée du premier zombie.
    expect(lireSiege(3, [...plein(5), 0])).toBeNull();
    // Encore debout, déjà tombée, trop pleine.
    expect(lireSiege(3, plein(200))).toBeNull();
    expect(lireSiege(3, [...plein(150), 0, 5, 0])).toBeNull();
    expect(lireSiege(3, [...plein(150), USINE.popcorn + 1, 0])).toBeNull();
    expect(lireSiege(3, [...plein(SIEGE.duree + SIEGE.reste + 1), 0])).toBeNull();
    expect(lireSiege(3, [...plein(200), 0])).toBe(200);
  });
});
