/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACHATS,
  GESTES_OBJETS,
  OBJETS_DEPLACABLES,
  REVENTE,
  TEXTES_RESERVE,
  type AchatId,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  confortFerme,
  creerFerme,
  deplacerObjet,
  dispositionValide,
  etatAchat,
  gestesObjet,
  migrerFerme,
  objetsPresents,
  prixRevente,
  rangerObjet,
  reserveDe,
  sortirDeReserve,
  texteDe,
  vendreObjet,
  type Ferme,
} from './index';
import { acheter, besoinsAuto } from './achats';

const HEURE = 60 * 60 * 1_000;
const T0 = 1_000 * HEURE;

/** Une ferme sans arrivée ni envie avant longtemps, riche et de haut niveau. */
function riche(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    pieces: 10_000,
    xp: 10_000,
    marche: {
      ...f.marche,
      prochaineArriveeLe: t + 1_000 * HEURE,
      prochaineEnvieLe: t + 1_000 * HEURE,
    },
  };
}

function achete(f: Ferme, ...ids: AchatId[]): Ferme {
  let g = f;
  for (const id of ids) {
    const r = acheter(g, id);
    expect(r.ok, id).toBe(true);
    g = r.ferme;
  }
  return g;
}

const prixAchat = (id: AchatId) => ACHATS.find((a) => a.id === id)!.prix;
const REVENDABLES = OBJETS_DEPLACABLES.filter((o) => GESTES_OBJETS[o.id] === 'revendable').map(
  (o) => o.id,
);
const RANGEABLES = OBJETS_DEPLACABLES.filter((o) => GESTES_OBJETS[o.id] !== 'bouger').map(
  (o) => o.id,
);

describe('prixRevente', () => {
  it('rend la part REVENTE.part du prix, arrondie, pour un objet revendable', () => {
    for (const id of REVENDABLES) {
      expect(prixRevente(creerFerme(0), id), id).toBe(
        Math.round(prixAchat(id as AchatId) * REVENTE.part),
      );
    }
    expect(prixRevente(creerFerme(0), 'tunnel')).toBe(30);
  });
  it('null pour un objet qui ne se vend pas', () => {
    expect(prixRevente(creerFerme(0), 'fleur1')).toBeNull();
    expect(prixRevente(creerFerme(0), 'cabane')).toBeNull();
    expect(prixRevente(creerFerme(0), 'nid')).toBeNull();
  });
});

describe('vendreObjet', () => {
  it('retire l’objet, rend les pièces, et on peut le racheter', () => {
    const f = achete(riche(), 'tunnel');
    expect(objetsPresents(f)).toContain('tunnel');
    const r = vendreObjet(f, 'tunnel');
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces + 30);
    expect(r.ferme.achats).not.toContain('tunnel');
    expect(objetsPresents(r.ferme)).not.toContain('tunnel');
    expect(r.message).toEqual({ groupe: 'reserve', cle: 'messages.vendu', valeurs: { n: 30 } });
    expect(texteDe(r.message)).toBe('Vendu ! +30');
    expect(etatAchat(r.ferme, 'tunnel').etat).toBe('disponible');
    expect(acheter(r.ferme, 'tunnel').ok).toBe(true);
  });

  it('le confort part avec l’objet vendu', () => {
    const f = achete(riche(), 'solDoux');
    expect(confortFerme(f)).toBeGreaterThan(0);
    const r = vendreObjet(f, 'solDoux');
    expect(confortFerme(r.ferme)).toBe(0);
    expect(besoinsAuto(r.ferme).some((b) => b.besoin === 'bonheur')).toBe(false);
  });

  it('la mangeoire vendue : le repas auto s’arrête, le foin et la gamelle reviennent', () => {
    const f = achete(riche(), 'mangeoire');
    expect(objetsPresents(f)).not.toContain('foin');
    const r = vendreObjet(f, 'mangeoire');
    expect(r.ok).toBe(true);
    expect(besoinsAuto(r.ferme).some((b) => b.besoin === 'satiete')).toBe(false);
    expect(objetsPresents(r.ferme)).toEqual(expect.arrayContaining(['foin', 'gamelle']));
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('ce qui revient prend une place libre proche, sans bouger les objets posés par le joueur', () => {
    let f = achete(riche(), 'mangeoire', 'jouets');
    // La mangeoire part ailleurs, les jouets prennent la case de départ du foin.
    const ailleurs = [
      { i: 1, j: 6 },
      { i: 0, j: 6 },
      { i: 4, j: 6 },
    ].find((c) => deplacerObjet(f, 'mangeoire', c, 0).ok)!;
    f = deplacerObjet(f, 'mangeoire', ailleurs, 0).ferme;
    const foin = f.disposition.foin;
    const r0 = deplacerObjet(f, 'jouets', { i: foin.i, j: foin.j }, 0);
    expect(r0.ok).toBe(true);
    f = r0.ferme;
    const r = vendreObjet(f, 'mangeoire');
    expect(r.ok).toBe(true);
    expect(r.ferme.disposition.jouets).toEqual(f.disposition.jouets);
    expect(r.ferme.disposition.cabane).toEqual(f.disposition.cabane);
    expect(r.ferme.disposition.foin).not.toEqual(foin);
    expect(objetsPresents(r.ferme)).toContain('foin');
    expect(dispositionValide(r.ferme)).toBe(true);
  });

  it('l’abreuvoir vendu : le biberon revient', () => {
    const r = vendreObjet(achete(riche(), 'abreuvoir'), 'abreuvoir');
    expect(r.ok).toBe(true);
    expect(objetsPresents(r.ferme)).toContain('biberon');
    expect(besoinsAuto(r.ferme).some((b) => b.besoin === 'hydratation')).toBe(false);
  });

  it('se vend aussi depuis la réserve', () => {
    const f = rangerObjet(achete(riche(), 'jouets'), 'jouets').ferme;
    const r = vendreObjet(f, 'jouets');
    expect(r.ok).toBe(true);
    expect(reserveDe(r.ferme)).not.toContain('jouets');
    expect(r.ferme.pieces).toBe(f.pieces + 25);
  });

  it('refuse un objet gratuit ou qui ne fait que bouger', () => {
    const f = riche();
    for (const id of ['fleur1', 'cabane', 'nid', 'piquou', 'gamelle'] as ObjetId[]) {
      const r = vendreObjet(f, id);
      expect(r.ok, id).toBe(false);
      expect(r.ferme).toBe(f);
      expect(r.message.cle).toBe('refus.pasVendable');
    }
  });

  it('refuse un objet pas acheté', () => {
    const f = riche();
    const r = vendreObjet(f, 'tunnel');
    expect(r.ok).toBe(false);
    expect(r.message.cle).toBe('refus.absent');
    expect(texteDe(r.message)).toBe(TEXTES_RESERVE.refus.absent);
  });
});

describe('rangerObjet et sortirDeReserve', () => {
  it('range un objet acheté : plus dans la ferme, toujours acheté, pas de rachat', () => {
    const f = achete(riche(), 'cachetteMaison');
    const r = rangerObjet(f, 'cachetteMaison');
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(f.pieces);
    expect(reserveDe(r.ferme)).toEqual(['cachetteMaison']);
    expect(objetsPresents(r.ferme)).not.toContain('cachetteMaison');
    expect(r.ferme.achats).toContain('cachetteMaison');
    expect(etatAchat(r.ferme, 'cachetteMaison').etat).toBe('achete');
    expect(acheter(r.ferme, 'cachetteMaison').ok).toBe(false);
    expect(texteDe(r.message)).toBe('Rangé dans la réserve.');
  });

  it('pas d’effet tant qu’il est rangé (confort, mangeoire)', () => {
    const f = achete(riche(), 'aireJeu', 'mangeoire');
    let g = rangerObjet(f, 'aireJeu').ferme;
    expect(confortFerme(g)).toBe(0);
    g = rangerObjet(g, 'mangeoire').ferme;
    expect(besoinsAuto(g)).toEqual([]);
    expect(objetsPresents(g)).toEqual(expect.arrayContaining(['foin', 'gamelle']));
  });

  it('range une petite plante gratuite', () => {
    const r = rangerObjet(riche(), 'fleur1');
    expect(r.ok).toBe(true);
    expect(objetsPresents(r.ferme)).not.toContain('fleur1');
  });

  it('refuse ce qui ne se range pas, et ce qui n’est pas là', () => {
    const f = riche();
    for (const id of ['cabane', 'nid', 'piquou', 'boite', 'pot1', 'gardeManger'] as ObjetId[]) {
      const r = rangerObjet(f, id);
      expect(r.ok, id).toBe(false);
      expect(r.message.cle, id).toBe('refus.pasRangeable');
    }
    expect(rangerObjet(f, 'tunnel').message.cle).toBe('refus.absent');
    const g = rangerObjet(f, 'fleur2').ferme;
    expect(rangerObjet(g, 'fleur2').message.cle).toBe('refus.absent');
  });

  it('sort un objet sur une pose valide, gratuitement ; ce qu’il remplace repart', () => {
    const f = achete(riche(), 'mangeoire');
    const pose = f.disposition.mangeoire;
    const g = rangerObjet(f, 'mangeoire').ferme;
    const r = sortirDeReserve(g, 'mangeoire', { i: pose.i, j: pose.j }, pose.rotation);
    // Le foin et la gamelle sont revenus sur ces cases : ils repartent avec le retour de la mangeoire.
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(g.pieces);
    expect(reserveDe(r.ferme)).toEqual([]);
    expect(objetsPresents(r.ferme)).toContain('mangeoire');
    expect(objetsPresents(r.ferme)).not.toContain('foin');
    expect(besoinsAuto(r.ferme).some((b) => b.besoin === 'satiete')).toBe(true);
    expect(dispositionValide(r.ferme)).toBe(true);
    expect(texteDe(r.message)).toBe(TEXTES_RESERVE.messages.sorti);
  });

  it('refuse une pose prise, et un objet pas en réserve', () => {
    const f = rangerObjet(achete(riche(), 'tunnel'), 'tunnel').ferme;
    const cabane = f.disposition.cabane;
    const r = sortirDeReserve(f, 'tunnel', { i: cabane.i, j: cabane.j }, 0);
    expect(r.ok).toBe(false);
    expect(r.ferme).toBe(f);
    expect(r.message.groupe).toBe('placement');
    const s = sortirDeReserve(f, 'jouets', { i: 0, j: 0 }, 0);
    expect(s.message.cle).toBe('refus.pasEnReserve');
  });
});

describe('gestesObjet', () => {
  it('dit ce que l’appui long propose', () => {
    const f = achete(riche(), 'tunnel');
    expect(gestesObjet(f, 'tunnel')).toEqual({
      bouger: true,
      vendre: 30,
      ranger: true,
      sortir: false,
    });
    expect(gestesObjet(f, 'fleur1')).toEqual({
      bouger: true,
      vendre: null,
      ranger: true,
      sortir: false,
    });
    expect(gestesObjet(f, 'cabane')).toEqual({
      bouger: true,
      vendre: null,
      ranger: false,
      sortir: false,
    });
    const g = rangerObjet(f, 'tunnel').ferme;
    expect(gestesObjet(g, 'tunnel')).toEqual({
      bouger: false,
      vendre: 30,
      ranger: false,
      sortir: true,
    });
    expect(gestesObjet(f, 'jouets')).toEqual({
      bouger: false,
      vendre: null,
      ranger: false,
      sortir: false,
    });
  });
});

describe('agir et protocole', () => {
  it('les actions vendreObjet, rangerObjet, sortirDeReserve passent par agir', () => {
    let f = achete(riche(), 'tunnel');
    const pose = f.disposition.tunnel;
    let r = agir(f, { type: 'rangerObjet', objet: 'tunnel' }, T0);
    expect(r.ok).toBe(true);
    f = r.ferme;
    expect(reserveDe(f)).toEqual(['tunnel']);
    expect(FermeSchema.safeParse(f).success).toBe(true);
    r = agir(
      f,
      { type: 'sortirDeReserve', objet: 'tunnel', vers: { i: pose.i, j: pose.j }, rotation: 0 },
      T0,
    );
    expect(r.ok).toBe(true);
    r = agir(r.ferme, { type: 'vendreObjet', objet: 'tunnel' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.achats).not.toContain('tunnel');
  });

  it('le schéma des actions les accepte', () => {
    for (const a of [
      { type: 'vendreObjet', objet: 'tunnel' },
      { type: 'rangerObjet', objet: 'fleur1' },
      { type: 'sortirDeReserve', objet: 'fleur1', vers: { i: 1, j: 2 }, rotation: 1 },
    ]) {
      expect(ActionSchema.safeParse(a).success, a.type).toBe(true);
    }
  });
});

describe('migration de la réserve', () => {
  it('une ferme sans réserve se relit avec une réserve vide', () => {
    const f = achete(riche(), 'tunnel');
    const sans: Record<string, unknown> = JSON.parse(JSON.stringify(f));
    delete sans.reserve;
    const m = migrerFerme(sans)!;
    expect(reserveDe(m)).toEqual([]);
    expect(objetsPresents(m)).toContain('tunnel');
  });

  it('garde la réserve valide après un aller-retour JSON', () => {
    const f = rangerObjet(rangerObjet(achete(riche(), 'tunnel'), 'tunnel').ferme, 'fleur3').ferme;
    const m = migrerFerme(JSON.parse(JSON.stringify(f)))!;
    expect(reserveDe(m)).toEqual(['tunnel', 'fleur3']);
    expect(objetsPresents(m)).not.toContain('tunnel');
    expect(FermeSchema.safeParse(m).success).toBe(true);
  });

  it('oublie dans la réserve les doublons, inconnus, objets fixes et achats pas faits', () => {
    const f = riche();
    const brute = JSON.parse(
      JSON.stringify({
        ...f,
        reserve: ['fleur1', 'fleur1', 'cabane', 'nid', 'inconnu', 'tunnel', 42],
      }),
    );
    const m = migrerFerme(brute)!;
    expect(reserveDe(m)).toEqual(['fleur1']);
  });

  it('le schéma refuse une réserve avec un doublon', () => {
    const f = riche();
    expect(FermeSchema.safeParse({ ...f, reserve: ['fleur1', 'fleur1'] }).success).toBe(false);
    expect(FermeSchema.safeParse({ ...f, reserve: ['fleur1'] }).success).toBe(true);
  });
});

describe('invariants (propriétés)', () => {
  const ACTIONS_OBJETS = [...new Set([...RANGEABLES, 'cabane', 'nid', 'foin'] as ObjetId[])];
  const geste = fc.oneof(
    fc.record({ type: fc.constant('vendre' as const), objet: fc.constantFrom(...ACTIONS_OBJETS) }),
    fc.record({ type: fc.constant('ranger' as const), objet: fc.constantFrom(...ACTIONS_OBJETS) }),
    fc.record({
      type: fc.constant('sortir' as const),
      objet: fc.constantFrom(...ACTIONS_OBJETS),
      i: fc.integer({ min: 0, max: 7 }),
      j: fc.integer({ min: 0, max: 7 }),
      rotation: fc.constantFrom<Rotation>(0, 1, 2, 3),
    }),
    fc.record({
      type: fc.constant('acheter' as const),
      objet: fc.constantFrom(...(REVENDABLES as AchatId[])),
    }),
  );

  it('pièces jamais négatives, objet jamais à la fois posé et rangé, réserve sans doublon, disposition valide', () => {
    fc.assert(
      fc.property(fc.array(geste, { maxLength: 25 }), fc.nat({ max: 400 }), (gestes, pieces) => {
        let f: Ferme = { ...riche(), pieces };
        for (const g of gestes) {
          const avant = f;
          const r =
            g.type === 'vendre'
              ? vendreObjet(f, g.objet)
              : g.type === 'ranger'
                ? rangerObjet(f, g.objet)
                : g.type === 'sortir'
                  ? sortirDeReserve(f, g.objet, { i: g.i, j: g.j }, g.rotation)
                  : acheter(f, g.objet);
          if (!r.ok) expect(r.ferme).toBe(avant);
          f = r.ferme;
          expect(f.pieces).toBeGreaterThanOrEqual(0);
          const reserve = reserveDe(f);
          expect(new Set(reserve).size).toBe(reserve.length);
          const presents = objetsPresents(f);
          for (const id of reserve) {
            expect(presents).not.toContain(id);
            expect(GESTES_OBJETS[id]).not.toBe('bouger');
            const o = OBJETS_DEPLACABLES.find((x) => x.id === id)!;
            if (o.achat) expect(f.achats).toContain(o.achat);
          }
          expect(dispositionValide(f)).toBe(true);
          expect(FermeSchema.safeParse(f).success).toBe(true);
        }
      }),
      { numRuns: 60 },
    );
  });
});

describe('quêtes du jour et mangeoire rangée', () => {
  it('une mangeoire rangée ne retire plus les quêtes « nourrir à la main »', async () => {
    const { tirerQuetesDuJour } = await import('./quetesDuJour');
    const { QUETES_DU_JOUR } = await import('@foliii/content');
    const manuelles = new Set(
      QUETES_DU_JOUR.filter((q) => q.condition !== 'toujours').map((q) => q.id),
    );
    if (manuelles.size === 0) return;
    const base = achete(riche(), 'mangeoire');
    const rangee = { ...base, reserve: ['mangeoire' as const] };
    const jours = Array.from(
      { length: 40 },
      (_, k) => `2027-01-${String((k % 28) + 1).padStart(2, '0')}`,
    );
    const vues = (f: typeof base) =>
      jours
        .flatMap((j) => tirerQuetesDuJour(f, j).quetes.map((q) => q.id))
        .some((id) => manuelles.has(id));
    expect(vues(base)).toBe(false);
    expect(vues(rangee)).toBe(true);
  });
});
