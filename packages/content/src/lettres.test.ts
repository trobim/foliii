import { expect, it } from 'vitest';
import { ACHATS, CONSTRUCTIONS, OBJETS_CADEAU } from './index';

it('les objets à offrir sont les constructions de la ferme, avec le même nom', () => {
  expect(OBJETS_CADEAU.map((o) => o.id)).toEqual([...CONSTRUCTIONS]);
  for (const o of OBJETS_CADEAU) expect(ACHATS.find((a) => a.id === o.id)?.nom).toBe(o.nom);
});
