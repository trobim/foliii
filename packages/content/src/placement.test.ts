import { describe, expect, it } from 'vitest';
import {
  ACCES_FIXES,
  ACCES_FIXES_PAR_TAILLE,
  ACHATS,
  BORNES_GRILLE_MAX,
  CABANE_DEPART_PAR_TAILLE,
  CABANE_NIVEAUX,
  CABANE_PAR_NIVEAU,
  CASES_INTERDITES,
  CASES_INTERDITES_PAR_TAILLE,
  DECOR_PAR_TAILLE,
  GRILLE,
  TAILLES_FERME,
  bornesGrille,
  decorDeTaille,
  OBJETS_DEPLACABLES,
  PLANTES,
  POTS,
  POTS_ACHETABLES,
  POTS_OFFERTS,
  estPot,
  ARBRES_POTS,
  EMPLACEMENTS_VERGER,
  estArbrePot,
  estParcelle,
  PARCELLES,
  PARCELLES_POTAGER,
  estPlante,
  PLACEMENT,
  TEXTES_PLACEMENT,
  type ObjetDeplacable,
  type ObjetId,
} from './index';

const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}|️/u;

function dansGrille(i: number, j: number, taille = 8): boolean {
  const { min, max } = bornesGrille(taille);
  return Number.isInteger(i) && Number.isInteger(j) && i >= min && j >= min && i <= max && j <= max;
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
/**
 * Objets toujours là, sans achat ni remplacement : le nid, Piquou, la boîte aux lettres, la
 * course, et depuis le 19 décembre 2026 le garde-manger et les deux pots offerts.
 */
const TOUJOURS: ObjetId[] = ['nid', 'piquou', 'boite', 'course', 'gardeManger', 'pot1', 'pot2'];
/**
 * Les objets autres que la cabane et les petites plantes (leurs poses de départ dépendent de la
 * taille de la ferme ; celles des plantes sont vérifiées par game-core, `dispositionDepart`).
 */
const SANS_CABANE = OBJETS_DEPLACABLES.filter((o) => o.id !== 'cabane' && !o.plante);

describe('grille de placement', () => {
  it('8 × 8 cases au départ', () => {
    expect(GRILLE).toEqual({ colonnes: 8, rangees: 8 });
  });

  it('une taille par niveau de cabane : 8, 10, 12, 14', () => {
    expect(TAILLES_FERME).toEqual([8, 10, 12, 14]);
    expect(Object.keys(DECOR_PAR_TAILLE).map(Number)).toEqual([...TAILLES_FERME]);
    expect(() => decorDeTaille(9)).toThrow();
  });

  it('seul le portillon reste du décor fixe : la cabane et le chemin se déplacent', () => {
    // Étape B (12 décembre 2026) : la cabane est un objet déplaçable, le chemin est calculé.
    for (const t of TAILLES_FERME) {
      expect(Object.keys(decorDeTaille(t))).toEqual(['portillon']);
    }
    for (const c of ['0,0', '1,3', '1,7', '3,7', '3,0', '0,4', '7,5']) {
      expect(interdites.has(c), c).toBe(false);
    }
  });

  it('bornes : la grille d’origine au milieu, de −d à 7 + d', () => {
    expect(bornesGrille(8)).toEqual({ min: 0, max: 7 });
    expect(bornesGrille(10)).toEqual({ min: -1, max: 8 });
    expect(bornesGrille(12)).toEqual({ min: -2, max: 9 });
    expect(bornesGrille(14)).toEqual({ min: -3, max: 10 });
    expect(BORNES_GRILLE_MAX).toEqual({ min: -3, max: 10 });
    for (const t of TAILLES_FERME) {
      const { min, max } = bornesGrille(t);
      expect(max - min + 1).toBe(t);
    }
  });

  it('la ferme de départ garde ses noms : CASES_INTERDITES et ACCES_FIXES', () => {
    expect(CASES_INTERDITES).toBe(CASES_INTERDITES_PAR_TAILLE[8]);
    expect(ACCES_FIXES).toBe(ACCES_FIXES_PAR_TAILLE[8]);
  });

  it.each(TAILLES_FERME)('taille %i : une seule case interdite, le portillon (4, 7 + d)', (t) => {
    const d = (t - 8) / 2;
    expect(decorDeTaille(t).portillon).toEqual([4, 7 + d]);
    expect(CASES_INTERDITES_PAR_TAILLE[t]).toEqual([[4, 7 + d]]);
    expect(ACCES_FIXES_PAR_TAILLE[t]).toEqual([{ id: 'portillon', case: [4, 7 + d] }]);
    expect(dansGrille(4, 7 + d, t)).toBe(true);
  });
});

/** Les cases d'un rectangle (i de i0 à i1, j de j0 à j1, bornes comprises). */
function rectangle(i0: number, i1: number, j0: number, j1: number): string[] {
  const cases: string[] = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cases.push(`${i},${j}`);
  return cases;
}

/** La cabane de la ferme de côté `t` à sa pose de départ (rotation 0) : emprise et porte. */
function cabaneDepart(t: number): { cases: string[]; porte: string; devant: string } {
  const n = TAILLES_FERME.indexOf(t);
  const c = CABANE_PAR_NIVEAU[n]!;
  const p = CABANE_DEPART_PAR_TAILLE[t]!;
  const cases = rectangle(p.i, p.i + c.largeur - 1, p.j, p.j + c.profondeur - 1);
  const pi = p.i + c.porte.di;
  const pj = p.j + c.porte.dj;
  return { cases, porte: `${pi},${pj}`, devant: `${pi},${pj + 1}` };
}

describe('la cabane, objet déplaçable', () => {
  it('maison en modules (19 décembre 2026) : la cabane de base fait 2 × 2 à tous les niveaux', () => {
    // Une entrée par niveau de terrain (1 à 4), toutes identiques : c'est le terrain qui grandit.
    expect(CABANE_PAR_NIVEAU).toHaveLength(CABANE_NIVEAUX.length + 1);
    for (const c of CABANE_PAR_NIVEAU) {
      expect([c.largeur, c.profondeur]).toEqual([2, 2]);
      // Sur la façade avant (dernière rangée), case de droite (vers le milieu de la ferme).
      expect(c.porte).toEqual({ di: 1, dj: c.profondeur - 1 });
      expect(c.porte.di).toBeLessThan(c.largeur);
    }
  });

  it.each(TAILLES_FERME)('taille %i : pose de départ au coin du fond à gauche', (t) => {
    const { min } = bornesGrille(t);
    expect(CABANE_DEPART_PAR_TAILLE[t]).toEqual({ i: min, j: min, rotation: 0 });
  });

  it.each(TAILLES_FERME)(
    'taille %i : à sa pose de départ, 4 cases au coin du fond à gauche, porte devant',
    (t) => {
      const c = cabaneDepart(t);
      const { min } = bornesGrille(t);
      expect(c.cases.sort()).toEqual(rectangle(min, min + 1, min, min + 1).sort());
      expect(c.devant).toBe(`${min + 1},${min + 2}`);
      expect(c.cases).toContain(c.porte);
      expect(c.cases).not.toContain(c.devant);
      const [i, j] = c.devant.split(',').map(Number) as [number, number];
      expect(dansGrille(i, j, t)).toBe(true);
    },
  );

  it('la cabane est le premier objet déplaçable, toujours là, au niveau 1 dans la ferme de 8', () => {
    const c = OBJETS_DEPLACABLES[0]!;
    expect(c.id).toBe('cabane');
    expect(c.achat).toBeUndefined();
    expect(c.remplace).toBeUndefined();
    expect(OBJETS_DEPLACABLES.some((o) => (o.remplace ?? []).includes('cabane'))).toBe(false);
    expect(c.taille).toEqual({
      largeur: CABANE_PAR_NIVEAU[0]!.largeur,
      profondeur: CABANE_PAR_NIVEAU[0]!.profondeur,
    });
    expect({ ...c.caseDepart, rotation: c.rotationDepart }).toEqual(CABANE_DEPART_PAR_TAILLE[8]);
    expect(c.acces).toEqual([]);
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

  it('nid, Piquou et boîte : toujours là, à une place libre dans toutes les fermes', () => {
    for (const id of TOUJOURS) {
      expect(objet(id).achat, id).toBeUndefined();
      expect(objet(id).remplace, id).toBeUndefined();
      expect(
        OBJETS_DEPLACABLES.some((o) => (o.remplace ?? []).includes(id)),
        id,
      ).toBe(false);
    }
    expect(objet('nid').taille).toEqual({ largeur: 2, profondeur: 2 });
    // Leurs anciennes places, (3, 0) et (0, 4), étaient sous l'ancienne grande cabane (14) et sur le
    // chemin de la ferme de 10 : le nid part au milieu, Piquou au coude du chemin.
    expect(casesDe(objet('nid')).sort()).toEqual(['4,3', '4,4', '5,3', '5,4']);
    expect(casesDe(objet('piquou'))).toEqual(['2,6']);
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
function casesAcces(o: ObjetDeplacable, taille: number): string[] {
  const emprise = new Set(casesDe(o));
  const res: string[] = [];
  for (const cote of o.acces) {
    const [di, dj] = PAS[cote];
    for (const c of emprise) {
      const [i, j] = c.split(',').map(Number) as [number, number];
      const v = `${i + di},${j + dj}`;
      if (!emprise.has(v) && dansGrille(i + di, j + dj, taille)) res.push(v);
    }
  }
  return res;
}

/** Le portillon d'une ferme de côté `taille`. */
const portillonDe = (taille: number) => {
  const [i, j] = ACCES_FIXES_PAR_TAILLE[taille]!.find((a) => a.id === 'portillon')!.case;
  return `${i},${j}`;
};

/** Cases atteignables (4 directions) depuis le portillon ; murs = la cabane de départ et les objets. */
function atteignables(ids: ObjetId[], taille: number): Set<string> {
  const murs = new Set(cabaneDepart(taille).cases);
  for (const id of ids) for (const c of casesDe(objet(id))) murs.add(c);
  const vus = new Set<string>();
  const file = [portillonDe(taille)];
  while (file.length > 0) {
    const c = file.pop()!;
    if (vus.has(c) || murs.has(c)) continue;
    vus.add(c);
    const [i, j] = c.split(',').map(Number) as [number, number];
    for (const [di, dj] of Object.values(PAS)) {
      if (dansGrille(i + di, j + dj, taille)) file.push(`${i + di},${j + dj}`);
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
  const cas = TAILLES_FERME.flatMap((t) => moments.map(([nom, ids]) => [t, nom, ids] as const));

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
    // Piquou et la boîte : aucun accès cochon exigé (ils comptent quand même comme murs). La
    // cabane non plus : sa porte suit sa propre règle.
    expect(objet('piquou').acces).toEqual([]);
    expect(objet('boite').acces).toEqual([]);
    expect(objet('course').acces).toEqual([]);
    expect(objet('cabane').acces).toEqual([]);
    // Les grands pots du verger non plus : seul le joueur les touche (planter, cueillir). Ni les
    // petits pots, ni le garde-manger.
    for (const id of ARBRES_POTS) expect(objet(id).acces).toEqual([]);
    for (const id of POTS) expect(objet(id).acces).toEqual([]);
    expect(objet('gardeManger').acces).toEqual([]);
    for (const o of SANS_CABANE) {
      if (!TOUJOURS.includes(o.id) && !estArbrePot(o.id) && !estParcelle(o.id) && !estPot(o.id)) {
        expect(o.acces.length, o.id).toBeGreaterThan(0);
      }
    }
  });

  it('6 petits pots 1 × 1 : pot1 et pot2 offerts devant le garde-manger, les autres achetés', () => {
    for (const id of POTS) {
      expect(estPot(id)).toBe(true);
      expect(objet(id).taille).toEqual({ largeur: 1, profondeur: 1 });
      expect(TEXTES_PLACEMENT.objets[id]).toBe('Petit pot');
    }
    for (const id of POTS_OFFERTS) expect(objet(id).achat, id).toBeUndefined();
    for (const id of POTS_ACHETABLES) expect(objet(id).achat, id).toBe(id);
    // Côte à côte, juste devant le garde-manger (2, 4)-(3, 4).
    expect(casesDe(objet('pot1'))).toEqual(['2,5']);
    expect(casesDe(objet('pot2'))).toEqual(['3,5']);
    expect(estPot('arbre1')).toBe(false);
  });

  it('le garde-manger : 2 × 1, là dès le départ, à gauche du nid', () => {
    const g = objet('gardeManger');
    expect(g.taille).toEqual({ largeur: 2, profondeur: 1 });
    expect(g.achat).toBeUndefined();
    expect(casesDe(g)).toEqual(['2,4', '3,4']);
    expect(TEXTES_PLACEMENT.objets.gardeManger).toBe('Garde-manger');
  });

  it('un bac 1 × 1 par parcelle du potager, qui vient avec le potager, avant son nid', () => {
    expect(PARCELLES).toHaveLength(PARCELLES_POTAGER.length);
    const rang = (id: ObjetId) => OBJETS_DEPLACABLES.findIndex((o) => o.id === id);
    for (const id of PARCELLES) {
      expect(objet(id)).toMatchObject({ taille: { largeur: 1, profondeur: 1 }, achat: 'potager' });
      expect(objet(id).acces).toEqual([]);
      expect(rang(id)).toBeLessThan(rang('nid3'));
    }
  });

  it('un grand pot 2 × 2 par arbre du verger, qui vient avec le verger', () => {
    expect(ARBRES_POTS).toHaveLength(EMPLACEMENTS_VERGER.length);
    for (const id of ARBRES_POTS) {
      expect(objet(id)).toMatchObject({ taille: { largeur: 2, profondeur: 2 }, achat: 'verger' });
      expect(TEXTES_PLACEMENT.objets[id]).toBe('Arbre');
    }
    // Posés avant le nid du verger : à l'achat, le nid se pose à côté des arbres.
    const rang = (id: ObjetId) => OBJETS_DEPLACABLES.findIndex((o) => o.id === id);
    for (const id of ARBRES_POTS) expect(rang(id)).toBeLessThan(rang('nid4'));
  });

  it.each(TAILLES_FERME)(
    'taille %i : objets de départ hors de la cabane, de sa porte et du portillon',
    (t) => {
      const cabane = cabaneDepart(t);
      const prises = new Set([...cabane.cases, cabane.devant, portillonDe(t)]);
      for (const o of SANS_CABANE) {
        for (const c of casesDe(o)) {
          const [i, j] = c.split(',').map(Number) as [number, number];
          expect(dansGrille(i, j, t), `${o.id} ${c}`).toBe(true);
          expect(prises.has(c), `${o.id} ${c}`).toBe(false);
        }
      }
    },
  );

  it.each(TAILLES_FERME)(
    'taille %i : garde-manger et pots offerts loin de la cabane, hors du chemin et de la rangée de devant',
    (t) => {
      const cabane = cabaneDepart(t);
      const [pi, pj] = cabane.devant.split(',').map(Number) as [number, number];
      const [, jPortillon] = portillonDe(t).split(',').map(Number) as [number, number];
      const coords = (c: string) => c.split(',').map(Number) as [number, number];
      for (const id of ['gardeManger', ...POTS_OFFERTS] as const) {
        for (const c of casesDe(objet(id))) {
          const [i, j] = coords(c);
          // Deux cases libres tout autour de la cabane : la place d'un module 2 × 2 de chaque côté.
          const loin = cabane.cases.every((k) => {
            const [ci, cj] = coords(k);
            return Math.max(Math.abs(i - ci), Math.abs(j - cj)) >= 3;
          });
          expect(loin, `${id} ${c}`).toBe(true);
          // Le chemin de départ : la colonne de la porte, puis la rangée du portillon.
          expect(i === pi && j >= pj, `${id} ${c}`).toBe(false);
          // Rien sur la rangée de devant (celle du portillon) : la vue reste dégagée.
          expect(j, `${id} ${c}`).toBeLessThan(jPortillon);
        }
      }
    },
  );

  it.each(cas)('taille %i : chaque objet garde un accès libre et atteignable %s', (t, _, ids) => {
    const ok = atteignables([...ids], t);
    for (const id of ids) {
      if (objet(id).acces.length === 0) continue;
      expect(
        casesAcces(objet(id), t).some((c) => ok.has(c)),
        id,
      ).toBe(true);
    }
  });

  it.each(cas)('taille %i : aucun recoin fermé %s', (t, _, ids) => {
    const ok = atteignables([...ids], t);
    const prises = new Set([...cabaneDepart(t).cases, ...ids.flatMap((id) => casesDe(objet(id)))]);
    const { min, max } = bornesGrille(t);
    for (let i = min; i <= max; i++) {
      for (let j = min; j <= max; j++) {
        const c = `${i},${j}`;
        if (!prises.has(c)) expect(ok.has(c), c).toBe(true);
      }
    }
  });

  it.each(cas)(
    'taille %i : devant la porte et le portillon, libres et atteignables %s',
    (t, _, ids) => {
      const ok = atteignables([...ids], t);
      const prises = new Set(ids.flatMap((id) => casesDe(objet(id))));
      for (const c of [cabaneDepart(t).devant, portillonDe(t)]) {
        expect(prises.has(c), c).toBe(false);
        expect(ok.has(c), c).toBe(true);
      }
    },
  );

  it('ferme de départ : portillon (4, 7), devant la porte de la cabane (1, 2)', () => {
    expect(ACCES_FIXES).toEqual([{ id: 'portillon', case: [4, 7] }]);
    expect(cabaneDepart(8).devant).toBe('1,2');
  });
});

describe('petites plantes du décor (19 décembre 2026)', () => {
  const plantes = OBJETS_DEPLACABLES.filter((o) => o.plante);

  it('6 fleurs, 4 buissons, 4 familles de champignons, en fin de liste', () => {
    const genres = plantes.map((o) => o.plante!.genre);
    expect(genres.filter((g) => g === 'fleur')).toHaveLength(6);
    expect(genres.filter((g) => g === 'buisson')).toHaveLength(4);
    expect(genres.filter((g) => g === 'champignons')).toHaveLength(4);
    expect(PLANTES).toEqual(plantes.map((o) => o.id));
    // Les plantes passent après tous les autres objets : ce sont elles qui s'écartent.
    expect(OBJETS_DEPLACABLES.slice(-PLANTES.length)).toEqual(plantes);
    for (const o of OBJETS_DEPLACABLES) expect(estPlante(o.id), o.id).toBe(o.plante !== undefined);
  });

  it('une case chacune, sans achat, sans accès, dessin dans sa case', () => {
    for (const o of plantes) {
      expect(o.taille, o.id).toEqual({ largeur: 1, profondeur: 1 });
      expect(o.acces, o.id).toEqual([]);
      expect(o.achat, o.id).toBeUndefined();
      expect(Math.abs(o.plante!.decalage.x), o.id).toBeLessThanOrEqual(0.5);
      expect(Math.abs(o.plante!.decalage.z), o.id).toBeLessThanOrEqual(0.5);
      expect(o.plante!.taille, o.id).toBeGreaterThan(0);
    }
    const cases = plantes.map((o) => `${o.caseDepart.i},${o.caseDepart.j}`);
    expect(new Set(cases).size).toBe(cases.length);
  });

  it('ferme de départ : ni sur un objet, ni sur la cabane, sa porte, le chemin ou le portillon', () => {
    const cabane = cabaneDepart(8);
    // Le chemin de départ : (1, 3) à (1, 7), puis (2, 7) à (4, 7).
    const chemin = [...rectangle(1, 1, 3, 7), ...rectangle(2, 4, 7, 7)];
    const prises = new Set([
      ...cabane.cases,
      cabane.devant,
      portillonDe(8),
      ...chemin,
      ...SANS_CABANE.filter((o) => !o.achat).flatMap((o) => casesDe(o)),
    ]);
    for (const o of plantes) {
      expect(prises.has(`${o.caseDepart.i},${o.caseDepart.j}`), o.id).toBe(false);
    }
  });
});

describe('réglages et textes du placement', () => {
  it('appui long entre 300 et 800 ms', () => {
    expect(PLACEMENT.appuiLongMs).toBeGreaterThanOrEqual(300);
    expect(PLACEMENT.appuiLongMs).toBeLessThanOrEqual(800);
  });

  it('textes courts, sans émoji', () => {
    expect(TEXTES_PLACEMENT.astuce).toBe('Appui long : bouger, vendre ou ranger.');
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
    expect(objets.cabane).toBe('Cabane');
    for (const o of OBJETS_DEPLACABLES) expect(o.visuel.length, o.id).toBeLessThanOrEqual(100);
  });
});
