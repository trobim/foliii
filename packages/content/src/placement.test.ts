import { describe, expect, it } from 'vitest';
import {
  ACCES_FIXES,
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
/** Objets toujours là, sans achat ni remplacement : le nid, Piquou, la boîte aux lettres. */
const TOUJOURS: ObjetId[] = ['nid', 'piquou', 'boite'];

describe('grille de placement', () => {
  it('8 × 8 cases', () => {
    expect(GRILLE).toEqual({ colonnes: 8, rangees: 8 });
  });

  it('cases interdites dans la grille, sans doublon', () => {
    for (const [i, j] of CASES_INTERDITES) expect(dansGrille(i, j), `${i},${j}`).toBe(true);
    expect(interdites.size).toBe(CASES_INTERDITES.length);
    expect(interdites.size).toBe(18);
    // Le nid, Piquou et la boîte aux lettres se déplacent (Fabio, 12 décembre 2026).
    for (const c of ['3,0', '4,0', '3,1', '4,1', '3,2', '4,2', '0,4', '0,5', '7,4', '7,5']) {
      expect(interdites.has(c), c).toBe(false);
    }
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

  it('nid, Piquou et boîte : toujours là, à leur place d’aujourd’hui', () => {
    for (const id of TOUJOURS) {
      expect(objet(id).achat, id).toBeUndefined();
      expect(objet(id).remplace, id).toBeUndefined();
      expect(
        OBJETS_DEPLACABLES.some((o) => (o.remplace ?? []).includes(id)),
        id,
      ).toBe(false);
    }
    expect(objet('nid').taille).toEqual({ largeur: 2, profondeur: 2 });
    expect(casesDe(objet('nid')).sort()).toEqual(['3,0', '3,1', '4,0', '4,1']);
    expect(casesDe(objet('piquou'))).toEqual(['0,4']);
    expect(casesDe(objet('boite'))).toEqual(['7,5']);
  });

  it('les objets achetés partent sur la case de ce qu’ils remplacent', () => {
    expect(casesDe(objet('mangeoire'))).toContain(casesDe(objet('foin'))[0]);
    expect(casesDe(objet('abreuvoir'))).toEqual(casesDe(objet('biberon')));
  });

  const moments: Array<[string, ObjetId[]]> = [
    ['avant les achats', ['foin', 'gamelle', 'biberon', ...TOUJOURS]],
    ['après la mangeoire', ['mangeoire', 'biberon', ...TOUJOURS]],
    ['après l’abreuvoir', ['foin', 'gamelle', 'abreuvoir', ...TOUJOURS]],
    ['après les deux achats', ['mangeoire', 'abreuvoir', ...TOUJOURS]],
  ];
  it.each(moments)('pas de chevauchement %s', (_, ids) => {
    const prises = ids.flatMap((id) => casesDe(objet(id)));
    expect(new Set(prises).size).toBe(prises.length);
  });
});

const COTES = ['avant', 'arriere', 'gauche', 'droite'] as const;
const PAS: Record<(typeof COTES)[number], [number, number]> = {
  avant: [0, 1],
  arriere: [0, -1],
  gauche: [-1, 0],
  droite: [1, 0],
};

/** Cases d'accès d'un objet à sa case de départ (rotation 0) : voisines de l'emprise. */
function casesAcces(o: ObjetDeplacable): string[] {
  const emprise = new Set(casesDe(o));
  const res: string[] = [];
  for (const cote of o.acces) {
    const [di, dj] = PAS[cote];
    for (const c of emprise) {
      const [i, j] = c.split(',').map(Number) as [number, number];
      const v = `${i + di},${j + dj}`;
      if (!emprise.has(v) && dansGrille(i + di, j + dj)) res.push(v);
    }
  }
  return res;
}

/** Cases où l'on marche (chemin, portillon, porte) même si on n'y pose rien. */
const marchables = new Set(ACCES_FIXES.map((a) => `${a.case[0]},${a.case[1]}`));

/** Cases atteignables (4 directions) depuis le portillon, objets posés = murs. */
function atteignables(ids: ObjetId[]): Set<string> {
  const murs = new Set([...interdites].filter((c) => !marchables.has(c)));
  for (const id of ids) for (const c of casesDe(objet(id))) murs.add(c);
  const vus = new Set<string>();
  const file = ['4,7'];
  while (file.length > 0) {
    const c = file.pop()!;
    if (vus.has(c) || murs.has(c)) continue;
    vus.add(c);
    const [i, j] = c.split(',').map(Number) as [number, number];
    for (const [di, dj] of Object.values(PAS)) {
      if (dansGrille(i + di, j + dj)) file.push(`${i + di},${j + dj}`);
    }
  }
  return vus;
}

describe('rotation et accès', () => {
  const moments: Array<[string, ObjetId[]]> = [
    ['avant les achats', ['foin', 'gamelle', 'biberon', ...TOUJOURS]],
    ['après la mangeoire', ['mangeoire', 'biberon', ...TOUJOURS]],
    ['après l’abreuvoir', ['foin', 'gamelle', 'abreuvoir', ...TOUJOURS]],
    ['après les deux achats', ['mangeoire', 'abreuvoir', ...TOUJOURS]],
  ];

  it('chaque objet part à la rotation 0 avec des côtés d’accès valides', () => {
    for (const o of OBJETS_DEPLACABLES) {
      expect(o.rotationDepart, o.id).toBe(0);
      expect(new Set(o.acces).size, o.id).toBe(o.acces.length);
      for (const c of o.acces) expect(COTES, o.id).toContain(c);
    }
    expect(objet('foin').acces).toHaveLength(4);
    expect(objet('gamelle').acces).toHaveLength(4);
    expect(objet('biberon').acces).toEqual(['avant']);
    expect(objet('abreuvoir').acces).toEqual(['avant']);
    expect(objet('mangeoire').acces).toEqual(['avant', 'arriere']);
    // Le nid : les parents y entrent par n'importe quel côté.
    expect(objet('nid').acces).toHaveLength(4);
    // Piquou et la boîte : aucun accès cochon exigé (ils comptent quand même comme murs).
    expect(objet('piquou').acces).toEqual([]);
    expect(objet('boite').acces).toEqual([]);
    for (const o of OBJETS_DEPLACABLES) {
      if (!TOUJOURS.includes(o.id)) expect(o.acces.length, o.id).toBeGreaterThan(0);
    }
  });

  it.each(moments)('chaque objet garde un accès libre et atteignable %s', (_, ids) => {
    const ok = atteignables(ids);
    for (const id of ids) {
      if (objet(id).acces.length === 0) continue;
      expect(
        casesAcces(objet(id)).some((c) => ok.has(c)),
        id,
      ).toBe(true);
    }
  });

  it.each(moments)('aucun recoin fermé %s', (_, ids) => {
    const ok = atteignables(ids);
    const prises = new Set(ids.flatMap((id) => casesDe(objet(id))));
    for (let i = 0; i < GRILLE.colonnes; i++) {
      for (let j = 0; j < GRILLE.rangees; j++) {
        const c = `${i},${j}`;
        if (prises.has(c) || (interdites.has(c) && !marchables.has(c))) continue;
        expect(ok.has(c), c).toBe(true);
      }
    }
  });

  it.each(moments)('porte, chemin et portillon libres et atteignables %s', (_, ids) => {
    const ok = atteignables(ids);
    const prises = new Set(ids.flatMap((id) => casesDe(objet(id))));
    for (const a of ACCES_FIXES) {
      const c = `${a.case[0]},${a.case[1]}`;
      expect(prises.has(c), `${a.id} ${c}`).toBe(false);
      expect(ok.has(c), `${a.id} ${c}`).toBe(true);
    }
  });

  it('points fixes dans la grille, hors des cases des objets de départ', () => {
    const departs = new Set(OBJETS_DEPLACABLES.flatMap((o) => casesDe(o)));
    for (const a of ACCES_FIXES) {
      const [i, j] = a.case;
      expect(dansGrille(i, j), a.id).toBe(true);
      expect(departs.has(`${i},${j}`), `${a.id} ${i},${j}`).toBe(false);
    }
    const porte = ACCES_FIXES.find((a) => a.id === 'porte-cabane')!;
    expect(porte.case).toEqual([1, 3]);
    // Le nid n'est plus un point fixe : son accès se vérifie comme celui des autres objets.
    expect(ACCES_FIXES.some((a) => (a.id as string) === 'nid')).toBe(false);
    expect(ACCES_FIXES.find((a) => a.id === 'portillon')!.case).toEqual([4, 7]);
  });
});

describe('réglages et textes du placement', () => {
  it('appui long entre 300 et 800 ms', () => {
    expect(PLACEMENT.appuiLongMs).toBeGreaterThanOrEqual(300);
    expect(PLACEMENT.appuiLongMs).toBeLessThanOrEqual(800);
  });

  it('textes courts, sans émoji', () => {
    expect(TEXTES_PLACEMENT.astuce).toBe('Appui long pour déplacer.');
    expect(TEXTES_PLACEMENT.tourner).toBe('Tourner');
    expect(TEXTES_PLACEMENT.bloque.length).toBeGreaterThan(0);
    expect(TEXTES_PLACEMENT.nidOccupe).toBe('Chut, le nid est occupé !');
    const { objets, ...phrases } = TEXTES_PLACEMENT;
    for (const t of [...Object.values(phrases), ...Object.values(objets)]) {
      expect(t.length, t).toBeLessThanOrEqual(70);
      expect(t, t).not.toMatch(emoji);
    }
    // Boutons d'un seul mot (règle de Fabio) et un nom pour chaque objet déplaçable.
    expect(TEXTES_PLACEMENT.ok).not.toMatch(/\s/);
    expect(TEXTES_PLACEMENT.tourner).not.toMatch(/\s/);
    for (const o of OBJETS_DEPLACABLES) expect(objets[o.id], o.id).toBeTruthy();
    expect([objets.nid, objets.piquou, objets.boite]).toEqual(['Nid', 'Piquou', 'Boîte']);
    for (const o of OBJETS_DEPLACABLES) expect(o.visuel.length, o.id).toBeLessThanOrEqual(100);
  });
});
