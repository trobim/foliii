import { describe, expect, it } from 'vitest';
import {
  allerVers,
  avancer,
  commencer,
  DEBUTANT,
  EXPERT,
  NIVEAUX,
  prix,
  reste,
  Robot,
  surLaRoute,
  LONGUEUR,
  USINE,
  type Caractere,
  type Partie,
} from './index';

const DT = 1 / 30;
function jouer(numero: number, c: Caractere | null): Partie {
  const p = commencer(NIVEAUX[numero - 1]!);
  const robot = c && new Robot(c);
  while (p.etat === 'joue' && p.temps < 600) {
    avancer(p, robot?.jouer(p, DT) ?? { x: 0, y: 0 }, DT);
    p.evenements.length = 0;
  }
  return p;
}
const bilan = (p: Partie): string =>
  `${p.etat} ${Math.round(p.temps)}s popcorn ${p.popcorn} poche ${p.poche} machines ${p.machines.map((m) => m.taille).join('')}`;

describe('la route', () => {
  it('va du haut de l’image à la porte de l’usine', () => {
    expect(surLaRoute(0, 0).y).toBeLessThan(0);
    const fin = surLaRoute(LONGUEUR, 0);
    expect(Math.hypot(fin.x - USINE.x, fin.y - USINE.y)).toBeLessThan(180);
  });
});

describe('une partie', () => {
  it('ne donne rien à qui ne bouge jamais', () => {
    expect(bilan(jouer(1, null))).toMatch(/^perdu/);
  });
  it.each(NIVEAUX.map((n) => n.numero))('niveau %i : un bon joueur gagne tout', (n) => {
    const p = jouer(n, EXPERT);
    expect(bilan(p)).toMatch(/^gagne/);
    expect(prix(p), bilan(p)).toBe(3);
  });
  it.each(NIVEAUX.map((n) => n.numero))('niveau %i : un débutant gagne aussi', (n) => {
    const p = jouer(n, DEBUTANT);
    expect(bilan(p)).toMatch(/^gagne/);
  });
  it('fait payer le juste prix, et demande de revenir pour agrandir', () => {
    const p = commencer(NIVEAUX[0]!);
    const tour = p.machines[0]!;
    p.poche = 100;
    Object.assign(p.heros, { x: tour.x, y: tour.y });
    for (let t = 0; t < 3; t += DT) avancer(p, { x: 0, y: 0 }, DT);
    expect(tour.taille).toBe(1);
    expect(reste(tour)).toBe(25);
    expect(p.machines.every((m) => m.ouvert)).toBe(true);
    expect(p.poche).toBeLessThanOrEqual(100 - 6 + 10);
  });

  it('court là où on touche, en contournant l’usine', () => {
    const p = commencer({
      numero: 1,
      vagues: [{ genre: 'tomate', rangs: 1, large: 1, ecart: 99 }],
    });
    allerVers(p, USINE.x + 5, 1465);
    for (let t = 0; t < 4; t += DT) {
      avancer(p, { x: 0, y: 0 }, DT);
      expect(Math.hypot(p.heros.x - USINE.x, p.heros.y - USINE.y)).toBeGreaterThan(USINE.rayon - 1);
    }
    expect(p.heros.but).toBeNull();
    expect(p.heros.y).toBeCloseTo(1465, 0);
  });
  it('toucher encore une machine demande la taille suivante', () => {
    const p = commencer(NIVEAUX[0]!);
    const tour = p.machines[0]!;
    p.poche = 40;
    for (const taille of [1, 2]) {
      allerVers(p, 0, 0, tour);
      for (let t = 0; t < 4; t += DT) avancer(p, { x: 0, y: 0 }, DT);
      expect(tour.taille).toBe(taille);
    }
  });
});
