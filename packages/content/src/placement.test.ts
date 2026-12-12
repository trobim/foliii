import { describe, expect, it } from 'vitest';
import {
  ACCES_FIXES,
  ACCES_FIXES_PAR_TAILLE,
  ACHATS,
  BORNES_GRILLE_MAX,
  CASES_INTERDITES,
  CASES_INTERDITES_PAR_TAILLE,
  DECOR_PAR_TAILLE,
  GRILLE,
  TAILLES_FERME,
  bornesGrille,
  decorDeTaille,
  OBJETS_DEPLACABLES,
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
/** Objets toujours là, sans achat ni remplacement : le nid, Piquou, la boîte aux lettres. */
const TOUJOURS: ObjetId[] = ['nid', 'piquou', 'boite'];

describe('grille de placement', () => {
  it('8 × 8 cases au départ', () => {
    expect(GRILLE).toEqual({ colonnes: 8, rangees: 8 });
  });

  it('une taille par niveau de cabane : 8, 10, 12, 14', () => {
    expect(TAILLES_FERME).toEqual([8, 10, 12, 14]);
    expect(Object.keys(DECOR_PAR_TAILLE).map(Number)).toEqual([...TAILLES_FERME]);
    expect(() => decorDeTaille(9)).toThrow();
  });

  it('le nid, Piquou et la boîte aux lettres ne sont pas du décor : ils se déplacent', () => {
    // « Tout se déplace » (Fabio, 12 décembre 2026) : seules la cabane et le chemin restent fixes.
    for (const t of TAILLES_FERME) {
      expect(Object.keys(decorDeTaille(t)).sort()).toEqual(['cabane', 'chemin']);
    }
    for (const c of ['3,0', '4,0', '3,1', '4,1', '3,2', '4,2', '0,4', '0,5', '7,4', '7,5']) {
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

  it.each(TAILLES_FERME)('taille %i : cases interdites dans la grille, sans doublon', (t) => {
    const liste = CASES_INTERDITES_PAR_TAILLE[t]!;
    for (const [i, j] of liste) expect(dansGrille(i, j, t), `${i},${j}`).toBe(true);
    expect(new Set(liste.map(([i, j]) => `${i},${j}`)).size).toBe(liste.length);
    // Tout le décor est interdit à la pose, et rien d'autre.
    const d = decorDeTaille(t);
    const decor = new Set([...d.cabane, ...d.chemin].map(([i, j]) => `${i},${j}`));
    expect(new Set(liste.map(([i, j]) => `${i},${j}`))).toEqual(decor);
    // La plus grande partie de la ferme reste libre.
    expect(liste.length).toBeLessThan((t * t) / 2);
  });

  it('nombre de cases interdites (cabane et chemin) : 17, 26, 37, 56', () => {
    expect(TAILLES_FERME.map((t) => CASES_INTERDITES_PAR_TAILLE[t]!.length)).toEqual([
      17, 26, 37, 56,
    ]);
    expect(interdites.size).toBe(17);
  });

  it('la cabane du manoir (14) déborde sur 7 colonnes et 6 rangées', () => {
    const cabane = decorDeTaille(14).cabane;
    expect(new Set(cabane.map(([i]) => i)).size).toBe(7);
    expect(new Set(cabane.map(([, j]) => j)).size).toBe(6);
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
    // Leurs anciennes places, (3, 0) et (0, 4), sont sous la cabane du manoir (14) et sur le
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

const cles = (cs: readonly (readonly [number, number])[]) =>
  new Set(cs.map(([i, j]) => `${i},${j}`));
/** Cases interdites d'une ferme de côté `taille`. */
const interditesDe = (taille: number) => cles(CASES_INTERDITES_PAR_TAILLE[taille]!);
/** Cases où l'on marche (chemin, portillon, porte) même si on n'y pose rien. */
const marchablesDe = (taille: number) => cles(ACCES_FIXES_PAR_TAILLE[taille]!.map((a) => a.case));

/** Cases atteignables (4 directions) depuis le portillon, objets posés = murs. */
function atteignables(ids: ObjetId[], taille: number): Set<string> {
  const marchables = marchablesDe(taille);
  const murs = new Set([...interditesDe(taille)].filter((c) => !marchables.has(c)));
  for (const id of ids) for (const c of casesDe(objet(id))) murs.add(c);
  const portillon = ACCES_FIXES_PAR_TAILLE[taille]!.find((a) => a.id === 'portillon')!.case;
  const vus = new Set<string>();
  const file = [`${portillon[0]},${portillon[1]}`];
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
    // Piquou et la boîte : aucun accès cochon exigé (ils comptent quand même comme murs).
    expect(objet('piquou').acces).toEqual([]);
    expect(objet('boite').acces).toEqual([]);
    for (const o of OBJETS_DEPLACABLES) {
      if (!TOUJOURS.includes(o.id)) expect(o.acces.length, o.id).toBeGreaterThan(0);
    }
  });

  it.each(TAILLES_FERME)('taille %i : objets de départ sur des cases libres', (t) => {
    const interdites = interditesDe(t);
    for (const o of OBJETS_DEPLACABLES) {
      for (const c of casesDe(o)) {
        const [i, j] = c.split(',').map(Number) as [number, number];
        expect(dansGrille(i, j, t), `${o.id} ${c}`).toBe(true);
        expect(interdites.has(c), `${o.id} ${c}`).toBe(false);
      }
    }
  });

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
    const prises = new Set(ids.flatMap((id) => casesDe(objet(id))));
    const interdites = interditesDe(t);
    const marchables = marchablesDe(t);
    const { min, max } = bornesGrille(t);
    for (let i = min; i <= max; i++) {
      for (let j = min; j <= max; j++) {
        const c = `${i},${j}`;
        if (prises.has(c) || (interdites.has(c) && !marchables.has(c))) continue;
        expect(ok.has(c), c).toBe(true);
      }
    }
  });

  it.each(cas)('taille %i : porte, chemin et portillon libres et atteignables %s', (t, _, ids) => {
    const ok = atteignables([...ids], t);
    const prises = new Set(ids.flatMap((id) => casesDe(objet(id))));
    for (const a of ACCES_FIXES_PAR_TAILLE[t]!) {
      const c = `${a.case[0]},${a.case[1]}`;
      expect(prises.has(c), `${a.id} ${c}`).toBe(false);
      expect(ok.has(c), `${a.id} ${c}`).toBe(true);
    }
  });

  it.each(TAILLES_FERME)(
    'taille %i : points fixes dans la grille, hors des objets de départ',
    (t) => {
      const departs = new Set(OBJETS_DEPLACABLES.flatMap((o) => casesDe(o)));
      const fixes = ACCES_FIXES_PAR_TAILLE[t]!;
      const d = (t - 8) / 2;
      for (const a of fixes) {
        const [i, j] = a.case;
        expect(dansGrille(i, j, t), a.id).toBe(true);
        expect(departs.has(`${i},${j}`), `${a.id} ${i},${j}`).toBe(false);
      }
      // Une seule porte, un seul portillon, au milieu de la clôture de devant ; plus de point fixe
      // pour le nid : son accès se vérifie comme celui des autres objets.
      expect(fixes.some((a) => (a.id as string) === 'nid')).toBe(false);
      for (const id of ['porte-cabane', 'portillon'] as const) {
        expect(fixes.filter((a) => a.id === id)).toHaveLength(1);
      }
      expect(fixes.find((a) => a.id === 'portillon')!.case).toEqual([4, 7 + d]);
      // La porte : juste devant la cabane, sur le chemin.
      const decor = decorDeTaille(t);
      const porte = fixes.find((a) => a.id === 'porte-cabane')!.case;
      expect(cles(decor.chemin).has(`${porte[0]},${porte[1]}`)).toBe(true);
      expect(cles(decor.cabane).has(`${porte[0]},${porte[1] - 1}`)).toBe(true);
    },
  );

  it('ferme de départ : porte (1, 3), portillon (4, 7)', () => {
    expect(ACCES_FIXES.find((a) => a.id === 'porte-cabane')!.case).toEqual([1, 3]);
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
