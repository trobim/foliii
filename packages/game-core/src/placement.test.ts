/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACCES_FIXES_PAR_TAILLE,
  BORNES_POSES_MAX,
  CABANE_DEPART_PAR_TAILLE,
  CABANE_PAR_NIVEAU,
  CASES_INTERDITES,
  CASES_INTERDITES_PAR_TAILLE,
  GRILLE,
  TAILLES_FERME,
  bornesGrille,
  OBJETS_DEPLACABLES,
  PLANTES,
  estPlante,
  TEXTES_PLACEMENT,
  type AchatId,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  casesAcces,
  casesDe,
  casesPossibles,
  cheminCabane,
  creerFerme,
  deplacerObjet,
  dispositionDepart,
  dispositionValide,
  migrerFerme,
  objetsPresents,
  peutPoser,
  porteCabane,
  texteDe,
  verifierPose,
  type CaseFerme,
  type Ferme,
  type Disposition,
  type Pose,
} from './index';
import { acheter, tailleGrille } from './achats';

const HEURE = 60 * 60 * 1_000;
const T0 = 1_000 * HEURE;
const ROTATIONS: Rotation[] = [0, 1, 2, 3];

const objet = (id: ObjetId) => OBJETS_DEPLACABLES.find((o) => o.id === id)!;
const depart = (id: ObjetId): Pose => ({
  ...objet(id).caseDepart,
  rotation: objet(id).rotationDepart,
});
const interdite = (c: CaseFerme) => CASES_INTERDITES.some(([i, j]) => i === c.i && j === c.j);
const cle = (c: CaseFerme) => `${c.i},${c.j}`;
const trie = (cs: CaseFerme[]) => cs.map(cle).sort();

/**
 * Le garde-manger et les petits pots (19 décembre 2026) partent contre la cabane, autour de sa
 * porte : les tests de la cabane et de son chemin les rangent loin d'elle, avec la vraie règle,
 * pour garder les situations qu'ils décrivent : vers le coin de devant à droite (la plus grande
 * somme i + j).
 */
function ecarterGardeMangerEtPots(f: Ferme): Ferme {
  const score = (c: CaseFerme) => c.i + c.j;
  let g = f;
  for (const objet of ['gardeManger', 'pot1', 'pot2'] as const) {
    const loin = casesPossibles(g, objet, 0).sort((a, b) => score(b) - score(a))[0]!;
    const r = deplacerObjet(g, objet, loin, 0);
    expect(r.ok, objet).toBe(true);
    g = r.ferme;
  }
  return g;
}

/** Une ferme sans arrivée ni envie prévue avant longtemps. */
function calme(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    marche: {
      ...f.marche,
      prochaineArriveeLe: t + 1_000 * HEURE,
      prochaineEnvieLe: t + 1_000 * HEURE,
    },
  };
}

const avecAchats = (f: Ferme, ...achats: AchatId[]): Ferme => ({ ...f, achats });
/** Le nid en pleine sieste (naissance en cours). */
const nidOccupe = (f: Ferme): Ferme => ({
  ...f,
  nid: {
    etat: 'occupe',
    parents: [f.cochons[0]!.id, f.cochons[1]!.id],
    debut: T0,
    finPrevue: T0 + HEURE,
    bonusMiniDefi: false,
    tresContents: false,
    graine: 1,
  },
});
/** Objets toujours là (ni achat ni remplacement). */
// La course vit hors de l'enclos (coin des aventures, 19 décembre 2026) : jamais sur la grille.
const TOUJOURS: ObjetId[] = ['nid', 'piquou', 'boite'];
/** Le garde-manger et les pots offerts (19 décembre 2026), là dès le départ. */
const NOUVEAUX: ObjetId[] = ['gardeManger', 'pot1', 'pot2'];
/** Riche et haut niveau : tout achat « emplacement » est disponible. */
const riche = (f: Ferme): Ferme => ({ ...f, pieces: 10_000, xp: 10_000 });
/** Pose sans vérifier (pour préparer une situation). */
const pose = (f: Ferme, id: ObjetId, c: CaseFerme, rotation: Rotation = 0): Ferme => ({
  ...f,
  disposition: { ...f.disposition, [id]: { i: c.i, j: c.j, rotation } },
});
/** Déplace avec la vraie règle et exige que ça passe. */
const bouge = (f: Ferme, id: ObjetId, c: CaseFerme, rotation: Rotation = 0): Ferme => {
  const r = deplacerObjet(f, id, c, rotation);
  expect(r.ok).toBe(true);
  return r.ferme;
};

/**
 * Case devant la porte de la cabane ainsi posée dans une ferme de côté `taille`, calculée à part
 * de placement.ts : la case devant la porte (rotation 0) tournée d'un quart de tour horaire à la
 * fois autour du centre de l'emprise ((x, y) → (−y, x) en demi-cases depuis le centre).
 */
function devantPorte(p: Pose, taille: number): CaseFerme {
  const c = CABANE_PAR_NIVEAU[TAILLES_FERME.indexOf(taille)]!;
  let [l, h] = [c.largeur, c.profondeur];
  let x = 2 * c.porte.di - (l - 1);
  let y = 2 * (c.porte.dj + 1) - (h - 1);
  for (let k = 0; k < p.rotation; k++) {
    [x, y] = [-y, x];
    [l, h] = [h, l];
  }
  return { i: p.i + (x + l - 1) / 2, j: p.j + (y + h - 1) / 2 };
}

/*
 * Vérification indépendante de l'invariant « physique », écrite à part de placement.ts :
 * emprises dans la grille de la ferme (bornes de sa taille), hors cases interdites de sa taille
 * (le portillon), sans chevauchement ; remplissage 4 directions depuis le portillon (murs : les
 * objets présents, la cabane comprise) ; chaque objet présent a une case d'accès atteignable
 * (sauf s'il n'en exige aucune : Piquou, la boîte) ; chaque point fixe est atteignable ; la case
 * devant la porte de la cabane est dans la grille, libre, pas sur le portillon, et atteignable.
 */
function verifieTout(f: Ferme, ignorer: readonly ObjetId[] = []): boolean {
  const taille = tailleGrille(f);
  const { min, max } = bornesGrille(taille);
  const dedans = (c: CaseFerme) => c.i >= min && c.j >= min && c.i <= max && c.j <= max;
  const interdites = new Set(CASES_INTERDITES_PAR_TAILLE[taille]!.map(([i, j]) => `${i},${j}`));
  const presents = objetsPresents(f).filter((id) => !ignorer.includes(id));
  if (presents[0] !== 'cabane') return false;
  const occupees = presents.flatMap((id) => {
    const p = f.disposition[id];
    return casesDe(id, p, p.rotation, taille).map(cle);
  });
  if (new Set(occupees).size !== occupees.length) return false;
  for (const id of presents) {
    const p = f.disposition[id];
    for (const c of casesDe(id, p, p.rotation, taille)) {
      if (!dedans(c)) return false;
      if (interdites.has(cle(c))) return false;
    }
  }
  const devant = devantPorte(f.disposition.cabane, taille);
  if (!dedans(devant) || interdites.has(cle(devant))) return false;
  // Rien devant la porte de la cabane, pas même une petite plante.
  if (occupees.includes(cle(devant))) return false;
  const acces = ACCES_FIXES_PAR_TAILLE[taille]!;
  const fixes = new Set(acces.map((a) => `${a.case[0]},${a.case[1]}`));
  // Les petites plantes ne sont pas des murs : les cochons d'Inde passent à côté.
  const muraux = presents
    .filter((id) => !estPlante(id))
    .flatMap((id) => {
      const p = f.disposition[id];
      return casesDe(id, p, p.rotation, taille).map(cle);
    });
  const murs = new Set([...[...interdites].filter((k) => !fixes.has(k)), ...muraux]);
  const portillon = acces.find((a) => a.id === 'portillon')!.case;
  const vus = new Set<string>();
  const pile: CaseFerme[] = [{ i: portillon[0], j: portillon[1] }];
  while (pile.length > 0) {
    const c = pile.pop()!;
    const k = cle(c);
    if (vus.has(k) || murs.has(k)) continue;
    if (!dedans(c)) continue;
    vus.add(k);
    pile.push({ i: c.i + 1, j: c.j }, { i: c.i - 1, j: c.j }, { i: c.i, j: c.j + 1 });
    pile.push({ i: c.i, j: c.j - 1 });
  }
  if (![...fixes].every((k) => vus.has(k))) return false;
  if (!vus.has(cle(devant))) return false;
  return presents.every((id) => {
    if (objet(id).acces.length === 0) return true;
    const p = f.disposition[id];
    return casesAcces(id, p, p.rotation, taille).some((c) => vus.has(cle(c)));
  });
}

/** Les petites plantes à leur pose de départ d'une ferme de côté `taille` (elles suivent leur bord). */
const plantesDepart = (taille: number) =>
  Object.fromEntries(PLANTES.map((p) => [p, dispositionDepart(taille)[p]]));

/**
 * La disposition `d` quand le terrain passe de `avant` à `apres` : les petites plantes encore à
 * leur pose de départ suivent leur bord, le reste ne bouge pas.
 */
const plantesSuivent = (d: Disposition, avant: number, apres: number): Disposition => {
  const g = { ...d };
  const [de, vers] = [dispositionDepart(avant), dispositionDepart(apres)];
  for (const p of PLANTES) if (JSON.stringify(g[p]) === JSON.stringify(de[p])) g[p] = vers[p];
  return g;
};

/** La disposition sans les petites plantes (elles s'écartent quand un objet les recouvre). */
const sansPlantes = (d: Disposition) =>
  Object.fromEntries(Object.entries(d).filter(([id]) => !estPlante(id as ObjetId)));

/**
 * `verifieTout` de la ferme où `id` est posé ainsi, en oubliant les petites plantes qu'il
 * recouvre (un objet se pose sur une plante : elle s'écarte ensuite). Ferme de départ (8 × 8).
 */
function verifiePoseSeule(f: Ferme, id: ObjetId, c: CaseFerme, rotation: Rotation): boolean {
  const g = pose(f, id, c, rotation);
  const emprise = new Set(casesDe(id, c, rotation).map(cle));
  // La cabane pousse aussi la plante posée devant sa nouvelle porte (rien devant la porte).
  if (id === 'cabane') emprise.add(cle(devantPorte({ ...c, rotation }, tailleGrille(f))));
  const dessous = estPlante(id)
    ? []
    : PLANTES.filter((p) => {
        const q = g.disposition[p];
        return casesDe(p, q, q.rotation).some((k) => emprise.has(cle(k)));
      });
  return verifieTout(g, dessous);
}

describe('ferme v6 : disposition avec rotation', () => {
  it('une nouvelle ferme est une v6, chaque objet sur sa case et sa rotation de départ', () => {
    const f = creerFerme(T0);
    expect(f.version).toBe(6);
    for (const o of OBJETS_DEPLACABLES) expect(f.disposition[o.id]).toEqual(depart(o.id));
    expect(dispositionDepart()).toEqual(f.disposition);
    expect(FermeSchema.parse(f)).toEqual(f);
    expect(verifieTout(f)).toBe(true);
    expect(dispositionValide(f)).toBe(true);
  });

  it('la disposition de départ est valide dans les 4 situations d’achat', () => {
    for (const achats of [
      [],
      ['mangeoire'],
      ['abreuvoir'],
      ['mangeoire', 'abreuvoir'],
    ] as AchatId[][]) {
      const f = avecAchats(calme(), ...achats);
      expect(verifieTout(f)).toBe(true);
      expect(dispositionValide(f)).toBe(true);
    }
  });

  it('acheter depuis le départ, dans les deux ordres : chaque objet sur sa pose de départ', () => {
    for (const ordre of [
      ['mangeoire', 'abreuvoir'],
      ['abreuvoir', 'mangeoire'],
    ] as AchatId[][]) {
      let f = riche(calme());
      for (const a of ordre) {
        const r = acheter(riche(f), a);
        expect(r.ok).toBe(true);
        f = r.ferme;
        expect(verifieTout(f)).toBe(true);
      }
      expect(f.disposition.mangeoire).toEqual(depart('mangeoire'));
      expect(f.disposition.abreuvoir).toEqual(depart('abreuvoir'));
    }
  });

  it('une v5 devient une v6 avec les poses de départ, sans rien toucher d’autre', () => {
    const f = { ...calme(), pieces: 42, achats: ['mangeoire'] as AchatId[] };
    const v5: Record<string, unknown> = { ...f, version: 5 };
    delete v5.disposition;
    const lue = migrerFerme(JSON.parse(JSON.stringify(v5)))!;
    expect(lue).not.toBeNull();
    expect(lue.version).toBe(6);
    expect(lue.disposition).toEqual(dispositionDepart());
    // Tutoriel : une ferme d'avant le tuto se voit proposer un petit tour (tuto.test.ts).
    expect(lue.tuto?.etape).toBe('propose');
    expect({ ...lue, tuto: f.tuto }).toEqual(f);
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('une v1 et une v4 passent aussi par la v6', () => {
    const v1 = {
      version: 1,
      creeLe: T0,
      majLe: T0,
      proprete: 90,
      champignons: 2,
      champignonsMajLe: T0,
      visites: 3,
      cochons: [],
    };
    expect(migrerFerme(v1)!.version).toBe(6);
    const v4: Record<string, unknown> = { ...creerFerme(T0), version: 4 };
    for (const k of ['pieces', 'xp', 'achats', 'villageois', 'envie', 'quete', 'marche']) {
      delete v4[k];
    }
    delete v4.disposition;
    const lue = migrerFerme(v4)!;
    expect(lue.version).toBe(6);
    expect(lue.disposition).toEqual(dispositionDepart());
  });

  it('une v6 se relit telle quelle (objet déplacé et tourné compris)', () => {
    // (6, 5) : une case libre (la fleur de la ferme de départ est en (7, 6)).
    let f = pose(calme(), 'foin', { i: 6, j: 5 });
    f = pose(f, 'biberon', { i: 5, j: 0 }, 3);
    expect(verifieTout(f)).toBe(true);
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
  });

  it('une v6 ancienne sans rotation reçoit la rotation de départ', () => {
    const brute = JSON.parse(JSON.stringify(pose(calme(), 'foin', { i: 7, j: 6 })));
    for (const id of Object.keys(brute.disposition)) delete brute.disposition[id].rotation;
    const lue = migrerFerme(brute)!;
    expect(lue.disposition.foin).toEqual({ i: 7, j: 6, rotation: objet('foin').rotationDepart });
    for (const o of OBJETS_DEPLACABLES) {
      expect(lue.disposition[o.id].rotation).toBe(o.rotationDepart);
    }
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('une rotation abîmée reprend la rotation de départ (la case est gardée)', () => {
    const brute = JSON.parse(JSON.stringify(pose(calme(), 'foin', { i: 7, j: 6 })));
    for (const r of [4, -1, 1.5, 'x', null]) {
      brute.disposition.foin.rotation = r;
      expect(migrerFerme(brute)!.disposition.foin).toEqual({ i: 7, j: 6, rotation: 0 });
    }
  });

  it('une case abîmée ou absente reprend sa pose de départ ; un objet inconnu est oublié', () => {
    const f = calme();
    const brute = JSON.parse(JSON.stringify(f));
    brute.disposition.foin = { i: 'x', j: 2, rotation: 0 };
    delete brute.disposition.gamelle;
    brute.disposition.fusee = { i: 1, j: 1, rotation: 0 };
    const lue = migrerFerme(brute)!;
    expect(lue.disposition).toEqual(dispositionDepart());
  });

  it('une disposition qui n’est pas un objet rend la sauvegarde abîmée', () => {
    expect(migrerFerme({ ...calme(), disposition: 3 })).toBeNull();
    expect(migrerFerme({ ...calme(), disposition: null })).toBeNull();
  });

  it('une v6 dont un accès est coupé est réparée au plus près (le biberon tourne)', () => {
    // La gamelle bouche le bec du biberon (5, 1) : le biberon tourne sur place vers la gauche.
    const f = pose(calme(), 'gamelle', { i: 5, j: 1 });
    expect(dispositionValide(f)).toBe(false);
    const lue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(lue.disposition.gamelle).toEqual({ i: 5, j: 1, rotation: 0 });
    expect(lue.disposition.biberon).toEqual({ i: 5, j: 0, rotation: 1 });
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v6 où le nid est enfermé est réparée (Piquou s’écarte)', () => {
    // Nid dans le coin (6, 0)-(7, 1) : accès (6, 2) foin, (7, 2) gamelle, (5, 0) biberon (bec
    // tourné vers la gauche), (5, 1) Piquou.
    let f = pose(calme(), 'nid', { i: 6, j: 0 });
    f = pose(f, 'gamelle', { i: 7, j: 2 });
    f = pose(f, 'biberon', { i: 5, j: 0 }, 1);
    f = pose(f, 'piquou', { i: 5, j: 1 });
    expect(dispositionValide(f)).toBe(false);
    const lue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(lue.disposition.nid).toEqual({ i: 6, j: 0, rotation: 0 });
    expect(lue.disposition.piquou).not.toEqual({ i: 5, j: 1, rotation: 0 });
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v6 d’avant « tout se déplace » (sans nid, Piquou ni boîte) : leurs poses de départ', () => {
    // (6, 5) : une case libre (la fleur de la ferme de départ est en (7, 6)).
    let f = pose(calme(), 'foin', { i: 6, j: 5 });
    f = pose(f, 'biberon', { i: 5, j: 0 }, 3);
    const brute = JSON.parse(JSON.stringify(f));
    for (const id of TOUJOURS) delete brute.disposition[id];
    // Une ferme v6 sauvegardée sans ces clés passe aussi le schéma (clés facultatives à la lecture).
    expect(FermeSchema.safeParse(brute).success).toBe(true);
    const lue = migrerFerme(brute)!;
    expect(lue).toEqual(f);
    for (const id of TOUJOURS) expect(lue.disposition[id]).toEqual(depart(id));
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v6 d’avant où le foin est sur la future case de Piquou : Piquou s’écarte', () => {
    const f = pose(calme(), 'foin', depart('piquou'));
    const brute = JSON.parse(JSON.stringify(f));
    for (const id of TOUJOURS) delete brute.disposition[id];
    const lue = migrerFerme(brute)!;
    // Le foin du joueur garde sa place ; Piquou prend la case libre la plus proche, (2, 5).
    expect(lue.disposition.foin).toEqual(depart('piquou'));
    expect(lue.disposition.piquou).toEqual({ i: 2, j: 5, rotation: 0 });
    expect(lue.disposition.nid).toEqual(depart('nid'));
    expect(lue.disposition.boite).toEqual(depart('boite'));
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v6 d’avant où la gamelle est sur la future case de la boîte : la boîte s’écarte', () => {
    const f = pose(calme(), 'gamelle', depart('boite'));
    const brute = JSON.parse(JSON.stringify(f));
    for (const id of TOUJOURS) delete brute.disposition[id];
    const lue = migrerFerme(brute)!;
    expect(lue.disposition.gamelle).toEqual(depart('boite'));
    expect(lue.disposition.boite).not.toEqual(depart('boite'));
    expect(verifieTout(lue)).toBe(true);
  });

  it('toute v6 relue a une disposition valide, accès compris (propriété)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            i: fc.integer({ min: -2, max: 9 }),
            j: fc.integer({ min: -2, max: 9 }),
            rotation: fc.oneof(fc.integer({ min: -1, max: 4 }), fc.constant(undefined)),
          }),
          { minLength: OBJETS_DEPLACABLES.length, maxLength: OBJETS_DEPLACABLES.length },
        ),
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        (cases, achats) => {
          const f = avecAchats(calme(), ...achats);
          const disposition = Object.fromEntries(
            OBJETS_DEPLACABLES.map((o, k) => [o.id, cases[k]!]),
          );
          const lue = migrerFerme(JSON.parse(JSON.stringify({ ...f, disposition })));
          expect(lue).not.toBeNull();
          expect(verifieTout(lue!)).toBe(true);
          expect(FermeSchema.safeParse(lue).success).toBe(true);
        },
      ),
    );
  });

  it('protocol refuse une case hors de la grille ou une rotation hors 0..3', () => {
    const f = calme();
    // Bornes de la plus grande ferme avec toutes ses bandes (BORNES_POSES_MAX : −7 à 14) ; la
    // forme de chaque ferme est vérifiée par game-core (voir « la ferme qui grandit »).
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 15, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: -8, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 1.5, j: 0 })).success).toBe(false);
    for (const r of [4, -1, 1.5]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', { i: 7, j: 6 }, r as Rotation)).success).toBe(
        false,
      );
    }
    expect(FermeSchema.safeParse({ ...f, version: 5 }).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'nid', { i: 7, j: 15 })).success).toBe(false);
  });
});

describe('objetsPresents', () => {
  it('foin, gamelle et biberon au départ, plus le nid, Piquou et la boîte', () => {
    expect(objetsPresents(calme())).toEqual([
      'cabane',
      'foin',
      'gamelle',
      'biberon',
      ...NOUVEAUX,
      ...TOUJOURS,
      ...PLANTES,
    ]);
  });
  it('la mangeoire remplace foin et gamelle ; l’abreuvoir remplace le biberon', () => {
    expect(objetsPresents(avecAchats(calme(), 'mangeoire'))).toEqual([
      'cabane',
      'biberon',
      'mangeoire',
      ...NOUVEAUX,
      ...TOUJOURS,
      ...PLANTES,
    ]);
    expect(objetsPresents(avecAchats(calme(), 'abreuvoir'))).toEqual([
      'cabane',
      'foin',
      'gamelle',
      'abreuvoir',
      ...NOUVEAUX,
      ...TOUJOURS,
      ...PLANTES,
    ]);
    expect(objetsPresents(avecAchats(calme(), 'mangeoire', 'abreuvoir', 'cabane'))).toEqual([
      'cabane',
      'mangeoire',
      'abreuvoir',
      ...NOUVEAUX,
      ...TOUJOURS,
      ...PLANTES,
    ]);
  });

  it('la cabane, le nid, Piquou et la boîte sont toujours là, nid occupé compris', () => {
    for (const achats of [[], ['mangeoire', 'abreuvoir', 'cabane']] as AchatId[][]) {
      for (const f of [avecAchats(calme(), ...achats), nidOccupe(avecAchats(calme(), ...achats))]) {
        for (const id of ['cabane', ...TOUJOURS]) expect(objetsPresents(f)).toContain(id);
      }
    }
  });
});

describe('casesDe : emprise tournée', () => {
  it('une case pour un objet 1×1, quelle que soit la rotation', () => {
    for (const r of ROTATIONS) expect(casesDe('foin', { i: 6, j: 2 }, r)).toEqual([{ i: 6, j: 2 }]);
  });

  it('mangeoire : 2 cases selon i aux rotations 0 et 2, selon j aux rotations 1 et 3', () => {
    const couchee = [
      { i: 5, j: 1 },
      { i: 6, j: 1 },
    ];
    const debout = [
      { i: 5, j: 1 },
      { i: 5, j: 2 },
    ];
    expect(casesDe('mangeoire', { i: 5, j: 1 }, 0)).toEqual(couchee);
    expect(casesDe('mangeoire', { i: 5, j: 1 }, 1)).toEqual(debout);
    expect(casesDe('mangeoire', { i: 5, j: 1 }, 2)).toEqual(couchee);
    expect(casesDe('mangeoire', { i: 5, j: 1 }, 3)).toEqual(debout);
  });
});

describe('casesAcces : les côtés d’accès tournent avec l’objet', () => {
  it('biberon : avant (+j), puis gauche, arrière, droite à chaque quart de tour', () => {
    const c = { i: 5, j: 3 };
    expect(casesAcces('biberon', c, 0)).toEqual([{ i: 5, j: 4 }]);
    expect(casesAcces('biberon', c, 1)).toEqual([{ i: 4, j: 3 }]);
    expect(casesAcces('biberon', c, 2)).toEqual([{ i: 5, j: 2 }]);
    expect(casesAcces('biberon', c, 3)).toEqual([{ i: 6, j: 3 }]);
  });

  it('mangeoire : ses deux longs côtés, couchée ou debout', () => {
    expect(trie(casesAcces('mangeoire', { i: 5, j: 3 }, 0))).toEqual(
      trie([
        { i: 5, j: 4 },
        { i: 6, j: 4 },
        { i: 5, j: 2 },
        { i: 6, j: 2 },
      ]),
    );
    expect(trie(casesAcces('mangeoire', { i: 5, j: 3 }, 1))).toEqual(
      trie([
        { i: 4, j: 3 },
        { i: 4, j: 4 },
        { i: 6, j: 3 },
        { i: 6, j: 4 },
      ]),
    );
  });

  it('foin : les 4 voisines ; jamais de case hors de la grille', () => {
    expect(trie(casesAcces('foin', { i: 6, j: 2 }, 0))).toEqual(
      trie([
        { i: 6, j: 3 },
        { i: 6, j: 1 },
        { i: 5, j: 2 },
        { i: 7, j: 2 },
      ]),
    );
    expect(casesAcces('biberon', { i: 5, j: 0 }, 2)).toEqual([]);
    expect(trie(casesAcces('foin', { i: 7, j: 7 }, 0))).toEqual(
      trie([
        { i: 6, j: 7 },
        { i: 7, j: 6 },
      ]),
    );
  });
});

describe('peutPoser et verifierPose', () => {
  const f = calme();

  it('une case libre de la grille : oui', () => {
    expect(peutPoser(f, 'foin', { i: 7, j: 7 }, 0)).toBe(true);
    expect(peutPoser(f, 'foin', { i: 6, j: 5 }, 0)).toBe(true);
    expect(verifierPose(f, 'foin', { i: 6, j: 5 }, 0)).toEqual({ ok: true });
  });

  it('sa propre case : oui (il ne se gêne pas lui-même)', () => {
    expect(peutPoser(f, 'foin', depart('foin'), 0)).toBe(true);
  });

  it('jamais sur le portillon, la cabane ou la case devant sa porte : « occupe »', () => {
    expect(CASES_INTERDITES).toEqual([[4, 7]]);
    const cabane = casesDe('cabane', depart('cabane'), 0);
    const cases = [...CASES_INTERDITES.map(([i, j]) => ({ i, j })), ...cabane, { i: 1, j: 2 }];
    for (const c of cases) {
      expect(peutPoser(f, 'foin', c, 0)).toBe(false);
      expect(verifierPose(f, 'foin', c, 0)).toEqual({ ok: false, raison: 'occupe' });
    }
  });

  it('jamais hors de la grille, entre deux cases ou avec une rotation abîmée : « hors »', () => {
    const hors = { ok: false, raison: 'hors' };
    expect(verifierPose(f, 'foin', { i: -1, j: 5 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 5, j: -1 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: GRILLE.colonnes, j: 5 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 5, j: GRILLE.rangees }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 5.5, j: 5 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: Number.NaN, j: 5 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 6, j: 5 }, 4 as Rotation)).toEqual(hors);
  });

  it('jamais sur un autre objet présent : « occupe »', () => {
    expect(verifierPose(f, 'foin', depart('gamelle'), 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(peutPoser(f, 'gamelle', depart('biberon'), 0)).toBe(false);
  });

  it('un objet absent (remplacé) ne gêne pas', () => {
    const g = pose(avecAchats(calme(), 'mangeoire'), 'gamelle', { i: 7, j: 6 });
    expect(peutPoser(g, 'biberon', { i: 7, j: 6 }, 0)).toBe(true);
  });

  it('mangeoire couchée : pas au bord droit (elle dépasserait), oui debout ou une case avant', () => {
    const g = avecAchats(calme(), 'mangeoire');
    expect(verifierPose(g, 'mangeoire', { i: 7, j: 3 }, 0)).toEqual({ ok: false, raison: 'hors' });
    expect(peutPoser(g, 'mangeoire', { i: 6, j: 3 }, 0)).toBe(true);
    expect(peutPoser(g, 'mangeoire', { i: 7, j: 2 }, 1)).toBe(true);
    // Debout en bas : (7, 7) sort de la grille.
    expect(verifierPose(g, 'mangeoire', { i: 7, j: 7 }, 1)).toEqual({ ok: false, raison: 'hors' });
  });

  it('mangeoire : refusée si sa 2e case est interdite ou prise', () => {
    const g = avecAchats(calme(), 'mangeoire');
    // (0, 2)+(1, 2) touche la case devant la porte ; (2, 4)+(3, 4) sont libres.
    expect(peutPoser(g, 'mangeoire', { i: 0, j: 2 }, 0)).toBe(false);
    expect(peutPoser(g, 'mangeoire', { i: 2, j: 4 }, 0)).toBe(true);
    // Le biberon est en (5, 0) : (5, 0)+(6, 0) le touche ; (6, 0)+(7, 0) sont libres.
    expect(verifierPose(g, 'mangeoire', { i: 5, j: 0 }, 0)).toEqual({
      ok: false,
      raison: 'occupe',
    });
    expect(peutPoser(g, 'mangeoire', { i: 6, j: 0 }, 0)).toBe(true);
  });

  it('rotation de la mangeoire : debout contre la clôture du fond, ses côtés restent libres', () => {
    const g = avecAchats(calme(), 'mangeoire');
    // Debout en (7, 0)-(7, 1) : côté gauche (6, 0), (6, 1) atteignable, côté droit hors grille.
    expect(peutPoser(g, 'mangeoire', { i: 7, j: 0 }, 1)).toBe(true);
    // Debout en (5, 0)… touche le biberon ; en (6, 0) debout : gauche (5, 0) biberon, (5, 1)
    // libre, droite (7, 0), (7, 1) libres.
    expect(peutPoser(g, 'mangeoire', { i: 6, j: 0 }, 3)).toBe(true);
  });

  it('objet contre un mur avec son seul accès bloqué : « bloque »', () => {
    const bloque = { ok: false, raison: 'bloque' };
    // Le biberon tourné vers la clôture du fond (hors grille).
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 2)).toEqual(bloque);
    // Bec vers la gauche ou la droite : (4, 0) et (6, 0) libres et atteignables.
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 1)).toEqual({ ok: true });
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 3)).toEqual({ ok: true });
    // Bec à gauche, Piquou devant le bec : bloqué.
    const g = bouge(f, 'piquou', { i: 4, j: 0 });
    expect(verifierPose(g, 'biberon', { i: 5, j: 0 }, 1)).toEqual(bloque);
    // Tout en bas, bec vers la clôture de devant.
    expect(verifierPose(f, 'biberon', { i: 6, j: 7 }, 0)).toEqual(bloque);
  });

  it('objet qui boucherait l’accès d’un autre : « bloque »', () => {
    // La gamelle sur la case devant le bec du biberon.
    expect(verifierPose(f, 'gamelle', { i: 5, j: 1 }, 0)).toEqual({
      ok: false,
      raison: 'bloque',
    });
  });

  it('objet sur le nid : « occupe » ; objet qui fermerait le dernier accès du nid : « bloque »', () => {
    // Nid de départ en (4, 3)-(5, 4).
    expect(verifierPose(f, 'foin', { i: 4, j: 3 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'foin', { i: 5, j: 4 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    // Le nid dans le coin du fond (6, 0)-(7, 1), le foin devant lui, la gamelle à côté, bec du
    // biberon tourné vers la gauche : il ne reste au nid que la case (5, 1). Piquou dessus
    // fermerait le nid.
    let g = bouge(ecarterGardeMangerEtPots(f), 'nid', { i: 6, j: 0 });
    g = bouge(g, 'biberon', { i: 5, j: 0 }, 1);
    g = bouge(g, 'gamelle', { i: 7, j: 2 });
    expect(verifierPose(g, 'piquou', { i: 5, j: 1 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    // Une case plus loin, le passage reste ouvert.
    expect(verifierPose(g, 'piquou', { i: 4, j: 1 }, 0)).toEqual({ ok: true });
  });

  it('le nid se pose ailleurs, tourné ou non, s’il garde un accès', () => {
    for (const r of ROTATIONS) {
      expect(verifierPose(f, 'nid', { i: 4, j: 4 }, r)).toEqual({ ok: true });
    }
    expect(peutPoser(f, 'nid', { i: 6, j: 6 }, 0)).toBe(true);
    // Sur la cabane, Piquou, un autre objet : non. Hors de la grille : non.
    expect(verifierPose(f, 'nid', { i: 1, j: 1 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'nid', { i: 1, j: 5 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'nid', { i: 5, j: 1 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'nid', { i: 7, j: 6 }, 0)).toEqual({ ok: false, raison: 'hors' });
  });

  it('le nid qui boucherait le passage : « bloque »', () => {
    // La gamelle dans le coin (7, 7) : ses accès sont (6, 7) et (7, 6) (la boîte est en (7, 5)).
    const g = bouge(f, 'gamelle', { i: 7, j: 7 });
    // Le nid en (5, 6)-(6, 7) prend (6, 7) et enferme (7, 6) : la gamelle n'a plus d'accès.
    expect(verifierPose(g, 'nid', { i: 5, j: 6 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    expect(deplacerObjet(g, 'nid', { i: 5, j: 6 }, 0).ok).toBe(false);
    // Une rangée plus haut, (5, 7) et (6, 7) restent ouvertes.
    expect(verifierPose(g, 'nid', { i: 5, j: 5 }, 0)).toEqual({ ok: true });
    // Avec la gamelle à sa place, la même pose du nid passe.
    expect(verifierPose(f, 'nid', { i: 5, j: 6 }, 0)).toEqual({ ok: true });
  });

  it('Piquou et la boîte : n’importe quelle case libre, même enfermés dans un coin', () => {
    // Le biberon dans le même coin serait refusé (pas d'accès), Piquou et la boîte non.
    let g = bouge(f, 'foin', { i: 6, j: 7 });
    g = bouge(g, 'gamelle', { i: 7, j: 6 });
    expect(verifierPose(g, 'biberon', { i: 7, j: 7 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    expect(verifierPose(g, 'piquou', { i: 7, j: 7 }, 0)).toEqual({ ok: true });
    expect(verifierPose(g, 'boite', { i: 7, j: 7 }, 2)).toEqual({ ok: true });
    // Toute case libre de la grille (pas interdite, pas prise) qui ne bouche rien : oui.
    for (const id of ['piquou', 'boite'] as const) {
      for (const r of ROTATIONS) {
        for (let j = 0; j < GRILLE.rangees; j++) {
          for (let i = 0; i < GRILLE.colonnes; i++) {
            expect(peutPoser(f, id, { i, j }, r), `${id} ${i},${j}`).toBe(
              verifiePoseSeule(f, id, { i, j }, r),
            );
          }
        }
      }
    }
    expect(casesPossibles(f, 'piquou', 0).length).toBeGreaterThan(30);
    expect(casesPossibles(f, 'boite', 0).length).toBeGreaterThan(30);
  });

  it('Piquou et la boîte comptent comme des murs : pas sur l’accès d’un autre', () => {
    // Devant le bec du biberon.
    expect(verifierPose(f, 'piquou', { i: 5, j: 1 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    expect(verifierPose(f, 'boite', { i: 5, j: 1 }, 0)).toEqual({ ok: false, raison: 'bloque' });
  });

  it('nid en pleine sieste : on ne le déplace pas (« nidOccupe ») ; les autres, si', () => {
    const g = nidOccupe(f);
    expect(verifierPose(g, 'nid', { i: 4, j: 4 }, 0)).toEqual({ ok: false, raison: 'nidOccupe' });
    expect(verifierPose(g, 'nid', depart('nid'), 1)).toEqual({ ok: false, raison: 'nidOccupe' });
    expect(casesPossibles(g, 'nid', 0)).toEqual([]);
    expect(peutPoser(g, 'foin', { i: 7, j: 7 }, 0)).toBe(true);
    // Préparé (pas encore de sieste) : il se déplace.
    const p: Ferme = { ...f, nid: { etat: 'prepare', bonusMiniDefi: true, graine: 3 } };
    expect(peutPoser(p, 'nid', { i: 4, j: 4 }, 0)).toBe(true);
  });

  it('l’ancien chemin se pose ; la case devant la porte jamais', () => {
    // Les anciens pavés (1, 4) à (3, 7) : on peut y poser, le chemin passe ailleurs.
    for (const c of [
      { i: 1, j: 5 },
      { i: 1, j: 7 },
      { i: 3, j: 7 },
    ]) {
      expect(verifierPose(f, 'biberon', c, 2), cle(c)).toEqual({ ok: true });
    }
    expect(verifierPose(f, 'biberon', { i: 1, j: 2 }, 0)).toEqual({ ok: false, raison: 'occupe' });
  });
});

describe('casesPossibles', () => {
  it('toutes les cases où peutPoser dit oui à cette rotation, et seulement elles', () => {
    for (const achats of [[], ['mangeoire'], ['mangeoire', 'abreuvoir']] as AchatId[][]) {
      const f = avecAchats(calme(), ...achats);
      for (const id of OBJETS_DEPLACABLES.map((o) => o.id)) {
        for (const r of ROTATIONS) {
          const possibles = casesPossibles(f, id, r);
          const attendues: CaseFerme[] = [];
          for (let j = 0; j < GRILLE.rangees; j++) {
            for (let i = 0; i < GRILLE.colonnes; i++) {
              if (peutPoser(f, id, { i, j }, r)) attendues.push({ i, j });
            }
          }
          expect(possibles).toEqual(attendues);
        }
      }
    }
  });

  it('jamais une case interdite, jamais le nid, toujours dans la grille', () => {
    const f = avecAchats(calme(), 'mangeoire');
    const nid = new Set(casesDe('nid', depart('nid'), 0).map(cle));
    for (const r of ROTATIONS) {
      for (const c of casesPossibles(f, 'mangeoire', r)) {
        for (const x of casesDe('mangeoire', c, r)) {
          expect(interdite(x)).toBe(false);
          expect(nid.has(cle(x))).toBe(false);
          expect(x.i).toBeLessThan(GRILLE.colonnes);
          expect(x.j).toBeLessThan(GRILLE.rangees);
        }
      }
    }
  });

  it('biberon tourné vers le fond : jamais contre la clôture du fond', () => {
    const possibles = casesPossibles(calme(), 'biberon', 2);
    expect(possibles.some((c) => c.j === 0)).toBe(false);
  });
});

describe('deplacerObjet', () => {
  it('pose l’objet sur une case libre, avec sa rotation et le message « posé »', () => {
    const r = deplacerObjet(calme(), 'foin', { i: 7, j: 6 }, 2);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.foin).toEqual({ i: 7, j: 6, rotation: 2 });
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('tourner sur place : la même case, une autre rotation', () => {
    const r = deplacerObjet(calme(), 'biberon', depart('biberon'), 3);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.biberon).toEqual({ ...objet('biberon').caseDepart, rotation: 3 });
  });

  it('refuse une case prise, interdite ou hors grille : ferme inchangée, message « refusé »', () => {
    const f = calme();
    for (const c of [depart('gamelle'), { i: 0, j: 0 }, { i: 8, j: 1 }, { i: 6.5, j: 3 }]) {
      const r = deplacerObjet(f, 'foin', c, 0);
      expect(r.ok).toBe(false);
      expect(r.ferme).toBe(f);
      expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.refuse);
    }
  });

  it('refuse un accès coupé : ferme inchangée, message « bloque »', () => {
    const f = calme();
    for (const [id, c, rot] of [
      ['piquou', { i: 5, j: 1 }, 0],
      ['gamelle', { i: 5, j: 1 }, 0],
      ['biberon', { i: 5, j: 0 }, 2],
    ] as const) {
      const r = deplacerObjet(f, id, c, rot);
      expect(r.ok).toBe(false);
      expect(r.ferme).toBe(f);
      expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.bloque);
    }
  });

  it('refuse de déplacer le nid pendant la sieste : ferme inchangée, « Chut, le nid est occupé ! »', () => {
    const f = nidOccupe(calme());
    for (const [c, rot] of [
      [{ i: 4, j: 4 }, 0],
      [depart('nid'), 2],
    ] as const) {
      const r = deplacerObjet(f, 'nid', c, rot);
      expect(r.ok).toBe(false);
      expect(r.ferme).toBe(f);
      expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.nidOccupe);
    }
    const action = { type: 'deplacerObjet' as const, objet: 'nid' as const, vers: { i: 4, j: 4 } };
    const refus = agir(f, { ...action, rotation: 0 }, T0);
    expect(refus.ok).toBe(false);
    expect(texteDe(refus.message)).toBe(TEXTES_PLACEMENT.nidOccupe);
    // Nid vide : il part.
    const r = deplacerObjet(calme(), 'nid', { i: 4, j: 4 }, 0);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.nid).toEqual({ i: 4, j: 4, rotation: 0 });
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('refuse un objet qui n’est pas là (mangeoire pas achetée, foin remplacé)', () => {
    const f = calme();
    expect(deplacerObjet(f, 'mangeoire', { i: 6, j: 5 }, 0).ok).toBe(false);
    const g = avecAchats(f, 'mangeoire');
    const r = deplacerObjet(g, 'foin', { i: 6, j: 5 }, 0);
    expect(r.ok).toBe(false);
    expect(r.ferme).toBe(g);
  });

  it('passe par agir (action « deplacerObjet » avec rotation) et par ActionSchema', () => {
    const action = {
      type: 'deplacerObjet' as const,
      objet: 'foin' as const,
      vers: { i: 7, j: 6 },
      rotation: 1 as const,
    };
    expect(ActionSchema.parse(action)).toEqual(action);
    expect(ActionSchema.safeParse({ ...action, vers: { i: 15, j: 0 } }).success).toBe(false);
    // Dans la plus grande ferme mais hors de celle-ci (8 × 8) : refus gentil de game-core.
    const hors = agir(calme(), { ...action, vers: { i: 9, j: 0 } }, T0);
    expect(hors.ok).toBe(false);
    expect(texteDe(hors.message)).toBe(TEXTES_PLACEMENT.refuse);
    expect(ActionSchema.safeParse({ ...action, rotation: 4 }).success).toBe(false);
    expect(ActionSchema.safeParse({ ...action, rotation: undefined }).success).toBe(false);
    const r = agir(calme(), action, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.foin).toEqual({ i: 7, j: 6, rotation: 1 });
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    const refus = agir(calme(), { ...action, vers: { i: 0, j: 0 } }, T0);
    expect(refus.ok).toBe(false);
    expect(refus.ferme.disposition.foin).toEqual(depart('foin'));
    const bloque = agir(calme(), { ...action, objet: 'gamelle', vers: { i: 5, j: 1 } }, T0);
    expect(bloque.ok).toBe(false);
    expect(texteDe(bloque.message)).toBe(TEXTES_PLACEMENT.bloque);
  });

  it('la disposition reste valide (accès compris), quels que soient les gestes (propriété)', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id);
    fc.assert(
      fc.property(
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        fc.array(
          fc.record({
            objet: fc.constantFrom(...ids),
            i: fc.integer({ min: -1, max: 8 }),
            j: fc.integer({ min: -1, max: 8 }),
            rotation: fc.constantFrom(...ROTATIONS),
          }),
          { maxLength: 30 },
        ),
        (achats, coups) => {
          let f = avecAchats(calme(), ...achats);
          for (const c of coups) {
            const r = deplacerObjet(f, c.objet, { i: c.i, j: c.j }, c.rotation);
            if (r.ok) {
              expect(r.ferme.disposition[c.objet]).toEqual({
                i: c.i,
                j: c.j,
                rotation: c.rotation,
              });
            } else expect(r.ferme).toBe(f);
            f = r.ferme;
            expect(verifieTout(f)).toBe(true);
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
        },
      ),
    );
  });

  it('verifierPose dit oui exactement quand la disposition obtenue est valide (propriété)', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id);
    fc.assert(
      fc.property(
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        fc.constantFrom(...ids),
        fc.integer({ min: 0, max: 7 }),
        fc.integer({ min: 0, max: 7 }),
        fc.constantFrom(...ROTATIONS),
        (achats, id, i, j, rotation) => {
          const f = avecAchats(calme(), ...achats);
          if (!objetsPresents(f).includes(id)) return;
          const v = verifierPose(f, id, { i, j }, rotation);
          expect(v.ok).toBe(verifiePoseSeule(f, id, { i, j }, rotation));
        },
      ),
    );
  });
});

describe('acheter : l’objet acheté prend la place (et la rotation) de ce qu’il remplace', () => {
  it('mangeoire sans rien bouger : sa pose de départ (5, 2)-(6, 2)', () => {
    const r = acheter(riche(calme()), 'mangeoire');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 2, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('gamelle déplacée, foin resté : la mangeoire part de la case du foin (6, 2)-(7, 2)', () => {
    const f = bouge(riche(calme()), 'gamelle', { i: 6, j: 5 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 6, j: 2, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('le foin déplacé : la mangeoire reprend la place du foin', () => {
    const f = bouge(riche(calme()), 'foin', { i: 5, j: 5 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 5, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('foin au bord droit : la mangeoire se décale d’une case vers la gauche', () => {
    const f = bouge(riche(calme()), 'foin', { i: 7, j: 3 });
    expect(acheter(f, 'mangeoire').ferme.disposition.mangeoire).toEqual({
      i: 6,
      j: 3,
      rotation: 0,
    });
  });

  it('foin tourné : la mangeoire prend sa rotation (debout au bord droit)', () => {
    let f = bouge(riche(calme()), 'foin', { i: 7, j: 2 }, 1);
    f = bouge(f, 'gamelle', { i: 2, j: 5 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 7, j: 2, rotation: 1 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('place du foin trop étroite : celle de la gamelle', () => {
    // Foin en (0, 2) : (0, 2)+(1, 2) touche la case devant la porte, (−1, 2) sort. La gamelle est
    // en (5, 2).
    const f = bouge(ecarterGardeMangerEtPots(riche(calme())), 'foin', { i: 0, j: 2 });
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 5, j: 2, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('couchée, rien ne va : la mangeoire essaie les autres rotations', () => {
    // Foin et gamelle en (7, 6) (pose forcée), biberon en (6, 6) bec en (6, 7).
    let f = pose(riche(calme()), 'foin', { i: 7, j: 6 });
    f = pose(f, 'gamelle', { i: 7, j: 6 });
    f = pose(f, 'biberon', { i: 6, j: 6 });
    // Couchée : (7, 6) dépasse, (6, 6) touche le biberon. Debout en (7, 6)-(7, 7) : côté gauche
    // (6, 7) libre et atteignable.
    const r = acheter(f, 'mangeoire');
    expect(r.ferme.disposition.mangeoire).toEqual({ i: 7, j: 6, rotation: 1 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('abreuvoir : prend la case et la rotation du biberon déplacé', () => {
    const f = bouge(riche(calme()), 'biberon', { i: 6, j: 6 });
    const r = acheter(f, 'abreuvoir');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.abreuvoir).toEqual({ i: 6, j: 6, rotation: 0 });
    const g = bouge(riche(calme()), 'biberon', { i: 5, j: 0 }, 3);
    expect(acheter(g, 'abreuvoir').ferme.disposition.abreuvoir).toEqual({
      i: 5,
      j: 0,
      rotation: 3,
    });
  });

  it('l’achat n’est jamais bloqué et la disposition reste valide (propriété)', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            i: fc.integer({ min: 0, max: 7 }),
            j: fc.integer({ min: 0, max: 7 }),
            rotation: fc.constantFrom(...ROTATIONS),
          }),
          { minLength: 3, maxLength: 3 },
        ),
        fc.boolean(),
        (cases, abreuvoirDabord) => {
          let f = riche(calme());
          (['foin', 'gamelle', 'biberon'] as ObjetId[]).forEach((id, k) => {
            const c = cases[k]!;
            f = deplacerObjet(f, id, c, c.rotation).ferme;
          });
          const ordre: AchatId[] = abreuvoirDabord
            ? ['abreuvoir', 'mangeoire']
            : ['mangeoire', 'abreuvoir'];
          for (const a of ordre) {
            const r = acheter(riche(f), a);
            expect(r.ok).toBe(true);
            expect(verifieTout(r.ferme)).toBe(true);
            f = r.ferme;
          }
        },
      ),
    );
  });

  it('une évolution de cabane ne touche pas les objets d’une disposition encore valide', () => {
    const f = riche(calme());
    const r = acheter(f, 'cabane');
    expect(r.ok).toBe(true);
    // La cabane, à sa pose de départ, suit le coin de la ferme ; les autres ne bougent pas.
    // Les petites plantes de la lisière suivent leur bord.
    expect(r.ferme.disposition).toEqual({
      ...f.disposition,
      cabane: CABANE_DEPART_PAR_TAILLE[10],
      ...plantesDepart(10),
    });
  });
});

/* ============================================================================
 * La ferme qui grandit (section 9.1) : un anneau de cases par évolution de cabane, dans le même
 * repère (la grille 8 × 8 d'origine reste au milieu, indices de −d à 7 + d).
 * ========================================================================== */

/** Les évolutions de cabane faites pour une ferme de chaque taille. */
const CABANES: ReadonlyArray<readonly [number, AchatId[]]> = [
  [8, []],
  [10, ['cabane']],
  [12, ['cabane', 'cabaneEtage']],
  [14, ['cabane', 'cabaneEtage', 'cabaneManoir']],
];
const OBJETS_ACHETES: AchatId[][] = [[], ['mangeoire'], ['abreuvoir'], ['mangeoire', 'abreuvoir']];
/** Une ferme calme de cette taille, avec ces objets achetés. */
const deTaille = (taille: number, ...objets: AchatId[]): Ferme => {
  const cabanes = CABANES.find(([t]) => t === taille)![1];
  return { ...avecAchats(calme(), ...cabanes, ...objets), disposition: dispositionDepart(taille) };
};

describe('la ferme qui grandit : bornes et cases par taille', () => {
  it.each(CABANES)('taille %i : tailleGrille la donne', (t, cabanes) => {
    expect(tailleGrille(avecAchats(calme(), ...cabanes))).toBe(t);
  });

  it.each(CABANES)('taille %i : les poses de départ valides dans les 4 situations', (t) => {
    for (const objets of OBJETS_ACHETES) {
      const f = deTaille(t, ...objets);
      expect(f.disposition).toEqual({
        ...dispositionDepart(),
        cabane: CABANE_DEPART_PAR_TAILLE[t],
        ...plantesDepart(t),
      });
      expect(dispositionValide(f), objets.join('+')).toBe(true);
      expect(verifieTout(f), objets.join('+')).toBe(true);
    }
  });

  it.each(CABANES)('taille %i : casesPossibles parcourt toute la grille, de −d à 7 + d', (t) => {
    const f = deTaille(t);
    const { min, max } = bornesGrille(t);
    const possibles = casesPossibles(f, 'foin', 0);
    const attendues: CaseFerme[] = [];
    for (let j = min; j <= max; j++) {
      for (let i = min; i <= max; i++)
        if (peutPoser(f, 'foin', { i, j }, 0)) attendues.push({ i, j });
    }
    expect(possibles).toEqual(attendues);
    // Les quatre bords de la ferme ont des cases libres.
    expect(possibles.some((c) => c.i === min)).toBe(true);
    expect(possibles.some((c) => c.i === max)).toBe(true);
    expect(possibles.some((c) => c.j === min)).toBe(true);
    expect(possibles.some((c) => c.j === max)).toBe(true);
    for (const c of possibles) expect(verifiePoseSeule(f, 'foin', c, 0)).toBe(true);
  });

  it.each(CABANES.slice(1))('taille %i : une pose en −d et en 7 + d, refusée à 8', (t) => {
    const d = (t - 8) / 2;
    const f = deTaille(t);
    const petite = calme();
    const bords: CaseFerme[] = [
      { i: -d, j: 8 },
      { i: 7 + d, j: 2 },
      { i: 6, j: -d },
      { i: 6, j: 7 + d },
    ];
    for (const c of bords) {
      expect(verifierPose(f, 'foin', c, 0), cle(c)).toEqual({ ok: true });
      expect(verifierPose(petite, 'foin', c, 0), cle(c)).toEqual({ ok: false, raison: 'hors' });
    }
    // Une case de plus : hors de cette ferme aussi.
    const hors = { ok: false, raison: 'hors' };
    expect(verifierPose(f, 'foin', { i: -d - 1, j: 8 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 8 + d, j: 2 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 6, j: -d - 1 }, 0)).toEqual(hors);
    expect(verifierPose(f, 'foin', { i: 6, j: 8 + d }, 0)).toEqual(hors);
  });

  it.each(CABANES)('taille %i : jamais sur le décor de cette taille', (t) => {
    const f = deTaille(t);
    for (const [i, j] of CASES_INTERDITES_PAR_TAILLE[t]!) {
      expect(verifierPose(f, 'foin', { i, j }, 0), `${i},${j}`).toEqual({
        ok: false,
        raison: 'occupe',
      });
    }
  });

  it('les cases d’accès sortent de la grille à 8, pas à 10', () => {
    expect(trie(casesAcces('foin', { i: 7, j: 7 }, 0))).toEqual(['6,7', '7,6']);
    expect(trie(casesAcces('foin', { i: 7, j: 7 }, 0, 10))).toEqual(['6,7', '7,6', '7,8', '8,7']);
  });

  it('protocol accepte toute la plus grande ferme et ses bandes (−7 à 14), pas au-delà', () => {
    const f = calme();
    expect(BORNES_POSES_MAX).toEqual({ min: -7, max: 14 });
    for (const c of [
      { i: -3, j: 10 },
      { i: 10, j: -3 },
      { i: -7, j: 14 },
      { i: 14, j: -7 },
    ]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', c)).success).toBe(true);
      expect(
        ActionSchema.safeParse({ type: 'deplacerObjet', objet: 'foin', vers: c, rotation: 0 })
          .success,
      ).toBe(true);
    }
    for (const c of [
      { i: -8, j: 0 },
      { i: 0, j: 15 },
    ]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', c)).success).toBe(false);
    }
  });
});

describe('le terrain grandit : la cabane (2 × 2) ne grandit plus, rien n’est poussé', () => {
  it('10 → 12 : un objet collé à la cabane garde sa place', () => {
    // En (−1, 1) dans la ferme de 10 : juste à gauche de la case devant la porte (0, 1).
    let f = riche(deTaille(10));
    f = bouge(f, 'foin', { i: -1, j: 1 });
    const r = acheter(f, 'cabaneEtage');
    expect(r.ok).toBe(true);
    expect(tailleGrille(r.ferme)).toBe(12);
    // La cabane, à sa pose de départ, suit le coin ; les autres objets ne bougent pas.
    expect(r.ferme.disposition).toEqual({
      ...plantesSuivent(f.disposition, 10, 12),
      cabane: CABANE_DEPART_PAR_TAILLE[12],
    });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('12 → 14 : la mangeoire et le nid contre la cabane restent où ils sont', () => {
    let f = riche(deTaille(12, 'mangeoire', 'abreuvoir'));
    // Contre la cabane de 12 ((−2, −2)-(−1, −1)) : à droite et devant.
    f = bouge(f, 'mangeoire', { i: 0, j: -2 }, 1);
    f = bouge(f, 'abreuvoir', { i: 5, j: -2 });
    f = bouge(f, 'nid', { i: -2, j: 1 });
    expect(verifieTout(f)).toBe(true);
    const r = acheter(f, 'cabaneManoir');
    expect(r.ok).toBe(true);
    expect(tailleGrille(r.ferme)).toBe(14);
    expect(verifieTout(r.ferme)).toBe(true);
    expect(r.ferme.disposition).toEqual({
      ...plantesSuivent(f.disposition, 12, 14),
      cabane: CABANE_DEPART_PAR_TAILLE[14],
    });
    // Déterministe : le même achat donne la même disposition.
    expect(acheter(f, 'cabaneManoir').ferme.disposition).toEqual(r.ferme.disposition);
  });

  it('à chaque taille, la case devant la porte de la cabane qui suit le coin était sous la cabane', () => {
    for (let k = 1; k < TAILLES_FERME.length; k++) {
      const [avant, apres] = [TAILLES_FERME[k - 1]!, TAILLES_FERME[k]!];
      const devant = porteCabane(CABANE_DEPART_PAR_TAILLE[apres]!, 0, apres).devant;
      const sous = casesDe('cabane', CABANE_DEPART_PAR_TAILLE[avant]!, 0, avant).map(cle);
      expect(sous).toContain(cle(devant));
    }
  });

  it('la disposition reste valide à chaque évolution, quels que soient les gestes (propriété)', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id);
    fc.assert(
      fc.property(
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        fc.array(
          fc.record({
            avant: fc.integer({ min: 0, max: 2 }),
            objet: fc.constantFrom(...ids),
            i: fc.integer({ min: -3, max: 10 }),
            j: fc.integer({ min: -3, max: 10 }),
            rotation: fc.constantFrom(...ROTATIONS),
          }),
          { maxLength: 20 },
        ),
        (objets, coups) => {
          let f = riche(avecAchats(calme(), ...objets));
          // Les gestes sont faits juste avant l'évolution numéro `avant` (0 : avant la 1re).
          for (const [n, evolution] of (
            ['cabane', 'cabaneEtage', 'cabaneManoir'] as const
          ).entries()) {
            for (const c of coups.filter((x) => x.avant === n)) {
              f = deplacerObjet(f, c.objet, { i: c.i, j: c.j }, c.rotation).ferme;
            }
            const r = acheter(riche(f), evolution);
            expect(r.ok).toBe(true);
            expect(verifieTout(r.ferme)).toBe(true);
            // Un objet n'est jamais à deux endroits : les emprises ne se chevauchent pas.
            const prises = objetsPresents(r.ferme).flatMap((id) => {
              const p = r.ferme.disposition[id];
              return casesDe(id, p, p.rotation, tailleGrille(r.ferme)).map(cle);
            });
            expect(new Set(prises).size).toBe(prises.length);
            f = r.ferme;
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('sauvegardes et ferme qui grandit', () => {
  const relue = (f: Ferme) => migrerFerme(JSON.parse(JSON.stringify(f)))!;

  it('une vieille sauvegarde 8 × 8 reste intacte (et après la cabane aussi)', () => {
    let f = calme();
    f = bouge(f, 'foin', { i: 7, j: 7 });
    f = bouge(f, 'gamelle', { i: 6, j: 5 });
    expect(relue(f).disposition).toEqual(f.disposition);
    // Même poses dans une ferme de 10 (cabane achetée) : rien ne bouge.
    // (La cabane de 10 recouvre le buisson de (0, 3) : seul lui s'écarte.)
    const g = avecAchats(f, 'cabane');
    expect(sansPlantes(relue(g).disposition)).toEqual(sansPlantes(f.disposition));
    expect(verifieTout(relue(g))).toBe(true);
  });

  it('une case en −d ou 7 + d se relit à sa taille, est réparée dans une ferme plus petite', () => {
    const f14 = pose(deTaille(14), 'foin', { i: -3, j: 8 });
    expect(verifieTout(f14)).toBe(true);
    expect(relue(f14).disposition.foin).toEqual({ i: -3, j: 8, rotation: 0 });
    const f10 = pose(deTaille(10), 'foin', { i: 8, j: 2 });
    expect(relue(f10).disposition.foin).toEqual({ i: 8, j: 2, rotation: 0 });
    // La même case dans la ferme de 8 : hors de la grille, l'objet est relogé dans la grille.
    const f8 = pose(calme(), 'foin', { i: 8, j: 2 });
    const lue = relue(f8);
    expect(lue.disposition.foin).toEqual({ i: 7, j: 2, rotation: 0 });
    expect(verifieTout(lue)).toBe(true);
  });

  it.each(CABANES)(
    'taille %i : une v6 d’avant « tout se déplace » reçoit nid, Piquou et boîte à leur départ',
    (t) => {
      const brute = JSON.parse(JSON.stringify(deTaille(t)));
      for (const id of TOUJOURS) delete brute.disposition[id];
      const lue = migrerFerme(brute)!;
      for (const id of TOUJOURS) expect(lue.disposition[id]).toEqual(depart(id));
      expect(verifieTout(lue)).toBe(true);
    },
  );

  it('une case au-delà de la plus grande ferme et de ses bandes reprend sa pose de départ', () => {
    const f = pose(deTaille(14), 'foin', { i: 15, j: 2 });
    expect(relue(f).disposition.foin).toEqual(depart('foin'));
  });

  it('une case lisible (bande possible) mais hors de cette ferme est relogée au plus près', () => {
    const f = pose(deTaille(14), 'foin', { i: 12, j: 2 });
    const lue = relue(f);
    expect(lue.disposition.foin.i).toBeLessThanOrEqual(10);
    expect(verifieTout(lue)).toBe(true);
  });

  it('une sauvegarde de 14 dont un objet est sur la cabane est réparée', () => {
    const f = pose(deTaille(14), 'gamelle', { i: -2, j: -2 });
    expect(dispositionValide(f)).toBe(false);
    const lue = relue(f);
    expect(lue.disposition.gamelle).not.toEqual({ i: -2, j: -2, rotation: 0 });
    expect(verifieTout(lue)).toBe(true);
  });

  it.each(CABANES)('taille %i : toute sauvegarde relue est valide (propriété)', (t) => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            i: fc.integer({ min: -8, max: 15 }),
            j: fc.integer({ min: -8, max: 15 }),
            rotation: fc.oneof(fc.integer({ min: -1, max: 4 }), fc.constant(undefined)),
          }),
          { minLength: 5, maxLength: 5 },
        ),
        fc.subarray(['mangeoire', 'abreuvoir'] as AchatId[]),
        (cases, objets) => {
          const f = deTaille(t, ...objets);
          const disposition = Object.fromEntries(
            OBJETS_DEPLACABLES.map((o, k) => [o.id, cases[k]!]),
          );
          const lue = migrerFerme(JSON.parse(JSON.stringify({ ...f, disposition })));
          expect(lue).not.toBeNull();
          expect(verifieTout(lue!)).toBe(true);
          expect(FermeSchema.safeParse(lue).success).toBe(true);
        },
      ),
      { numRuns: 60 },
    );
  });
});

/* ============================================================================
 * Étape B : la cabane se déplace (12 décembre 2026). Emprise selon son niveau, porte qui tourne
 * avec elle, chemin calculé de la case devant la porte jusqu'au portillon.
 * ========================================================================== */

/** Plus court chemin (nombre de cases, bouts compris) entre deux cases, murs = objets présents. */
function longueurPlusCourte(f: Ferme, de: CaseFerme, a: CaseFerme, avecPlantes = true): number {
  const taille = tailleGrille(f);
  const { min, max } = bornesGrille(taille);
  const murs = new Set(
    objetsPresents(f)
      .filter((id) => avecPlantes || !estPlante(id))
      .flatMap((id) => {
        const p = f.disposition[id];
        return casesDe(id, p, p.rotation, taille).map(cle);
      }),
  );
  const dist = new Map([[cle(de), 1]]);
  const file = [de];
  while (file.length > 0) {
    const c = file.shift()!;
    if (cle(c) === cle(a)) return dist.get(cle(c))!;
    for (const [di, dj] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as const) {
      const n = { i: c.i + di, j: c.j + dj };
      if (n.i < min || n.j < min || n.i > max || n.j > max) continue;
      if (murs.has(cle(n)) || dist.has(cle(n))) continue;
      dist.set(cle(n), dist.get(cle(c))! + 1);
      file.push(n);
    }
  }
  return 0;
}

/**
 * Le chemin de la cabane est un plus court chemin valide, de la porte au portillon. Il contourne les
 * petites plantes s'il le peut ; sinon il passe dessus (jamais sur un autre objet).
 */
function cheminValide(f: Ferme): boolean {
  const taille = tailleGrille(f);
  const chemin = cheminCabane(f);
  const portillon = ACCES_FIXES_PAR_TAILLE[taille]!.find((a) => a.id === 'portillon')!.case;
  const devant = devantPorte(f.disposition.cabane, taille);
  if (chemin.length === 0) return false;
  if (cle(chemin[0]!) !== cle(devant)) return false;
  if (cle(chemin[chemin.length - 1]!) !== `${portillon[0]},${portillon[1]}`) return false;
  const versPortillon = { i: portillon[0], j: portillon[1] };
  const autourDesPlantes = longueurPlusCourte(f, devant, versPortillon) > 0;
  const prises = new Set(
    objetsPresents(f)
      .filter((id) => autourDesPlantes || !estPlante(id))
      .flatMap((id) => {
        const p = f.disposition[id];
        return casesDe(id, p, p.rotation, taille).map(cle);
      }),
  );
  if (chemin.some((c) => prises.has(cle(c)))) return false;
  for (let k = 1; k < chemin.length; k++) {
    const [a, b] = [chemin[k - 1]!, chemin[k]!];
    if (Math.abs(a.i - b.i) + Math.abs(a.j - b.j) !== 1) return false;
  }
  return chemin.length === longueurPlusCourte(f, devant, versPortillon, autourDesPlantes);
}

describe('la cabane se déplace', () => {
  // Garde-manger et petits pots rangés au fond : ces tests décrivent les abords de la cabane.
  const f = ecarterGardeMangerEtPots(calme());
  const ok = { ok: true };

  it('emprise : 2 × 2 à toutes les tailles, tournée ou non (maison en modules)', () => {
    for (const t of TAILLES_FERME) {
      for (const r of ROTATIONS) {
        expect(trie(casesDe('cabane', { i: -1, j: -1 }, r, t))).toEqual(
          trie([
            { i: -1, j: -1 },
            { i: 0, j: -1 },
            { i: -1, j: 0 },
            { i: 0, j: 0 },
          ]),
        );
      }
    }
  });

  it.each(TAILLES_FERME)('taille %i : porte et chemin de départ, comme l’ancien décor', (t) => {
    const g = ecarterGardeMangerEtPots(deTaille(t));
    const d = (t - 8) / 2;
    const p = porteCabane(CABANE_DEPART_PAR_TAILLE[t]!, 0, t);
    // Case de droite de la façade avant de la cabane 2 × 2 (coin du fond à gauche).
    expect(p.porte).toEqual({ i: 1 - d, j: 1 - d });
    expect(p.devant).toEqual({ i: 1 - d, j: 2 - d });
    expect(p.devant).toEqual(devantPorte(g.disposition.cabane, t));
    // Le chemin : tout droit vers la caméra, puis à droite jusqu'au portillon.
    const chemin = cheminCabane(g);
    const attendu: CaseFerme[] = [];
    for (let j = 2 - d; j <= 7 + d; j++) attendu.push({ i: 1 - d, j });
    for (let i = 2 - d; i <= 4; i++) attendu.push({ i, j: 7 + d });
    expect(chemin).toEqual(attendu);
    expect(cheminValide(g)).toBe(true);
  });

  it('déplacer la cabane : son emprise, sa porte et le chemin suivent', () => {
    // Trois rangées plus bas, contre la clôture de gauche : (0, 3)-(1, 4), porte vers (1, 5).
    const r = deplacerObjet(f, 'cabane', { i: 0, j: 3 }, 0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.pose);
    expect(r.ferme.disposition.cabane).toEqual({ i: 0, j: 3, rotation: 0 });
    expect(porteCabane({ i: 0, j: 3 }, 0)).toEqual({
      porte: { i: 1, j: 4 },
      devant: { i: 1, j: 5 },
    });
    expect(cheminCabane(r.ferme)).toEqual([
      { i: 1, j: 5 },
      { i: 1, j: 6 },
      { i: 1, j: 7 },
      { i: 2, j: 7 },
      { i: 3, j: 7 },
      { i: 4, j: 7 },
    ]);
    expect(verifieTout(r.ferme)).toBe(true);
    // Son ancienne place est libre : le foin s'y pose.
    expect(peutPoser(r.ferme, 'foin', { i: 1, j: 1 }, 0)).toBe(true);
    expect(peutPoser(f, 'foin', { i: 1, j: 1 }, 0)).toBe(false);
  });

  it('tourner la cabane : la porte tourne avec elle', () => {
    // Un quart de tour : porte à gauche, contre la clôture ; un demi-tour : contre le fond.
    expect(porteCabane({ i: 0, j: 0 }, 1).devant).toEqual({ i: -1, j: 1 });
    expect(porteCabane({ i: 0, j: 0 }, 2).devant).toEqual({ i: 0, j: -1 });
    // Trois quarts de tour : la porte regarde à droite, vers (2, 0).
    expect(porteCabane({ i: 0, j: 0 }, 3)).toEqual({
      porte: { i: 1, j: 0 },
      devant: { i: 2, j: 0 },
    });
    for (const r of ROTATIONS) {
      expect(porteCabane({ i: 2, j: 1 }, r).devant).toEqual(
        devantPorte({ i: 2, j: 1, rotation: r }, 8),
      );
      expect(porteCabane({ i: -3, j: -3 }, r, 14).devant).toEqual(
        devantPorte({ i: -3, j: -3, rotation: r }, 14),
      );
    }
    const r = deplacerObjet(f, 'cabane', { i: 0, j: 0 }, 3);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.cabane).toEqual({ i: 0, j: 0, rotation: 3 });
    expect(cheminCabane(r.ferme)[0]).toEqual({ i: 2, j: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
    expect(cheminValide(r.ferme)).toBe(true);
  });

  it('porte contre la clôture : « hors »', () => {
    expect(verifierPose(f, 'cabane', { i: 0, j: 0 }, 1)).toEqual({ ok: false, raison: 'hors' });
    expect(verifierPose(f, 'cabane', { i: 0, j: 0 }, 2)).toEqual({ ok: false, raison: 'hors' });
    // Devant, porte vers la caméra sur la dernière rangée : sa case de devant sort.
    let g = bouge(f, 'piquou', { i: 7, j: 0 });
    g = bouge(g, 'boite', { i: 6, j: 0 });
    expect(verifierPose(g, 'cabane', { i: 0, j: 6 }, 0)).toEqual({ ok: false, raison: 'hors' });
    expect(deplacerObjet(g, 'cabane', { i: 0, j: 6 }, 0).ok).toBe(false);
    // Une rangée plus haut, la porte donne sur (1, 7).
    expect(verifierPose(g, 'cabane', { i: 0, j: 5 }, 0)).toEqual(ok);
  });

  it('un objet sur la case devant la porte : refusé (objet « occupe », cabane « bloque »)', () => {
    for (const id of ['foin', 'piquou', 'boite', 'nid'] as const) {
      expect(verifierPose(f, id, { i: 1, j: 2 }, 0), id).toEqual({ ok: false, raison: 'occupe' });
    }
    // La gamelle en (2, 0) : la cabane ne peut pas tourner sa porte vers elle.
    const g = bouge(f, 'gamelle', { i: 2, j: 0 });
    expect(verifierPose(g, 'cabane', { i: 0, j: 0 }, 3)).toEqual({ ok: false, raison: 'bloque' });
    const r = deplacerObjet(g, 'cabane', { i: 0, j: 0 }, 3);
    expect(r.ok).toBe(false);
    expect(r.ferme).toBe(g);
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.bloque);
  });

  it('la porte ne donne jamais sur le portillon', () => {
    // Cabane en (3, 5) : sa porte donnerait sur (4, 7), le portillon. Les pots au fond, à côté du
    // garde-manger, loin du portillon.
    let g = bouge(bouge(calme(), 'pot1', { i: 3, j: 1 }), 'pot2', { i: 2, j: 1 });
    g = bouge(g, 'nid', { i: 6, j: 6 });
    g = bouge(g, 'piquou', { i: 0, j: 7 });
    g = bouge(g, 'boite', { i: 7, j: 1 });
    expect(porteCabane({ i: 3, j: 5 }, 0).devant).toEqual({ i: 4, j: 7 });
    expect(verifierPose(g, 'cabane', { i: 3, j: 5 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    expect(verifierPose(g, 'cabane', { i: 2, j: 5 }, 0)).toEqual(ok);
  });

  it('un objet qui coupe le seul chemin : « bloque »', () => {
    // Le nid à droite de la porte, Piquou en (0, 3) : il ne reste que (1, 4) pour sortir.
    let g = bouge(f, 'nid', { i: 2, j: 2 });
    g = bouge(g, 'piquou', { i: 0, j: 3 });
    expect(cheminCabane(g).map(cle)).toContain('1,4');
    expect(verifierPose(g, 'boite', { i: 1, j: 4 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    const r = deplacerObjet(g, 'boite', { i: 1, j: 4 }, 0);
    expect(r.ok).toBe(false);
    expect(texteDe(r.message)).toBe(TEXTES_PLACEMENT.bloque);
    // Une case plus bas, le chemin passe encore.
    expect(verifierPose(g, 'boite', { i: 1, j: 5 }, 0)).toEqual(ok);
  });

  it('un objet sur l’ancien chemin, quand un autre chemin existe : posé, le chemin passe ailleurs', () => {
    const avant = cheminCabane(f);
    expect(avant.map(cle)).toContain('1,5');
    const g = bouge(f, 'foin', { i: 1, j: 5 });
    const apres = cheminCabane(g);
    expect(apres.map(cle)).not.toContain('1,5');
    expect(apres[0]).toEqual({ i: 1, j: 2 });
    expect(apres[apres.length - 1]).toEqual({ i: 4, j: 7 });
    expect(cheminValide(g)).toBe(true);
    expect(verifieTout(g)).toBe(true);
  });

  it('cheminCabane : vide si la porte est bouchée (disposition forcée)', () => {
    expect(cheminCabane(pose(f, 'foin', { i: 1, j: 2 }))).toEqual([]);
  });

  it('évolution : la cabane déplacée garde son coin si la nouvelle emprise tient', () => {
    // Porte tournée vers la droite, au coin de départ : ce n'est plus sa pose de départ.
    const g = bouge(riche(f), 'cabane', { i: 0, j: 0 }, 3);
    const r = acheter(g, 'cabane');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.cabane).toEqual({ i: 0, j: 0, rotation: 3 });
    // Toujours 2 × 2 en (0, 0)-(1, 1), porte vers (2, 0).
    expect(porteCabane({ i: 0, j: 0 }, 3, 10).devant).toEqual({ i: 2, j: 0 });
    expect(r.ferme.disposition).toEqual(plantesSuivent(g.disposition, 8, 10));
    expect(verifieTout(r.ferme)).toBe(true);
    expect(cheminValide(r.ferme)).toBe(true);
  });

  it('évolution : la cabane déplacée au bord de la ferme garde sa pose (elle ne grandit plus)', () => {
    // Ferme de 12, cabane au fond à droite (8, −2)-(9, −1), porte vers (9, 0).
    let g = riche(deTaille(12));
    g = bouge(g, 'cabane', { i: 8, j: -2 }, 0);
    expect(verifieTout(g)).toBe(true);
    const r = acheter(g, 'cabaneManoir');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition).toEqual(plantesSuivent(g.disposition, 12, 14));
    expect(verifieTout(r.ferme)).toBe(true);
    expect(cheminValide(r.ferme)).toBe(true);
  });

  it('depuis le départ, les trois évolutions : la cabane suit le coin, rien d’autre ne bouge', () => {
    for (const objets of [[], ['mangeoire', 'abreuvoir']] as AchatId[][]) {
      let g = riche(calme());
      for (const a of objets) g = acheter(riche(g), a).ferme;
      const avant = g.disposition;
      for (const [t, evolution] of [
        [10, 'cabane'],
        [12, 'cabaneEtage'],
        [14, 'cabaneManoir'],
      ] as const) {
        const r = acheter(riche(g), evolution);
        expect(r.ok).toBe(true);
        g = r.ferme;
        expect(g.disposition).toEqual({
          ...avant,
          cabane: CABANE_DEPART_PAR_TAILLE[t],
          ...plantesDepart(t),
        });
        expect(verifieTout(g)).toBe(true);
        expect(cheminValide(g)).toBe(true);
      }
    }
  });

  it.each(TAILLES_FERME)('taille %i : une v6 sans la clé cabane reçoit sa pose de départ', (t) => {
    const g = deTaille(t, 'mangeoire');
    const brute = JSON.parse(JSON.stringify(g));
    delete brute.disposition.cabane;
    expect(FermeSchema.safeParse(brute).success).toBe(true);
    const lue = migrerFerme(brute)!;
    expect(lue.disposition.cabane).toEqual(CABANE_DEPART_PAR_TAILLE[t]);
    expect(lue).toEqual(g);
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v5 de 12 reçoit la cabane de 12 à sa pose de départ', () => {
    const g = deTaille(12);
    const v5: Record<string, unknown> = { ...g, version: 5 };
    delete v5.disposition;
    const lue = migrerFerme(JSON.parse(JSON.stringify(v5)))!;
    expect(lue.disposition).toEqual(dispositionDepart(12));
    expect(lue.disposition.cabane).toEqual(CABANE_DEPART_PAR_TAILLE[12]);
  });

  it('protocol : la cabane se déplace par l’action « deplacerObjet »', () => {
    const action = {
      type: 'deplacerObjet' as const,
      objet: 'cabane' as const,
      vers: { i: 0, j: 0 },
      rotation: 3 as const,
    };
    expect(ActionSchema.parse(action)).toEqual(action);
    const r = agir(f, action, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.cabane).toEqual({ i: 0, j: 0, rotation: 3 });
  });

  it('le chemin est toujours un plus court chemin valide, quels que soient les gestes (propriété)', () => {
    const ids = OBJETS_DEPLACABLES.map((o) => o.id);
    fc.assert(
      fc.property(
        fc.constantFrom(...TAILLES_FERME),
        fc.array(
          fc.record({
            objet: fc.constantFrom(...ids),
            i: fc.integer({ min: -3, max: 10 }),
            j: fc.integer({ min: -3, max: 10 }),
            rotation: fc.constantFrom(...ROTATIONS),
          }),
          { maxLength: 25 },
        ),
        (t, coups) => {
          let g = deTaille(t);
          for (const c of coups) {
            g = deplacerObjet(g, c.objet, { i: c.i, j: c.j }, c.rotation).ferme;
            expect(verifieTout(g)).toBe(true);
            expect(cheminValide(g)).toBe(true);
          }
        },
      ),
      { numRuns: 80 },
    );
  });
});

/* ============================================================================
 * Petites plantes du décor (« tout se déplace », Fabio, 19 décembre 2026) : des objets légers.
 * ========================================================================== */

describe('petites plantes : déplaçables, jamais des murs', () => {
  const f = calme();
  const relue = (g: Ferme) => migrerFerme(JSON.parse(JSON.stringify(g)))!;

  it('toujours là, à leur pose de départ, sans changer le chemin de la cabane', () => {
    for (const p of PLANTES) {
      expect(objetsPresents(f)).toContain(p);
      expect(f.disposition[p]).toEqual(depart(p));
    }
    // Le chemin de départ est celui d'une ferme sans plantes : de la porte de la cabane 2 × 2
    // (1, 2) à (1, 7), puis jusqu'au portillon.
    expect(cheminCabane(f).map(cle)).toEqual([
      '1,2',
      '1,3',
      '1,4',
      '1,5',
      '1,6',
      '1,7',
      '2,7',
      '3,7',
      '4,7',
    ]);
  });

  it('une plante se déplace sur une case libre et s’y relit', () => {
    const r = deplacerObjet(f, 'fleur1', { i: 6, j: 5 }, 0);
    expect(r.ok).toBe(true);
    expect(r.message.cle).toBe('pose');
    expect(r.ferme.disposition.fleur1).toEqual({ i: 6, j: 5, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
    expect(relue(r.ferme).disposition.fleur1).toEqual({ i: 6, j: 5, rotation: 0 });
  });

  it('une plante ne se pose ni sur un objet, ni sur une autre plante, ni devant la porte', () => {
    expect(verifierPose(f, 'fleur1', depart('piquou'), 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'fleur1', depart('buisson1'), 0)).toEqual({
      ok: false,
      raison: 'occupe',
    });
    // Devant la porte de la cabane 2 × 2 de départ : (1, 2).
    expect(verifierPose(f, 'fleur1', { i: 1, j: 2 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'fleur1', { i: 4, j: 7 }, 0)).toEqual({ ok: false, raison: 'occupe' });
  });

  it('une plante ne bouche jamais rien : devant le bec du biberon, c’est permis', () => {
    // Piquou y serait refusé ('bloque') ; une fleur non : les cochons d'Inde passent à côté.
    expect(verifierPose(f, 'piquou', { i: 5, j: 1 }, 0).ok).toBe(false);
    expect(verifierPose(f, 'fleur1', { i: 5, j: 1 }, 0)).toEqual({ ok: true });
    // Sur le chemin aussi : le chemin la contourne.
    const g = bouge(f, 'fleur1', { i: 1, j: 5 });
    expect(cheminCabane(g).map(cle)).not.toContain('1,5');
    expect(cheminValide(g)).toBe(true);
  });

  it('un objet posé sur une plante la pousse sur la case libre la plus proche', () => {
    const ici = depart('fleur1');
    expect(verifierPose(f, 'foin', ici, 0)).toEqual({ ok: true });
    const g = bouge(f, 'foin', ici);
    expect(g.disposition.foin).toEqual({ ...ici, rotation: 0 });
    const fleur = g.disposition.fleur1;
    expect(fleur).not.toEqual({ ...ici, rotation: 0 });
    expect(Math.abs(fleur.i - ici.i) + Math.abs(fleur.j - ici.j)).toBe(1);
    // Les autres objets et plantes ne bougent pas.
    for (const id of objetsPresents(f)) {
      if (id !== 'foin' && id !== 'fleur1')
        expect(g.disposition[id], id).toEqual(f.disposition[id]);
    }
    expect(verifieTout(g)).toBe(true);
    // Les cases d'une plante sont vertes pour un objet.
    expect(casesPossibles(f, 'foin', 0).map(cle)).toContain(cle(ici));
    expect(casesPossibles(f, 'fleur2', 0).map(cle)).not.toContain(cle(depart('piquou')));
  });

  it('la cabane grandit : une plante restée à sa place suit son bord, une plante déplacée reste', () => {
    const g = bouge(riche(f), 'fleur2', { i: 6, j: 5 });
    const r = acheter(g, 'cabane');
    expect(r.ok).toBe(true);
    // fleur1 (7, 6) suit le coin avant droit : (8, 7) ; fleur2 déplacée reste en (6, 5).
    expect(r.ferme.disposition.fleur1).toEqual({ i: 8, j: 7, rotation: 0 });
    expect(r.ferme.disposition.fleur2).toEqual({ i: 6, j: 5, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
  });

  it('une v6 d’avant les plantes les reçoit à leur pose de départ (de sa taille)', () => {
    for (const [t] of CABANES) {
      const brute = JSON.parse(JSON.stringify(deTaille(t)));
      for (const p of PLANTES) delete brute.disposition[p];
      expect(FermeSchema.safeParse(brute).success).toBe(true);
      const lue = migrerFerme(brute)!;
      for (const p of PLANTES)
        expect(lue.disposition[p], `${t} ${p}`).toEqual(dispositionDepart(t)[p]);
      expect(verifieTout(lue)).toBe(true);
    }
  });

  it('les plantes passent par le schéma du protocole (déplacement compris)', () => {
    expect(FermeSchema.parse(f)).toEqual(f);
    for (const p of PLANTES) {
      expect(
        ActionSchema.safeParse({
          type: 'deplacerObjet',
          objet: p,
          vers: { i: 6, j: 5 },
          rotation: 0,
        }).success,
        p,
      ).toBe(true);
    }
  });
});
