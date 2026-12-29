import { describe, expect, it } from 'vitest';
import {
  ActionSchema,
  BORNES_CULTURES,
  FermeSchema,
  FermeV1Schema,
  NidSchema,
  PotIdSchema,
  PotsSchema,
  SanteSchema,
  SorteStockSchema,
  StockSchema,
} from './index';

it('valide une réponse de santé', () => {
  expect(
    SanteSchema.parse({ ok: true, jeu: 'Guinea Pig Foliii', version: 'abc', env: 'preview' }).env,
  ).toBe('preview');
  expect(() => SanteSchema.parse({ ok: false })).toThrow();
});

const besoins = { satiete: 72.5, hydratation: 80, bonheur: 64.25, dernierCalinLe: 0 };

describe('FermeV1Schema (ancienne sauvegarde)', () => {
  const ferme = {
    version: 1,
    creeLe: 1_000,
    majLe: 2_000,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: 2_000,
    visites: 1,
    cochons: [
      { id: 'mimou', nom: 'Mimou', ...besoins },
      { id: 'poupi', nom: 'Poupi', ...besoins },
    ],
  };
  it('relit une v1, refuse une v2', () => {
    expect(FermeV1Schema.parse(ferme)).toEqual(ferme);
    expect(FermeV1Schema.safeParse({ ...ferme, version: 2 }).success).toBe(false);
  });
});

describe('FermeSchema (v5)', () => {
  const popcorn = {
    id: 'popcorn',
    nom: 'Popcorn',
    ...besoins,
    type: 'popcorn',
    sexe: 'male',
    neLe: 1_000,
  };
  const chocolat = {
    ...popcorn,
    id: 'chocolat',
    nom: 'Chocolat',
    type: 'chocolat',
    sexe: 'femelle',
  };
  const bebe = {
    ...popcorn,
    id: 'bebe-1',
    nom: 'Biscotte',
    type: 'couronne',
    parents: ['popcorn', 'chocolat'],
    pauseJusquA: 5_000,
    nomDonne: true,
  };
  const ferme = {
    version: 6,
    creeLe: 1_000,
    majLe: 2_000,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: 2_000,
    visites: 1,
    cochons: [popcorn, chocolat, bebe],
    carnet: { types: { popcorn: 1, chocolat: 1, couronne: 1 }, recettes: ['americain+abyssin'] },
    nid: {
      etat: 'occupe',
      parents: ['popcorn', 'chocolat'],
      debut: 2_000,
      finPrevue: 182_000,
      bonusMiniDefi: true,
      tresContents: false,
      graine: -12,
    },
    prochainId: 2,
    pieces: 15,
    xp: 30,
    achats: ['mangeoire'],
    villageois: [{ id: 'ines', arriveLe: 2_000, commande: { type: 'type', race: 'abyssin' } }],
    envie: { cochonId: 'bebe-1', nourriture: 'foin', debut: 2_000, fin: 92_000 },
    quete: { index: 1, progres: 0 },
    marche: {
      graine: -7,
      arrivees: 3,
      envies: 2,
      prochaineArriveeLe: 150_000,
      prochaineEnvieLe: 200_000,
    },
    disposition: {
      foin: { i: 7, j: 6 },
      gamelle: { i: 5, j: 2 },
      biberon: { i: 5, j: 0 },
      mangeoire: { i: 5, j: 1 },
      abreuvoir: { i: 5, j: 0 },
    },
    voyages: [
      { cochonId: 'bebe-0', nom: 'Nougat', type: 'teddy', parti: 1_500, carte: 'machu-picchu' },
      {
        cochonId: 'bebe-9',
        nom: 'Pistache',
        type: 'rex',
        parti: 500,
        carte: 'titicaca',
        recueLe: 1_900,
      },
    ],
  };

  it('relit une sauvegarde valide', () => {
    expect(FermeSchema.parse(ferme)).toEqual(ferme);
    expect(FermeSchema.parse({ ...ferme, nid: { etat: 'vide' } }).nid).toEqual({ etat: 'vide' });
    const prepare = { etat: 'prepare', bonusMiniDefi: true, graine: 3 };
    expect(FermeSchema.parse({ ...ferme, nid: prepare }).nid).toEqual(prepare);
  });

  it('retire les champs inconnus', () => {
    expect(FermeSchema.parse({ ...ferme, intrus: 1 })).toEqual(ferme);
  });

  it('garde-manger et petits pots (19 décembre 2026) : facultatifs, gardés à la relecture', () => {
    const avec = {
      ...ferme,
      stock: { granules: 15, carotte: 3, cerise: 120 },
      pots: { pot1: null, pot2: { legume: 'salade', planteLe: 1_500 }, pot5: null },
      disposition: {
        ...ferme.disposition,
        gardeManger: { i: 2, j: 0, rotation: 0 },
        pot1: { i: 0, j: 2, rotation: 0 },
        pot2: { i: 2, j: 2, rotation: 1 },
        pot5: { i: 2, j: 3 },
      },
    };
    expect(FermeSchema.parse(avec)).toEqual(avec);
    // L'ancien panier se lit encore (migrerFerme le verse dans le garde-manger).
    const vieux = { ...ferme, recoltes: { carotte: 20, pomme: 4 } };
    expect(FermeSchema.parse(vieux)).toEqual(vieux);
    const abimees: unknown[] = [
      { ...avec, stock: { granules: -1 } },
      { ...avec, stock: { granules: 2.5 } },
      { ...avec, stock: { granules: BORNES_CULTURES.stockMax + 1 } },
      { ...avec, pots: { pot1: { legume: 'cactus', planteLe: 0 } } },
      { ...avec, disposition: { ...avec.disposition, pot6: { i: 99, j: 0 } } },
    ];
    for (const f of abimees) expect(FermeSchema.safeParse(f).success).toBe(false);
    // Une sorte inconnue (le foin n'est pas compté) est retirée.
    expect(FermeSchema.parse({ ...avec, stock: { ...avec.stock, foin: 3 } })).toEqual(avec);
  });

  it('serre à champignons : facultative, gardée à la relecture, et son action', () => {
    const avec = { ...ferme, serre: { depuis: 1000 } };
    expect(FermeSchema.parse(avec)).toEqual(avec);
    expect(FermeSchema.safeParse({ ...ferme, serre: { depuis: 'hier' } }).success).toBe(false);
    expect(ActionSchema.parse({ type: 'cueillirSerre' })).toEqual({ type: 'cueillirSerre' });
  });

  it('extensions et nids en plus : facultatifs ; l’ancien `enclos` d’un cochon d’Inde est retiré', () => {
    const avec = {
      ...ferme,
      extensions: { enclos: { cote: 'droite' } },
      nidsEnPlus: { nid2: { etat: 'prepare', bonusMiniDefi: true, graine: 1 } },
      disposition: { ...ferme.disposition, nid2: { i: 9, j: 3, rotation: 0 } },
    };
    expect(FermeSchema.parse(avec)).toEqual(avec);
    expect(
      FermeSchema.safeParse({ ...avec, extensions: { enclos: { cote: 'haut' } } }).success,
    ).toBe(false);
    const vieux = { ...ferme, cochons: ferme.cochons.map((c) => ({ ...c, enclos: true })) };
    expect(FermeSchema.parse(vieux)).toEqual(ferme);
    // PR 93 : `zones` se lit encore (migrerFerme le change en extension).
    expect(
      FermeSchema.safeParse({ ...ferme, zones: { enclos: { colonne: -1, rangee: 0 } } }).success,
    ).toBe(true);
  });

  it('un cochon d’Inde n’est jamais dans deux nids, et chaque parent est à la ferme', () => {
    expect(FermeSchema.safeParse({ ...ferme, nidsEnPlus: { nid2: ferme.nid } }).success).toBe(
      false,
    );
    const absent = { ...ferme.nid, parents: ['popcorn', 'fantome'] };
    expect(FermeSchema.safeParse({ ...ferme, nidsEnPlus: { nid2: absent } }).success).toBe(false);
  });

  it('accepte une case de toute la plus grande ferme et ses bandes (BORNES_POSES_MAX : −7 à 14)', () => {
    for (const foin of [
      { i: -3, j: 10, rotation: 0 },
      { i: 10, j: -3, rotation: 2 },
      { i: -7, j: 14, rotation: 1 },
      { i: 14, j: -7, rotation: 3 },
    ]) {
      const f = { ...ferme, disposition: { ...ferme.disposition, foin } };
      expect(FermeSchema.parse(f).disposition.foin).toEqual(foin);
    }
  });

  it('la cabane : clé facultative à la lecture, une pose comme les autres objets', () => {
    // Une v6 d'avant l'étape B n'a pas la clé : migrerFerme (game-core) la pose à son départ.
    expect(FermeSchema.parse(ferme).disposition.cabane).toBeUndefined();
    const cabane = { i: -3, j: -3, rotation: 3 };
    const f = { ...ferme, disposition: { ...ferme.disposition, cabane } };
    expect(FermeSchema.parse(f).disposition.cabane).toEqual(cabane);
    const hors = { ...ferme, disposition: { ...ferme.disposition, cabane: { i: -8, j: 0 } } };
    expect(FermeSchema.safeParse(hors).success).toBe(false);
  });

  it('refuse une sauvegarde abîmée', () => {
    const abimees: unknown[] = [
      null,
      'ferme',
      {},
      { ...ferme, version: 1 },
      { ...ferme, version: 2 },
      { ...ferme, version: 3 },
      { ...ferme, version: 5 },
      { ...ferme, disposition: undefined },
      { ...ferme, disposition: { ...ferme.disposition, foin: { i: 15, j: 0 } } },
      { ...ferme, disposition: { ...ferme.disposition, foin: { i: 0, j: -8 } } },
      { ...ferme, disposition: { ...ferme.disposition, foin: { i: 0.5, j: 0 } } },
      { ...ferme, disposition: { ...ferme.disposition, gamelle: undefined } },
      { ...ferme, pieces: -1 },
      { ...ferme, pieces: 2.5 },
      { ...ferme, xp: -1 },
      { ...ferme, achats: ['mangeoire', 'mangeoire'] },
      { ...ferme, villageois: [ferme.villageois[0], ferme.villageois[0]] },
      { ...ferme, villageois: [{ id: 'inconnu', arriveLe: 0, commande: { type: 'bebe' } }] },
      { ...ferme, villageois: [{ id: 'tao', arriveLe: 0, commande: { type: 'autre' } }] },
      { ...ferme, envie: { ...ferme.envie, cochonId: 'fantome' } },
      { ...ferme, quete: { index: -1, progres: 0 } },
      { ...ferme, marche: { ...ferme.marche, graine: 0.5 } },
      { ...ferme, marche: undefined },
      { ...ferme, voyages: undefined },
      { ...ferme, voyages: [{ ...ferme.voyages[0], parti: -1 }] },
      { ...ferme, voyages: [{ ...ferme.voyages[0], nom: '' }] },
      { ...ferme, nid: null },
      { ...ferme, nid: { etat: 'autre' } },
      { ...ferme, nid: { etat: 'prepare', bonusMiniDefi: true } },
      { ...ferme, nid: { etat: 'prepare', bonusMiniDefi: 1, graine: 3 } },
      { ...ferme, proprete: 101 },
      { ...ferme, proprete: -1 },
      { ...ferme, champignons: -1 },
      { ...ferme, champignons: 1.5 },
      { ...ferme, visites: 0 },
      { ...ferme, majLe: Number.NaN },
      { ...ferme, cochons: 'aucun' },
      { ...ferme, cochons: [{ ...popcorn, satiete: 120 }] },
      { ...ferme, cochons: [{ ...popcorn, bonheur: '50' }] },
      { ...ferme, cochons: [{ ...popcorn, nom: undefined }] },
      { ...ferme, cochons: [{ ...popcorn, sexe: 'autre' }] },
      { ...ferme, cochons: [{ ...popcorn, type: '' }] },
      { ...ferme, cochons: [{ ...bebe, parents: ['popcorn'] }] },
      { ...ferme, cochons: [popcorn, popcorn] },
      { ...ferme, carnet: { types: { popcorn: -1 }, recettes: [] } },
      { ...ferme, carnet: { types: {} } },
      { ...ferme, prochainId: 0 },
      { ...ferme, nid: { ...ferme.nid, parents: ['popcorn', 'fantome'] } },
      { ...ferme, nid: { ...ferme.nid, graine: 1.5 } },
    ];
    for (const a of abimees) expect(FermeSchema.safeParse(a).success).toBe(false);
  });
});

describe('NidSchema', () => {
  it('trois états : vide, préparé, occupé', () => {
    expect(NidSchema.parse({ etat: 'vide' })).toEqual({ etat: 'vide' });
    expect(NidSchema.parse({ etat: 'prepare', bonusMiniDefi: false, graine: -4 }).etat).toBe(
      'prepare',
    );
    expect(NidSchema.safeParse({ etat: 'occupe' }).success).toBe(false);
  });
});

describe('ActionSchema', () => {
  it('accepte les actions du joueur, dont celles du nid', () => {
    const actions = [
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' },
      { type: 'eau', cochonId: 'popcorn' },
      { type: 'calin', cochonId: 'chocolat' },
      { type: 'nettoyer' },
      { type: 'preparerNid', miniDefiReussi: true, graine: 42 },
      { type: 'deplacerObjet', objet: 'cabane', vers: { i: 0, j: 0 }, rotation: 3 },
      { type: 'defaireNid' },
      { type: 'nommer', cochonId: 'bebe-1', nom: 'Biscotte' },
      { type: 'perou', cochonId: 'bebe-1' },
      { type: 'servirVillageois', villageoisId: 'mamie-rose', cochonId: 'bebe-1' },
      { type: 'acheter', achat: 'mangeoire' },
      { type: 'acheter', achat: 'cabaneEtage' },
      { type: 'acheter', achat: 'cabaneManoir' },
      { type: 'garder', cochonId: 'bebe-1', garde: true },
      { type: 'recompenseQuete' },
      { type: 'deplacerObjet', objet: 'foin', vers: { i: -3, j: 10 }, rotation: 1 },
      { type: 'acheter', achat: 'enclos', cote: 'avant' },
      { type: 'preparerNid', miniDefiReussi: true, graine: 4, nid: 'nid2' },
      { type: 'defaireNid', nid: 'nid' },
    ];
    for (const a of actions) expect(ActionSchema.parse(a)).toEqual(a);
  });

  it('refuse l’ancienne action « reproduire » et les actions abîmées', () => {
    const abimees: unknown[] = [
      { type: 'reproduire', cochonId: 'popcorn', miniDefiReussi: true, graine: 1 },
      { type: 'preparerNid', miniDefiReussi: true },
      { type: 'preparerNid', miniDefiReussi: 'oui', graine: 1 },
      { type: 'preparerNid', miniDefiReussi: true, graine: 1.5 },
      { type: 'calin' },
      { type: 'nourrir', cochonId: 'popcorn', nourriture: '' },
      { type: 'nommer', cochonId: 'bebe-1' },
      { type: 'servirVillageois', villageoisId: 'inconnu', cochonId: 'bebe-1' },
      { type: 'servirVillageois', villageoisId: 'tao' },
      { type: 'acheter', achat: 'fusee' },
      { type: 'garder', cochonId: 'bebe-1' },
      { type: 'deplacerObjet', objet: 'foin', vers: { i: 15, j: 0 }, rotation: 0 },
      { type: 'deplacerObjet', objet: 'foin', vers: { i: 0, j: -8 }, rotation: 0 },
      { type: 'acheter', achat: 'enclos', cote: 'dessus' },
      { type: 'preparerNid', miniDefiReussi: true, graine: 1, nid: 'nid5' },
      { type: 'enclos', cochonId: 'popcorn', dedans: true },
      { type: 'deplacerZone', zone: 'enclos', vers: { colonne: -1, rangee: 0 } },
      { type: 'planter', parcelle: 0 },
      { type: 'planter', parcelle: 6, legume: 'carotte' },
      { type: 'recolter', parcelle: 'a' },
      { type: 'planterArbre', emplacement: 0, arbre: 'sapin' },
      { type: 'cueillir', emplacement: 3 },
      { type: 'donnerRecolte', cochonId: 'popcorn' },
      { type: 'donnerRecolte', cochonId: 'popcorn', recolte: 'champignons-exotiques' },
      null,
    ];
    for (const a of abimees) expect(ActionSchema.safeParse(a).success).toBe(false);
  });
});

describe('potager et verger (15 décembre 2026)', () => {
  it('les actions des cultures passent', () => {
    const bonnes: unknown[] = [
      { type: 'planter', parcelle: 5, legume: 'pissenlit' },
      { type: 'recolter', parcelle: 0 },
      { type: 'planterArbre', emplacement: 2, arbre: 'poirier' },
      { type: 'cueillir', emplacement: 1 },
      { type: 'donnerRecolte', cochonId: 'bebe-3', recolte: 'cerise' },
      { type: 'acheter', achat: 'potager', cote: 'arriere' },
      { type: 'acheter', achat: 'verger' },
      { type: 'preparerNid', miniDefiReussi: true, graine: 1, nid: 'nid4' },
    ];
    for (const a of bonnes) expect(ActionSchema.safeParse(a).success, JSON.stringify(a)).toBe(true);
  });
});

describe('plantations payantes et garde-manger (19 décembre 2026)', () => {
  it('les actions des pots, du sac de granulés et des nouveaux achats passent', () => {
    const bonnes: unknown[] = [
      { type: 'planterPot', pot: 'pot1', legume: 'carotte' },
      { type: 'recolterPot', pot: 'pot6' },
      { type: 'acheterGranules' },
      { type: 'nourrir', cochonId: 'popcorn', nourriture: 'granules' },
      ...['pot3', 'pot4', 'pot5', 'pot6', 'gardeManger5', 'abreuvoir3', 'mangeoire5'].map(
        (achat) => ({
          type: 'acheter',
          achat,
        }),
      ),
      { type: 'deplacerObjet', objet: 'gardeManger', vers: { i: 1, j: 1 }, rotation: 1 },
      { type: 'deplacerObjet', objet: 'pot4', vers: { i: 3, j: 2 }, rotation: 0 },
    ];
    for (const a of bonnes) expect(ActionSchema.safeParse(a).success, JSON.stringify(a)).toBe(true);
  });

  it('refuse un pot inconnu, une graine inconnue, un achat inconnu', () => {
    const abimees: unknown[] = [
      { type: 'planterPot', pot: 'pot7', legume: 'carotte' },
      { type: 'planterPot', pot: 'pot1', legume: 'pomme' },
      { type: 'planterPot', pot: 'pot1' },
      { type: 'recolterPot' },
      { type: 'acheter', achat: 'gardeManger6' },
      { type: 'deplacerObjet', objet: 'pot7', vers: { i: 1, j: 1 }, rotation: 0 },
    ];
    for (const a of abimees)
      expect(ActionSchema.safeParse(a).success, JSON.stringify(a)).toBe(false);
  });

  it('les sortes du stock et les pots', () => {
    expect(SorteStockSchema.options).toEqual([
      'granules',
      'carotte',
      'salade',
      'pissenlit',
      'pomme',
      'poire',
      'cerise',
    ]);
    expect(PotIdSchema.options).toHaveLength(BORNES_CULTURES.pots);
    expect(Object.keys(StockSchema.shape)).toEqual(SorteStockSchema.options);
    expect(Object.keys(PotsSchema.shape)).toEqual(PotIdSchema.options);
  });
});

describe('extensions et nids en plus (13 décembre 2026)', () => {
  it('un ancien jeu qui achète avec `zone` : le champ est retiré, l’achat passe', () => {
    const a = { type: 'acheter', achat: 'enclos', zone: { colonne: -1, rangee: 0 } };
    expect(ActionSchema.parse(a)).toEqual({ type: 'acheter', achat: 'enclos' });
  });
});
