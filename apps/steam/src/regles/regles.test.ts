import { describe, expect, it } from 'vitest';
import {
  allerVers,
  avancer,
  commencer,
  creerNiveau,
  DEBUTANT,
  EXPERT,
  permis,
  prix,
  reste,
  Robot,
  ROUAGE,
  TERRAINS,
  USINE,
  type Caractere,
  type Partie,
} from './index';

const DT = 1 / 30;
/** Deux tours des mondes, puis des niveaux très lointains. */
const NIVEAUX = [...Array.from({ length: 30 }, (_, i) => i + 1), 57, 100, 1000];
function jouer(numero: number, c: Caractere | null): Partie {
  const p = commencer(creerNiveau(numero));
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
  it.each(TERRAINS)('$nom : va du haut de l’image à la porte de l’usine', ({ route }) => {
    expect(route.sur(0, 0).y).toBeLessThan(0);
    const fin = route.sur(route.longueur, 0);
    expect(Math.hypot(fin.x - USINE.x, fin.y - USINE.y)).toBeLessThan(180);
  });
  it.each(TERRAINS)('$nom : ne passe sur aucune machine', ({ route, machines }) => {
    for (let d = 0; d < route.longueur; d += 20)
      for (const m of machines) {
        const { x, y } = route.sur(d, 0);
        expect(Math.hypot(x - m.x, y - m.y), `${m.genre} à ${d}`).toBeGreaterThan(120);
      }
  });
});

describe('une partie', () => {
  it('ne donne rien à qui ne bouge jamais', () => {
    expect(bilan(jouer(1, null))).toMatch(/^perdu/);
  });
  it.each(NIVEAUX)('niveau %i : un bon joueur gagne tout', (n) => {
    const p = jouer(n, EXPERT);
    expect(bilan(p)).toMatch(/^gagne/);
    expect(prix(p), bilan(p)).toBe(3);
  });
  it.each(NIVEAUX)('niveau %i : un débutant gagne aussi', (n) => {
    const p = jouer(n, DEBUTANT);
    expect(bilan(p)).toMatch(/^gagne/);
  });
  it('fait payer le juste prix, et demande de revenir pour agrandir', () => {
    const p = commencer(creerNiveau(1));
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
  it.each([1, 6, 11])('niveau %i : tous les rouages tombent à portée de Popcorn', (n) => {
    const p = commencer(creerNiveau(n));
    const robot = new Robot(EXPERT);
    while (p.etat === 'joue') {
      avancer(p, robot.jouer(p, DT), DT);
      for (const r of p.rouages) {
        const pied = permis(r.x, r.y);
        expect(Math.hypot(r.x - pied.x, r.y - pied.y)).toBeLessThan(ROUAGE.aimant);
      }
    }
  });
  it('toucher encore une machine demande la taille suivante', () => {
    const p = commencer(creerNiveau(1));
    const tour = p.machines[0]!;
    p.poche = 40;
    for (const taille of [1, 2]) {
      allerVers(p, 0, 0, tour);
      for (let t = 0; t < 4; t += DT) avancer(p, { x: 0, y: 0 }, DT);
      expect(tour.taille).toBe(taille);
    }
  });
});
