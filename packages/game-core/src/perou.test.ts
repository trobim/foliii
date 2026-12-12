/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CARTES_POSTALES, CHAMPIGNONS, PEROU, REPRODUCTION } from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  bilanAbsence,
  cartesEnRoute,
  cartesRecues,
  creerFerme,
  dureeAbsence,
  evenementsEntre,
  joindreNoms,
  migrerFerme,
  nouvelleVisite,
  texteDe,
  type Cochon,
  type Ferme,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const CARTE = PEROU.carteApresMinutes * MIN;

let n = 0;
/** Un bébé né à la ferme, adulte (il peut partir au Pérou). */
function bebe(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `bebe-${n}`,
    nom: `Bebe${n}`,
    satiete: 80,
    hydratation: 80,
    bonheur: 80,
    dernierCalinLe: 0,
    type: 'teddy',
    sexe: 'male',
    neLe: T0 - 2 * HEURE,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}

function avecBebes(k: number, t = T0): Ferme {
  const f = creerFerme(t);
  return { ...f, cochons: [...f.cochons, ...Array.from({ length: k }, () => bebe())] };
}

describe('vacances au Pérou : la carte postale', () => {
  it('le départ crée un voyage avec la première carte, en route', () => {
    const f = avecBebes(1);
    const id = f.cochons[2]!.id;
    const r = agir(f, { type: 'perou', cochonId: id }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.cochons.some((c) => c.id === id)).toBe(false);
    expect(r.ferme.voyages).toEqual([
      { cochonId: id, nom: f.cochons[2]!.nom, type: 'teddy', parti: T0, carte: 'machu-picchu' },
    ]);
    expect(texteDe(r.message)).toMatch(/1 h/);
    expect(cartesEnRoute(r.ferme, T0 + 10 * MIN)[0]?.minutes).toBe(50);
    expect(cartesRecues(r.ferme)).toEqual([]);
  });

  it('les héros ne partent jamais, et aucun voyage n’est créé', () => {
    const f = creerFerme(T0);
    const r = agir(f, { type: 'perou', cochonId: 'popcorn' }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.voyages).toEqual([]);
  });

  it('la carte arrive 1 h après, avec un champignon, et une seule fois', () => {
    const f = agir(avecBebes(1), { type: 'perou', cochonId: `bebe-${n}` }, T0).ferme;
    const champis = f.champignons;
    const avant = avancerFerme(f, T0 + CARTE - 1);
    expect(avant.voyages[0]!.recueLe).toBeUndefined();
    expect(evenementsEntre(f, avant).some((e) => e.type === 'cartePostale')).toBe(false);

    const apres = avancerFerme(avant, T0 + CARTE);
    expect(apres.voyages[0]!.recueLe).toBe(T0 + CARTE);
    expect(apres.champignons).toBe(champis + PEROU.champignonsParCarte);
    const evts = evenementsEntre(avant, apres).filter((e) => e.type === 'cartePostale');
    expect(evts).toHaveLength(1);
    expect(texteDe(evts[0]!.message)).toContain('Carte postale de');
    expect(texteDe(evts[0]!.message)).toContain(f.voyages[0]!.nom);

    const encore = avancerFerme(apres, T0 + 5 * CARTE);
    expect(encore.champignons).toBe(apres.champignons);
    expect(evenementsEntre(apres, encore).some((e) => e.type === 'cartePostale')).toBe(false);
    expect(cartesRecues(encore).map((c) => c.carte.id)).toEqual(['machu-picchu']);
  });

  it('le champignon offert peut dépasser le stock maximal (c’est un cadeau)', () => {
    const f = agir(avecBebes(1), { type: 'perou', cochonId: `bebe-${n}` }, T0).ferme;
    expect(f.champignons).toBe(CHAMPIGNONS.stockMax);
    const g = avancerFerme(f, T0 + CARTE);
    expect(g.champignons).toBe(CHAMPIGNONS.stockMax + 1);
    // Il se mange normalement.
    const c = g.cochons[0]!;
    const r = agir(
      { ...g, cochons: g.cochons.map((x) => (x.id === c.id ? { ...x, satiete: 10 } : x)) },
      { type: 'nourrir', cochonId: c.id, nourriture: 'champignons-exotiques' },
      T0 + CARTE,
    );
    expect(r.ok).toBe(true);
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax);
  });

  it('la carte arrive aussi hors jeu, après le plafond de soins (temps réel)', () => {
    const f = agir(avecBebes(1), { type: 'perou', cochonId: `bebe-${n}` }, T0).ferme;
    const g = nouvelleVisite(f, T0 + 30 * HEURE);
    expect(g.voyages[0]!.recueLe).toBe(T0 + CARTE);
  });

  it('les cartes arrivent dans l’ordre de la collection : 8 voyages = toutes les cartes', () => {
    let f = avecBebes(CARTES_POSTALES.length + 1);
    const bebes = f.cochons.filter((c) => c.parents).map((c) => c.id);
    let t = T0;
    for (const id of bebes) {
      f = agir(f, { type: 'perou', cochonId: id }, t).ferme;
      t += MIN;
    }
    expect(f.voyages.map((v) => v.carte)).toEqual([
      ...CARTES_POSTALES.map((c) => c.id),
      CARTES_POSTALES[0]!.id,
    ]);
    const g = avancerFerme(f, t + CARTE);
    const recues = cartesRecues(g);
    expect(recues.map((c) => c.carte.id)).toEqual(CARTES_POSTALES.map((c) => c.id));
    // Le double : la première carte est reçue deux fois, avec le dernier voyageur.
    expect(recues[0]!.fois).toBe(2);
    expect(recues[0]!.voyage.cochonId).toBe(bebes.at(-1));
    expect(g.champignons).toBe(f.champignons + bebes.length);
  });

  it('cartes en route : la plus ancienne d’abord, jamais moins d’une minute', () => {
    let f = avecBebes(2);
    f = agir(f, { type: 'perou', cochonId: f.cochons[3]!.id }, T0).ferme;
    f = agir(f, { type: 'perou', cochonId: f.cochons[2]!.id }, T0 + 5 * MIN).ferme;
    const route = cartesEnRoute(f, T0 + CARTE - 1);
    expect(route.map((r) => r.minutes)).toEqual([1, 6]);
  });
});

describe('sauvegarde v4 (voyages), v5 et v6', () => {
  it('une v3 devient une v6 sans voyage', () => {
    const v3: Record<string, unknown> = { ...creerFerme(T0), version: 3 };
    delete v3.voyages;
    const f = migrerFerme(v3);
    expect(f?.version).toBe(6);
    expect(f?.voyages).toEqual([]);
  });

  it('une v4 avec voyages devient une v6 qui garde ses voyages, champs J3 de départ', () => {
    let f = avecBebes(2);
    f = agir(f, { type: 'perou', cochonId: f.cochons[2]!.id }, T0).ferme;
    f = avancerFerme(f, T0 + CARTE);
    f = agir(f, { type: 'perou', cochonId: f.cochons[2]!.id }, T0 + CARTE).ferme;
    expect(f.voyages).toHaveLength(2);
    expect(f.voyages[0]!.recueLe).toBeDefined();
    const v4: Record<string, unknown> = { ...JSON.parse(JSON.stringify(f)), version: 4 };
    for (const cle of ['pieces', 'xp', 'achats', 'villageois', 'envie', 'quete', 'marche']) {
      delete v4[cle];
    }
    const relue = migrerFerme(v4)!;
    expect(relue).not.toBeNull();
    expect(relue.version).toBe(6);
    expect(relue.voyages).toEqual(f.voyages);
    expect(relue.cochons).toEqual(f.cochons);
    const neuve = creerFerme(f.creeLe);
    expect(relue.pieces).toBe(0);
    expect(relue.xp).toBe(0);
    expect(relue.achats).toEqual([]);
    expect(relue.villageois).toEqual([]);
    expect(relue.envie).toBeNull();
    expect(relue.quete).toEqual(neuve.quete);
    expect(relue.marche.graine).toBe(neuve.marche.graine);
    expect(FermeSchema.parse(relue)).toEqual(relue);
  });

  it('une v6 avec voyages passe telle quelle, et FermeSchema l’accepte', () => {
    let f = avecBebes(2);
    f = agir(f, { type: 'perou', cochonId: f.cochons[2]!.id }, T0).ferme;
    f = avancerFerme(f, T0 + CARTE);
    f = agir(f, { type: 'perou', cochonId: f.cochons[2]!.id }, T0 + CARTE).ferme;
    const relue = migrerFerme(JSON.parse(JSON.stringify(f)));
    expect(relue).toEqual(f);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('refuse des voyages abîmés ; une carte inconnue devient la première', () => {
    const f = creerFerme(T0);
    const v = { cochonId: 'bebe-1', nom: 'Nougat', type: 'teddy', parti: T0, carte: 'titicaca' };
    for (const voyages of [
      null,
      'aucun',
      [{ ...v, parti: -1 }],
      [{ ...v, nom: '' }],
      [{ ...v, recueLe: 'hier' }],
      [{ ...v, carte: 3 }],
    ]) {
      expect(migrerFerme({ ...f, voyages })).toBeNull();
    }
    expect(migrerFerme({ ...f, voyages: [{ ...v, carte: 'lune' }] })?.voyages[0]?.carte).toBe(
      CARTES_POSTALES[0]!.id,
    );
    expect(migrerFerme({ ...f, voyages: [{ ...v, type: 'licorne' }] })?.voyages[0]?.type).toBe(
      REPRODUCTION.typeRepli,
    );
  });

  it('propriété : avancer le temps ne perd jamais un voyage ni une carte reçue', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 3 * HEURE }), { maxLength: 6 }), (pas) => {
        let f = agir(avecBebes(1), { type: 'perou', cochonId: `bebe-${n}` }, T0).ferme;
        let t = T0;
        for (const p of pas) {
          t += p;
          const g = avancerFerme(f, t);
          expect(g.voyages).toHaveLength(f.voyages.length);
          if (f.voyages[0]!.recueLe !== undefined) expect(g.voyages[0]).toEqual(f.voyages[0]);
          f = g;
        }
        expect(f.voyages[0]!.recueLe !== undefined).toBe(t >= T0 + CARTE);
      }),
    );
  });
});

describe('bilan « Pendant ton absence »', () => {
  it('rien de notable : pas de carte', () => {
    const f = creerFerme(T0);
    const g = nouvelleVisite(f, T0 + 3 * HEURE);
    expect(bilanAbsence(f, g, evenementsEntre(f, g))).toBeNull();
  });

  it('naissance, carte postale et bébé devenu adulte pendant l’absence', () => {
    const petit = bebe({ neLe: T0 - MIN });
    let f = { ...avecBebes(1), cochons: [...creerFerme(T0).cochons, petit, bebe()] };
    f = agir(f, { type: 'perou', cochonId: f.cochons[3]!.id }, T0).ferme;
    // Le duo fait la sieste ; les bébés naîtront pendant l'absence.
    f = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
      nid: {
        etat: 'occupe',
        parents: ['popcorn', 'chocolat'],
        debut: T0,
        finPrevue: T0 + 3 * MIN,
        bonusMiniDefi: false,
        tresContents: false,
        graine: 7,
      },
    };
    const g = nouvelleVisite(f, T0 + 2 * HEURE);
    const evts = evenementsEntre(f, g);
    const bilan = bilanAbsence(f, g, evts);
    expect(bilan).not.toBeNull();
    expect(texteDe(bilan!.duree)).toBe('2 h sans toi');
    const lignes = bilan!.lignes.map(texteDe);
    expect(lignes.some((l) => /bébé/.test(l))).toBe(true);
    expect(lignes).toContain(`Carte de ${f.voyages[0]!.nom} +1 🍄`);
    expect(lignes).toContain(`${petit.nom} a grandi`);
    // Le nid redevenu plat n'est pas une nouvelle.
    expect(lignes.some((l) => /plat/.test(l))).toBe(false);
    for (const l of lignes) expect(l).not.toMatch(/\{|\}/);
  });

  it('plusieurs bébés devenus adultes : une seule ligne', () => {
    const f = { ...creerFerme(T0), cochons: [...creerFerme(T0).cochons] };
    const petits = [bebe({ neLe: T0 }), bebe({ neLe: T0 }), bebe({ neLe: T0 })];
    const a = { ...f, cochons: [...f.cochons, ...petits] };
    const g = nouvelleVisite(a, T0 + HEURE);
    const lignes = bilanAbsence(a, g, evenementsEntre(a, g))!.lignes.map(texteDe);
    expect(lignes).toEqual(['3 bébés ont grandi']);
  });

  it('plusieurs cartes postales arrivées : une seule ligne', () => {
    let f = avecBebes(3);
    for (const c of f.cochons.filter((x) => x.parents)) {
      f = agir(f, { type: 'perou', cochonId: c.id }, T0).ferme;
    }
    const g = nouvelleVisite(f, T0 + 2 * HEURE);
    const lignes = bilanAbsence(f, g, evenementsEntre(f, g))!.lignes.map(texteDe);
    expect(lignes).toEqual(['3 cartes postales +3 🍄']);
  });

  it('durées : minutes, heures, jours', () => {
    expect(dureeAbsence(0)).toBe('1 min');
    expect(dureeAbsence(12 * MIN + 30_000)).toBe('12 min');
    expect(dureeAbsence(3 * HEURE + 59 * MIN)).toBe('3 h');
    expect(dureeAbsence(47 * HEURE)).toBe('47 h');
    expect(dureeAbsence(50 * HEURE)).toBe('2 jours');
  });

  it('noms joints à la française', () => {
    expect(joindreNoms(['A'])).toBe('A');
    expect(joindreNoms(['A', 'B'])).toBe('A et B');
    expect(joindreNoms(['A', 'B', 'C'])).toBe('A, B et C');
  });
});
