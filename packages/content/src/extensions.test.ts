import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  BORNES_GRILLE_MAX,
  BORNES_POSES_MAX,
  COTES_FERME,
  EXTENSIONS,
  EXTENSIONS_ACHETABLES,
  NIDS,
  OBJETS_DEPLACABLES,
  TEXTES_MARCHE,
} from './index';

describe('extensions de la ferme (bandes sur un côté entier)', () => {
  it('chaque extension achetable est un achat « extension », et inversement', () => {
    const achats = ACHATS.filter((a) => a.ou === 'extension').map((a) => a.id);
    expect(EXTENSIONS_ACHETABLES.map((e) => e.id).sort()).toEqual(achats.sort());
    for (const e of EXTENSIONS_ACHETABLES) expect(COTES_FERME).toContain(e.coteDepart);
    expect(new Set(EXTENSIONS_ACHETABLES.map((e) => e.id)).size).toBe(EXTENSIONS_ACHETABLES.length);
  });

  it('le jardin des copains : id `enclos` gardé, niveau 5, 200 pièces, +4 places, +1 nid', () => {
    const j = ACHATS.find((a) => a.id === 'enclos')!;
    expect(j).toMatchObject({ nom: 'Jardin des copains', niveau: 5, prix: 200, ou: 'extension' });
    expect(j.effet).toEqual({ genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 });
    expect(EXTENSIONS_ACHETABLES.find((e) => e.id === 'enclos')!.genre).toBe('copains');
  });

  it('ordre des terrains à vendre : jardin (niv 5), potager (niv 6), verger (niv 8), un nid chacun', () => {
    expect(EXTENSIONS_ACHETABLES.map((e) => [e.id, e.genre])).toEqual([
      ['enclos', 'copains'],
      ['potager', 'potager'],
      ['verger', 'verger'],
    ]);
    const niveaux = EXTENSIONS_ACHETABLES.map((e) => ACHATS.find((a) => a.id === e.id)!.niveau);
    expect(niveaux).toEqual([5, 6, 8]);
    for (const e of EXTENSIONS_ACHETABLES) {
      const a = ACHATS.find((x) => x.id === e.id)!;
      expect(a.effet.genre === 'places' && a.effet.nidsEnPlus, e.id).toBe(1);
    }
    // Des côtés de départ tous différents : sans choix, chacun a sa place.
    expect(new Set(EXTENSIONS_ACHETABLES.map((e) => e.coteDepart)).size).toBe(
      EXTENSIONS_ACHETABLES.length,
    );
    expect(NIDS).toEqual(['nid', 'nid2', 'nid3', 'nid4']);
  });

  it('une bande est assez large pour un nid 2 × 2 avec une case de passage de chaque côté', () => {
    const nid = OBJETS_DEPLACABLES.find((o) => o.id === 'nid')!;
    expect(Number.isInteger(EXTENSIONS.largeur)).toBe(true);
    expect(EXTENSIONS.largeur).toBeGreaterThanOrEqual(nid.taille.largeur + 2);
    expect(EXTENSIONS.parCote).toBeGreaterThanOrEqual(1);
  });

  it('autant d’objets nid que de nids : 1 + les nids en plus de chaque extension', () => {
    expect(NIDS[0]).toBe('nid');
    for (const id of NIDS) {
      const o = OBJETS_DEPLACABLES.find((x) => x.id === id);
      expect(o, id).toBeDefined();
      expect(o!.taille).toEqual({ largeur: 2, profondeur: 2 });
      expect(o!.acces).toHaveLength(4);
    }
    const enPlus = ACHATS.reduce(
      (s, a) => s + (a.effet.genre === 'places' ? (a.effet.nidsEnPlus ?? 0) : 0),
      0,
    );
    expect(NIDS.length).toBe(1 + enPlus);
    // Chaque nid en plus apparaît avec l'extension qui le donne.
    for (const a of ACHATS) {
      const nids = a.effet.genre === 'places' ? (a.effet.nidsEnPlus ?? 0) : 0;
      const objets = OBJETS_DEPLACABLES.filter(
        (o) => o.achat === a.id && (NIDS as readonly string[]).includes(o.id),
      );
      expect(objets.length, a.id).toBe(nids);
      if (nids > 0) expect(a.ou, a.id).toBe('extension');
    }
  });

  it('bornes des poses : la plus grande ferme et ses bandes (−7 à 14, recopié par protocol)', () => {
    expect(BORNES_POSES_MAX).toEqual({
      min: BORNES_GRILLE_MAX.min - EXTENSIONS.largeur,
      max: BORNES_GRILLE_MAX.max + EXTENSIONS.largeur,
    });
    expect(BORNES_POSES_MAX).toEqual({ min: -7, max: 14 });
  });

  it('un panneau par côté, textes courts sans émoji', () => {
    const { choisirCote, cotes } = TEXTES_MARCHE.extensions;
    expect(Object.keys(cotes).sort()).toEqual([...COTES_FERME].sort());
    for (const t of [choisirCote, ...Object.values(cotes), TEXTES_MARCHE.achats.coteRefuse]) {
      expect(t.length).toBeLessThanOrEqual(70);
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
