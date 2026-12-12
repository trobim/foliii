/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  NOMS_BEBES,
  RECETTES,
  REGLES_NOM,
  REPRODUCTION,
  SOINS,
  TEXTES,
  TYPES,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { FermeSchema } from '../../protocol/src/index';
import {
  agir,
  completionCarnet,
  creerFerme,
  coupleDuNid,
  migrerFerme,
  nomAuHasard,
  pagesCarnet,
  recettesCarnet,
  texteDe,
  validerNom,
  type Cochon,
  type Ferme,
} from './index';

const MIN = 60_000;
const T0 = 1_000 * 3_600_000;

function bebe(p: Partial<Cochon> = {}): Cochon {
  return {
    id: 'bebe-1',
    nom: 'Biscotte',
    satiete: 100,
    hydratation: 100,
    bonheur: 100,
    dernierCalinLe: 0,
    type: 'couronne',
    sexe: 'femelle',
    neLe: T0,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}
const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({
  ...f,
  cochons: [...f.cochons, ...cs],
  prochainId: f.prochainId + cs.length,
});

describe('carnet', () => {
  it('au départ : Popcorn et Chocolat, 11 %', () => {
    const f = creerFerme(T0);
    expect(completionCarnet(f)).toBe(Math.floor((2 / TYPES.length) * 100));
    expect(completionCarnet(f)).toBe(11);
    const pages = pagesCarnet(f);
    expect(pages.map((p) => p.type.id)).toEqual(TYPES.map((t) => t.id));
    expect(pages.filter((p) => p.obtenu).map((p) => [p.type.id, p.compte])).toEqual([
      ['popcorn', 1],
      ['chocolat', 1],
    ]);
    expect(pages.find((p) => p.type.id === 'mimou')).toMatchObject({ obtenu: false, compte: 0 });
  });

  it('recettes : toutes listées, découvertes ou non', () => {
    const f = creerFerme(T0);
    expect(recettesCarnet(f).map((r) => [r.cle, r.decouverte])).toEqual(
      RECETTES.map((r) => [`${r.parents[0]}+${r.parents[1]}`, false]),
    );
    const g = { ...f, carnet: { ...f.carnet, recettes: ['americain+abyssin'] } };
    expect(recettesCarnet(g)[0]).toMatchObject({ decouverte: true, recette: RECETTES[0] });
  });

  it('la complétion reste entre 0 et 100', () => {
    const tout = Object.fromEntries(TYPES.map((t) => [t.id, 3]));
    const f = creerFerme(T0);
    expect(completionCarnet({ ...f, carnet: { ...f.carnet, types: tout } })).toBe(100);
    expect(completionCarnet({ ...f, carnet: { ...f.carnet, types: {} } })).toBe(0);
  });
});

describe('noms', () => {
  it('valide 2 à 12 lettres, accents compris', () => {
    for (const nom of ['Bo', 'Éloïse', 'Abcdefghijkl', 'Biscotte', '  Pompon  ']) {
      expect(validerNom(nom)).toBe('ok');
    }
    for (const nom of ['', 'A', 'Abcdefghijklm', 'Bob1', 'Jean Pierre', 'Zig-zag', '🐹🐹']) {
      expect(validerNom(nom)).toBe('nomInvalide');
    }
    for (const nom of [...REGLES_NOM.reserves, 'popcorn', 'PIQUOU']) {
      expect(validerNom(nom)).toBe('nomReserve');
    }
  });

  it('nommer un bébé : nom gardé, marqué comme donné, Piquou approuve', () => {
    const f = avec(creerFerme(T0), bebe());
    const r = agir(f, { type: 'nommer', cochonId: 'bebe-1', nom: ' Pistache ' }, T0);
    expect(r.ok).toBe(true);
    const b = r.ferme.cochons.find((c) => c.id === 'bebe-1')!;
    expect(b.nom).toBe('Pistache');
    expect(b.nomDonne).toBe(true);
    expect(texteDe(r.message)).toBe('Bienvenue Pistache ! Joli nom, Piquou approuve 🌵');
  });

  it('refus gentils : nom invalide, nom réservé, héros', () => {
    const f = avec(creerFerme(T0), bebe());
    const invalide = agir(f, { type: 'nommer', cochonId: 'bebe-1', nom: 'X1' }, T0);
    expect(invalide.ok).toBe(false);
    expect(invalide.message).toMatchObject({ groupe: 'reproduction', cle: 'nomInvalide' });
    const reserve = agir(f, { type: 'nommer', cochonId: 'bebe-1', nom: 'Mimou' }, T0);
    expect(reserve.message).toMatchObject({ groupe: 'reproduction', cle: 'nomReserve' });
    const heros = agir(f, { type: 'nommer', cochonId: 'popcorn', nom: 'Bidule' }, T0);
    expect(heros.ok).toBe(false);
    expect(heros.ferme.cochons[0]!.nom).toBe('Popcorn');
  });

  it('nomAuHasard : un nom de NOMS_BEBES, pas encore pris, toujours le même pour la même graine', () => {
    fc.assert(
      fc.property(fc.integer(), (g) => {
        const f = avec(creerFerme(T0), bebe({ nom: NOMS_BEBES[0]! }));
        const nom = nomAuHasard(g, f);
        expect(NOMS_BEBES).toContain(nom);
        expect(nom).not.toBe(NOMS_BEBES[0]);
        expect(nomAuHasard(g, f)).toBe(nom);
        expect(validerNom(nom)).toBe('ok');
      }),
    );
  });

  it('nomAuHasard : si tous les noms sont pris, en propose quand même un', () => {
    const f = creerFerme(T0);
    const pleins = {
      ...f,
      cochons: NOMS_BEBES.map((nom, i) => bebe({ id: `b${i}`, nom })),
    };
    expect(NOMS_BEBES).toContain(nomAuHasard(3, pleins));
  });
});

describe('agir : perou', () => {
  it('un bébé part en vacances au Pérou : il quitte la ferme, le carnet le garde', () => {
    const f = avec(creerFerme(T0), bebe());
    const r = agir(f, { type: 'perou', cochonId: 'bebe-1' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.cochons.map((c) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(r.ferme.carnet).toEqual(f.carnet);
    expect(texteDe(r.message)).toContain('Biscotte');
  });

  it('libère une place dans une cabane pleine', () => {
    const f = creerFerme(T0);
    const heureux = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    const autres = Array.from({ length: REPRODUCTION.capaciteCabane - 2 }, (_, i) =>
      bebe({ id: `b${i}` }),
    );
    const plein = avec(heureux, ...autres);
    expect(coupleDuNid(plein, T0)).toEqual({ ok: false, raison: 'attenteCabanePleine' });
    const r = agir(plein, { type: 'perou', cochonId: 'b0' }, T0);
    expect(coupleDuNid(r.ferme, T0).ok).toBe(true);
  });

  it('jamais pour Popcorn ni Chocolat, ni pour un parent au nid', () => {
    const f = creerFerme(T0);
    for (const id of ['popcorn', 'chocolat']) {
      const r = agir(f, { type: 'perou', cochonId: id }, T0);
      expect(r.ok).toBe(false);
      expect(r.ferme.cochons).toHaveLength(2);
    }
    const m = bebe({ id: 'm', sexe: 'male', neLe: T0 - 100 * MIN, parents: ['p1', 'p2'] });
    const fe = bebe({ id: 'fe', sexe: 'femelle', neLe: T0 - 100 * MIN });
    // Popcorn et Chocolat se reposent : le duo du nid sera m et fe (sans lien de famille).
    const g = avec(
      { ...f, cochons: f.cochons.map((c) => ({ ...c, pauseJusquA: T0 + MIN })) },
      m,
      fe,
    );
    const auNid = agir(g, { type: 'preparerNid', miniDefiReussi: false, graine: 1 }, T0);
    expect(auNid.ferme.nid).toMatchObject({ etat: 'occupe', parents: ['m', 'fe'] });
    const r = agir(auNid.ferme, { type: 'perou', cochonId: 'fe' }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.cochons.map((c) => c.id)).toContain('fe');
  });
});

describe('migrerFerme', () => {
  const v1 = {
    version: 1,
    creeLe: T0,
    majLe: T0 + 5 * MIN,
    proprete: 63.5,
    champignons: 2,
    champignonsMajLe: T0,
    visites: 4,
    cochons: [
      { id: 'mimou', nom: 'Mimou', satiete: 70, hydratation: 60, bonheur: 50, dernierCalinLe: T0 },
      { id: 'poupi', nom: 'Poupi', satiete: 45, hydratation: 90, bonheur: 80, dernierCalinLe: 0 },
    ],
  };

  it('v1 → v3 : Mimou devient Popcorn, Poupi devient Chocolat, besoins gardés', () => {
    const f = migrerFerme(v1)!;
    expect(f).not.toBeNull();
    expect(f.version).toBe(4);
    expect([f.creeLe, f.majLe, f.proprete, f.champignons, f.champignonsMajLe, f.visites]).toEqual([
      T0,
      T0 + 5 * MIN,
      63.5,
      2,
      T0,
      4,
    ]);
    expect(f.cochons).toEqual([
      {
        id: 'popcorn',
        nom: 'Popcorn',
        satiete: 70,
        hydratation: 60,
        bonheur: 50,
        dernierCalinLe: T0,
        type: 'popcorn',
        sexe: 'male',
        neLe: T0,
      },
      {
        id: 'chocolat',
        nom: 'Chocolat',
        satiete: 45,
        hydratation: 90,
        bonheur: 80,
        dernierCalinLe: 0,
        type: 'chocolat',
        sexe: 'femelle',
        neLe: T0,
      },
    ]);
    expect(f.carnet).toEqual({ types: { popcorn: 1, chocolat: 1 }, recettes: [] });
    expect(f.nid).toEqual({ etat: 'vide' });
    expect(f.prochainId).toBe(1);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('un héros absent d’une v1 est rendu avec des besoins de départ', () => {
    const f = migrerFerme({ ...v1, cochons: [v1.cochons[0]] })!;
    expect(f.cochons.map((c) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(f.cochons[1]!.satiete).toBe(SOINS.depart);
  });

  it('v3 passe telle quelle', () => {
    const f = creerFerme(T0);
    expect(migrerFerme(f)).toEqual(f);
    const g = agir(
      {
        ...f,
        cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
      },
      { type: 'preparerNid', miniDefiReussi: true, graine: 4 },
      T0,
    ).ferme;
    const relue = migrerFerme(JSON.parse(JSON.stringify(g)));
    expect(relue).toEqual(g);
  });

  it('garde la partie si un type a disparu du contenu', () => {
    const f = creerFerme(T0);
    const ancienne = JSON.parse(JSON.stringify(f)) as Record<string, unknown> & {
      cochons: Record<string, unknown>[];
      carnet: { types: Record<string, number> };
    };
    ancienne.cochons.push({
      ...ancienne.cochons[0],
      id: 'bebe-1',
      type: 'type-retire',
      parents: ['popcorn', 'chocolat'],
    });
    ancienne.carnet.types['type-retire'] = 2;
    const relue = migrerFerme(ancienne)!;
    expect(relue).not.toBeNull();
    expect(relue.cochons.find((c) => c.id === 'bebe-1')!.type).toBe(REPRODUCTION.typeRepli);
    expect(Object.keys(relue.carnet.types)).not.toContain('type-retire');
    expect(relue.carnet.types.popcorn).toBe(f.carnet.types.popcorn);
  });

  it('refuse une sauvegarde abîmée', () => {
    const f = creerFerme(T0);
    const abimees: unknown[] = [
      null,
      undefined,
      'ferme',
      42,
      {},
      { ...v1, version: 4 },
      { ...v1, proprete: 101 },
      { ...v1, majLe: Number.NaN },
      { ...v1, cochons: 'aucun' },
      { ...v1, cochons: [{ ...v1.cochons[0], satiete: -1 }] },
      { ...v1, cochons: [v1.cochons[0], v1.cochons[0]] },
      { ...f, cochons: [...f.cochons, f.cochons[0]] },
      { ...f, cochons: [{ ...f.cochons[0], type: 42 }, f.cochons[1]] },
      { ...f, cochons: [{ ...f.cochons[0], sexe: 'autre' }, f.cochons[1]] },
      { ...f, cochons: [f.cochons[1]] },
      { ...f, carnet: null },
      { ...f, carnet: { types: { popcorn: -1 }, recettes: [] } },
      { ...f, carnet: { types: {}, recettes: 'x' } },
      { ...f, prochainId: 0 },
      {
        ...f,
        nid: {
          etat: 'occupe',
          parents: ['popcorn', 'fantome'],
          debut: 0,
          finPrevue: 1,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 1,
        },
      },
      {
        ...f,
        nid: {
          etat: 'occupe',
          parents: ['popcorn'],
          debut: 0,
          finPrevue: 1,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 1,
        },
      },
    ];
    for (const a of abimees) expect(migrerFerme(a)).toBeNull();
  });

  it('toute v1 valide devient une v3 acceptée par FermeSchema', () => {
    const valeur = fc.double({ min: 0, max: 100, noNaN: true });
    const instant = fc.integer({ min: 0, max: 1e13 });
    const cochon = (id: string, nom: string) =>
      fc.record({
        id: fc.constant(id),
        nom: fc.constant(nom),
        satiete: valeur,
        hydratation: valeur,
        bonheur: valeur,
        dernierCalinLe: instant,
      });
    fc.assert(
      fc.property(
        fc.record({
          version: fc.constant(1),
          creeLe: instant,
          majLe: instant,
          proprete: valeur,
          champignons: fc.integer({ min: 0, max: 3 }),
          champignonsMajLe: instant,
          visites: fc.integer({ min: 1, max: 1000 }),
          cochons: fc.tuple(cochon('mimou', 'Mimou'), cochon('poupi', 'Poupi')),
        }),
        (ancienne) => {
          const f = migrerFerme(ancienne);
          expect(f).not.toBeNull();
          FermeSchema.parse(f);
          expect(f!.cochons[0]!.satiete).toBe(ancienne.cochons[0].satiete);
          expect(f!.cochons[1]!.bonheur).toBe(ancienne.cochons[1].bonheur);
        },
      ),
    );
  });
});

it('les textes utilisés existent', () => {
  expect(TEXTES.reproduction.nomDonne).toContain('{nom}');
});
