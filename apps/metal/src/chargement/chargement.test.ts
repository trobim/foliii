import { expect, it } from 'vitest';
import { suivre } from '.';

it('la guitare chauffe à chaque fichier, même perdu, et finit pleine', async () => {
  const parts: number[] = [];
  const taches = [Promise.resolve(1), Promise.reject(new Error('perdu')), Promise.resolve(2)];
  suivre(taches, (p) => parts.push(p));
  await Promise.allSettled(taches);
  await Promise.resolve();
  expect(parts).toEqual([1 / 3, 2 / 3, 1]);
});
