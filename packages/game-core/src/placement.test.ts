/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACCES_FIXES,
  ACCES_FIXES_PAR_TAILLE,
  CASES_INTERDITES,
  CASES_INTERDITES_PAR_TAILLE,
  GRILLE,
  bornesGrille,
  OBJETS_DEPLACABLES,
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
  creerFerme,
  deplacerObjet,
  dispositionDepart,
  dispositionValide,
  migrerFerme,
  objetsPresents,
  peutPoser,
  texteDe,
  verifierPose,
  type CaseFerme,
  type Ferme,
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
const TOUJOURS: ObjetId[] = ['nid', 'piquou', 'boite'];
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

/*
 * Vérification indépendante de l'invariant « physique », écrite à part de placement.ts :
 * emprises dans la grille de la ferme (bornes de sa taille), hors cases interdites de sa taille,
 * sans chevauchement ; remplissage 4 directions depuis le portillon (murs : cases interdites sauf
 * les points fixes, et objets présents) ; chaque objet présent a une case d'accès atteignable
 * (sauf s'il n'en exige aucune : Piquou, la boîte) ;
 * chaque point fixe est atteignable.
 */
function verifieTout(f: Ferme): boolean {
  const taille = tailleGrille(f);
  const { min, max } = bornesGrille(taille);
  const dedans = (c: CaseFerme) => c.i >= min && c.j >= min && c.i <= max && c.j <= max;
  const interdites = new Set(CASES_INTERDITES_PAR_TAILLE[taille]!.map(([i, j]) => `${i},${j}`));
  const presents = objetsPresents(f);
  const occupees = presents.flatMap((id) => {
    const p = f.disposition[id];
    return casesDe(id, p, p.rotation).map(cle);
  });
  if (new Set(occupees).size !== occupees.length) return false;
  for (const id of presents) {
    const p = f.disposition[id];
    for (const c of casesDe(id, p, p.rotation)) {
      if (!dedans(c)) return false;
      if (interdites.has(cle(c))) return false;
    }
  }
  const acces = ACCES_FIXES_PAR_TAILLE[taille]!;
  const fixes = new Set(acces.map((a) => `${a.case[0]},${a.case[1]}`));
  const murs = new Set([...[...interdites].filter((k) => !fixes.has(k)), ...occupees]);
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
  return presents.every((id) => {
    if (objet(id).acces.length === 0) return true;
    const p = f.disposition[id];
    return casesAcces(id, p, p.rotation, taille).some((c) => vus.has(cle(c)));
  });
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
    expect(lue).toEqual(f);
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
    let f = pose(calme(), 'foin', { i: 7, j: 6 });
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
    let f = pose(calme(), 'foin', { i: 7, j: 6 });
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
    // Bornes de la plus grande ferme (14 × 14 : −3 à 10) ; la taille de chaque ferme est vérifiée
    // par game-core (voir « la ferme qui grandit »).
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 11, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: -4, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 1.5, j: 0 })).success).toBe(false);
    for (const r of [4, -1, 1.5]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', { i: 7, j: 6 }, r as Rotation)).success).toBe(
        false,
      );
    }
    expect(FermeSchema.safeParse({ ...f, version: 5 }).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'nid', { i: 7, j: 11 })).success).toBe(false);
  });
});

describe('objetsPresents', () => {
  it('foin, gamelle et biberon au départ, plus le nid, Piquou et la boîte', () => {
    expect(objetsPresents(calme())).toEqual(['foin', 'gamelle', 'biberon', ...TOUJOURS]);
  });
  it('la mangeoire remplace foin et gamelle ; l’abreuvoir remplace le biberon', () => {
    expect(objetsPresents(avecAchats(calme(), 'mangeoire'))).toEqual([
      'biberon',
      'mangeoire',
      ...TOUJOURS,
    ]);
    expect(objetsPresents(avecAchats(calme(), 'abreuvoir'))).toEqual([
      'foin',
      'gamelle',
      'abreuvoir',
      ...TOUJOURS,
    ]);
    expect(objetsPresents(avecAchats(calme(), 'mangeoire', 'abreuvoir', 'cabane'))).toEqual([
      'mangeoire',
      'abreuvoir',
      ...TOUJOURS,
    ]);
  });

  it('le nid, Piquou et la boîte sont toujours là, nid occupé compris', () => {
    for (const achats of [[], ['mangeoire', 'abreuvoir', 'cabane']] as AchatId[][]) {
      for (const f of [avecAchats(calme(), ...achats), nidOccupe(avecAchats(calme(), ...achats))]) {
        for (const id of TOUJOURS) expect(objetsPresents(f)).toContain(id);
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

  it('jamais sur une case interdite (cabane, porte, chemin) : « occupe »', () => {
    for (const [i, j] of CASES_INTERDITES) {
      expect(peutPoser(f, 'foin', { i, j }, 0)).toBe(false);
      expect(verifierPose(f, 'foin', { i, j }, 0)).toEqual({ ok: false, raison: 'occupe' });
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
    // (0, 3)+(1, 3) touche le chemin ; (2, 4)+(3, 4) sont libres.
    expect(peutPoser(g, 'mangeoire', { i: 0, j: 3 }, 0)).toBe(false);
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
    let g = bouge(f, 'nid', { i: 6, j: 0 });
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
    // Sur la cabane, le chemin, un autre objet : non. Hors de la grille : non.
    expect(verifierPose(f, 'nid', { i: 2, j: 2 }, 0)).toEqual({ ok: false, raison: 'occupe' });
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
              verifieTout(pose(f, id, { i, j }, r)),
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

  it('la porte de la cabane reste toujours atteignable : le chemin n’est jamais posable', () => {
    // Les portes (1, 3) (cabane 1) et (0, 3) (cabanes 2 à 4) restent libres ; foin et gamelle
    // juste à côté ne les ferment pas.
    let g = bouge(f, 'foin', { i: 2, j: 3 });
    g = bouge(g, 'gamelle', { i: 0, j: 6 });
    expect(verifieTout(g)).toBe(true);
    for (const a of ACCES_FIXES) {
      expect(verifierPose(g, 'biberon', { i: a.case[0], j: a.case[1] }, 0)).toEqual({
        ok: false,
        raison: 'occupe',
      });
    }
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
    expect(ActionSchema.safeParse({ ...action, vers: { i: 11, j: 0 } }).success).toBe(false);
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
          expect(v.ok).toBe(verifieTout(pose(f, id, { i, j }, rotation)));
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
    // Foin en (0, 6) : (0, 6)+(1, 6) touche le chemin, (−1, 6) sort. La gamelle est en (5, 2).
    const f = bouge(riche(calme()), 'foin', { i: 0, j: 6 });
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

  it('une évolution de cabane ne touche pas une disposition encore valide', () => {
    const f = riche(calme());
    const r = acheter(f, 'cabane');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition).toEqual(f.disposition);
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
  return avecAchats(calme(), ...cabanes, ...objets);
};

describe('la ferme qui grandit : bornes et cases par taille', () => {
  it.each(CABANES)('taille %i : tailleGrille la donne', (t, cabanes) => {
    expect(tailleGrille(avecAchats(calme(), ...cabanes))).toBe(t);
  });

  it.each(CABANES)('taille %i : les poses de départ valides dans les 4 situations', (t) => {
    for (const objets of OBJETS_ACHETES) {
      const f = deTaille(t, ...objets);
      expect(f.disposition).toEqual(dispositionDepart());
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
    for (const c of possibles) expect(verifieTout(pose(f, 'foin', c))).toBe(true);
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

  it('protocol accepte toute la plus grande ferme (−3 à 10), pas au-delà', () => {
    const f = calme();
    for (const c of [
      { i: -3, j: 10 },
      { i: 10, j: -3 },
    ]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', c)).success).toBe(true);
      expect(
        ActionSchema.safeParse({ type: 'deplacerObjet', objet: 'foin', vers: c, rotation: 0 })
          .success,
      ).toBe(true);
    }
    for (const c of [
      { i: -4, j: 0 },
      { i: 0, j: 11 },
    ]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', c)).success).toBe(false);
    }
  });
});

describe('la cabane grandit : les objets gênés sont relogés au plus près', () => {
  /** Distance de Manhattan entre deux coins. */
  const distance = (a: CaseFerme, b: CaseFerme) => Math.abs(a.i - b.i) + Math.abs(a.j - b.j);

  it('10 → 12 : le foin sur la future cabane part sur la case libre la plus proche', () => {
    // En (-1, 3) dans la ferme de 10 (à gauche du chemin) ; à 12, c'est la porte de la cabane.
    let f = riche(deTaille(10));
    f = bouge(f, 'foin', { i: -1, j: 3 });
    const r = acheter(f, 'cabaneEtage');
    expect(r.ok).toBe(true);
    expect(tailleGrille(r.ferme)).toBe(12);
    const foin = r.ferme.disposition.foin;
    expect(foin).not.toEqual({ i: -1, j: 3, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
    // Aucune pose valide plus proche (toutes rotations).
    const { min, max } = bornesGrille(12);
    for (let i = min; i <= max; i++)
      for (let j = min; j <= max; j++)
        if (distance({ i, j }, { i: -1, j: 3 }) < distance(foin, { i: -1, j: 3 }))
          for (const rot of ROTATIONS)
            expect(peutPoser(r.ferme, 'foin', { i, j }, rot), `${i},${j}`).toBe(false);
    // Les autres n'ont pas bougé.
    expect(r.ferme.disposition.gamelle).toEqual(f.disposition.gamelle);
    expect(r.ferme.disposition.biberon).toEqual(f.disposition.biberon);
  });

  it('12 → 14 : la cabane du manoir (6 × 6 et plus) pousse la mangeoire et le nid', () => {
    let f = riche(deTaille(12, 'mangeoire', 'abreuvoir'));
    // Devant la cabane de 12, contre son bord droit : (3, 2) sera sous la cabane du manoir.
    f = bouge(f, 'mangeoire', { i: 3, j: 2 }, 1);
    // Au fond, à droite de la cabane de 12 : (5, -2) reste libre dans la ferme de 14.
    f = bouge(f, 'abreuvoir', { i: 5, j: -2 });
    // Le nid contre la cabane de 12 : (3, -2) sera sous la cabane du manoir. Le nid n'est plus du
    // décor : il est relogé comme les autres objets (« tout se déplace »).
    f = bouge(f, 'nid', { i: 3, j: -2 });
    expect(verifieTout(f)).toBe(true);
    const r = acheter(f, 'cabaneManoir');
    expect(r.ok).toBe(true);
    expect(tailleGrille(r.ferme)).toBe(14);
    expect(verifieTout(r.ferme)).toBe(true);
    const { mangeoire, abreuvoir, nid } = r.ferme.disposition;
    expect(mangeoire).not.toEqual(f.disposition.mangeoire);
    expect(nid).not.toEqual(f.disposition.nid);
    expect(abreuvoir).toEqual(f.disposition.abreuvoir);
    // Déterministe : le même achat donne la même disposition.
    expect(acheter(f, 'cabaneManoir').ferme.disposition).toEqual(r.ferme.disposition);
    // Au plus près : même rotation quand elle va à la distance trouvée.
    expect(distance(mangeoire, f.disposition.mangeoire)).toBeLessThanOrEqual(2);
    expect(mangeoire.rotation).toBe(1);
  });

  it('12 → 14 : un objet sur la future porte de la cabane est relogé', () => {
    let f = riche(deTaille(12));
    f = bouge(f, 'gamelle', { i: -2, j: 3 });
    const r = acheter(f, 'cabaneManoir');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.gamelle).not.toEqual({ i: -2, j: 3, rotation: 0 });
    expect(verifieTout(r.ferme)).toBe(true);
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
              return casesDe(id, p, p.rotation).map(cle);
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
    const g = avecAchats(f, 'cabane');
    expect(relue(g).disposition).toEqual(f.disposition);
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

  it('une case au-delà de la plus grande ferme reprend sa pose de départ', () => {
    const f = pose(deTaille(14), 'foin', { i: 11, j: 2 });
    expect(relue(f).disposition.foin).toEqual(depart('foin'));
  });

  it('une sauvegarde de 14 dont un objet est sur la cabane du manoir est réparée', () => {
    const f = pose(deTaille(14), 'gamelle', { i: 3, j: 2 });
    expect(dispositionValide(f)).toBe(false);
    const lue = relue(f);
    expect(lue.disposition.gamelle).not.toEqual({ i: 3, j: 2, rotation: 0 });
    expect(verifieTout(lue)).toBe(true);
  });

  it.each(CABANES)('taille %i : toute sauvegarde relue est valide (propriété)', (t) => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            i: fc.integer({ min: -4, max: 11 }),
            j: fc.integer({ min: -4, max: 11 }),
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
