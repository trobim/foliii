import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  GESTES_OBJETS,
  NIDS,
  OBJETS_DEPLACABLES,
  REVENTE,
  TEXTES_RESERVE,
  type ObjetId,
} from './index';

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

describe('Réserve et revente : classement des objets déplaçables', () => {
  it('chaque objet déplaçable est classé, et rien d’autre', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id).sort();
    expect(Object.keys(GESTES_OBJETS).sort()).toEqual(ids);
    for (const o of OBJETS_DEPLACABLES) {
      expect(['revendable', 'rangeable', 'bouger'], o.id).toContain(GESTES_OBJETS[o.id]);
    }
  });

  it('un objet revendable est un achat à lui seul (même id, un seul objet, prix positif)', () => {
    for (const o of OBJETS_DEPLACABLES.filter((x) => GESTES_OBJETS[x.id] === 'revendable')) {
      expect(o.achat, o.id).toBe(o.id);
      expect(
        OBJETS_DEPLACABLES.filter((x) => x.achat === o.achat),
        o.id,
      ).toHaveLength(1);
      const achat = ACHATS.find((a) => a.id === o.achat)!;
      expect(achat.prix, o.id).toBeGreaterThan(0);
      // Seules ses améliorations le demandent, et elles se vendent avec lui.
      expect(
        ACHATS.some((a) => a.requiert === o.achat && a.ou !== 'amelioration'),
        o.id,
      ).toBe(false);
      // Il ne donne ni places, ni extension, ni garde-manger : seulement du confort ou un besoin.
      expect(['confort', 'besoinAuto', 'serre'], o.id).toContain(achat.effet.genre);
    }
  });

  it('un objet seulement rangeable est gratuit (aucun achat)', () => {
    for (const o of OBJETS_DEPLACABLES.filter((x) => GESTES_OBJETS[x.id] === 'rangeable')) {
      expect(o.achat, o.id).toBeUndefined();
    }
  });

  it('les petites plantes se rangent ; cabane, nids, Piquou, boîte, course, cultures ne font que bouger', () => {
    for (const o of OBJETS_DEPLACABLES.filter((x) => x.plante)) {
      expect(GESTES_OBJETS[o.id], o.id).toBe('rangeable');
    }
    const fixes: ObjetId[] = [
      'cabane',
      ...NIDS,
      'piquou',
      'boite',
      'course',
      'gardeManger',
      'foin',
      'gamelle',
      'biberon',
      'arbre1',
      'parcelle1',
      'pot1',
      'pot3',
    ];
    for (const id of fixes) expect(GESTES_OBJETS[id], id).toBe('bouger');
  });

  it('les objets du marché et de Construire se revendent', () => {
    const ids: ObjetId[] = [
      'mangeoire',
      'abreuvoir',
      'cachetteMaison',
      'cachetteFoin',
      'jouets',
      'tunnel',
      'solDoux',
      'aireJeu',
      'fontaine',
      'grandeRoue',
      'serre',
    ];
    for (const id of ids) expect(GESTES_OBJETS[id], id).toBe('revendable');
  });

  it('un objet que remplace un achat revendable ne se range pas (il revient quand on le vend)', () => {
    for (const o of OBJETS_DEPLACABLES) {
      for (const r of o.remplace ?? []) expect(GESTES_OBJETS[r], r).toBe('bouger');
    }
  });

  it('la revente rend une part du prix, entre 0 et 1 exclus', () => {
    expect(REVENTE.part).toBeGreaterThan(0);
    expect(REVENTE.part).toBeLessThan(1);
  });

  it('textes courts, en français, sans émoji ; boutons d’un seul mot', () => {
    for (const mot of Object.values(TEXTES_RESERVE.boutons)) {
      expect(mot).toMatch(/^\p{L}+$/u);
      expect(mot.length).toBeLessThanOrEqual(8);
    }
    const tous = [
      ...Object.values(TEXTES_RESERVE.boutons),
      ...Object.values(TEXTES_RESERVE.messages),
      ...Object.values(TEXTES_RESERVE.refus),
      TEXTES_RESERVE.titre,
      TEXTES_RESERVE.vide,
      TEXTES_RESERVE.prix,
    ];
    for (const t of tous) {
      expect(t.length, t).toBeGreaterThan(0);
      expect(t.length, t).toBeLessThanOrEqual(50);
      expect(t, t).not.toMatch(emoji);
    }
    expect(TEXTES_RESERVE.messages.vendu).toContain('{n}');
    expect(TEXTES_RESERVE.prix).toContain('{n}');
  });
});
