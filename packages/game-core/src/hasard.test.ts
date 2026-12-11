import { expect, it } from 'vitest';
import fc from 'fast-check';
import { creerHasard } from './hasard';

it('même graine, même suite', () => {
  fc.assert(
    fc.property(fc.integer(), (g) => {
      const a = creerHasard(g);
      const b = creerHasard(g);
      for (let i = 0; i < 5; i++) expect(a()).toBe(b());
    }),
  );
});

it('valeurs dans [0, 1[', () => {
  const h = creerHasard(42);
  for (let i = 0; i < 1000; i++) {
    const v = h();
    expect(v >= 0 && v < 1).toBe(true);
  }
});
