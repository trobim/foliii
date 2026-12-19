/// <reference types="node" />
// Les types Node apportent structuredClone, utilisé par le test d’immuabilité.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CHAMPIGNONS,
  DUO_DEPART,
  HEROS,
  NOURRITURES,
  SOINS,
  TEXTES,
  type NourritureId,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  conseilDuCactus,
  creerFerme,
  estAdulte,
  humeur,
  nouvelleVisite,
  remplirTexte,
  salutation,
  satisfaction,
  type Action,
  type Cochon,
  type Ferme,
} from './index';
import type { Voyage } from './types';

const HEURE = 3_600_000;
const T0 = 1_000 * HEURE;
const RECHARGE = CHAMPIGNONS.rechargeHeures * HEURE;
const ATTENTE_CALIN = SOINS.calin.attenteSecondes * 1000;
const P = SOINS.plancher;
const HAUT = 90; // valeur de test confortablement au-dessus du plancher

function nourriture(id: NourritureId) {
  const n = NOURRITURES.find((x) => x.id === id);
  if (!n) throw new Error(id);
  return n;
}

/** Ferme de test : tout est réglable, sans dépendre des valeurs de départ. */
function ferme(
  c: Partial<Cochon> = {},
  f: Partial<Omit<Ferme, 'cochons'>> = {},
  autre: Partial<Cochon> = {},
): Ferme {
  const base = creerFerme(T0);
  const [a, b] = base.cochons as [Cochon, Cochon];
  return {
    ...base,
    proprete: HAUT,
    ...f,
    cochons: [
      { ...a, satiete: 50, hydratation: 50, bonheur: 50, ...c },
      { ...b, satiete: HAUT, hydratation: HAUT, bonheur: HAUT, ...autre },
    ],
  };
}

const popcorn = (f: Ferme) => f.cochons.find((c) => c.id === 'popcorn') as Cochon;

describe('creerFerme', () => {
  it('crée Popcorn et Chocolat, propreté maximale, stock de départ, première visite', () => {
    const f = creerFerme(T0);
    expect(f.version).toBe(6);
    expect(f.creeLe).toBe(T0);
    expect(f.majLe).toBe(T0);
    expect(f.cochons.map((c) => c.id)).toEqual([...DUO_DEPART]);
    expect(f.cochons.map((c) => c.nom)).toEqual(
      DUO_DEPART.map((id) => HEROS.find((h) => h.id === id)?.nom),
    );
    expect(f.cochons.map((c) => [c.type, c.sexe])).toEqual([
      ['popcorn', 'male'],
      ['chocolat', 'femelle'],
    ]);
    expect(f.proprete).toBe(100);
    expect(f.champignons).toBe(CHAMPIGNONS.stockDepart);
    expect(f.champignonsMajLe).toBe(T0);
    expect(f.visites).toBe(1);
    expect(f.nid).toEqual({ etat: 'vide' });
    expect(f.carnet).toEqual({ types: { popcorn: 1, chocolat: 1 }, recettes: [] });
    for (const c of f.cochons) {
      expect([c.satiete, c.hydratation, c.bonheur]).toEqual([
        SOINS.depart,
        SOINS.depart,
        SOINS.depart,
      ]);
      expect(c.dernierCalinLe).toBe(0);
      expect(c.parents).toBeUndefined();
      expect(estAdulte(c, T0)).toBe(true);
    }
  });
});

describe('avancerFerme', () => {
  it('fait baisser chaque besoin de sa perte par heure', () => {
    const f = avancerFerme(ferme({ satiete: HAUT, hydratation: HAUT, bonheur: HAUT }), T0 + HEURE);
    const c = popcorn(f);
    expect(c.satiete).toBeCloseTo(HAUT - SOINS.satieteParHeure);
    expect(c.hydratation).toBeCloseTo(HAUT - SOINS.hydratationParHeure);
    expect(c.bonheur).toBeCloseTo(HAUT - SOINS.bonheurParHeure);
    expect(f.proprete).toBeCloseTo(HAUT - SOINS.propreteParHeure);
    expect(f.majLe).toBe(T0 + HEURE);
  });

  it('le bonheur baisse plus vite si un besoin est sous le seuil au départ', () => {
    const bas = SOINS.seuilBesoin - 1;
    for (const r of [{ satiete: bas }, { hydratation: bas }]) {
      const c = popcorn(avancerFerme(ferme({ bonheur: HAUT, ...r }), T0 + HEURE));
      expect(c.bonheur).toBeCloseTo(HAUT - SOINS.bonheurParHeureSiBesoin);
    }
    const sale = avancerFerme(ferme({ bonheur: HAUT }, { proprete: bas }), T0 + HEURE);
    expect(popcorn(sale).bonheur).toBeCloseTo(HAUT - SOINS.bonheurParHeureSiBesoin);
  });

  it('plafonne le temps hors-jeu', () => {
    const f = ferme({ satiete: 100, hydratation: 100, bonheur: 100 }, { proprete: 100 });
    expect(avancerFerme(f, T0 + 1000 * HEURE).cochons).toEqual(
      avancerFerme(f, T0 + SOINS.plafondHeures * HEURE).cochons,
    );
  });

  it('le temps ne fait jamais descendre une valeur sous le plancher', () => {
    const f = avancerFerme(ferme({}, { proprete: 100 }), T0 + 1000 * HEURE);
    for (const c of f.cochons) expect([c.satiete, c.hydratation]).toEqual([P, P]);
    // Popcorn part de 50 : 8 h de perte la mènent au plancher.
    expect(popcorn(f).bonheur).toBe(P);
    // Chocolat part de 90 sans besoin en manque : 8 h à bonheurParHeure.
    expect(f.cochons[1]?.bonheur).toBeCloseTo(HAUT - SOINS.plafondHeures * SOINS.bonheurParHeure);
    expect(f.proprete).toBe(P);
  });

  it('ne remonte jamais une valeur déjà sous le plancher', () => {
    const f = avancerFerme(
      ferme({ satiete: 10, hydratation: 0, bonheur: 20 }, { proprete: 5 }),
      T0 + 3 * HEURE,
    );
    const c = popcorn(f);
    expect([c.satiete, c.hydratation, c.bonheur, f.proprete]).toEqual([10, 0, 20, 5]);
  });

  it('ne recule pas si l’heure donnée est plus ancienne', () => {
    const f = ferme();
    const g = avancerFerme(f, T0 - HEURE);
    expect(g.majLe).toBe(T0);
    expect(g.cochons).toEqual(f.cochons);
  });
});

describe('recharge des champignons', () => {
  it('+1 toutes les rechargeHeures, en gardant le reste de temps', () => {
    const f = ferme({}, { champignons: 0, champignonsMajLe: T0 });
    const g = avancerFerme(f, T0 + RECHARGE + HEURE / 2);
    expect(g.champignons).toBe(1);
    expect(g.champignonsMajLe).toBe(T0 + RECHARGE);
  });

  it('se recharge sur le temps réel, sans plafond, jusqu’au stock max', () => {
    const f = ferme({}, { champignons: 0, champignonsMajLe: T0 });
    const g = avancerFerme(f, T0 + 1000 * HEURE);
    expect(g.champignons).toBe(CHAMPIGNONS.stockMax);
    expect(g.champignonsMajLe).toBe(T0 + 1000 * HEURE);
  });

  it('stock plein : la base de recharge suit maintenant', () => {
    const g = avancerFerme(ferme({}, { champignons: CHAMPIGNONS.stockMax }), T0 + 5 * HEURE);
    expect(g.champignonsMajLe).toBe(T0 + 5 * HEURE);
  });

  it('manger un champignon avec un stock plein relance la recharge depuis maintenant', () => {
    const t = T0 + HEURE;
    const r = agir(
      ferme({ satiete: 10 }, { champignons: CHAMPIGNONS.stockMax, champignonsMajLe: T0 }),
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'champignons-exotiques' },
      t,
    );
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax - 1);
    expect(r.ferme.champignonsMajLe).toBe(t);
    expect(avancerFerme(r.ferme, t + RECHARGE).champignons).toBe(CHAMPIGNONS.stockMax);
  });

  it('manger un champignon avec un stock incomplet ne relance pas la recharge', () => {
    const r = agir(
      ferme({ satiete: 10 }, { champignons: 2, champignonsMajLe: T0 }),
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'champignons-exotiques' },
      T0 + HEURE,
    );
    expect(r.ferme.champignons).toBe(1);
    expect(r.ferme.champignonsMajLe).toBe(T0);
  });
});

describe('agir : nourrir', () => {
  const cas: [NourritureId, keyof typeof TEXTES.reactions][] = [
    ['foin', 'mangeFoin'],
    ['granules', 'mange'],
    ['champignons-exotiques', 'mangeChampignon'],
  ];
  for (const [id, reaction] of cas) {
    it(`${id} rassasie et rend heureux`, () => {
      const r = agir(ferme(), { type: 'nourrir', cochonId: 'popcorn', nourriture: id }, T0);
      expect(r).toMatchObject({ ok: true, reaction, cochonId: 'popcorn' });
      expect(popcorn(r.ferme).satiete).toBe(50 + nourriture(id).rassasie);
      expect(popcorn(r.ferme).bonheur).toBe(Math.min(100, 50 + nourriture(id).bonheur));
      expect(r.ferme.cochons[1]).toEqual(ferme().cochons[1]);
    });
  }

  it('« Légumes » est retiré du menu : refusé, rien ne change (19 décembre 2026)', () => {
    const r = agir(ferme(), { type: 'nourrir', cochonId: 'popcorn', nourriture: 'legumes' }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.cochons).toEqual(avancerFerme(ferme(), T0).cochons);
  });

  it('le champignon consomme le stock', () => {
    const r = agir(
      ferme({}, { champignons: 2 }),
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'champignons-exotiques' },
      T0,
    );
    expect(r.ferme.champignons).toBe(1);
  });

  it('borne à 100', () => {
    const r = agir(
      ferme({ satiete: SOINS.seuilRassasie - 1, bonheur: 99 }),
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'granules' },
      T0,
    );
    expect(popcorn(r.ferme).satiete).toBe(100);
    expect(popcorn(r.ferme).bonheur).toBe(100);
  });

  it('refuse gentiment si le cochon d’Inde n’a plus faim', () => {
    const f = ferme({ satiete: SOINS.seuilRassasie });
    const r = agir(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' }, T0);
    expect(r).toMatchObject({ ok: false, reaction: 'plusFaim', cochonId: 'popcorn' });
    expect(r.ferme).toEqual(f);
  });

  it('refuse s’il n’y a plus de champignons (avant même la faim)', () => {
    const f = ferme({ satiete: 100 }, { champignons: 0 });
    const r = agir(
      f,
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'champignons-exotiques' },
      T0,
    );
    expect(r).toMatchObject({ ok: false, reaction: 'plusDeChampignons', cochonId: 'popcorn' });
    expect(r.ferme).toEqual(f);
  });

  it('avance quand même le temps en cas de refus', () => {
    const f = ferme({ satiete: 100 });
    const r = agir(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' }, T0 + 60_000);
    expect(r.ok).toBe(false);
    expect(r.ferme.majLe).toBe(T0 + 60_000);
  });

  it('lève une erreur pour un cochon d’Inde inconnu', () => {
    expect(() =>
      agir(ferme(), { type: 'nourrir', cochonId: 'personne', nourriture: 'foin' }, T0),
    ).toThrow();
    expect(() => agir(ferme(), { type: 'eau', cochonId: 'personne' }, T0)).toThrow();
    expect(() => agir(ferme(), { type: 'calin', cochonId: 'personne' }, T0)).toThrow();
  });
});

describe('agir : eau', () => {
  it('désaltère et rend un peu heureux', () => {
    const r = agir(ferme(), { type: 'eau', cochonId: 'popcorn' }, T0);
    expect(r).toMatchObject({ ok: true, reaction: 'boit', cochonId: 'popcorn' });
    expect(popcorn(r.ferme).hydratation).toBe(50 + SOINS.eau.hydratation);
    expect(popcorn(r.ferme).bonheur).toBe(50 + SOINS.eau.bonheur);
  });

  it('refuse gentiment si le cochon d’Inde n’a plus soif', () => {
    const f = ferme({ hydratation: SOINS.seuilRassasie });
    const r = agir(f, { type: 'eau', cochonId: 'popcorn' }, T0);
    expect(r).toMatchObject({ ok: false, reaction: 'plusSoif', cochonId: 'popcorn' });
    expect(r.ferme).toEqual(f);
  });
});

describe('agir : câlin', () => {
  it('rend heureux et retient l’heure du câlin', () => {
    const r = agir(ferme(), { type: 'calin', cochonId: 'popcorn' }, T0);
    expect(r).toMatchObject({ ok: true, reaction: 'calin', cochonId: 'popcorn' });
    expect(popcorn(r.ferme).bonheur).toBe(50 + SOINS.calin.bonheur);
    expect(popcorn(r.ferme).dernierCalinLe).toBe(T0);
  });

  it('marche même au tout début du temps (0 = jamais de câlin)', () => {
    const f = { ...ferme(), creeLe: 0, majLe: 0, champignonsMajLe: 0 };
    expect(agir(f, { type: 'calin', cochonId: 'popcorn' }, 0).ok).toBe(true);
  });

  it('refuse gentiment un câlin trop tôt, sans gain', () => {
    const f = ferme({ dernierCalinLe: T0 });
    const r = agir(f, { type: 'calin', cochonId: 'popcorn' }, T0 + ATTENTE_CALIN - 1);
    expect(r).toMatchObject({ ok: false, reaction: 'calinTropTot', cochonId: 'popcorn' });
    expect(popcorn(r.ferme).dernierCalinLe).toBe(T0);
    expect(popcorn(r.ferme).bonheur).toBe(popcorn(avancerFerme(f, T0 + ATTENTE_CALIN - 1)).bonheur);
  });

  it('accepte un câlin après l’attente', () => {
    const f = ferme({ dernierCalinLe: T0 });
    expect(agir(f, { type: 'calin', cochonId: 'popcorn' }, T0 + ATTENTE_CALIN).ok).toBe(true);
  });
});

describe('agir : nettoyer', () => {
  it('rend la cabane propre et tout le monde un peu plus heureux', () => {
    const r = agir(ferme({}, { proprete: 20 }), { type: 'nettoyer' }, T0);
    expect(r.ok).toBe(true);
    expect(r.reaction).toBe('nettoye');
    expect(r.cochonId).toBeUndefined();
    expect(r.ferme.proprete).toBe(100);
    expect(r.ferme.cochons.map((c) => c.bonheur)).toEqual([
      50 + SOINS.nettoyage.bonheur,
      HAUT + SOINS.nettoyage.bonheur,
    ]);
  });

  it('refuse gentiment si la cabane est déjà propre', () => {
    const f = ferme({}, { proprete: SOINS.seuilPropre });
    const r = agir(f, { type: 'nettoyer' }, T0);
    expect(r).toMatchObject({ ok: false, reaction: 'dejaPropre' });
    expect(r.ferme).toEqual(f);
  });
});

describe('satisfaction et humeur', () => {
  it('pondère les besoins et renvoie un entier', () => {
    const f = ferme({ satiete: 81, hydratation: 60, bonheur: 77 }, { proprete: 33 });
    const { poids } = SOINS;
    const attendu = Math.round(
      81 * poids.satiete + 60 * poids.hydratation + 77 * poids.bonheur + 33 * poids.proprete,
    );
    expect(satisfaction(popcorn(f), f)).toBe(attendu);
  });

  it('humeur selon les seuils', () => {
    const tout = (v: number) => ferme({ satiete: v, hydratation: v, bonheur: v }, { proprete: v });
    const { content, bof } = SOINS.humeur;
    expect(humeur(popcorn(tout(content)), tout(content))).toBe('content');
    expect(humeur(popcorn(tout(content - 1)), tout(content - 1))).toBe('bof');
    expect(humeur(popcorn(tout(bof)), tout(bof))).toBe('bof');
    expect(humeur(popcorn(tout(bof - 1)), tout(bof - 1))).toBe('triste');
  });

  it('le temps seul ne rend jamais triste', () => {
    const f = avancerFerme(creerFerme(T0), T0 + 1000 * HEURE);
    for (const c of f.cochons) expect(humeur(c, f)).not.toBe('triste');
  });
});

describe('salutation et visites', () => {
  it('bienvenue à la première visite, retour ensuite', () => {
    const f = creerFerme(T0);
    expect(salutation(f)).toBe('bienvenue');
    const g = nouvelleVisite(f, T0 + HEURE);
    expect(g.visites).toBe(2);
    expect(g.majLe).toBe(T0 + HEURE);
    expect(popcorn(g).satiete).toBeLessThan(popcorn(f).satiete);
    expect(salutation(g)).toBe('retour');
  });
});

describe('conseilDuCactus', () => {
  const manque = SOINS.humeur.content - 1;
  it('tout va bien quand rien ne manque', () => {
    expect(conseilDuCactus(ferme({ satiete: HAUT, hydratation: HAUT, bonheur: HAUT }))).toEqual({
      cle: 'toutVaBien',
    });
  });

  it('priorité : soif, puis faim, puis sale, puis triste', () => {
    const tout = { satiete: manque, hydratation: manque, bonheur: manque };
    const sale = { proprete: SOINS.seuilSale - 1 };
    expect(conseilDuCactus(ferme(tout, sale))).toEqual({ cle: 'soif', cochonId: 'popcorn' });
    expect(conseilDuCactus(ferme({ ...tout, hydratation: HAUT }, sale))).toEqual({
      cle: 'faim',
      cochonId: 'popcorn',
    });
    expect(
      conseilDuCactus(ferme({ satiete: HAUT, hydratation: HAUT, bonheur: manque }, sale)),
    ).toEqual({ cle: 'sale' });
    expect(conseilDuCactus(ferme({ satiete: HAUT, hydratation: HAUT, bonheur: manque }))).toEqual({
      cle: 'triste',
      cochonId: 'popcorn',
    });
  });

  it('désigne le cochon d’Inde le plus en manque', () => {
    const f = ferme(
      { satiete: HAUT, hydratation: 60, bonheur: HAUT },
      {},
      { satiete: HAUT, hydratation: 45, bonheur: HAUT },
    );
    expect(conseilDuCactus(f)).toEqual({ cle: 'soif', cochonId: 'chocolat' });
  });
});

describe('remplirTexte', () => {
  it('remplace toutes les occurrences de {nom}', () => {
    expect(remplirTexte('{nom} et {nom}', 'Popcorn')).toBe('Popcorn et Popcorn');
    expect(remplirTexte(TEXTES.reactions.boit, 'Chocolat')).toBe(
      'Chocolat vide la moitié du bol d’eau d’un coup.',
    );
    expect(remplirTexte(TEXTES.cactus.sale)).toBe(TEXTES.cactus.sale);
  });

  it('remplit aussi {nom2}, {n}, {type}, {a} et {b}', () => {
    expect(remplirTexte('{nom} et {nom2}', { nom: 'Popcorn', nom2: 'Chocolat' })).toBe(
      'Popcorn et Chocolat',
    );
    expect(remplirTexte(TEXTES.reproduction.installation, { a: 'Popcorn', b: 'Chocolat' })).toBe(
      'Popcorn et Chocolat font la sieste au nid 💤',
    );
    expect(remplirTexte(TEXTES.carnet.nouvelleRecette, { a: 'A', b: 'B', type: 'C' })).toBe(
      'Secret découvert : A + B = C ! 📖',
    );
    expect(remplirTexte(TEXTES.reproduction.nidSieste, { n: 3 })).toBe(
      'Chut, sieste au nid 💤 Bébés dans 3 min',
    );
    expect(remplirTexte(TEXTES.reproduction.naissancePlusieurs, { n: 2 })).toBe(
      'Surprise dans le nid ! 2 bébés 🍼',
    );
    // Une valeur absente laisse le modèle tel quel.
    expect(remplirTexte('{nom} {n}', { n: 2 })).toBe('{nom} 2');
  });
});

describe('horloge qui recule ou invalide', () => {
  const H = 3_600_000;

  it('un câlin reste possible si le dernier câlin est dans le futur', () => {
    const f = creerFerme(0);
    const enAvance = agir(f, { type: 'calin', cochonId: 'popcorn' }, 24 * H).ferme;
    const r = agir(enAvance, { type: 'calin', cochonId: 'popcorn' }, 1 * H);
    expect(r.ok).toBe(true);
    expect(r.reaction).toBe('calin');
  });

  it('une base de recharge dans le futur ne bloque pas les champignons', () => {
    const f = { ...creerFerme(0), champignons: 0, champignonsMajLe: 1000 * H };
    const g = avancerFerme(f, 1 * H);
    expect(g.champignonsMajLe).toBe(1 * H);
    expect(avancerFerme(g, (1 + CHAMPIGNONS.rechargeHeures) * H).champignons).toBe(1);
  });

  it('une heure invalide ne change pas la ferme', () => {
    const f = creerFerme(0);
    expect(avancerFerme(f, Number.NaN)).toBe(f);
    expect(() => agir(f, { type: 'nettoyer' }, Number.NaN)).toThrow();
  });
});

describe('invariants (propriétés)', () => {
  const valeur = fc.double({ min: 0, max: 100, noNaN: true });
  const instant = fc.integer({ min: 0, max: 1e13 });
  const arbCochon = (id: 'popcorn' | 'chocolat', sexe: 'male' | 'femelle') =>
    fc.record({
      id: fc.constant(id),
      nom: fc.constant(id === 'popcorn' ? 'Popcorn' : 'Chocolat'),
      satiete: valeur,
      hydratation: valeur,
      bonheur: valeur,
      dernierCalinLe: instant,
      type: fc.constant(id),
      sexe: fc.constant(sexe),
      neLe: instant,
    });
  const arbFerme: fc.Arbitrary<Ferme> = fc
    .record({
      version: fc.constant(6 as const),
      creeLe: instant,
      majLe: instant,
      proprete: valeur,
      champignons: fc.integer({ min: 0, max: CHAMPIGNONS.stockMax }),
      champignonsMajLe: instant,
      visites: fc.integer({ min: 1, max: 1000 }),
      cochons: fc.tuple(arbCochon('popcorn', 'male'), arbCochon('chocolat', 'femelle')),
      carnet: fc.constant({ types: { popcorn: 1, chocolat: 1 }, recettes: [] }),
      nid: fc.constant({ etat: 'vide' as const }),
      prochainId: fc.constant(1),
      voyages: fc.constant<Voyage[]>([]),
    })
    // J3 et v6 : champs du marché et disposition de départ, comme une ferme neuve créée à `creeLe`.
    .map((f): Ferme => {
      const neuve = creerFerme(f.creeLe);
      const { pieces, xp, achats, villageois, envie, quete, disposition, extensions, neige } =
        neuve;
      const carnet = { ...f.carnet, recettes: [...f.carnet.recettes] };
      const marche = neuve.marche;
      const j3 = { pieces, xp, achats, villageois, envie, quete, marche };
      return {
        ...f,
        carnet,
        ...j3,
        disposition,
        extensions,
        nidsEnPlus: {},
        potager: [],
        verger: [],
        stock: { ...neuve.stock },
        pots: { ...neuve.pots },
        neige,
      };
    });
  const cochonId = fc.constantFrom('popcorn', 'chocolat');
  const arbAction: fc.Arbitrary<Action> = fc.oneof(
    fc.record({
      type: fc.constant('nourrir' as const),
      cochonId,
      nourriture: fc.constantFrom(...NOURRITURES.map((n) => n.id)),
    }),
    fc.record({ type: fc.constant('eau' as const), cochonId }),
    fc.record({ type: fc.constant('calin' as const), cochonId }),
    fc.record({ type: fc.constant('nettoyer' as const) }),
  );

  const dansLesBornes = (f: Ferme) => {
    for (const v of [
      f.proprete,
      ...f.cochons.flatMap((c) => [c.satiete, c.hydratation, c.bonheur]),
    ]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    for (const c of f.cochons) {
      const s = satisfaction(c, f);
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
    expect(f.champignons).toBeGreaterThanOrEqual(0);
    expect(f.champignons).toBeLessThanOrEqual(CHAMPIGNONS.stockMax);
  };

  it('toutes les valeurs restent entre 0 et 100 après une suite d’actions', () => {
    fc.assert(
      fc.property(
        arbFerme,
        fc.array(fc.tuple(arbAction, fc.integer({ min: 0, max: 20 * HEURE })), { maxLength: 30 }),
        (f, suite) => {
          let g = f;
          let t = f.majLe;
          for (const [a, dt] of suite) {
            t += dt;
            g = agir(g, a, t).ferme;
            dansLesBornes(g);
          }
        },
      ),
    );
  });

  it('majLe ne recule jamais', () => {
    fc.assert(
      fc.property(arbFerme, instant, arbAction, (f, t, a) => {
        expect(avancerFerme(f, t).majLe).toBeGreaterThanOrEqual(f.majLe);
        expect(agir(f, a, t).ferme.majLe).toBeGreaterThanOrEqual(f.majLe);
      }),
    );
  });

  it('le temps ne fait jamais descendre sous min(avant, plancher)', () => {
    fc.assert(
      fc.property(arbFerme, instant, (f, t) => {
        const g = avancerFerme(f, t);
        expect(g.proprete).toBeGreaterThanOrEqual(Math.min(f.proprete, P));
        expect(g.proprete).toBeLessThanOrEqual(f.proprete);
        g.cochons.forEach((c, i) => {
          const avant = f.cochons[i] as Cochon;
          for (const k of ['satiete', 'hydratation', 'bonheur'] as const) {
            expect(c[k]).toBeGreaterThanOrEqual(Math.min(avant[k], P));
            expect(c[k]).toBeLessThanOrEqual(avant[k]);
          }
        });
      }),
    );
  });

  it('agir ne modifie jamais la ferme d’entrée', () => {
    fc.assert(
      fc.property(arbFerme, instant, arbAction, (f, t, a) => {
        const copieF = structuredClone(f);
        const copieA = structuredClone(a);
        agir(f, a, t);
        avancerFerme(f, t);
        nouvelleVisite(f, t);
        expect(f).toEqual(copieF);
        expect(a).toEqual(copieA);
      }),
    );
  });

  it('un cochon d’Inde n’est jamais à deux endroits (ids uniques, même nombre)', () => {
    fc.assert(
      fc.property(arbFerme, instant, arbAction, (f, t, a) => {
        const ids = agir(f, a, t).ferme.cochons.map((c) => c.id);
        expect(ids).toEqual(f.cochons.map((c) => c.id));
        expect(new Set(ids).size).toBe(ids.length);
      }),
    );
  });

  it('FermeSchema accepte toute ferme créée, avancée ou modifiée', () => {
    fc.assert(
      fc.property(instant, arbFerme, instant, arbAction, (t0, f, t, a) => {
        expect(FermeSchema.parse(creerFerme(t0))).toEqual(creerFerme(t0));
        FermeSchema.parse(agir(f, a, t).ferme);
      }),
    );
  });
});
