import { expect, it } from 'vitest';
import { HEROS, NOURRITURES, SOINS, TEXTES } from './index';

it('les quatre héros sont là, chacun dans son monde', () => {
  expect(HEROS.map((h) => h.nom)).toEqual(['Mimou', 'Poupi', 'Popcorn', 'Chocolat']);
  expect(new Set(HEROS.map((h) => h.monde)).size).toBe(4);
});

it('les quatre nourritures du fils de Fabio, aux identifiants uniques', () => {
  expect(NOURRITURES.map((n) => n.id)).toEqual([
    'foin',
    'legumes',
    'granules',
    'champignons-exotiques',
  ]);
  expect(new Set(NOURRITURES.map((n) => n.id)).size).toBe(NOURRITURES.length);
});

it('les champignons exotiques rendent plus heureux que tout le reste', () => {
  const champi = NOURRITURES.find((n) => n.id === 'champignons-exotiques')!;
  expect(champi.rare).toBe(true);
  for (const n of NOURRITURES) if (n !== champi) expect(champi.bonheur).toBeGreaterThan(n.bonheur);
});

it('les poids de la satisfaction font 1', () => {
  const total = Object.values(SOINS.poids).reduce((a, b) => a + b, 0);
  expect(total).toBeCloseTo(1, 10);
});

it('le temps seul ne rend jamais triste : le plancher garde au moins « bof »', () => {
  expect(SOINS.plancher).toBeGreaterThanOrEqual(SOINS.humeur.bof);
});

it('les textes sont courts (70 caractères au plus)', () => {
  const tous = [...Object.values(TEXTES.cactus), ...Object.values(TEXTES.reactions)];
  for (const t of tous) expect(t.length).toBeLessThanOrEqual(70);
});

/** Toutes les chaînes d'un objet, même imbriquées. */
function chaines(o: object): string[] {
  return Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : chaines(v as object)));
}

it('les libellés d’interface sont non vides et courts (30 caractères au plus)', () => {
  const tous = chaines(TEXTES.interface);
  expect(tous.length).toBeGreaterThan(20);
  for (const t of tous) {
    expect(t.trim().length).toBeGreaterThan(0);
    expect(t.length).toBeLessThanOrEqual(30);
  }
});

it('les noms accessibles utilisés par les parcours e2e ne changent pas', () => {
  const i = TEXTES.interface;
  expect(i.cactus).toBe('Le cactus');
  expect(i.reaction).toBe('Réaction');
  expect(i.scene).toBe('La prairie de Mimou et Poupi');
  expect(i.choixCochon).toBe('Choisis un cochon d’Inde');
  expect(i.jauges.satiete.replace('{nom}', 'Mimou')).toBe('Satiété de Mimou');
  expect(i.jauges.cabane).toBe('Propreté de la cabane');
  expect(i.titresJauges.satiete).toBe('Ventre');
});
