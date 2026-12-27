import { beforeEach, describe, expect, it } from 'vitest';
import type { NoterTemps, ReglesTemps, TempsReponse } from '@foliii/protocol';
import { Chrono, resteDe, type ServeurTemps } from './temps';

const MIN = 60_000;
const libre: ReglesTemps = {
  semaine: null,
  weekend: null,
  calme: null,
  plus: null,
  demande: false,
  code: false,
};
/** Lundi 28 décembre 2026, à l'heure de l'appareil. */
const lundi = (h: number, m = 0, jour = 28) => new Date(2026, 11, jour, h, m);
const minutes = (regles: ReglesTemps, jouees: number, quand: Date) => {
  const { ms, cause } = resteDe(regles, jouees * MIN, quand);
  return [ms / MIN, cause];
};

describe('resteDe', () => {
  it('sans limite, on joue autant qu’on veut', () => {
    expect(minutes(libre, 600, lundi(15))).toEqual([Infinity, 'temps']);
    expect(resteDe(null, 0, lundi(15)).ms).toBe(Infinity);
  });
  it('la semaine et le week-end ont chacun leur temps', () => {
    const regles = { ...libre, semaine: 45, weekend: 90 };
    expect(minutes(regles, 40, lundi(15))).toEqual([5, 'temps']);
    expect(minutes(regles, 50, lundi(15))).toEqual([-5, 'temps']);
    expect(minutes(regles, 40, lundi(15, 0, 27))).toEqual([50, 'temps']);
    expect(minutes(regles, 40, lundi(15, 0, 26))).toEqual([50, 'temps']);
  });
  it('les heures calmes passent minuit', () => {
    const regles = { ...libre, calme: { debut: 20, fin: 7 } };
    expect(minutes(regles, 0, lundi(19, 50))).toEqual([10, 'temps']);
    expect(minutes(regles, 0, lundi(20, 10))).toEqual([-10, 'calme']);
    expect(minutes(regles, 0, lundi(1))).toEqual([-300, 'calme']);
    expect(minutes(regles, 0, lundi(7))).toEqual([13 * 60, 'temps']);
    expect(minutes({ ...regles, semaine: 30 }, 40, lundi(21))[1]).toBe('temps');
  });
  it('les minutes en plus valent ce jour-là, même tard et même après un dépassement', () => {
    const plus = (jour: string, jusqua: Date) => ({ jour, minutes: 15, jusqua: jusqua.getTime() });
    const regles = { ...libre, semaine: 30, calme: { debut: 20, fin: 7 } };
    const donne = { ...regles, plus: plus('2026-12-28', lundi(20, 25)) };
    expect(minutes(donne, 40, lundi(20, 10))[0]).toBe(15);
    expect(minutes(donne, 30, lundi(15))[0]).toBe(325);
    const hier = { ...regles, plus: plus('2026-12-27', lundi(18, 0, 27)) };
    expect(minutes(hier, 40, lundi(15))[0]).toBe(-10);
  });
});

describe('Chrono', () => {
  let garde: Map<string, string>;
  let t: number;
  let recus: NoterTemps[];
  let reponse: TempsReponse | null;
  const stockage = {
    getItem: (c: string) => garde.get(c) ?? null,
    setItem: (c: string, v: string) => void garde.set(c, v),
  };
  const serveur: ServeurTemps = {
    joueurId: 'mila',
    noter: async (corps) => {
      recus.push(corps);
      return reponse;
    },
    demander: async () => true,
  };
  const chrono = (s = serveur) => new Chrono(stockage, s, () => t);
  beforeEach(() => {
    garde = new Map();
    t = lundi(15).getTime();
    recus = [];
    reponse = null;
  });

  it('compte sans Internet, et ne perd rien en changeant de jeu', async () => {
    const pop = chrono();
    for (let i = 0; i < 4; i++) pop.ajouter('pop', 600);
    expect(await pop.synchroniser()).toBe(false);
    chrono().ajouter('metal', 5000);
    await chrono().synchroniser();
    expect(recus[1]!.lignes).toEqual([
      { jour: '2026-12-28', jeu: 'pop', secondes: 2 },
      { jour: '2026-12-28', jeu: 'metal', secondes: 5 },
    ]);
    expect(recus[1]!.appareil).toBe(recus[0]!.appareil);
  });
  it('additionne ses autres appareils et garde les limites sans Internet', async () => {
    const c = chrono();
    c.ajouter('pop', 10 * MIN);
    reponse = { maintenant: t, ailleurs: 600, regles: { ...libre, semaine: 30 } };
    expect(await c.synchroniser()).toBe(true);
    expect(chrono().reste().ms).toBe(10 * MIN);
    // Le lendemain, tout le temps revient ; le jour d'avant est arrivé, il ne repart plus.
    t = lundi(15, 0, 29).getTime();
    expect(chrono().reste().ms).toBe(30 * MIN);
    reponse.maintenant = t;
    await chrono().synchroniser();
    chrono().ajouter('pop', 1000);
    await chrono().synchroniser();
    expect(recus.at(-1)!.lignes).toEqual([{ jour: '2026-12-29', jeu: 'pop', secondes: 1 }]);
  });
  it('avancer l’horloge de l’appareil ne redonne pas de temps', async () => {
    const c = chrono();
    c.ajouter('pop', 30 * MIN);
    reponse = { maintenant: t, ailleurs: 0, regles: { ...libre, semaine: 30 } };
    await c.synchroniser();
    t += 24 * 60 * MIN;
    await c.synchroniser();
    expect(c.reste().ms).toBe(0);
  });
  it('sans compte, ni comptage ni limite', () => {
    const c = chrono({ ...serveur, joueurId: null });
    c.ajouter('pop', MIN);
    expect(c.reste().ms).toBe(Infinity);
    expect(garde.size).toBe(0);
  });
});
