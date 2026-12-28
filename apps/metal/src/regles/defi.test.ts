import { NIVEAUX_METAL, PASSAGE_METAL_MAX, PassageMetalSchema } from '@foliii/protocol';
import { expect, it } from 'vitest';
import {
  avancer,
  bonusDefi,
  creerDefi,
  Enregistreur,
  HEROS,
  lirePassage,
  plafond,
  Rediffusion,
  RIEN,
  robot,
  scoreDefi,
  type Heros,
} from '.';

function jouer(heros: Heros, numero: number, seul = false) {
  const m = creerDefi(heros, numero);
  const film = new Enregistreur();
  const vrai: { t: number; x: number; y: number }[] = [];
  while (m.phase === 'jeu' && m.t < 60_000) {
    avancer(m, seul ? { ...RIEN, droite: true } : robot(m));
    film.noter(m);
    if (m.fin === 0) vrai.push({ t: m.t, x: m.joueur.x, y: m.joueur.y });
  }
  return { m, passage: film.conclure(m), vrai };
}

it('le passage d’un ami se relit, avec le bonus de la fin, et ne pèse pas trop', () => {
  for (const [heros, numero] of [
    ['popcorn', 1],
    ['chocolat', 2],
    ['mimou', 10],
    ['poupi', 25],
  ] as const) {
    const { m, passage } = jouer(heros, numero);
    expect(m.phase).toBe('gagne');
    expect(PassageMetalSchema.parse(passage)).toEqual(passage);
    const b = bonusDefi(heros, passage.vie, m.t);
    expect(b.vie).toBeGreaterThan(0);
    expect(lirePassage(numero, passage)).toBe(m.score + b.vie + b.vitesse);
    expect(JSON.stringify(passage).length).toBeLessThan(40_000);
  }
});

it('l’ami est revu là où il était, puis son arme reste où il est tombé', () => {
  const { m, passage, vrai } = jouer('popcorn', 1, true);
  expect(m.phase).toBe('perdu');
  const film = new Rediffusion(passage);
  for (const v of vrai.filter((_, i) => i > 20 && i < vrai.length - 20)) {
    const vu = film.voir(v.t);
    expect(Math.abs(vu.x - v.x)).toBeLessThan(12);
    expect(vu.fini).toBe(false);
  }
  const fin = film.voir(99_999);
  expect(fin).toMatchObject({ fini: 'tombe', score: m.score });
  expect(Math.abs(fin.x - m.joueur.x)).toBeLessThan(2);
  expect(lirePassage(1, passage)).toBe(m.score);
});

it('la même chance pour les deux ; après le dernier niveau, on recommence', () => {
  expect(jouer('poupi', 3).passage).toEqual(jouer('poupi', 3).passage);
  const n = NIVEAUX_METAL.length;
  expect(creerDefi('popcorn', n + 1).niveau.id).toBe('potager');
  expect(NIVEAUX_METAL.every((id, i) => creerDefi('popcorn', i + 1).niveau.id === id)).toBe(true);
});

it('refuse un passage impossible', () => {
  const { passage: p } = jouer('popcorn', 1);
  const points = [...p.releve];
  points[5] = [points[5]![0], 0, 0, 900_000];
  const bond = [...p.releve];
  bond[5] = [900, 0, 0, 0];
  for (const faux of [
    { ...p, vie: HEROS.popcorn.vie + 1 },
    { ...p, vie: 0 },
    { ...p, gagne: false },
    { ...p, t: 60 },
    { ...p, t: p.t + 5000 },
    { ...p, releve: points },
    { ...p, releve: bond },
    // Il dit avoir gagné, à mi-chemin.
    { ...p, t: 1500, releve: p.releve.slice(0, 150) },
  ])
    expect(lirePassage(1, faux)).toBeNull();
  expect(lirePassage(1, p)).toBe(scoreDefi(p));
  expect(p.releve.length).toBeLessThan(PASSAGE_METAL_MAX);
  expect(plafond(1, p.t)).toBeGreaterThan(scoreDefi(p));
});
