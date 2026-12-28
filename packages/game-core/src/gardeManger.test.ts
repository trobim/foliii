import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACHATS,
  ARBRES,
  CHAMPIGNONS,
  CULTURES,
  ENVIES,
  FRUITS,
  GARDE_MANGER,
  LEGUMES,
  NIVEAUX,
  NOURRITURES,
  POTS,
  POTS_OFFERTS,
  SORTES_STOCK,
  TEXTES_CULTURES,
  type AchatId,
  type LegumeId,
  type PotId,
  type RecolteId,
} from '@foliii/content';
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  actionPot,
  actionsCochon,
  agir,
  avancerFerme,
  capaciteGardeManger,
  compteurMenu,
  conseilStockVide,
  creerFerme,
  dispositionValide,
  etatPot,
  etatSacGranules,
  gardeManger,
  migrerFerme,
  objetsPresents,
  panier,
  placesUtilisees,
  potsFerme,
  potsPresents,
  stockDe,
  texteDe,
  versV6,
  type Action,
  type Ferme,
  type FermeV5,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const legume = (id: LegumeId) => LEGUMES.find((l) => l.id === id)!;
const POUSSE = (id: LegumeId) => legume(id).pousseMinutes * MIN;
const SAC = GARDE_MANGER.sacGranules;
const prixAchat = (id: AchatId) => ACHATS.find((a) => a.id === id)!.prix;

/** Une ferme neuve, avec beaucoup d'XP et ces pièces. */
function ferme(pieces = 1_000, achats: AchatId[] = []): Ferme {
  const f = creerFerme(T0);
  // Cadeaux de niveau déjà donnés : les pièces ne bougent que par les actions.
  return { ...f, pieces, xp: NIVEAUX.at(-1)!.xp, achats, cadeauxNiveau: NIVEAUX.length };
}

/** Achète, vérifie que ça passe. */
function acheter(f: Ferme, achat: AchatId, t = T0): Ferme {
  const r = agir(f, { type: 'acheter', achat }, t);
  expect(r.ok, `${achat} : ${texteDe(r.message)}`).toBe(true);
  return r.ferme;
}

function ok(f: Ferme, a: Action, t = T0): Ferme {
  const r = agir(f, a, t);
  expect(r.ok, `${a.type} : ${texteDe(r.message)}`).toBe(true);
  return r.ferme;
}

/** Le refus : rien ne bouge (à part le temps), et le texte attendu. */
function refus(f: Ferme, a: Action, texte: string, t = T0) {
  const avant = avancerFerme(f, t);
  const r = agir(f, a, t);
  expect(r.ok).toBe(false);
  expect(texteDe(r.message)).toBe(texte);
  expect(r.ferme.pieces).toBe(avant.pieces);
  expect(r.ferme.stock).toEqual(avant.stock);
  expect(r.ferme.pots).toEqual(avant.pots);
  return r;
}

const avecStock = (f: Ferme, stock: Ferme['stock']): Ferme => ({ ...f, stock });
/** Rend popcorn affamé (pour que les repas passent). */
const affame = (f: Ferme): Ferme => ({
  ...f,
  cochons: f.cochons.map((c) => ({ ...c, satiete: 10 })),
});

describe('nouvelle partie : garde-manger et petits pots', () => {
  it('stock de départ, deux pots vides, garde-manger posé', () => {
    const f = creerFerme(T0);
    expect(f.stock).toEqual(GARDE_MANGER.depart);
    expect(Object.keys(f.pots)).toEqual([...POTS_OFFERTS]);
    expect(Object.values(f.pots).every((p) => p === null)).toBe(true);
    expect(objetsPresents(f)).toEqual(expect.arrayContaining(['gardeManger', ...POTS_OFFERTS]));
    expect(objetsPresents(f)).not.toContain('pot3');
    expect(dispositionValide(f)).toBe(true);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('la carte du garde-manger : toutes les sortes (0 compris), places, champignons à part', () => {
    const f = creerFerme(T0);
    const v = gardeManger(f);
    expect(v.sortes.map((s) => s.sorte)).toEqual([...SORTES_STOCK]);
    for (const s of v.sortes) expect(s.n).toBe(GARDE_MANGER.depart[s.sorte] ?? 0);
    const depart = Object.values(GARDE_MANGER.depart).reduce((a, b) => a + b, 0);
    expect(v.places).toBe(depart);
    expect(v.max).toBe(GARDE_MANGER.placesDepart);
    expect(v.champignons).toBe(CHAMPIGNONS.stockDepart);
    expect(v.agrandissement).toBe('gardeManger2');
    expect(panier(f)).toEqual(v.sortes);
  });

  it('les pots pour la scène : case et état', () => {
    const f = creerFerme(T0);
    expect(potsFerme(f, T0)).toEqual(
      POTS_OFFERTS.map((pot) => ({
        pot,
        case: { i: f.disposition[pot].i, j: f.disposition[pot].j },
        etat: { etat: 'vide' },
      })),
    );
  });
});

describe('capacité du garde-manger', () => {
  it('40 places, puis 80, 120, 200 et 300 avec les agrandissements (dans l’ordre)', () => {
    let f = ferme(10_000);
    expect(capaciteGardeManger(f)).toBe(GARDE_MANGER.placesDepart);
    expect(agir(f, { type: 'acheter', achat: 'gardeManger3' }, T0).ok).toBe(false);
    f = acheter(f, 'gardeManger2');
    expect(capaciteGardeManger(f)).toBe(80);
    expect(gardeManger(f).agrandissement).toBe('gardeManger3');
    f = acheter(f, 'gardeManger3');
    expect(capaciteGardeManger(f)).toBe(120);
    f = acheter(f, 'gardeManger4');
    expect(capaciteGardeManger(f)).toBe(200);
    expect(gardeManger(f).agrandissement).toBe('gardeManger5');
    f = acheter(f, 'gardeManger5');
    expect(capaciteGardeManger(f)).toBe(300);
    expect(gardeManger(f).agrandissement).toBeNull();
    expect(FermeSchema.parse(f)).toEqual(f);
  });
});

describe('sac de granulés', () => {
  it('+10 granulés, −5 pièces', () => {
    const f = ferme(12);
    const g = ok(f, { type: 'acheterGranules' });
    expect(stockDe(g, 'granules')).toBe(stockDe(f, 'granules') + SAC.quantite);
    expect(g.pieces).toBe(12 - SAC.prix);
    expect(g.achats).toEqual(f.achats);
  });

  it('pas assez de pièces : refus, rien n’est payé', () => {
    const f = ferme(SAC.prix - 2);
    expect(etatSacGranules(f)).toEqual({ etat: 'pasAssez', manque: 2 });
    refus(f, { type: 'acheterGranules' }, 'Encore 2 pièces');
  });

  it('pas la place pour tout le sac : refus, rien n’est payé', () => {
    const f = avecStock(ferme(100), { carotte: GARDE_MANGER.placesDepart - 3 });
    expect(etatSacGranules(f)).toEqual({ etat: 'pasDePlace', libres: 3 });
    refus(f, { type: 'acheterGranules' }, 'Plus que 3 places : fais goûter tes cochons d’Inde !');
  });
});

describe('sac offert de chaque jour (garde-manger des niveaux 4 et 5)', () => {
  const TOUT: AchatId[] = ['gardeManger2', 'gardeManger3', 'gardeManger4'];

  it('un par jour, gratuit ; ensuite le sac se paie, et le lendemain il revient', () => {
    const f = ferme(100, TOUT);
    expect(etatSacGranules(f)).toEqual({ etat: 'offert', quantite: 10 });
    const g = ok(f, { type: 'acheterGranules' });
    expect(g.pieces).toBe(100);
    expect(stockDe(g, 'granules')).toBe(stockDe(f, 'granules') + 10);
    expect(FermeSchema.parse(g)).toEqual(g);
    expect(migrerFerme(JSON.parse(JSON.stringify(g)))).toEqual(g);
    expect(etatSacGranules(g)).toMatchObject({ etat: 'disponible', prix: SAC.prix });
    expect(ok(g, { type: 'acheterGranules' }).pieces).toBe(100 - SAC.prix);
    expect(etatSacGranules({ ...g, majLe: T0 + 24 * HEURE })).toMatchObject({ etat: 'offert' });
  });

  it('la tour en offre 20 ; sans la place il attend, et rien ne se vend à sa place', () => {
    const f = ferme(100, [...TOUT, 'gardeManger5']);
    expect(etatSacGranules(f)).toEqual({ etat: 'offert', quantite: 20 });
    const plein = avecStock(f, { carotte: 285 });
    expect(etatSacGranules(plein)).toEqual({ etat: 'pasDePlace', libres: 15, offerts: 20 });
    expect(agir(plein, { type: 'acheterGranules' }, T0).ok).toBe(false);
  });
});

describe('petits pots : planter (payé) et récolter (3)', () => {
  it('planter paie la graine, récolter donne 3 et vide le pot', () => {
    const f = ferme(20);
    const g = ok(f, { type: 'planterPot', pot: 'pot1', legume: 'salade' });
    expect(g.pieces).toBe(20 - legume('salade').prixGraine);
    expect(g.pots.pot1).toEqual({ legume: 'salade', planteLe: T0 });
    expect(actionPot(g, 'pot1', T0)).toBeNull();
    refus(
      g,
      { type: 'planterPot', pot: 'pot1', legume: 'carotte' },
      TEXTES_CULTURES.potager.dejaPlante,
    );
    const pret = T0 + POUSSE('salade');
    expect(etatPot(g, 'pot1', pret)).toMatchObject({ etat: 'plante', etape: 'pret' });
    expect(actionPot(g, 'pot1', pret)).toBe('recolter');
    const r = agir(g, { type: 'recolterPot', pot: 'pot1' }, pret);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe('Belle récolte : +3 au garde-manger !');
    expect(stockDe(r.ferme, 'salade')).toBe(stockDe(g, 'salade') + CULTURES.recolteParPot);
    expect(r.ferme.pots.pot1).toBeNull();
    expect(actionPot(r.ferme, 'pot1', pret)).toBe('planter');
    expect(FermeSchema.parse(r.ferme)).toEqual(r.ferme);
  });

  it('pas assez de pièces : refus gentil avec ce qui manque', () => {
    const f = ferme(legume('pissenlit').prixGraine - 1);
    refus(
      f,
      { type: 'planterPot', pot: 'pot2', legume: 'pissenlit' },
      'Encore 1 pièces pour cette graine. Confie un bébé !',
    );
  });

  it('un pot pas encore acheté : rien ici', () => {
    const f = ferme(100);
    expect(actionPot(f, 'pot3', T0)).toBeNull();
    refus(f, { type: 'planterPot', pot: 'pot3', legume: 'carotte' }, TEXTES_CULTURES.rienIci);
    refus(f, { type: 'recolterPot', pot: 'pot3' }, TEXTES_CULTURES.rienIci);
  });

  it('pas la place pour toute la récolte : refus, la plante reste prête', () => {
    let f = ok(ferme(100), { type: 'planterPot', pot: 'pot1', legume: 'carotte' });
    f = avecStock(f, { granules: GARDE_MANGER.placesDepart - 2 });
    const pret = T0 + POUSSE('carotte');
    refus(f, { type: 'recolterPot', pot: 'pot1' }, TEXTES_CULTURES.panier.plein, pret);
    expect(actionPot(f, 'pot1', pret)).toBe('recolter');
  });

  it('acheter pot3 à pot6, un par un : chaque pot apparaît sur une case libre, vide', () => {
    let f = ferme(10_000);
    expect(agir(f, { type: 'acheter', achat: 'pot4' }, T0).ok).toBe(false);
    for (const p of ['pot3', 'pot4', 'pot5', 'pot6'] as const) {
      const avant = f.pieces;
      f = acheter(f, p);
      expect(f.pieces).toBe(avant - prixAchat(p));
      expect(objetsPresents(f)).toContain(p);
      expect(f.pots[p]).toBeNull();
      expect(dispositionValide(f)).toBe(true);
    }
    expect(potsPresents(f)).toEqual([...POTS]);
    expect(Object.keys(f.pots)).toEqual([...POTS]);
    f = ok(f, { type: 'planterPot', pot: 'pot6', legume: 'carotte' });
    expect(FermeSchema.parse(f)).toEqual(f);
  });
});

describe('potager et verger payants', () => {
  it('parcelle : la graine est payée, la récolte donne 4', () => {
    let f = acheter(ferme(1_000), 'potager');
    const avant = f.pieces;
    f = ok(f, { type: 'planter', parcelle: 0, legume: 'pissenlit' });
    expect(f.pieces).toBe(avant - legume('pissenlit').prixGraine);
    const g = ok(f, { type: 'recolter', parcelle: 0 }, T0 + POUSSE('pissenlit'));
    expect(stockDe(g, 'pissenlit')).toBe(CULTURES.recolteParParcelle);
    refus(
      { ...f, pieces: 0 },
      { type: 'planter', parcelle: 1, legume: 'carotte' },
      `Encore ${legume('carotte').prixGraine} pièces pour cette graine. Confie un bébé !`,
    );
  });

  it('arbre : le jeune arbre est payé ; la cueillette s’arrête à la place libre', () => {
    let f = acheter(ferme(1_000), 'verger');
    const avant = f.pieces;
    f = ok(f, { type: 'planterArbre', emplacement: 0, arbre: 'cerisier' });
    expect(f.pieces).toBe(avant - ARBRES.find((a) => a.id === 'cerisier')!.prix);
    refus(
      { ...f, pieces: 10 },
      { type: 'planterArbre', emplacement: 1, arbre: 'pommier' },
      'Encore 40 pièces pour ce petit arbre.',
    );
    // Trois fruits sur l'arbre, une seule place : un seul est cueilli.
    const t = T0 + 48 * HEURE;
    f = avecStock(f, { granules: GARDE_MANGER.placesDepart - 1 });
    const g = ok(f, { type: 'cueillir', emplacement: 0 }, t);
    expect(stockDe(g, 'cerise')).toBe(1);
    expect(placesUtilisees(g)).toBe(GARDE_MANGER.placesDepart);
    refus(g, { type: 'cueillir', emplacement: 0 }, TEXTES_CULTURES.panier.plein, t);
  });
});

describe('nourrir : on ne donne que ce qu’on a', () => {
  it('granulés : un repas en retire un ; à 0, refus avec le conseil', () => {
    const f = affame(avecStock(ferme(), { granules: 1 }));
    const g = ok(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'granules' });
    expect(stockDe(g, 'granules')).toBe(0);
    expect(g.stock).toEqual({});
    refus(
      g,
      { type: 'nourrir', cochonId: 'chocolat', nourriture: 'granules' },
      'Plus de granulés ! Achètes-en au garde-manger.',
    );
  });

  it('foin : gratuit et à volonté', () => {
    let f = affame(avecStock(ferme(), {}));
    f = ok(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' });
    expect(f.stock).toEqual({});
  });

  it('« Légumes » n’est plus au menu : refus sans effet', () => {
    const f = affame(ferme());
    const r = agir(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'legumes' }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.cochons).toEqual(avancerFerme(f, T0).cochons);
  });

  it('récoltes : en retire une ; à 0, le conseil du légume ou du fruit', () => {
    const f = affame(avecStock(ferme(), { carotte: 2 }));
    const g = ok(f, { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'carotte' });
    expect(stockDe(g, 'carotte')).toBe(1);
    refus(
      g,
      { type: 'donnerRecolte', cochonId: 'chocolat', recolte: 'salade' },
      'Plus de salade ! Plante-en dans un pot.',
    );
    refus(
      g,
      { type: 'donnerRecolte', cochonId: 'chocolat', recolte: 'poire' },
      'Plus de poire ! Cueille-en au verger.',
    );
  });

  it('les conseils de stock vide', () => {
    expect(texteDe(conseilStockVide('granules'))).toBe(
      'Plus de granulés ! Achètes-en au garde-manger.',
    );
    expect(texteDe(conseilStockVide('pissenlit'))).toBe(
      'Plus de pissenlit ! Plante-en dans un pot.',
    );
    expect(texteDe(conseilStockVide('cerise'))).toBe('Plus de cerise ! Cueille-en au verger.');
  });
});

describe('menu du cochon d’Inde', () => {
  const nourritures = (a: string[]) => a.filter((x) => !['eau', 'calin', 'garder'].includes(x));

  it('sans « Légumes » ; granulés et légumes même à 0, avec leur compteur', () => {
    const f = avecStock(ferme(), { granules: 2 });
    const a = actionsCochon(f, 'popcorn');
    expect(a).not.toContain('legumes');
    expect(nourritures(a)).toEqual([
      'foin',
      'granules',
      'champignons-exotiques',
      'carotte',
      'salade',
      'pissenlit',
    ]);
    expect(compteurMenu(f, 'granules')).toBe(2);
    expect(compteurMenu(f, 'carotte')).toBe(0);
    expect(compteurMenu(f, 'champignons-exotiques')).toBe(f.champignons);
    expect(compteurMenu(f, 'foin')).toBeNull();
    expect(compteurMenu(f, 'eau')).toBeNull();
  });

  it('fruits avec le verger ; après la mangeoire, seul le foin disparaît', () => {
    const f = { ...ferme(), achats: ['verger', 'mangeoire'] as AchatId[] };
    const a = actionsCochon(f, 'popcorn');
    expect(a).not.toContain('foin');
    for (const x of ['granules', 'carotte', 'salade', 'pissenlit', 'pomme', 'poire', 'cerise']) {
      expect(a).toContain(x);
    }
  });
});

describe('envies et garde-manger', () => {
  /** Toutes les envies nées pendant `heures`, minute par minute. */
  function envies(f: Ferme, heures: number) {
    const vues = new Map<number, NonNullable<Ferme['envie']>>();
    let g = f;
    for (let t = T0; t <= T0 + heures * HEURE; t += MIN) {
      g = avancerFerme(g, t);
      if (g.envie) vues.set(g.envie.debut, g.envie);
    }
    return [...vues.values()];
  }

  it('sortes tirées parmi ENVIES.sortes ; 90 s si en stock (foin compris), 5 min sinon', () => {
    const f = avecStock(ferme(), { granules: 50 });
    const vues = envies(f, 12);
    expect(vues.length).toBeGreaterThan(20);
    const sortes = new Set(vues.map((e) => e.nourriture));
    expect([...sortes].every((s) => ENVIES.sortes.includes(s))).toBe(true);
    expect(sortes.size).toBe(ENVIES.sortes.length);
    for (const e of vues) {
      const enStock = e.nourriture === 'foin' || e.nourriture === 'granules';
      expect(e.fin - e.debut).toBe(
        (enStock ? ENVIES.dureeSecondesEnStock : ENVIES.dureeSecondesSansStock) * 1_000,
      );
    }
  });

  it('les fruits seulement avec le verger', () => {
    const sans = new Set(envies(ferme(), 12).map((e) => e.nourriture));
    expect(FRUITS.some((x) => sans.has(x.id))).toBe(false);
    const avec = new Set(envies(acheter(ferme(), 'verger'), 24).map((e) => e.nourriture));
    expect(FRUITS.every((x) => avec.has(x.id))).toBe(true);
  });

  const envie = (f: Ferme, nourriture: NonNullable<Ferme['envie']>['nourriture']): Ferme => ({
    ...f,
    envie: { cochonId: 'popcorn', nourriture, debut: T0, fin: T0 + 5 * MIN },
    marche: { ...f.marche, prochaineEnvieLe: T0 + HEURE },
  });

  it('satisfaire une envie de carotte en retire une (même sans faim)', () => {
    const f = envie(avecStock(ferme(), { carotte: 2 }), 'carotte');
    const r = agir(f, { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'carotte' }, T0 + MIN);
    expect(r.ok).toBe(true);
    expect(r.ferme.envie).toBeNull();
    expect(stockDe(r.ferme, 'carotte')).toBe(1);
    expect(r.ferme.xp).toBeGreaterThan(f.xp);
  });

  it('une envie de granulés à 0 : refus, l’envie reste', () => {
    const f = envie(avecStock(ferme(), {}), 'granules');
    const r = agir(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'granules' }, T0 + MIN);
    expect(r.ok).toBe(false);
    expect(r.ferme.envie).not.toBeNull();
    const g = ok(
      avecStock(f, { granules: 1 }),
      {
        type: 'nourrir',
        cochonId: 'popcorn',
        nourriture: 'granules',
      },
      T0 + MIN,
    );
    expect(g.envie).toBeNull();
    expect(g.stock).toEqual({});
  });

  it('une envie de foin ne retire rien', () => {
    const f = envie(ferme(), 'foin');
    const g = ok(f, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' }, T0 + MIN);
    expect(g.envie).toBeNull();
    expect(g.stock).toEqual(f.stock);
  });
});

/** Une sauvegarde d'avant le garde-manger, tirée d'une ferme d'aujourd'hui. */
function ancienne(f: Ferme, recoltes?: Partial<Record<RecolteId, number>>): unknown {
  const x = JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
  delete x.stock;
  delete x.pots;
  const d = x.disposition as Record<string, unknown>;
  delete d.gardeManger;
  for (const p of POTS) delete d[p];
  if (recoltes) x.recoltes = recoltes;
  return x;
}

describe('migration : les joueurs qui avaient déjà une ferme', () => {
  it('ancien panier gardé, cadeau ajouté, garde-manger et pots posés sur des cases libres', () => {
    const m = migrerFerme(ancienne(ferme(), { carotte: 4, pomme: 2 }))!;
    expect(m.stock).toEqual({ granules: 5, carotte: 4 + 3, pomme: 2 });
    expect(Object.keys(m.pots)).toEqual([...POTS_OFFERTS]);
    expect(objetsPresents(m)).toEqual(expect.arrayContaining(['gardeManger', 'pot1', 'pot2']));
    expect(dispositionValide(m)).toBe(true);
    expect(FermeSchema.parse(m)).toEqual(m);
    // Une seule fois : relue, la ferme ne reçoit plus rien.
    expect(migrerFerme(JSON.parse(JSON.stringify(m)))).toEqual(m);
  });

  it('jamais rien retiré, même au-dessus de la capacité ; le cadeau s’arrête à la place libre', () => {
    const plein = { carotte: 20, pomme: 20, poire: 20, cerise: 20 };
    const m = migrerFerme(ancienne(ferme(), plein))!;
    expect(m.stock).toEqual(plein);
    expect(placesUtilisees(m)).toBe(80);
    const presque = migrerFerme(ancienne(ferme(), { salade: GARDE_MANGER.placesDepart - 6 }))!;
    expect(presque.stock).toEqual({ salade: 34, granules: 5, carotte: 1 });
  });

  it('une case de départ prise : le pot se pose ailleurs, sans rien déplacer', () => {
    const f = creerFerme(T0);
    const pose1 = f.disposition.pot1;
    // Le joueur avait posé ses jouets (achetés) là où arrive pot1.
    const vieille = ancienne({
      ...f,
      achats: ['jouets'],
      disposition: {
        ...f.disposition,
        jouets: { ...f.disposition.jouets, i: pose1.i, j: pose1.j },
      },
    }) as { disposition: Record<string, unknown> };
    const m = migrerFerme(vieille)!;
    expect(dispositionValide(m)).toBe(true);
    expect(m.disposition.jouets).toEqual(vieille.disposition.jouets);
    expect(m.disposition.pot1).not.toEqual(pose1);
  });

  it('une v5 reçoit aussi le cadeau et les pots', () => {
    const f = creerFerme(T0);
    const v5 = JSON.parse(JSON.stringify(f)) as Record<string, unknown>;
    for (const k of [
      'disposition',
      'extensions',
      'nidsEnPlus',
      'potager',
      'verger',
      'stock',
      'pots',
      'neige',
      'tuto',
    ]) {
      delete v5[k];
    }
    const m = versV6({ ...(v5 as unknown as FermeV5), version: 5 });
    expect(m.stock).toEqual(GARDE_MANGER.cadeauMigration);
    expect(Object.keys(m.pots)).toEqual([...POTS_OFFERTS]);
    expect(dispositionValide(m)).toBe(true);
  });

  it('une vieille envie de « légumes » est oubliée', () => {
    const x = ancienne(ferme()) as Record<string, unknown>;
    x.envie = { cochonId: 'popcorn', nourriture: 'legumes', debut: T0, fin: T0 + MIN };
    expect(migrerFerme(x)!.envie).toBeNull();
  });

  it('un stock abîmé est remis en ordre', () => {
    const x = JSON.parse(JSON.stringify(creerFerme(T0))) as Record<string, unknown>;
    x.stock = { granules: 3.7, carotte: -2, foin: 4, cerise: 'beaucoup' };
    x.pots = {
      pot1: { legume: 'cactus', planteLe: 0 },
      pot2: { legume: 'salade', planteLe: 9e15 },
      pot5: null,
    };
    const m = migrerFerme(x)!;
    expect(m.stock).toEqual({ granules: 3 });
    expect(m.pots).toEqual({ pot1: null, pot2: { legume: 'salade', planteLe: m.majLe } });
  });
});

describe('protocole', () => {
  it('les nouvelles actions passent le schéma', () => {
    const actions: Action[] = [
      { type: 'planterPot', pot: 'pot1', legume: 'carotte' },
      { type: 'recolterPot', pot: 'pot2' },
      { type: 'acheterGranules' },
      { type: 'acheter', achat: 'pot3' },
      { type: 'acheter', achat: 'gardeManger3' },
    ];
    for (const a of actions) expect(ActionSchema.parse(a)).toEqual(a);
  });
});

describe('propriétés du garde-manger', () => {
  const actionArb: fc.Arbitrary<Action> = fc.oneof(
    fc.constant<Action>({ type: 'acheterGranules' }),
    fc
      .record({
        pot: fc.constantFrom<PotId>(...POTS),
        legume: fc.constantFrom<LegumeId>(...LEGUMES.map((l) => l.id)),
      })
      .map((x): Action => ({ type: 'planterPot', ...x })),
    fc.constantFrom<PotId>(...POTS).map((pot): Action => ({ type: 'recolterPot', pot })),
    fc
      .record({
        parcelle: fc.integer({ min: 0, max: 5 }),
        legume: fc.constantFrom<LegumeId>('carotte', 'salade'),
      })
      .map((x): Action => ({ type: 'planter', ...x })),
    fc.integer({ min: 0, max: 5 }).map((parcelle): Action => ({ type: 'recolter', parcelle })),
    fc
      .constantFrom(...NOURRITURES.map((n) => n.id))
      .map((nourriture): Action => ({ type: 'nourrir', cochonId: 'popcorn', nourriture })),
    fc
      .constantFrom<RecolteId>(...LEGUMES.map((l) => l.id), ...FRUITS.map((x) => x.id))
      .map((recolte): Action => ({ type: 'donnerRecolte', cochonId: 'chocolat', recolte })),
    fc
      .constantFrom<AchatId>('pot3', 'pot4', 'gardeManger2')
      .map((achat): Action => ({ type: 'acheter', achat })),
  );

  it('pièces jamais négatives, stock en entiers ≥ 1, jamais au-dessus de la capacité, pots = pots présents', () => {
    const base = acheter(ferme(1_000), 'potager');
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 80 }),
        fc.array(fc.tuple(actionArb, fc.integer({ min: 0, max: 90 })), { maxLength: 40 }),
        (pieces, pas) => {
          let f = affame({ ...base, pieces });
          let t = T0;
          for (const [a, minutes] of pas) {
            t += minutes * MIN;
            const r = agir(f, a, t);
            if (!r.ok) expect(r.ferme.pieces).toBe(avancerFerme(f, t).pieces);
            f = affame(r.ferme);
            expect(Number.isInteger(f.pieces) && f.pieces >= 0).toBe(true);
            for (const v of Object.values(f.stock))
              expect(Number.isInteger(v) && v >= 1).toBe(true);
            expect(placesUtilisees(f)).toBeLessThanOrEqual(capaciteGardeManger(f));
            expect(Object.keys(f.pots)).toEqual(potsPresents(f));
          }
          expect(FermeSchema.parse(f)).toEqual(f);
        },
      ),
      { numRuns: 150 },
    );
  });
});
