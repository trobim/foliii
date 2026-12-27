import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlantageSchema, type Plantage } from '@foliii/protocol';
import { guetterPlantages, lireAppareil, lireTrace, nettoyer } from './plantages';

const SITE = 'https://foliii.test';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

function appareil(connecte = true) {
  const m = new Map<string, string>();
  if (connecte)
    m.set(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: 4e12 },
        joueur: { id: 'cf9fbfd1-1110-4405-802e-09769da76a1d', pseudo: 'Lina', admin: false },
      }),
    );
  const stockage = {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
  const file = () =>
    (JSON.parse(m.get('foliii.plantages.v1') ?? '{"file":[]}') as { file: Plantage[] }).file;
  const envois: Plantage[] = [];
  const reseau = { statut: 200 as number | null };
  const leFetch = vi.fn(async (_: unknown, o?: RequestInit) => {
    if (reseau.statut === null) throw new TypeError('hors ligne');
    if (o?.body) envois.push(JSON.parse(o.body as string) as Plantage);
    return new Response('{}', { status: reseau.statut });
  });
  /** Une page qui s'ouvre. */
  const ouvrir = (jeu = 'cannon') => {
    const page = Object.assign(new EventTarget(), {
      location: { origin: SITE },
      navigator: { userAgent: IPHONE, maxTouchPoints: 5 },
    });
    const { ouvert } = guetterPlantages({
      jeu,
      page: page as unknown as Window,
      stockage: () => stockage,
      leFetch: leFetch as typeof fetch,
    });
    const lancer = (e: unknown) =>
      page.dispatchEvent(
        Object.assign(new Event('error'), {
          error: e,
          message: String(e),
          filename: `${SITE}/assets/main-Ab1.js`,
          lineno: 1,
          colno: 9,
        }),
      );
    const rejeter = (reason: unknown) =>
      page.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }));
    return { ouvert, lancer, rejeter, toucher: () => page.dispatchEvent(new Event('pointerdown')) };
  };
  return { file, envois, reseau, leFetch, ouvrir };
}

const erreur = (message: string, fichier = `${SITE}/cannon/assets/main-B3xk.js`) =>
  Object.assign(new TypeError(message), {
    stack: `TypeError: ${message}\n    at tirer (${fichier}:1:842)\n    at ${fichier}?v=2:3:7`,
  });
const passer = (ms = 2000) => vi.advanceTimersByTimeAsync(ms);

// Chargé d'avance : l'horloge des tests n'attend pas un import.
beforeAll(() => import('./compte'));
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('un plantage', () => {
  it('part tout seul, avec ce qu’il faut pour réparer et rien sur le joueur', async () => {
    const a = appareil();
    a.ouvrir().lancer(erreur('level.wind is undefined for Lina'));
    await passer();
    expect(a.envois).toHaveLength(1);
    expect(PlantageSchema.parse(a.envois[0])).toMatchObject({
      jeu: 'cannon',
      moment: 'ouverture',
      message: 'TypeError: level.wind is undefined for …',
      trace: 'main-B3xk.js:1:842\nmain-B3xk.js:3:7',
      appareil: 'iphone',
      navigateur: 'safari',
      neuf: true,
    });
    expect(JSON.stringify(a.envois)).not.toMatch(/Lina|cf9fbfd1/);
    expect(a.file()).toEqual([]);
  });

  it('en pleine partie : le jeu est chargé et on l’a touché', async () => {
    const a = appareil();
    const p = a.ouvrir();
    p.toucher();
    p.lancer(erreur('un'));
    p.ouvert();
    p.lancer(erreur('deux'));
    p.toucher();
    p.rejeter(erreur('trois'));
    await passer();
    expect(a.envois.map((e) => e.moment)).toEqual(['ouverture', 'ouverture', 'partie']);
  });

  it('à chaque image : compté une fois par visite, et « neuf » une seule fois', async () => {
    const a = appareil();
    const p = a.ouvrir();
    for (let i = 0; i < 100; i++) p.lancer(erreur('boucle'));
    await passer();
    a.ouvrir().lancer(erreur('boucle'));
    await passer();
    expect(a.envois.map((e) => e.neuf)).toEqual([true, false]);
  });

  it('une page très abîmée n’en envoie que cinq', async () => {
    const a = appareil();
    const p = a.ouvrir();
    for (let i = 0; i < 20; i++) p.lancer(erreur(`panne ${i}`));
    await passer();
    expect(a.envois).toHaveLength(5);
  });

  it('sans Internet, attend ; le jeu suivant l’envoie', async () => {
    const a = appareil();
    a.reseau.statut = null;
    a.ouvrir().lancer(erreur('panne'));
    await passer();
    expect(a.file()).toHaveLength(1);
    a.reseau.statut = 200;
    a.ouvrir('pop');
    await passer();
    expect(a.envois.map((e) => e.jeu)).toEqual(['cannon']);
    expect(a.file()).toEqual([]);
  });

  it('réseau lent : une panne pendant l’envoi d’une autre, chacune part une fois', async () => {
    const a = appareil();
    const vite = a.leFetch.getMockImplementation()!;
    a.leFetch.mockImplementation(async (...x) => {
      await new Promise((fait) => setTimeout(fait, 4000));
      return vite(...x);
    });
    const p = a.ouvrir();
    p.lancer(erreur('A'));
    await passer(2500);
    p.lancer(erreur('B'));
    await passer(20_000);
    expect(a.envois.map((e) => e.message)).toEqual(['TypeError: A', 'TypeError: B']);
    expect(a.file()).toEqual([]);
  });

  it('refusé pour toujours (400) : oublié ; refusé pour l’instant (403) : gardé', async () => {
    const a = appareil();
    a.reseau.statut = 403;
    a.ouvrir().lancer(erreur('panne'));
    await passer();
    expect(a.file()).toHaveLength(1);
    a.reseau.statut = 400;
    a.ouvrir();
    await passer();
    expect(a.file()).toEqual([]);
  });

  it('sans compte, rien ne part', async () => {
    const a = appareil(false);
    a.ouvrir().lancer(erreur('panne'));
    await passer();
    expect(a.leFetch).not.toHaveBeenCalled();
    expect(a.file()).toHaveLength(1);
  });
});

describe('ce qui n’est pas un plantage', () => {
  it('réseau coupé, son refusé, extension du navigateur', async () => {
    const a = appareil();
    const p = a.ouvrir();
    p.rejeter(new TypeError('Failed to fetch'));
    p.rejeter(new TypeError('Load failed'));
    p.rejeter(Object.assign(new Error('play() can only…'), { name: 'NotAllowedError' }));
    p.rejeter(
      Object.assign(new Error('Failed to start the audio device'), { name: 'InvalidStateError' }),
    );
    p.rejeter(undefined);
    p.lancer(erreur('extension', 'chrome-extension://abcd/contenu.js'));
    p.lancer('Script error.');
    await passer();
    expect(a.file()).toEqual([]);
    expect(a.envois).toEqual([]);
  });

  it('un morceau du jeu qui n’arrive pas ne compte que si le site répond', async () => {
    // Safari ne dit pas d'où elle vient.
    const perdu = () =>
      Object.assign(new TypeError('Importing a module script failed.'), { stack: '' });
    const coupe = appareil();
    coupe.reseau.statut = null;
    coupe.ouvrir().rejeter(perdu());
    await passer();
    expect(coupe.file()).toEqual([]);
    const enLigne = appareil();
    enLigne.ouvrir().rejeter(perdu());
    await passer(4000);
    expect(enLigne.envois).toHaveLength(1);
  });
});

it('nettoyer : ni texte cité, ni code, ni jeton, ni adresse', () => {
  const n = (m: string) => nettoyer('Error', m, 'Zoé');
  expect(n('Unexpected token, ..."mot":"Je suis Zoé" is not valid JSON')).toBe(
    'Error: JSON illisible',
  );
  expect(n('bad "Rue des Lilas" here')).toBe('Error: bad "…" here');
  expect(n('coupé "Rue des')).toBe('Error: coupé "…"');
  expect(n('code FOLIII-AB12-CD34-EF56 refusé')).toBe('Error: code … refusé');
  expect(n('id cf9fbfd1-1110-4405-802e-09769da76a1d')).toBe('Error: id …');
  expect(n(`jeton ${'aB3_'.repeat(12)}`)).toBe('Error: jeton …');
  expect(n('lina@example.org')).toBe('Error: …');
  expect(n(`Failed: ${SITE}/pop/assets/main-B3.js?x=1#AAAA`)).toBe('Error: Failed: main-B3.js');
  expect(n(`Failed: ${SITE}/assets/main-B3xk9a_Z.js`)).toBe('Error: Failed: main.js');
  expect(n("Cannot read properties of undefined (reading 'wind')")).toContain("'wind'");
  expect(n("Lu 'Rue des Lilas', «Lucas» et `Lucas`")).toBe("Error: Lu '…', «…» et `…`");
  expect(n("Can't find variable: Zoé, can't")).toBe("Error: Can't find variable: …, can't");
  expect(n('a\n\0b')).toBe('Error: a b');
  expect(n(`${'x '.repeat(146)}👍👍`)).not.toMatch(/\p{Cs}/u);
  expect(nettoyer('RangeError', 'Maximum call stack size exceeded', 'Max')).toBe(
    'RangeError: Maximum call stack size exceeded',
  );
  expect(nettoyer('Error', 'Jo-3 (Jo-3) perdu', 'Jo-3')).toBe('Error: … (…) perdu');
  expect(n('x'.repeat(31).concat(' ').repeat(20)).length).toBeLessThanOrEqual(300);
});

it('lireTrace : notre code seulement', () => {
  expect(lireTrace(`f@${SITE}/assets/a-1.js:2:3\n[native code]`, SITE)).toBe('a-1.js:2:3');
  expect(lireTrace(`at blob:${SITE}/1234-ab:2:3`, SITE)).toBe('1234-ab:2:3');
  expect(lireTrace(`at ${SITE}/:2:3`, SITE)).toBe('page:2:3');
  expect(lireTrace('', SITE)).toBe('');
  expect(lireTrace('at https://ailleurs.test/x.js:1:1', SITE)).toBeNull();
});

it('lireAppareil', () => {
  expect(lireAppareil(MAC, 5)).toEqual({ appareil: 'ipad', navigateur: 'safari' });
  expect(lireAppareil(MAC, 0).appareil).toBe('ordinateur');
  expect(lireAppareil(ANDROID, 5)).toEqual({
    appareil: 'telephoneAndroid',
    navigateur: 'chrome',
  });
  expect(lireAppareil(ANDROID.replace(' Mobile', ''), 5).appareil).toBe('tabletteAndroid');
});
