import { describe, expect, it } from 'vitest';
import { appareilDe } from './installer';
import { codeInvite, lienInvitation, parlerCommeInvitation } from './invitation';

const memoire = (depart: Record<string, string> = {}) => {
  const m = new Map(Object.entries(depart));
  return {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  } as Storage;
};

describe('lien d’une invitation', () => {
  const ancre = new URL(lienInvitation('FOLIII-AB12-CD34', 'tr', 'https://foliii.test')).hash;

  it('porte le code derrière le #, et le rend', () => {
    expect(ancre).toBe('#i=FOLIII-AB12-CD34&l=tr');
    expect(codeInvite(ancre)).toBe('FOLIII-AB12-CD34');
    expect(codeInvite('#i=foliii-ab12')).toBe('FOLIII-AB12');
    for (const faux of ['', '#', '#l=tr', '#i=a', '#i=<b>oh</b>', `#i=${'A'.repeat(41)}`])
      expect(codeInvite(faux), faux).toBeNull();
  });

  it('ouvre dans sa langue, sauf si l’appareil a déjà choisi', () => {
    const neuf = memoire();
    parlerCommeInvitation(ancre, neuf);
    expect(neuf.getItem('foliii.langue')).toBe('tr');
    const choisi = memoire({ 'foliii.langue': 'de' });
    parlerCommeInvitation(ancre, choisi);
    expect(choisi.getItem('foliii.langue')).toBe('de');
    const connecte = memoire({ 'foliii.compte.v1': JSON.stringify({ session: { a: 1 } }) });
    parlerCommeInvitation(ancre, connecte);
    expect(connecte.getItem('foliii.langue')).toBeNull();
    const faux = memoire();
    parlerCommeInvitation('#i=ABCD&l=xx', faux);
    parlerCommeInvitation('#l=tr', faux);
    expect(faux.getItem('foliii.langue')).toBeNull();
  });
});

it('reconnaît l’appareil à équiper', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605 Version/26.0';
  expect(appareilDe('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0)', 5)).toBe('iphone');
  expect(appareilDe(`${mac} Safari/605`, 5)).toBe('ipad');
  expect(appareilDe(`${mac} Safari/605`, 0)).toBe('mac');
  expect(appareilDe(`${mac.replace('26.0', '16.6')} Safari/605`, 0)).toBe('favori');
  expect(appareilDe(`${mac} Chrome/150 Safari/537`, 0)).toBe('ordinateur');
  expect(appareilDe('Mozilla/5.0 (Linux; Android 16) Chrome/150 Mobile Safari/537', 5)).toBe(
    'android',
  );
  expect(appareilDe('Mozilla/5.0 (Linux; Android 16) Chrome/150 Safari/537', 5)).toBe('tablette');
  expect(appareilDe('Mozilla/5.0 (X11; Linux x86_64) Chrome/150 Safari/537', 10)).toBe('tablette');
  expect(appareilDe('Mozilla/5.0 (Windows NT 10.0) Chrome/150 Edg/150', 10)).toBe('ordinateur');
  expect(appareilDe('Mozilla/5.0 (Windows NT 10.0; rv:150.0) Firefox/150', 0)).toBe('favori');
});
