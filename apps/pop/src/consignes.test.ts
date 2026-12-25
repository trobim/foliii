import { expect, test } from 'vitest';
import { aExpliquer } from './consignes';

test('chaque mission s’explique une fois par joueur', () => {
  const m = new Map<string, string>();
  const s = {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
  expect(aExpliquer(s, 'a', 'glace')).toBe(true);
  expect(aExpliquer(s, 'a', 'glace')).toBe(false);
  expect(aExpliquer(s, 'a', 'lianes')).toBe(true);
  expect(aExpliquer(s, 'b', 'glace')).toBe(true);
});
