import { describe, expect, it } from 'vitest';
import { lireAlbum, noterAlbum, prendreNouveaux } from './autocollants';

function memoire() {
  const m = new Map<string, string>();
  return {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
}
const ids = (l: readonly { id: string }[]) => l.map((a) => a.id);

describe('album sur l’appareil', () => {
  it('fête chaque autocollant une seule fois, joueur par joueur', () => {
    const s = memoire();
    expect(ids(prendreNouveaux(s, 'zoe', 'machine', { niveaux: 5 }))).toEqual([
      'machine-1',
      'machine-2',
    ]);
    expect(prendreNouveaux(s, 'zoe', 'machine', { niveaux: 5 })).toEqual([]);
    expect(ids(prendreNouveaux(s, 'zoe', 'machine', { niveaux: 10 }))).toEqual(['machine-3']);
    expect(ids(prendreNouveaux(s, 'tom', 'machine', { niveaux: 3 }))).toEqual(['machine-1']);
    expect(lireAlbum(s, 'zoe').gagnes).toEqual(['machine-1', 'machine-2', 'machine-3']);
  });

  it('ne refête pas ce qu’on a déjà vu dans l’album', () => {
    const s = memoire();
    noterAlbum(s, 'zoe', 'vus', ['machine-1']);
    expect(ids(prendreNouveaux(s, 'zoe', 'machine', { niveaux: 5 }))).toEqual(['machine-2']);
  });

  it('sans place ou illisible : ni fenêtre en boucle, ni panne', () => {
    const plein = {
      getItem: () => '{oups',
      setItem: () => {
        throw new Error('plein');
      },
    };
    expect(lireAlbum(plein, null)).toEqual({ gagnes: [], vus: [] });
    expect(prendreNouveaux(plein, null, 'machine', { niveaux: 5 })).toEqual([]);
  });
});
