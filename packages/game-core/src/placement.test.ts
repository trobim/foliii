/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACCES_FIXES,
  CASES_INTERDITES,
  GRILLE,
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
import { acheter } from './achats';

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
 * emprises dans la grille, hors cases interdites, sans chevauchement ; remplissage 4 directions
 * depuis le portillon (murs : cases interdites sauf ACCES_FIXES, et objets présents) ; chaque
 * objet présent a une case d'accès atteignable (sauf s'il n'en exige aucune : Piquou, la boîte) ;
 * chaque point fixe est atteignable.
 */
function verifieTout(f: Ferme): boolean {
  const presents = objetsPresents(f);
  const occupees = presents.flatMap((id) => {
    const p = f.disposition[id];
    return casesDe(id, p, p.rotation).map(cle);
  });
  if (new Set(occupees).size !== occupees.length) return false;
  for (const id of presents) {
    const p = f.disposition[id];
    for (const c of casesDe(id, p, p.rotation)) {
      if (c.i < 0 || c.j < 0 || c.i >= GRILLE.colonnes || c.j >= GRILLE.rangees) return false;
      if (interdite(c)) return false;
    }
  }
  const fixes = new Set(ACCES_FIXES.map((a) => `${a.case[0]},${a.case[1]}`));
  const murs = new Set([
    ...CASES_INTERDITES.map(([i, j]) => `${i},${j}`).filter((k) => !fixes.has(k)),
    ...occupees,
  ]);
  const portillon = ACCES_FIXES.find((a) => a.id === 'portillon')!.case;
  const vus = new Set<string>();
  const pile: CaseFerme[] = [{ i: portillon[0], j: portillon[1] }];
  while (pile.length > 0) {
    const c = pile.pop()!;
    const k = cle(c);
    if (vus.has(k) || murs.has(k)) continue;
    if (c.i < 0 || c.j < 0 || c.i >= GRILLE.colonnes || c.j >= GRILLE.rangees) continue;
    vus.add(k);
    pile.push({ i: c.i + 1, j: c.j }, { i: c.i - 1, j: c.j }, { i: c.i, j: c.j + 1 });
    pile.push({ i: c.i, j: c.j - 1 });
  }
  if (![...fixes].every((k) => vus.has(k))) return false;
  return presents.every((id) => {
    if (objet(id).acces.length === 0) return true;
    const p = f.disposition[id];
    return casesAcces(id, p, p.rotation).some((c) => vus.has(cle(c)));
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
    // La gamelle bouche le bec du biberon (5, 1) : le biberon tourne sur place vers la droite.
    const f = pose(calme(), 'gamelle', { i: 5, j: 1 });
    expect(dispositionValide(f)).toBe(false);
    const lue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(lue.disposition.gamelle).toEqual({ i: 5, j: 1, rotation: 0 });
    expect(lue.disposition.biberon).toEqual({ i: 5, j: 0, rotation: 3 });
    expect(verifieTout(lue)).toBe(true);
  });

  it('une v6 où le nid est enfermé est réparée (Piquou s’écarte)', () => {
    // Nid (3, 0)-(4, 1) : accès (3, 2), (4, 2), (5, 1) bouchés, (5, 0) pris par le biberon.
    let f = pose(calme(), 'foin', { i: 3, j: 2 });
    f = pose(f, 'gamelle', { i: 4, j: 2 });
    f = pose(f, 'biberon', { i: 5, j: 0 }, 3);
    f = pose(f, 'piquou', { i: 5, j: 1 });
    expect(dispositionValide(f)).toBe(false);
    const lue = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(lue.disposition.nid).toEqual(depart('nid'));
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
    // Le foin du joueur garde sa place ; Piquou prend la case libre la plus proche, (0, 5).
    expect(lue.disposition.foin).toEqual(depart('piquou'));
    expect(lue.disposition.piquou).toEqual({ i: 0, j: 5, rotation: 0 });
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
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 8, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: -1, j: 0 })).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'foin', { i: 1.5, j: 0 })).success).toBe(false);
    for (const r of [4, -1, 1.5]) {
      expect(FermeSchema.safeParse(pose(f, 'foin', { i: 7, j: 6 }, r as Rotation)).success).toBe(
        false,
      );
    }
    expect(FermeSchema.safeParse({ ...f, version: 5 }).success).toBe(false);
    expect(FermeSchema.safeParse(pose(f, 'nid', { i: 7, j: 8 })).success).toBe(false);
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
    // Le biberon tourné vers le nid (bec en (4, 0)), ou vers la clôture du fond (hors grille).
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 1)).toEqual(bloque);
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 2)).toEqual(bloque);
    // Bec vers la droite : (6, 0) libre et atteignable.
    expect(verifierPose(f, 'biberon', { i: 5, j: 0 }, 3)).toEqual({ ok: true });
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
    expect(verifierPose(f, 'foin', { i: 3, j: 0 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    expect(verifierPose(f, 'foin', { i: 4, j: 1 }, 0)).toEqual({ ok: false, raison: 'occupe' });
    // Foin et gamelle devant le nid, bec du biberon tourné vers la droite : il ne reste au nid
    // que la case (5, 1). Piquou dessus fermerait le nid.
    let g = bouge(f, 'biberon', { i: 5, j: 0 }, 3);
    g = bouge(g, 'foin', { i: 3, j: 2 });
    g = bouge(g, 'gamelle', { i: 4, j: 2 });
    expect(verifierPose(g, 'piquou', { i: 5, j: 1 }, 0)).toEqual({ ok: false, raison: 'bloque' });
    // Une case plus loin, le passage reste ouvert.
    expect(verifierPose(g, 'piquou', { i: 6, j: 1 }, 0)).toEqual({ ok: true });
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
      ['biberon', { i: 5, j: 0 }, 1],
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
    expect(ActionSchema.safeParse({ ...action, vers: { i: 9, j: 0 } }).success).toBe(false);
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

  it('un achat sans objet (cabane) ne touche pas la disposition', () => {
    const f = riche(calme());
    const r = acheter(f, 'cabane');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition).toEqual(f.disposition);
  });
});
