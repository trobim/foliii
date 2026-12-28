import { expect, it, vi } from 'vitest';
import { Eveil } from './eveil';

const verrou = () => {
  const v = { released: false, release: vi.fn(async () => void (v.released = true)) };
  return v;
};
const attendre = () => new Promise((fait) => setTimeout(fait));

it('l’écran reste allumé pendant l’attente, revient avec la page, puis s’éteint après le duel', async () => {
  const donnes: ReturnType<typeof verrou>[] = [];
  const request = vi.fn(async () => {
    donnes.push(verrou());
    return donnes.at(-1) as unknown as WakeLockSentinel;
  });
  let cache = false;
  const e = new Eveil({ request }, () => cache);
  e.tenir(true);
  e.tenir(true);
  await attendre();
  e.tenir(true);
  expect(request).toHaveBeenCalledTimes(1);
  // La page se cache : le navigateur lâche l'écran, et on ne redemande qu'au retour.
  donnes[0]!.released = true;
  cache = true;
  e.tenir(true);
  expect(request).toHaveBeenCalledTimes(1);
  cache = false;
  e.tenir(true);
  await attendre();
  expect(request).toHaveBeenCalledTimes(2);
  e.tenir(false);
  expect(donnes[1]!.release).toHaveBeenCalled();
  // Fini avant la réponse du téléphone.
  e.tenir(true);
  e.tenir(false);
  await attendre();
  expect(donnes[2]!.released).toBe(true);
});

it('un téléphone qui refuse ou ne sait pas faire ne casse rien', async () => {
  const request = vi.fn(() => Promise.reject(new Error('batterie faible')));
  const e = new Eveil({ request }, () => false);
  e.tenir(true);
  await attendre();
  e.tenir(true);
  expect(request).toHaveBeenCalledTimes(1);
  new Eveil(undefined, () => false).tenir(true);
});
