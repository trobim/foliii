import { describe, expect, it } from 'vitest';
import {
  ACHATS,
  CASES_INTERDITES,
  GRILLE,
  OBJETS_DEPLACABLES,
  PLACEMENT,
  TEXTES_PLACEMENT,
  type ObjetDeplacable,
  type ObjetId,
} from './index';

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

function dansGrille(i: number, j: number): boolean {
  return (
    Number.isInteger(i) &&
    Number.isInteger(j) &&
    i >= 0 &&
    j >= 0 &&
    i < GRILLE.colonnes &&
    j < GRILLE.rangees
  );
}

/** Cases occupées par un objet posé sur sa case de départ. */
function casesDe(o: ObjetDeplacable): string[] {
  const cases: string[] = [];
  for (let di = 0; di < o.taille.largeur; di++) {
    for (let dj = 0; dj < o.taille.profondeur; dj++) {
      cases.push(`${o.caseDepart.i + di},${o.caseDepart.j + dj}`);
    }
  }
  return cases;
}

const interdites = new Set(CASES_INTERDITES.map(([i, j]) => `${i},${j}`));
const objet = (id: ObjetId) => OBJETS_DEPLACABLES.find((o) => o.id === id)!;

describe('grille de placement', () => {
  it('8 × 8 cases', () => {
    expect(GRILLE).toEqual({ colonnes: 8, rangees: 8 });
  });

  it('cases interdites dans la grille, sans doublon', () => {
    for (const [i, j] of CASES_INTERDITES) expect(dansGrille(i, j), `${i},${j}`).toBe(true);
    expect(interdites.size).toBe(CASES_INTERDITES.length);
    expect(interdites.size).toBe(25);
  });

  it('la plus grande partie de la ferme reste libre', () => {
    expect(interdites.size).toBeLessThan((GRILLE.colonnes * GRILLE.rangees) / 2);
  });
});

describe('objets déplaçables', () => {
  it('identifiants distincts, tailles entières et positives', () => {
    expect(new Set(OBJETS_DEPLACABLES.map((o) => o.id)).size).toBe(OBJETS_DEPLACABLES.length);
    for (const o of OBJETS_DEPLACABLES) {
      expect(Number.isInteger(o.taille.largeur) && o.taille.largeur >= 1).toBe(true);
      expect(Number.isInteger(o.taille.profondeur) && o.taille.profondeur >= 1).toBe(true);
    }
  });

  it('chaque objet tient dans la grille sur des cases libres au départ', () => {
    for (const o of OBJETS_DEPLACABLES) {
      for (const c of casesDe(o)) {
        const [i, j] = c.split(',').map(Number) as [number, number];
        expect(dansGrille(i, j), `${o.id} ${c}`).toBe(true);
        expect(interdites.has(c), `${o.id} ${c}`).toBe(false);
      }
    }
  });

  it('les achats existent et remplacent des objets de départ', () => {
    const achats = new Set(ACHATS.map((a) => a.id));
    for (const o of OBJETS_DEPLACABLES) {
      if (o.achat) expect(achats.has(o.achat), o.id).toBe(true);
      for (const r of o.remplace ?? []) {
        expect(objet(r).achat, `${o.id} remplace ${r}`).toBeUndefined();
      }
      // Un objet qui en remplace d'autres arrive par un achat.
      if (o.remplace) expect(o.achat, o.id).toBeDefined();
    }
    expect(objet('mangeoire').remplace).toEqual(['foin', 'gamelle']);
    expect(objet('abreuvoir').remplace).toEqual(['biberon']);
    expect(objet('mangeoire').taille).toEqual({ largeur: 2, profondeur: 1 });
  });

  it('les objets achetés partent sur la case de ce qu’ils remplacent', () => {
    expect(casesDe(objet('mangeoire'))).toContain(casesDe(objet('foin'))[0]);
    expect(casesDe(objet('abreuvoir'))).toEqual(casesDe(objet('biberon')));
  });

  const moments: Array<[string, ObjetId[]]> = [
    ['avant les achats', ['foin', 'gamelle', 'biberon']],
    ['après la mangeoire', ['mangeoire', 'biberon']],
    ['après l’abreuvoir', ['foin', 'gamelle', 'abreuvoir']],
    ['après les deux achats', ['mangeoire', 'abreuvoir']],
  ];
  it.each(moments)('pas de chevauchement %s', (_, ids) => {
    const prises = ids.flatMap((id) => casesDe(objet(id)));
    expect(new Set(prises).size).toBe(prises.length);
  });
});

describe('réglages et textes du placement', () => {
  it('appui long entre 300 et 800 ms', () => {
    expect(PLACEMENT.appuiLongMs).toBeGreaterThanOrEqual(300);
    expect(PLACEMENT.appuiLongMs).toBeLessThanOrEqual(800);
  });

  it('textes courts, sans émoji', () => {
    expect(TEXTES_PLACEMENT.astuce).toBe('Appui long pour déplacer.');
    for (const t of Object.values(TEXTES_PLACEMENT)) {
      expect(t.length, t).toBeLessThanOrEqual(70);
      expect(t, t).not.toMatch(emoji);
    }
    for (const o of OBJETS_DEPLACABLES) expect(o.visuel.length, o.id).toBeLessThanOrEqual(100);
  });
});
