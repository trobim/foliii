/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  MARCHE,
  NIVEAUX,
  NIVEAUX_SUIVANTS,
  REPRODUCTION,
  SOINS,
  TEXTES_MARCHE,
  VILLAGEOIS,
  XP,
  type VillageoisId,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  chancesCommandes,
  commandeDe,
  commandeRemplie,
  creerFerme,
  evenementsEntre,
  messageCommande,
  migrerFerme,
  peutServir,
  prixDe,
  recompenseCommande,
  texteDe,
  villageoisALaBarriere,
  type Action,
  type Cochon,
  type Commande,
  type Ferme,
} from './index';

const SEC = 1_000;
const MIN = 60 * SEC;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const ATTENTE = MARCHE.attenteMinutes * MIN;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;

let n = 0;
/** Un cochon d'Inde né à la ferme (bébé par défaut), parents fictifs. */
function ne(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `t-${n}`,
    nom: `Test${n}`,
    satiete: 50,
    hydratation: 50,
    bonheur: 50,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'male',
    neLe: T0,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}

const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({ ...f, cochons: [...f.cochons, ...cs] });

/** Un villageois qui attend à la barrière depuis T0 avec cette commande. */
function attend(f: Ferme, id: VillageoisId, commande: Commande, arriveLe = T0): Ferme {
  return { ...f, villageois: [...f.villageois, { id, arriveLe, commande }] };
}

/** Une ferme sans arrivée ni envie prévue avant longtemps (tests d'action isolés). */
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

describe('ferme v5 puis v6 (J3)', () => {
  it('une nouvelle ferme : 0 pièce, 0 XP, rien d’acheté, personne à la barrière, 1re quête', () => {
    const f = creerFerme(T0);
    expect(f.version).toBe(6);
    expect(f.pieces).toBe(0);
    expect(f.xp).toBe(0);
    expect(f.achats).toEqual([]);
    expect(f.villageois).toEqual([]);
    expect(f.envie).toBeNull();
    expect(f.quete).toEqual({ index: 0, progres: 0 });
    expect(Number.isInteger(f.marche.graine)).toBe(true);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('une ferme v3 devient une v6 avec les champs J3 de départ, sans rien toucher d’autre', () => {
    const v5 = avec(creerFerme(T0), ne({ id: 'bebe-1', garde: true }));
    const v3: Record<string, unknown> = { ...v5, version: 3 };
    const champsJ3 = ['pieces', 'xp', 'achats', 'villageois', 'envie', 'quete', 'marche'];
    for (const cle of [...champsJ3, 'voyages']) {
      delete v3[cle];
    }
    const lue = migrerFerme(JSON.parse(JSON.stringify(v3)))!;
    expect(lue).not.toBeNull();
    expect(lue.version).toBe(6);
    expect(lue.pieces).toBe(0);
    expect(lue.xp).toBe(0);
    expect(lue.achats).toEqual([]);
    expect(lue.villageois).toEqual([]);
    expect(lue.envie).toBeNull();
    expect(lue.quete).toEqual({ index: 0, progres: 0 });
    // Graine dérivée de creeLe : la même que pour une ferme neuve créée au même instant.
    expect(lue.marche.graine).toBe(creerFerme(T0).marche.graine);
    expect(lue.cochons).toEqual(v5.cochons);
    expect(lue.cochons.find((c) => c.id === 'bebe-1')!.garde).toBe(true);
    // Rien d'autre ne bouge (la ferme de référence a été créée au même instant), sauf le
    // tutoriel : une ferme d'avant le tuto se voit proposer un petit tour (tuto.test.ts).
    expect(lue.tuto?.etape).toBe('propose');
    expect({ ...lue, tuto: v5.tuto }).toEqual(v5);
    expect(FermeSchema.parse(lue)).toEqual(lue);
  });

  it('une v1 aussi devient une v6', () => {
    const v1 = {
      version: 1,
      creeLe: T0,
      majLe: T0,
      proprete: 90,
      champignons: 2,
      champignonsMajLe: T0,
      visites: 3,
      cochons: [
        { id: 'mimou', nom: 'Mimou', satiete: 70, hydratation: 60, bonheur: 50, dernierCalinLe: 0 },
      ],
    };
    const f = migrerFerme(v1)!;
    expect(f.version).toBe(6);
    expect(f.pieces).toBe(0);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('une v6 se relit telle quelle', () => {
    let f = attend(calme(), 'tao', { type: 'rarete', rarete: 'peu-commun' });
    f = avec(f, ne({ id: 'bebe-1' }));
    f = {
      ...f,
      pieces: 42,
      xp: 80,
      achats: ['mangeoire'],
      envie: { cochonId: 'bebe-1', nourriture: 'foin', debut: T0, fin: T0 + 90 * SEC },
      quete: { index: 2, progres: 1 },
    };
    expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('une v6 abîmée est refusée ; un villageois ou un achat inconnu est oublié', () => {
    const f = creerFerme(T0);
    for (const abimee of [
      { ...f, pieces: -1 },
      { ...f, pieces: 1.5 },
      { ...f, xp: -3 },
      { ...f, achats: 'mangeoire' },
      { ...f, villageois: null },
      { ...f, quete: { index: -1, progres: 0 } },
      { ...f, marche: { ...f.marche, graine: 1.5 } },
      { ...f, marche: undefined },
      { ...f, envie: { cochonId: 'popcorn', nourriture: 'foin', debut: T0 } },
    ]) {
      expect(migrerFerme(abimee)).toBeNull();
    }
    const g = migrerFerme({
      ...f,
      achats: ['mangeoire', 'fusee'],
      villageois: [{ id: 'inconnu', arriveLe: T0, commande: { type: 'bebe' } }],
      envie: { cochonId: 'fantome', nourriture: 'foin', debut: T0, fin: T0 + 1 },
    })!;
    expect(g.achats).toEqual(['mangeoire']);
    expect(g.villageois).toEqual([]);
    expect(g.envie).toBeNull();
  });

  it('les nouvelles actions passent par ActionSchema', () => {
    const actions: Action[] = [
      { type: 'servirVillageois', villageoisId: 'ines', cochonId: 'bebe-1' },
      { type: 'acheter', achat: 'mangeoire' },
      { type: 'garder', cochonId: 'bebe-1', garde: true },
      { type: 'recompenseQuete' },
    ];
    for (const a of actions) expect(ActionSchema.parse(a)).toEqual(a);
  });
});

describe('les villageois arrivent à la barrière', () => {
  const { min, max } = MARCHE.arriveeMinutes;

  it('le premier arrive entre 2 et 3 min après la création', () => {
    const f = creerFerme(T0);
    expect(f.marche.prochaineArriveeLe).toBeGreaterThanOrEqual(T0 + min * MIN);
    expect(f.marche.prochaineArriveeLe).toBeLessThanOrEqual(T0 + max * MIN);
    expect(avancerFerme(f, T0 + min * MIN - 1).villageois).toEqual([]);
    const g = avancerFerme(f, T0 + max * MIN);
    expect(g.villageois).toHaveLength(1);
    expect(g.villageois[0]!.arriveLe).toBe(f.marche.prochaineArriveeLe);
    const ev = evenementsEntre(f, g).filter((e) => e.type === 'villageoisArrive');
    expect(ev).toHaveLength(1);
    const v = VILLAGEOIS.find((x) => x.id === g.villageois[0]!.id)!;
    expect(texteDe(ev[0]!.message)).toBe(TEXTES_MARCHE.arrivee.replace('{nom2}', v.prenom));
  });

  it('puis toutes les 2 à 3 min, 3 au plus, tous différents, partis après 8 min', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e12 }), (t0) => {
        let f = creerFerme(t0);
        const arrivees: number[] = [];
        let departs = 0;
        for (let t = t0; t <= t0 + 2 * HEURE; t += 20 * SEC) {
          const g = avancerFerme(f, t);
          const ev = evenementsEntre(f, g);
          for (const e of ev) {
            if (e.type === 'villageoisArrive') {
              arrivees.push(g.villageois.find((v) => v.id === e.villageoisId)!.arriveLe);
            }
            if (e.type === 'villageoisParti') {
              departs += 1;
              expect(texteDe(e.message)).toContain('À demain');
            }
          }
          expect(g.villageois.length).toBeLessThanOrEqual(MARCHE.maxQuiAttendent);
          expect(new Set(g.villageois.map((v) => v.id)).size).toBe(g.villageois.length);
          for (const v of g.villageois) expect(v.arriveLe + ATTENTE).toBeGreaterThan(t);
          f = g;
        }
        expect(arrivees.length).toBeGreaterThan(10);
        expect(departs).toBeGreaterThan(5);
        // Écart entre deux arrivées : un multiple d'intervalles (une arrivée sautée si 3 attendent).
        for (let i = 1; i < arrivees.length; i++) {
          expect(arrivees[i]! - arrivees[i - 1]!).toBeGreaterThanOrEqual(min * MIN);
        }
      }),
      { numRuns: 15 },
    );
  });

  it('un départ ne coûte rien', () => {
    const f = attend({ ...calme(), pieces: 7, xp: 3 }, 'marius', { type: 'bebe' });
    const g = avancerFerme(f, T0 + ATTENTE);
    expect(g.villageois).toEqual([]);
    expect(g.pieces).toBe(7);
    expect(g.xp).toBe(3);
    const ev = evenementsEntre(f, g);
    expect(ev.map((e) => e.type)).toContain('villageoisParti');
    expect(texteDe(ev.find((e) => e.type === 'villageoisParti')!.message)).toBe(
      'Marius : « À demain ! »',
    );
  });

  it('après 8 h (ou une semaine) d’absence, au plus 3 attendent', () => {
    for (const absence of [8 * HEURE, 7 * 24 * HEURE, 365 * 24 * HEURE]) {
      const g = avancerFerme(creerFerme(T0), T0 + absence);
      expect(g.villageois.length).toBeGreaterThan(0);
      expect(g.villageois.length).toBeLessThanOrEqual(MARCHE.maxQuiAttendent);
      for (const v of g.villageois) expect(v.arriveLe + ATTENTE).toBeGreaterThan(T0 + absence);
    }
  });

  it('déterministe : même graine et même heure, mêmes villageois et commandes', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1e12 }),
        fc.integer({ min: 0, max: 10 * HEURE }),
        (t0, dt) => {
          const a = avancerFerme(creerFerme(t0), t0 + dt);
          const b = avancerFerme(creerFerme(t0), t0 + dt);
          expect(a).toEqual(b);
        },
      ),
      { numRuns: 30 },
    );
  });

  it('avancer par petits pas ou d’un coup donne les mêmes villageois (sans naissance)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e12 }), fc.integer({ min: 1, max: 60 }), (t0, pas) => {
        const fin = t0 + 40 * MIN;
        let f = creerFerme(t0);
        for (let t = t0; t < fin; t += pas * SEC) f = avancerFerme(f, t);
        f = avancerFerme(f, fin);
        const d = avancerFerme(creerFerme(t0), fin);
        expect(f.villageois).toEqual(d.villageois);
        expect(f.marche).toEqual(d.marche);
      }),
      { numRuns: 15 },
    );
  });

  it('une graine différente donne une autre suite', () => {
    const f = creerFerme(T0);
    const suite = (g: Ferme) =>
      JSON.stringify(avancerFerme(g, T0 + 2 * HEURE).villageois.map((v) => [v.id, v.arriveLe]));
    const autre = { ...f, marche: { ...f.marche, graine: f.marche.graine + 1 } };
    expect(suite(autre)).not.toBe(suite(f));
  });
});

describe('les commandes', () => {
  it('les chances des commandes font 100 % (propriété)', () => {
    fc.assert(
      fc.property(fc.subarray(['americain', 'rex', 'skinny', 'dore'] as const), (races) => {
        const f = creerFerme(T0);
        const types = { ...f.carnet.types };
        for (const r of races) types[r] = 1;
        const chances = chancesCommandes({ ...f, carnet: { ...f.carnet, types } });
        const total = Object.values(chances).reduce((s, x) => s + x, 0);
        expect(total).toBeCloseTo(1, 10);
        for (const x of Object.values(chances)) expect(x).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('pondérées par MARCHE.poidsCommandes ; « type » seulement avec une race née à la ferme', () => {
    const f = creerFerme(T0);
    const p = MARCHE.poidsCommandes;
    const sansType = p.bebe + p.tresContent + p.rarete;
    expect(chancesCommandes(f)).toEqual({
      type: 0,
      bebe: p.bebe / sansType,
      tresContent: p.tresContent / sansType,
      rarete: p.rarete / sansType,
    });
    const g = { ...f, carnet: { ...f.carnet, types: { ...f.carnet.types, abyssin: 2 } } };
    const total = p.type + sansType;
    expect(chancesCommandes(g).type).toBeCloseTo(p.type / total);
  });

  it('une commande « type » demande une race du carnet née à la ferme', () => {
    let f = creerFerme(T0);
    f = { ...f, carnet: { ...f.carnet, types: { ...f.carnet.types, teddy: 1 } } };
    let vus = 0;
    for (let i = 0; i < 40; i++) {
      const g = avancerFerme({ ...f, marche: { ...f.marche, graine: i } }, T0 + 3 * HEURE);
      for (const v of g.villageois) {
        if (v.commande.type === 'type') {
          vus += 1;
          expect(v.commande.race).toBe('teddy');
        }
        if (v.commande.type === 'rarete') expect(v.commande.rarete).toBe(MARCHE.rareteMinCommande);
      }
    }
    expect(vus).toBeGreaterThan(0);
  });

  it('commandeRemplie : type, bébé, très content, rareté', () => {
    const f = avec(calme(), ne({ id: 'b' }));
    const adulte = ne({ id: 'a', neLe: T0 - ADULTE, type: 'rex' });
    const g = avec(f, adulte);
    expect(commandeRemplie(g, { type: 'type', race: 'americain' }, 'b')).toBe(true);
    expect(commandeRemplie(g, { type: 'type', race: 'abyssin' }, 'b')).toBe(false);
    expect(commandeRemplie(g, { type: 'bebe' }, 'b')).toBe(true);
    expect(commandeRemplie(g, { type: 'bebe' }, 'a')).toBe(false);
    expect(commandeRemplie(g, { type: 'rarete', rarete: 'peu-commun' }, 'a')).toBe(true);
    expect(commandeRemplie(g, { type: 'rarete', rarete: 'peu-commun' }, 'b')).toBe(false);
    expect(commandeRemplie(g, { type: 'tresContent' }, 'b')).toBe(false);
    const heureux = avec(f, ne({ id: 'h', satiete: 100, hydratation: 100, bonheur: 100 }));
    expect(commandeRemplie({ ...heureux, proprete: 100 }, { type: 'tresContent' }, 'h')).toBe(true);
  });

  it('messageCommande : le texte de la bulle, en mots', () => {
    let f = attend(calme(), 'ines', { type: 'type', race: 'abyssin' });
    f = attend(f, 'tao', { type: 'rarete', rarete: 'peu-commun' });
    expect(texteDe(messageCommande(f, 'ines')!)).toBe('Un Abyssin, s’il te plaît !');
    expect(texteDe(messageCommande(f, 'tao')!)).toBe(
      'Un cochon d’Inde Peu commun, ou encore plus rare !',
    );
    expect(commandeDe(f, 'ines')).toEqual({ type: 'type', race: 'abyssin' });
    expect(commandeDe(f, 'marius')).toBeNull();
    expect(villageoisALaBarriere(f).map((v) => v.id)).toEqual(['ines', 'tao']);
    expect(villageoisALaBarriere(f)[0]!.prenom).toBe('Inès');
    expect(villageoisALaBarriere(f)[0]!.partLe).toBe(T0 + ATTENTE);
  });
});

describe('prix et confier', () => {
  const heureux = { satiete: 100, hydratation: 100, bonheur: 100 };

  it('bébé commun commande remplie = 15, très content = 18, Rex hors commande = 25', () => {
    let f = attend(calme(), 'mamie-rose', { type: 'bebe' });
    f = avec(f, ne({ id: 'b' }), ne({ id: 'h', ...heureux }));
    f = avec(f, ne({ id: 'r', type: 'rex', neLe: T0 - ADULTE }));
    f = { ...f, proprete: 100 };
    expect(prixDe(f, 'mamie-rose', 'b')).toEqual({
      prix: 15,
      base: 10,
      commandeRemplie: true,
      tresContent: false,
      bonusCommandePourcent: MARCHE.bonusCommandePourcent,
      bonusTresContentPourcent: MARCHE.bonusTresContentPourcent,
      renommeePourcent: 0,
    });
    expect(prixDe(f, 'mamie-rose', 'h').prix).toBe(18);
    expect(prixDe(f, 'mamie-rose', 'h').tresContent).toBe(true);
    expect(prixDe(f, 'mamie-rose', 'r')).toMatchObject({ prix: 25, commandeRemplie: false });
  });

  it('renommée : tout est mieux payé, la promesse du villageois aussi', () => {
    const xp = NIVEAUX.find((n) => n.niveau === 40)!.xp;
    let f: Ferme = { ...attend(calme(), 'mamie-rose', { type: 'bebe' }), xp };
    // Personne à confier : 10 × 1,5 × 1,3 = 19,5 → 20.
    expect(recompenseCommande(f, 'mamie-rose')).toBe(20);
    f = avec(f, ne({ id: 'b' }), ne({ id: 'r', type: 'rex', neLe: T0 - ADULTE }));
    expect(prixDe(f, 'mamie-rose', 'b')).toMatchObject({ prix: 20, renommeePourcent: 30 });
    expect(prixDe(f, 'mamie-rose', 'r').prix).toBe(33);
    expect(recompenseCommande(f, 'mamie-rose')).toBe(20);
  });

  it('après le niveau 50 : commandes plus exigeantes, payées double ; rien ne change avant', () => {
    const niveau50 = { ...calme(), xp: NIVEAUX.at(-1)!.xp };
    const niveau51 = { ...niveau50, xp: niveau50.xp + NIVEAUX_SUIVANTS.xpParNiveau };
    expect(chancesCommandes(niveau50)).toEqual(chancesCommandes(calme()));
    expect(chancesCommandes(niveau51).bebe).toBeLessThan(chancesCommandes(niveau50).bebe);
    const f = avec(attend(niveau51, 'mamie-rose', { type: 'bebe' }), ne({ id: 'b' }));
    // 10 × 2 × 1,4.
    expect(prixDe(f, 'mamie-rose', 'b')).toMatchObject({ prix: 28, bonusCommandePourcent: 100 });
    // Les commandes « rareté » demandent du rare, plus du peu commun.
    const raretes = (g: Ferme) => {
      const vues = new Set<string>();
      const marche = { ...g.marche, prochaineArriveeLe: T0 + MIN };
      let x: Ferme = { ...g, marche, cadeauxNiveau: 999 };
      for (let i = 1; i <= 400; i++) {
        x = avancerFerme(x, T0 + i * 3 * MIN);
        for (const v of x.villageois) if (v.commande.type === 'rarete') vues.add(v.commande.rarete);
      }
      return [...vues];
    };
    expect(raretes(niveau50)).toEqual(['peu-commun']);
    expect(raretes(niveau51)).toEqual(['rare']);
  });

  it('peutServir : héros, gardé, parent au nid, avec la raison', () => {
    let f = avec(
      calme(),
      ne({ id: 'g', nom: 'Biscotte', garde: true }),
      ne({ id: 'p', neLe: T0 - ADULTE }),
    );
    f = {
      ...f,
      nid: {
        etat: 'occupe',
        parents: ['p', 'chocolat'],
        debut: T0,
        finPrevue: T0 + 3 * MIN,
        bonusMiniDefi: false,
        tresContents: false,
        graine: 1,
      },
    };
    expect(peutServir(f, 'popcorn')).toMatchObject({ ok: false, raison: 'heros' });
    expect(peutServir(f, 'chocolat')).toMatchObject({ ok: false, raison: 'heros' });
    expect(peutServir(f, 'g')).toMatchObject({ ok: false, raison: 'garde' });
    expect(peutServir(f, 'p')).toMatchObject({ ok: false, raison: 'nid' });
    const refus = peutServir(f, 'g');
    if (refus.ok) throw new Error('attendu un refus');
    expect(texteDe(refus.message)).toBe(TEXTES_MARCHE.refus.garde.replace('{nom}', 'Biscotte'));
    expect(Object.keys(TEXTES_MARCHE.refus)).toEqual(
      expect.arrayContaining(['heros', 'garde', 'nid']),
    );
    expect(peutServir(avec(calme(), ne({ id: 'x' })), 'x')).toEqual({ ok: true });
  });

  it('servirVillageois : pièces, XP, le cochon et le villageois partent, le carnet garde sa page', () => {
    let f = attend(calme(), 'mamie-rose', { type: 'bebe' });
    f = avec(f, ne({ id: 'b', nom: 'Biscotte' }));
    f = {
      ...f,
      carnet: { ...f.carnet, types: { ...f.carnet.types, americain: 1 } },
      envie: { cochonId: 'b', nourriture: 'foin', debut: T0, fin: T0 + 90 * SEC },
      quete: { index: 2, progres: 0 },
    };
    const r = agir(
      f,
      { type: 'servirVillageois', villageoisId: 'mamie-rose', cochonId: 'b' },
      T0 + SEC,
    );
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(15);
    expect(r.ferme.xp).toBe(XP.vente);
    expect(r.ferme.cochons.map((c) => c.id)).not.toContain('b');
    expect(r.ferme.villageois).toEqual([]);
    expect(r.ferme.envie).toBeNull();
    expect(r.ferme.carnet).toEqual(f.carnet);
    expect(r.ferme.quete).toEqual({ index: 2, progres: 1 });
    expect(texteDe(r.message)).toContain(
      'Biscotte part vivre chez Mamie Rose. Elle a un grand jardin !',
    );
    expect(r.evenements.map((e) => e.type)).toContain('queteFinie');
  });

  it('un cochon hors commande se confie au prix de base', () => {
    let f = attend(calme(), 'tao', { type: 'type', race: 'abyssin' });
    f = avec(f, ne({ id: 'b' }));
    const r = agir(f, { type: 'servirVillageois', villageoisId: 'tao', cochonId: 'b' }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(MARCHE.prix.commun);
  });

  it('refus gentils : héros, gardé, au nid, villageois déjà reparti', () => {
    let f = attend(calme(), 'tao', { type: 'bebe' });
    f = avec(f, ne({ id: 'g', garde: true }));
    for (const [cochonId, texte] of [
      ['popcorn', TEXTES_MARCHE.refus.heros.replace('{nom}', 'Popcorn')],
      ['chocolat', TEXTES_MARCHE.refus.heros.replace('{nom}', 'Chocolat')],
    ] as const) {
      const r = agir(f, { type: 'servirVillageois', villageoisId: 'tao', cochonId }, T0);
      expect(r.ok).toBe(false);
      expect(texteDe(r.message)).toBe(texte);
      expect(r.ferme.cochons).toEqual(f.cochons);
      expect(r.ferme.pieces).toBe(0);
    }
    expect(agir(f, { type: 'servirVillageois', villageoisId: 'tao', cochonId: 'g' }, T0).ok).toBe(
      false,
    );
    const parti = agir(f, { type: 'servirVillageois', villageoisId: 'ines', cochonId: 'g' }, T0);
    expect(parti.ok).toBe(false);
  });

  it('Popcorn et Chocolat ne partent jamais au Pérou', () => {
    const f = calme();
    expect(agir(f, { type: 'perou', cochonId: 'popcorn' }, T0).ok).toBe(false);
    expect(agir(f, { type: 'perou', cochonId: 'chocolat' }, T0).ok).toBe(false);
  });

  it('garder : cœur cadenas, puis on peut libérer ; refusé pour les héros', () => {
    const f = avec(calme(), ne({ id: 'b', nom: 'Biscotte' }));
    const r = agir(f, { type: 'garder', cochonId: 'b', garde: true }, T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.cochons.find((c) => c.id === 'b')!.garde).toBe(true);
    expect(texteDe(r.message)).toBe(TEXTES_MARCHE.garder.garde.replace('{nom}', 'Biscotte'));
    const l = agir(r.ferme, { type: 'garder', cochonId: 'b', garde: false }, T0);
    expect(l.ferme.cochons.find((c) => c.id === 'b')!.garde).toBeUndefined();
    expect(texteDe(l.message)).toBe(TEXTES_MARCHE.garder.libre.replace('{nom}', 'Biscotte'));
    const h = agir(f, { type: 'garder', cochonId: 'popcorn', garde: false }, T0);
    expect(h.ok).toBe(false);
    expect(texteDe(h.message)).toBe(TEXTES_MARCHE.refus.heros.replace('{nom}', 'Popcorn'));
  });

  it('les pièces ne sont jamais négatives, un cochon n’est jamais à deux endroits (propriété)', () => {
    const ids = ['popcorn', 'chocolat', 'b1', 'b2', 'b3'];
    const arbAction: fc.Arbitrary<Action> = fc.oneof(
      fc.record({
        type: fc.constant('servirVillageois' as const),
        villageoisId: fc.constantFrom(...VILLAGEOIS.map((v) => v.id)),
        cochonId: fc.constantFrom(...ids),
      }),
      fc.record({
        type: fc.constant('acheter' as const),
        achat: fc.constantFrom('mangeoire', 'abreuvoir', 'cabane', 'cachetteMaison', 'enclos'),
      }),
      fc.record({
        type: fc.constant('garder' as const),
        cochonId: fc.constantFrom(...ids),
        garde: fc.boolean(),
      }),
      fc.constant({ type: 'recompenseQuete' as const }),
      fc.record({
        type: fc.constant('nourrir' as const),
        cochonId: fc.constantFrom(...ids),
        nourriture: fc.constantFrom('foin', 'legumes', 'granules'),
      }),
    );
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 200 }),
        fc.integer({ min: 0, max: 500 }),
        fc.array(fc.tuple(arbAction, fc.integer({ min: 0, max: 10 * MIN })), { maxLength: 25 }),
        (pieces, xp, suite) => {
          let f: Ferme = avec(
            { ...creerFerme(T0), pieces, xp },
            ne({ id: 'b1' }),
            ne({ id: 'b2', type: 'rex' }),
            ne({ id: 'b3', sexe: 'femelle' }),
          );
          let t = T0;
          for (const [a, dt] of suite) {
            t += dt;
            if (!f.cochons.some((c) => 'cochonId' in a && c.id === a.cochonId) && 'cochonId' in a)
              continue;
            const avant = f;
            f = agir(f, a, t).ferme;
            expect(f.pieces).toBeGreaterThanOrEqual(0);
            expect(Number.isInteger(f.pieces)).toBe(true);
            expect(f.xp).toBeGreaterThanOrEqual(avant.xp);
            const vus = f.cochons.map((c) => c.id);
            expect(new Set(vus).size).toBe(vus.length);
            expect(vus).toEqual(expect.arrayContaining(['popcorn', 'chocolat']));
            // Un cochon confié n'est plus à la ferme ; un villageois n'est qu'une fois à la barrière.
            expect(new Set(f.villageois.map((v) => v.id)).size).toBe(f.villageois.length);
            expect(FermeSchema.safeParse(f).success).toBe(true);
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

it('les réglages du marché viennent du contenu', () => {
  expect(SOINS.plafondHeures).toBeGreaterThan(0);
  expect(MARCHE.maxQuiAttendent).toBe(3);
});
