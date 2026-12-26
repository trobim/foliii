import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CarnetParties } from './parties';

const JOUEUR = 'cf9fbfd1-1110-4405-802e-09769da76a1d';
const compte = JSON.stringify({
  session: { accessToken: 'a', refreshToken: 'r', expireLe: 4e12 },
  joueur: { id: JOUEUR, pseudo: 'Lina', admin: false },
});
const CLE = `foliii.parties.v1.${JOUEUR}`;

function appareil(connecte = true) {
  const m = new Map(connecte ? [['foliii.compte.v1', compte]] : []);
  const stockage = {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
  return { m, stockage, file: () => JSON.parse(m.get(CLE) ?? '[]') as { niveau: string }[] };
}
const repond = (statut: number) => vi.fn(async () => new Response('{}', { status: statut }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('note sur l’appareil, envoie un peu plus tard, puis oublie', async () => {
  const a = appareil();
  const reseau = repond(200);
  const carnet = new CarnetParties(a.stockage, reseau, 'guard');
  carnet.noter(4, false);
  expect(a.file()).toMatchObject([{ jeu: 'guard', niveau: '4', gagne: false }]);
  expect(reseau).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(3000);
  expect(reseau).toHaveBeenCalledTimes(1);
  expect(a.file()).toEqual([]);
});

it('sans Internet, garde tout ; le jeu suivant l’envoie en s’ouvrant', async () => {
  const a = appareil();
  const coupe = vi.fn(() => Promise.reject(new TypeError('hors ligne')));
  new CarnetParties(a.stockage, coupe, 'pop').noter(1, true);
  await vi.advanceTimersByTimeAsync(3000);
  expect(a.file()).toHaveLength(1);
  const reseau = repond(200);
  new CarnetParties(a.stockage, reseau, 'metal');
  await vi.advanceTimersByTimeAsync(3000);
  expect(reseau).toHaveBeenCalledTimes(1);
  expect(a.file()).toEqual([]);
});

it('envoie par paquets de 50 et n’insiste pas sur un paquet refusé', async () => {
  const a = appareil();
  const reseau = repond(400);
  const carnet = new CarnetParties(a.stockage, reseau, 'machine');
  for (let i = 0; i < 60; i++) carnet.noter(i + 1, true);
  await vi.advanceTimersByTimeAsync(3000);
  expect(reseau).toHaveBeenCalledTimes(2);
  expect(a.file()).toEqual([]);
});

it('sans compte, ne note rien', () => {
  const a = appareil(false);
  new CarnetParties(a.stockage, repond(200), 'pop').noter(1, true);
  expect(a.m.size).toBe(0);
});

it('ne gêne jamais le jeu, même sur un vieux navigateur', () => {
  const a = appareil();
  vi.stubGlobal('crypto', {});
  expect(() => new CarnetParties(a.stockage, repond(200), 'pop').noter(1, true)).not.toThrow();
  vi.unstubAllGlobals();
  expect(a.file()).toEqual([]);
});
