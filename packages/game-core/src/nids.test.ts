/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NIDS, REPRODUCTION } from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  actionsNid,
  agir,
  apparenceNid,
  auNid,
  avancerFerme,
  coupleDuNid,
  creerFerme,
  evenementsEntre,
  messageNid,
  migrerFerme,
  nidDe,
  nidsDe,
  peutPoser,
  progressionNid,
  type Action,
  type Cochon,
  type Ferme,
  type NidId,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const GESTATION = REPRODUCTION.gestationMinutes * MIN;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;

let n = 0;
/** Un cochon d'Inde reçu (sans parents), adulte et très content. */
function recu(sexe: Cochon['sexe'], p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `r-${n}`,
    nom: `Recu${n}`,
    satiete: 100,
    hydratation: 100,
    bonheur: 100,
    dernierCalinLe: 0,
    type: 'americain',
    sexe,
    neLe: T0 - ADULTE,
    ...p,
  };
}

/** Ferme heureuse, jardin des copains acheté (côté gauche) : deux nids, quatre adultes. */
function deuxNids(): Ferme {
  const f = creerFerme(T0);
  const r = agir(
    { ...f, pieces: 10_000, xp: 1_000_000 },
    { type: 'acheter', achat: 'enclos', cote: 'gauche' },
    T0,
  );
  expect(r.ok).toBe(true);
  const g = r.ferme;
  return {
    ...g,
    proprete: 100,
    cochons: [
      ...g.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
      recu('male'),
      recu('femelle'),
    ],
  };
}

const preparer = (nid?: NidId, graine = 7): Action => ({
  type: 'preparerNid',
  miniDefiReussi: true,
  graine,
  ...(nid ? { nid } : {}),
});

/** Tous les parents des nids occupés. */
const auLit = (f: Ferme) =>
  nidsDe(f).flatMap(({ nid }) => (nid.etat === 'occupe' ? nid.parents : []));

describe('plusieurs nids (jardin des copains : +1 nid)', () => {
  it('une ferme neuve a un seul nid ; le jardin en ajoute un, plat', () => {
    const f = creerFerme(T0);
    expect(nidsDe(f).map((x) => x.id)).toEqual(['nid']);
    expect(actionsNid(f, 'nid2')).toEqual([]);
    const g = deuxNids();
    expect(NIDS).toEqual(['nid', 'nid2', 'nid3', 'nid4']);
    expect(nidsDe(g).map((x) => x.id)).toEqual(['nid', 'nid2']);
    expect(nidDe(g, 'nid2')).toEqual({ etat: 'vide' });
    expect(apparenceNid(g, 'nid2')).toBe('plat');
    expect(actionsNid(g, 'nid2')).toEqual(['preparerNid']);
    expect(FermeSchema.safeParse(g).success).toBe(true);
  });

  it('sans `nid` dans l’action (vieux client) : le 1er nid', () => {
    const g = deuxNids();
    const r = agir(g, preparer(), T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.nid.etat).toBe('occupe');
    expect(nidDe(r.ferme, 'nid2').etat).toBe('vide');
  });

  it('préparer le 2e nid sans jardin : refusé, ferme inchangée', () => {
    const f = creerFerme(T0);
    const r = agir(f, preparer('nid2'), T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.nidsEnPlus).toEqual({});
  });

  it('deux couples font des bébés en même temps, jamais le même cochon dans deux nids', () => {
    let f = deuxNids();
    f = agir(f, preparer('nid', 1), T0).ferme;
    f = agir(f, preparer('nid2', 2), T0).ferme;
    const a = nidDe(f, 'nid');
    const b = nidDe(f, 'nid2');
    expect(a.etat).toBe('occupe');
    expect(b.etat).toBe('occupe');
    const parents = auLit(f);
    expect(new Set(parents).size).toBe(4);
    for (const id of parents) expect(auNid(f, id)).not.toBeNull();
    expect(progressionNid(f, T0 + GESTATION / 2, 'nid2')?.progression).toBeCloseTo(0.5);
    expect(messageNid(f, T0, 'nid2').cle).toBe('nidSieste');
    // Les deux portées naissent.
    const avant = f;
    const g = avancerFerme(f, T0 + GESTATION + MIN);
    expect(g.nid.etat).toBe('vide');
    expect(nidDe(g, 'nid2').etat).toBe('vide');
    const ev = evenementsEntre(avant, g);
    expect(ev.filter((e) => e.type === 'naissance')).toHaveLength(2);
    expect(
      ev
        .filter((e) => e.type === 'nidDefait')
        .map((e) => e.nid)
        .sort(),
    ).toEqual(['nid', 'nid2']);
    expect(FermeSchema.safeParse(g).success).toBe(true);
  });

  it('un seul duo possible : le 2e nid préparé attend (pas de copains)', () => {
    const f0 = creerFerme(T0);
    let f = agir(
      { ...f0, pieces: 10_000, xp: 1_000_000 },
      { type: 'acheter', achat: 'enclos', cote: 'droite' },
      T0,
    ).ferme;
    f = {
      ...f,
      proprete: 100,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    f = agir(f, preparer('nid'), T0).ferme;
    const r = agir(f, preparer('nid2'), T0);
    expect(r.ok).toBe(true);
    expect(nidDe(r.ferme, 'nid2').etat).toBe('prepare');
    expect(coupleDuNid(r.ferme, T0, 'nid2')).toEqual({ ok: false, raison: 'attentePasDeCopains' });
    expect(apparenceNid(r.ferme, 'nid2')).toBe('dore');
    expect(actionsNid(r.ferme, 'nid2')).toEqual(['defaireNid']);
    const defait = agir(r.ferme, { type: 'defaireNid', nid: 'nid2' }, T0);
    expect(defait.ok).toBe(true);
    expect(nidDe(defait.ferme, 'nid2').etat).toBe('vide');
    expect(defait.ferme.nid.etat).toBe('occupe');
  });

  it('le 2e nid ne se déplace pas pendant sa sieste, le 1er si', () => {
    let f = deuxNids();
    f = agir(f, preparer('nid2'), T0).ferme;
    expect(nidDe(f, 'nid2').etat).toBe('occupe');
    const p = f.disposition.nid2;
    expect(peutPoser(f, 'nid2', p, p.rotation)).toBe(false);
    const q = f.disposition.nid;
    expect(peutPoser(f, 'nid', q, q.rotation)).toBe(true);
  });

  it('un parent du 2e nid ne part pas au Pérou et ne s’offre pas en double', () => {
    let f = deuxNids();
    f = agir(f, preparer('nid2'), T0).ferme;
    const b = nidDe(f, 'nid2');
    if (b.etat !== 'occupe') throw new Error('nid2 pas occupé');
    for (const id of b.parents) {
      const c = f.cochons.find((x) => x.id === id)!;
      if (!c.parents) continue;
      expect(agir(f, { type: 'perou', cochonId: id }, T0).ok).toBe(false);
    }
  });

  it('propriété : quelles que soient les actions, un cochon d’Inde n’est jamais dans deux nids', () => {
    const arbAction = fc.oneof(
      fc.record({
        type: fc.constant('preparerNid' as const),
        miniDefiReussi: fc.constant(true),
        graine: fc.integer(),
        nid: fc.constantFrom<NidId>('nid', 'nid2'),
      }),
      fc.record({
        type: fc.constant('defaireNid' as const),
        nid: fc.constantFrom<NidId>('nid', 'nid2'),
      }),
      fc.record({ type: fc.constant('calin' as const), cochonId: fc.constantFrom('popcorn') }),
    );
    fc.assert(
      fc.property(
        fc.array(fc.tuple(arbAction, fc.integer({ min: 0, max: 3 * GESTATION })), {
          maxLength: 12,
        }),
        (pas) => {
          let f = deuxNids();
          let t = T0;
          for (const [action, dt] of pas) {
            t += dt;
            f = agir(f, action as Action, t).ferme;
            const parents = auLit(f);
            expect(new Set(parents).size).toBe(parents.length);
            for (const id of parents) expect(f.cochons.some((c) => c.id === id)).toBe(true);
            expect(FermeSchema.safeParse(f).success).toBe(true);
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('quatre nids (jardin, potager, verger)', () => {
  /** Les trois extensions achetées, huit adultes très contents. */
  function quatreNids(): Ferme {
    let f: Ferme = { ...creerFerme(T0), pieces: 10_000, xp: 1_000_000 };
    for (const [achat, cote] of [
      ['enclos', 'gauche'],
      ['potager', 'arriere'],
      ['verger', 'droite'],
    ] as const) {
      const r = agir({ ...f, pieces: 10_000 }, { type: 'acheter', achat, cote }, T0);
      expect(r.ok, achat).toBe(true);
      f = r.ferme;
    }
    return {
      ...f,
      proprete: 100,
      cochons: [
        ...f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
        ...(['male', 'femelle', 'male', 'femelle', 'male', 'femelle'] as const).map((s) => recu(s)),
      ],
    };
  }

  it('quatre duos font des bébés en même temps, chacun dans son nid', () => {
    let f = quatreNids();
    for (const id of NIDS) f = agir(f, preparer(id, NIDS.indexOf(id) + 1), T0).ferme;
    for (const id of NIDS) expect(nidDe(f, id).etat, id).toBe('occupe');
    const parents = auLit(f);
    expect(parents).toHaveLength(8);
    expect(new Set(parents).size).toBe(8);
    const g = avancerFerme(f, T0 + GESTATION + MIN);
    expect(evenementsEntre(f, g).filter((e) => e.type === 'naissance')).toHaveLength(4);
    expect(FermeSchema.safeParse(g).success).toBe(true);
  });

  it('propriété : avec quatre nids, un cochon d’Inde n’est jamais dans deux nids', () => {
    const arbAction = fc.oneof(
      fc.record({
        type: fc.constant('preparerNid' as const),
        miniDefiReussi: fc.constant(true),
        graine: fc.integer(),
        nid: fc.constantFrom<NidId>(...NIDS),
      }),
      fc.record({ type: fc.constant('defaireNid' as const), nid: fc.constantFrom<NidId>(...NIDS) }),
    );
    fc.assert(
      fc.property(
        fc.array(fc.tuple(arbAction, fc.integer({ min: 0, max: 2 * GESTATION })), {
          maxLength: 14,
        }),
        (pas) => {
          let f = quatreNids();
          let t = T0;
          for (const [action, dt] of pas) {
            t += dt;
            f = agir(f, action as Action, t).ferme;
            const parents = auLit(f);
            expect(new Set(parents).size).toBe(parents.length);
            for (const id of parents) expect(f.cochons.some((c) => c.id === id)).toBe(true);
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
        },
      ),
      { numRuns: 40 },
    );
  });
});

describe('relecture des nids', () => {
  it('nidsEnPlus abîmé ou absent : nid plat ; parents absents ou déjà au 1er nid : nid plat', () => {
    let f = deuxNids();
    f = agir(f, preparer('nid'), T0).ferme;
    const occupe = f.nid;
    if (occupe.etat !== 'occupe') throw new Error('nid pas occupé');
    const brut = JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
    for (const nid2 of [undefined, 42, { etat: 'bizarre' }, { ...occupe, parents: ['x', 'y'] }]) {
      const g = migrerFerme({ ...brut, nidsEnPlus: { nid2 } })!;
      expect(g, JSON.stringify(nid2)).not.toBeNull();
      expect(g.nidsEnPlus).toEqual({ nid2: { etat: 'vide' } });
    }
    // Le même duo dans les deux nids : le 2e est vidé (un cochon d'Inde n'est jamais à deux endroits).
    const double = migrerFerme({ ...brut, nidsEnPlus: { nid2: occupe } })!;
    expect(double.nid).toEqual(occupe);
    expect(double.nidsEnPlus).toEqual({ nid2: { etat: 'vide' } });
  });

  it('un nid2 sans jardin acheté est oublié', () => {
    const f = creerFerme(T0);
    const g = migrerFerme({
      ...f,
      nidsEnPlus: { nid2: { etat: 'prepare', bonusMiniDefi: true, graine: 1 } },
    })!;
    expect(g.nidsEnPlus).toEqual({});
  });

  it('protocole : `nid` facultatif dans preparerNid et defaireNid, deux nids qui partagent un parent refusés', () => {
    expect(
      ActionSchema.safeParse({ type: 'preparerNid', miniDefiReussi: true, graine: 1, nid: 'nid2' })
        .success,
    ).toBe(true);
    expect(ActionSchema.safeParse({ type: 'defaireNid' }).success).toBe(true);
    expect(ActionSchema.safeParse({ type: 'defaireNid', nid: 'nid9' }).success).toBe(false);
    let f = deuxNids();
    f = agir(f, preparer('nid'), T0).ferme;
    expect(FermeSchema.safeParse({ ...f, nidsEnPlus: { nid2: f.nid } }).success).toBe(false);
  });
});
