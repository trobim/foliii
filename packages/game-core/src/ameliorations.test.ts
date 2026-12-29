import { describe, expect, it } from 'vitest';
import { ACHATS, GESTES_OBJETS, REPRODUCTION, REVENTE, type AchatId } from '@foliii/content';
import { FermeSchema } from '../../protocol/src/index';
import {
  agir,
  allureObjet,
  avancerFerme,
  creerFerme,
  dureePousse,
  estAdulte,
  etatPot,
  migrerFerme,
  offrirCadeau,
  prixRevente,
  prochaineAmelioration,
  tailleCochon,
  type Action,
  type Ferme,
} from './index';

const MIN = 60_000;
const T0 = 3_600_000_000;
const EAU: AchatId[] = ['abreuvoir', 'abreuvoir3', 'abreuvoir4', 'abreuvoir5'];
const FOIN: AchatId[] = ['mangeoire', 'mangeoire3', 'mangeoire4', 'mangeoire5'];
const prix = (id: AchatId) => ACHATS.find((a) => a.id === id)!.prix;

function ok(f: Ferme, action: Action, t = f.majLe): Ferme {
  const r = agir(f, action, t);
  expect(r.ok, JSON.stringify(r.message)).toBe(true);
  return r.ferme;
}
/** Une ferme riche et de haut niveau, avec ces achats faits dans l'ordre. */
const avec = (...achats: AchatId[]): Ferme =>
  achats.reduce((f, achat) => ok(f, { type: 'acheter', achat }), {
    ...creerFerme(T0),
    pieces: 20_000,
    xp: 20_000,
  } as Ferme);
/** Relue après un aller-retour en JSON, comme depuis le serveur. */
const relue = (f: Ferme) => migrerFerme(JSON.parse(JSON.stringify(f)));

describe('allures', () => {
  it('de 1 à 5, une amélioration après l’autre', () => {
    let f = avec();
    for (const [objet, suite] of [
      ['abreuvoir', EAU],
      ['mangeoire', FOIN],
    ] as const) {
      expect(allureObjet(f, objet)).toBe(1);
      expect(agir(f, { type: 'acheter', achat: suite[2]! }, T0).ok).toBe(false);
      suite.forEach((achat, i) => {
        f = ok(f, { type: 'acheter', achat });
        expect(allureObjet(f, objet)).toBe(i + 2);
      });
      expect(prochaineAmelioration(f, objet)).toBeNull();
    }
    expect(FermeSchema.parse(f)).toEqual(f);
    expect(relue(f)).toEqual(f);
  });

  it('vendre rend la même part de tout ce qui a été payé, et repart de zéro', () => {
    expect(GESTES_OBJETS.abreuvoir).toBe('revendable');
    const f = avec(...EAU.slice(0, 3));
    const paye = EAU.slice(0, 3).reduce((n, id) => n + prix(id), 0);
    expect(prixRevente(f, 'abreuvoir')).toBe(Math.round(paye * REVENTE.part));
    const g = ok(f, { type: 'vendreObjet', objet: 'abreuvoir' });
    expect(g.pieces - f.pieces).toBe(Math.round(paye * REVENTE.part));
    expect(allureObjet(g, 'abreuvoir')).toBe(1);
    expect(g.achats.filter((a) => a.startsWith('abreuvoir'))).toEqual([]);
  });
});

describe('abreuvoir : des légumes plus rapides', () => {
  it('10, 20 puis 30 % de temps en moins ; rien une fois rangé', () => {
    const normal = dureePousse(avec(), 'carotte');
    expect(dureePousse(avec('abreuvoir'), 'carotte')).toBe(normal);
    [0.9, 0.8, 0.7].forEach((part, i) => {
      expect(dureePousse(avec(...EAU.slice(0, i + 2)), 'carotte')).toBeCloseTo(normal * part);
    });
    const range = ok(avec(...EAU), { type: 'rangerObjet', objet: 'abreuvoir' });
    expect(dureePousse(range, 'carotte')).toBe(normal);
  });

  it('fixé à la plantation : vendre l’abreuvoir ne fait rien reculer', () => {
    const f = ok(avec(...EAU), { type: 'planterPot', pot: 'pot1', legume: 'carotte' });
    const pret = T0 + dureePousse(f, 'carotte');
    expect(relue(f)).toEqual(f);
    const g = ok(f, { type: 'vendreObjet', objet: 'abreuvoir' });
    expect(etatPot(g, 'pot1', pret - 1)).toMatchObject({ pretLe: pret });
    expect(etatPot(g, 'pot1', pret - MIN)).not.toMatchObject({ etape: 'pret' });
    expect(etatPot(g, 'pot1', pret)).toMatchObject({ etape: 'pret', progression: 1 });
    ok(g, { type: 'recolterPot', pot: 'pot1' }, pret);
  });

  it('une heure abîmée dans la sauvegarde revient à la durée habituelle', () => {
    const f = ok(avec(...EAU), { type: 'planterPot', pot: 'pot1', legume: 'carotte' });
    for (const pretLe of [T0 - 1, T0 + 1e9, 'x']) {
      const abimee = { ...f, pots: { ...f.pots, pot1: { ...f.pots.pot1, pretLe } } };
      const lu = migrerFerme(JSON.parse(JSON.stringify(abimee))) as Ferme;
      expect(lu.pots.pot1).toEqual({ legume: 'carotte', planteLe: T0 });
    }
  });
});

describe('mangeoire : des bébés grands plus vite', () => {
  function bebe(f: Ferme) {
    const n = ok(f, { type: 'preparerNid', miniDefiReussi: true, graine: 1 });
    const g = avancerFerme(n, n.majLe + REPRODUCTION.gestationMinutes * MIN);
    return { ferme: g, bebe: g.cochons.find((c) => c.parents)! };
  }

  it('15, 12 puis 10 minutes au lieu de 20', () => {
    const normal = bebe(avec('mangeoire')).bebe;
    expect(normal.adulteLe).toBeUndefined();
    expect(estAdulte(normal, normal.neLe + REPRODUCTION.adulteMinutes * MIN)).toBe(true);
    [15, 12, 10].forEach((minutes, i) => {
      const { ferme, bebe: b } = bebe(avec(...FOIN.slice(0, i + 2)));
      expect(estAdulte(b, b.neLe + minutes * MIN - 1)).toBe(false);
      expect(estAdulte(b, b.neLe + minutes * MIN)).toBe(true);
      const { tailleBebe } = REPRODUCTION;
      expect(tailleCochon(b, b.neLe + (minutes * MIN) / 2)).toBeCloseTo((1 + tailleBebe) / 2);
      expect(FermeSchema.parse(ferme)).toEqual(ferme);
      expect(relue(ferme)).toEqual(ferme);
    });
  });

  it('une heure de grandir abîmée est oubliée : il grandit à l’âge habituel', () => {
    const { ferme, bebe: b } = bebe(avec('mangeoire', 'mangeoire3'));
    const abimee = {
      ...ferme,
      cochons: ferme.cochons.map((c) => (c.id === b.id ? { ...c, adulteLe: c.neLe + 1e12 } : c)),
    };
    expect(relue(abimee)!.cochons.find((c) => c.id === b.id)!.adulteLe).toBeUndefined();
  });

  it('offert à moitié grand, il arrive à moitié grand', () => {
    const { ferme, bebe: b } = bebe(avec(...FOIN));
    const r = offrirCadeau(ferme, { type: 'cochon', cochonId: b.id }, b.neLe + 5 * MIN);
    if (!('cadeau' in r) || r.cadeau.type !== 'cochon') throw new Error('cadeau refusé');
    expect(r.cadeau.cochon.ageMs).toBe((REPRODUCTION.adulteMinutes * MIN) / 2);
  });
});
