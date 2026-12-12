/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { AMIS, CHAMPIGNONS, REPRODUCTION, TYPES } from '@foliii/content';
import { CadeauSchema, FermeSchema } from '../../protocol/src/index';
import {
  avancerFerme,
  capaciteCabane,
  coupleDuNid,
  creerFerme,
  estAdulte,
  estHeros,
  evenementsEntre,
  memeFamille,
  migrerFerme,
  niveauDe,
  offrirCadeau,
  peutOffrir,
  peutServir,
  recevoirCadeau,
  retenirProgression,
  scoreClassement,
  type Cadeau,
  type Cochon,
  type CochonCadeau,
  type Ferme,
} from './index';

const SEC = 1_000;
const MIN = 60 * SEC;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;

let n = 0;
function bebe(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `bebe-${100 + n}`,
    nom: `Noisette`,
    satiete: 60,
    hydratation: 70,
    bonheur: 80,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'femelle',
    neLe: T0 - 5 * MIN,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}
const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({ ...f, cochons: [...f.cochons, ...cs] });

/** Pas d'arrivée ni d'envie avant longtemps. */
function calme(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    marche: { ...f.marche, prochaineArriveeLe: t + 1e6 * HEURE, prochaineEnvieLe: t + 1e6 * HEURE },
  };
}

const cadeauBebe = (p: Partial<CochonCadeau> = {}): Cadeau => ({
  type: 'cochon',
  cochon: {
    nom: 'Noisette',
    type: 'abyssin',
    sexe: 'femelle',
    ageMs: 5 * MIN,
    satiete: 60,
    hydratation: 70,
    bonheur: 80,
    ...p,
  },
});

function ok<R extends object>(r: R): Exclude<R, { erreur: unknown }> {
  if ('erreur' in r) throw new Error(`Erreur inattendue : ${String(r.erreur)}`);
  return r as Exclude<R, { erreur: unknown }>;
}

describe('peutOffrir', () => {
  it('accepte un bébé de la ferme', () => {
    const b = bebe();
    expect(peutOffrir(avec(calme(), b), b.id, T0)).toBe(true);
  });

  it('refuse les héros : Popcorn, Chocolat, et tout cochon d’Inde sans parents', () => {
    const f = calme();
    expect(peutOffrir(f, 'popcorn', T0)).toBe('heros');
    expect(peutOffrir(f, 'chocolat', T0)).toBe('heros');
    // Même un « bébé » de type héros ou sans parents reste un héros.
    const faux = bebe({ type: 'popcorn' });
    expect(peutOffrir(avec(f, faux), faux.id, T0)).toBe('heros');
  });

  it('refuse un adulte, un gardé, un absent', () => {
    const adulte = bebe({ neLe: T0 - ADULTE });
    const garde = bebe({ garde: true });
    const f = avec(calme(), adulte, garde);
    expect(peutOffrir(f, adulte.id, T0)).toBe('adulte');
    expect(peutOffrir(f, garde.id, T0)).toBe('garde');
    expect(peutOffrir(f, 'personne', T0)).toBe('absent');
  });

  it('refuse un cochon d’Inde au nid occupé', () => {
    const b = bebe();
    const f: Ferme = {
      ...avec(calme(), b),
      nid: {
        etat: 'occupe',
        parents: [b.id, 'chocolat'],
        debut: T0,
        finPrevue: T0 + HEURE,
        bonusMiniDefi: true,
        tresContents: false,
        graine: 1,
      },
    };
    expect(peutOffrir(f, b.id, T0)).toBe('nid');
  });

  it('ordre des refus : absent, héros, adulte, gardé, nid', () => {
    const adulteGarde = bebe({ neLe: T0 - ADULTE, garde: true });
    expect(peutOffrir(avec(calme(), adulteGarde), adulteGarde.id, T0)).toBe('adulte');
  });
});

describe('offrirCadeau', () => {
  it('un bébé quitte la ferme et devient un cadeau (âge, nom, besoins)', () => {
    const b = bebe({ nomDonne: true });
    const f = avec(calme(), b);
    const r = ok(offrirCadeau(f, { type: 'cochon', cochonId: b.id }, T0));
    expect(r.ferme.cochons.some((c) => c.id === b.id)).toBe(false);
    expect(r.cadeau).toEqual({
      type: 'cochon',
      cochon: {
        nom: 'Noisette',
        type: 'americain',
        sexe: 'femelle',
        ageMs: 5 * MIN,
        satiete: b.satiete,
        hydratation: b.hydratation,
        bonheur: b.bonheur,
        nomDonne: true,
      },
    });
    // Le carnet ne perd rien : la page reste obtenue.
    expect(r.ferme.carnet).toEqual(f.carnet);
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('l’envie du bébé offert disparaît', () => {
    const b = bebe();
    const f: Ferme = {
      ...avec(calme(), b),
      envie: { cochonId: b.id, nourriture: 'foin', debut: T0, fin: T0 + HEURE },
    };
    const r = ok(offrirCadeau(f, { type: 'cochon', cochonId: b.id }, T0));
    expect(r.ferme.envie).toBeNull();
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('refus : héros, adulte, gardé, absent (ferme inchangée)', () => {
    const adulte = bebe({ neLe: T0 - ADULTE });
    const garde = bebe({ garde: true });
    const f = avec(calme(), adulte, garde);
    const essai = (cochonId: string) => offrirCadeau(f, { type: 'cochon', cochonId }, T0);
    expect(essai('popcorn')).toEqual({ erreur: 'heros' });
    expect(essai('chocolat')).toEqual({ erreur: 'heros' });
    expect(essai(adulte.id)).toEqual({ erreur: 'adulte' });
    expect(essai(garde.id)).toEqual({ erreur: 'garde' });
    expect(essai('fantome')).toEqual({ erreur: 'absent' });
  });

  it('un bébé devenu adulte entre la sauvegarde et l’envoi est refusé', () => {
    const b = bebe({ neLe: T0 - 5 * MIN });
    const f = avec(calme(), b);
    const r = offrirCadeau(f, { type: 'cochon', cochonId: b.id }, T0 + ADULTE);
    expect(r).toEqual({ erreur: 'adulte' });
  });

  it('champignon : retiré du stock, refusé sans stock', () => {
    const f = { ...calme(), champignons: 2 };
    const r = ok(offrirCadeau(f, { type: 'champignon' }, T0));
    expect(r.cadeau).toEqual({ type: 'champignon' });
    expect(r.ferme.champignons).toBe(1);
    const vide = { ...calme(), champignons: 0, champignonsMajLe: T0 };
    expect(offrirCadeau(vide, { type: 'champignon' }, T0)).toEqual({
      erreur: 'plusDeChampignons',
    });
  });

  it('champignon offert depuis un stock plein : la recharge repart de maintenant', () => {
    const f = { ...calme(), champignons: CHAMPIGNONS.stockMax };
    const r = ok(offrirCadeau(f, { type: 'champignon' }, T0 + HEURE));
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax - 1);
    expect(r.ferme.champignonsMajLe).toBe(T0 + HEURE);
  });

  it('le temps avance d’abord jusqu’à maintenant (heure passée en paramètre)', () => {
    const b = bebe();
    const f = avec(calme(), b);
    const r = ok(offrirCadeau(f, { type: 'cochon', cochonId: b.id }, T0 + 2 * MIN));
    expect(r.ferme.majLe).toBe(T0 + 2 * MIN);
    if (r.cadeau.type !== 'cochon') throw new Error('cochon attendu');
    expect(r.cadeau.cochon.ageMs).toBe(7 * MIN);
  });
});

describe('recevoirCadeau', () => {
  it('le bébé arrive : nouvel id local, âge gardé, fiche « Cadeau de Lulu »', () => {
    const f = calme();
    const r = ok(recevoirCadeau(f, cadeauBebe(), 'Lulu', 'c-42', T0));
    const recu = r.ferme.cochons.find((c) => !f.cochons.some((x) => x.id === c.id))!;
    expect(recu.id).toBe(`bebe-${f.prochainId}`);
    expect(r.ferme.prochainId).toBe(f.prochainId + 1);
    expect(recu.offertPar).toBe('Lulu');
    expect(recu.nom).toBe('Noisette');
    expect(recu.type).toBe('abyssin');
    expect(recu.neLe).toBe(T0 - 5 * MIN);
    expect(estAdulte(recu, T0)).toBe(false);
    expect(estAdulte(recu, T0 + ADULTE - 5 * MIN)).toBe(true);
    expect(recu.parents).toEqual(['ami:c-42:a', 'ami:c-42:b']);
    expect(recu.dernierCalinLe).toBe(0);
    expect(estHeros(recu)).toBe(false);
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('l’âge est celui du départ, même si le cadeau a attendu longtemps dans la boîte', () => {
    const tard = T0 + 3 * 24 * HEURE;
    const r = ok(recevoirCadeau(calme(), cadeauBebe({ ageMs: 4 * MIN }), 'Lulu', 'x', tard));
    const recu = r.ferme.cochons.find((c) => c.offertPar)!;
    expect(tard - recu.neLe).toBe(4 * MIN);
    expect(estAdulte(recu, tard)).toBe(false);
  });

  it('ids sans collision, même si bebe-N est déjà pris', () => {
    const f = avec(calme(), bebe({ id: 'bebe-1' }), bebe({ id: 'bebe-2' }));
    const r1 = ok(recevoirCadeau(f, cadeauBebe(), 'Lulu', 'a', T0));
    const r2 = ok(recevoirCadeau(r1.ferme, cadeauBebe(), 'Lulu', 'b', T0));
    const ids = r2.ferme.cochons.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('bebe-3');
    expect(ids).toContain('bebe-4');
  });

  it('carnet : nouvelle page annoncée, compteur augmenté ; pas une naissance', () => {
    const f = calme();
    const r = ok(recevoirCadeau(f, cadeauBebe({ type: 'abyssin' }), 'Lulu', 'c', T0));
    expect(r.ferme.carnet.types.abyssin).toBe(1);
    const evts = evenementsEntre(f, r.ferme).map((e) => e.type);
    expect(evts).toContain('nouvellePage');
    expect(evts).not.toContain('naissance');
    expect(r.ferme.xp).toBe(f.xp);
    // Un second abyssin : le compteur monte, pas de nouvelle page.
    const r2 = ok(recevoirCadeau(r.ferme, cadeauBebe({ type: 'abyssin' }), 'Lulu', 'd', T0));
    expect(r2.ferme.carnet.types.abyssin).toBe(2);
    expect(evenementsEntre(r.ferme, r2.ferme).map((e) => e.type)).not.toContain('nouvellePage');
  });

  it('aucune XP de naissance quand le temps avance après la réception', () => {
    const f = calme();
    const r = ok(recevoirCadeau(f, cadeauBebe(), 'Lulu', 'c', T0));
    expect(avancerFerme(r.ferme, T0 + MIN).xp).toBe(f.xp);
  });

  it('famille au nid : le bébé reçu n’est parent ni frère de personne ici, ses petits si', () => {
    const local = bebe({ id: 'bebe-1', sexe: 'male', parents: ['popcorn', 'chocolat'] });
    const f = avec(calme(), local);
    const r1 = ok(recevoirCadeau(f, cadeauBebe({ sexe: 'femelle' }), 'Lulu', 'c1', T0));
    const r2 = ok(recevoirCadeau(r1.ferme, cadeauBebe(), 'Lulu', 'c2', T0));
    const [a, b] = r2.ferme.cochons.filter((c) => c.offertPar);
    expect(memeFamille(a!, local)).toBe(false);
    expect(memeFamille(a!, b!)).toBe(false);
    for (const h of r2.ferme.cochons.filter((c) => !c.parents)) {
      expect(memeFamille(a!, h)).toBe(false);
    }
    // Aucun parent factice ne colle à un id local.
    const ids = new Set(r2.ferme.cochons.map((c) => c.id));
    expect(a!.parents!.some((p) => ids.has(p))).toBe(false);
    // Un petit du bébé reçu est bien de sa famille.
    const petit = bebe({ parents: [a!.id, local.id] });
    expect(memeFamille(petit, a!)).toBe(true);
    expect(memeFamille(petit, local)).toBe(true);
  });

  it('famille au nid : devenu adulte, le bébé reçu peut former un duo avec un local', () => {
    const local = bebe({
      id: 'bebe-1',
      sexe: 'male',
      neLe: T0 - 2 * ADULTE,
      satiete: 100,
      hydratation: 100,
      bonheur: 100,
    });
    const f: Ferme = {
      ...avec(calme(), local),
      cochons: [local],
      nid: { etat: 'prepare', bonusMiniDefi: true, graine: 3 },
    };
    const cadeau = cadeauBebe({ sexe: 'femelle', satiete: 100, hydratation: 100, bonheur: 100 });
    const r = ok(recevoirCadeau(f, cadeau, 'Lulu', 'c', T0));
    const recu = r.ferme.cochons.find((c) => c.offertPar)!;
    const plusTard = T0 + ADULTE;
    const g: Ferme = {
      ...r.ferme,
      cochons: r.ferme.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
    };
    expect(coupleDuNid(g, plusTard)).toEqual({ ok: true, maleId: local.id, femelleId: recu.id });
  });

  it('cabane pleine : erreur, ferme inchangée', () => {
    const f = calme();
    const places = capaciteCabane(f) - f.cochons.length;
    const pleine = avec(f, ...Array.from({ length: places }, () => bebe()));
    expect(recevoirCadeau(pleine, cadeauBebe(), 'Lulu', 'c', T0)).toEqual({
      erreur: 'cabanePleine',
    });
  });

  it('cabane pleine après une naissance pendant l’absence : le temps avance d’abord', () => {
    const f = calme();
    const places = capaciteCabane(f) - f.cochons.length;
    // Une place libre, mais une portée qui naît avant `maintenant` la remplit.
    const presque = avec(f, ...Array.from({ length: places - 1 }, () => bebe()));
    const g: Ferme = {
      ...presque,
      nid: {
        etat: 'occupe',
        parents: ['popcorn', 'chocolat'],
        debut: T0 - HEURE,
        finPrevue: T0 + MIN,
        bonusMiniDefi: true,
        tresContents: false,
        graine: 1,
      },
    };
    expect(recevoirCadeau(g, cadeauBebe(), 'Lulu', 'c', T0 + 2 * MIN)).toEqual({
      erreur: 'cabanePleine',
    });
  });

  it('champignon : +1 au stock, même au-delà du maximum (c’est un cadeau, comme le Pérou)', () => {
    const f = { ...calme(), champignons: 1 };
    expect(ok(recevoirCadeau(f, { type: 'champignon' }, 'Lulu', 'c', T0)).ferme.champignons).toBe(
      2,
    );
    const plein = { ...calme(), champignons: CHAMPIGNONS.stockMax };
    const r = ok(recevoirCadeau(plein, { type: 'champignon' }, 'Lulu', 'c', T0));
    expect(r.ferme.champignons).toBe(CHAMPIGNONS.stockMax + 1);
    expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
  });

  it('un cadeau impossible (héros, type inconnu, nom réservé) ne casse rien', () => {
    const f = calme();
    expect(recevoirCadeau(f, cadeauBebe({ type: 'popcorn' }), 'Lulu', 'c', T0)).toEqual({
      erreur: 'cadeauImpossible',
    });
    expect(
      recevoirCadeau(f, cadeauBebe({ type: 'licorne' as 'americain' }), 'Lulu', 'c', T0),
    ).toEqual({ erreur: 'cadeauImpossible' });
    // Nom réservé ou abîmé : un nom au hasard, le cadeau arrive quand même.
    const r = ok(recevoirCadeau(f, cadeauBebe({ nom: 'Popcorn' }), 'Lulu', 'c', T0));
    const recu = r.ferme.cochons.find((c) => c.offertPar)!;
    expect(recu.nom).not.toBe('Popcorn');
    expect(recu.nom.length).toBeGreaterThan(0);
  });

  it('un bébé reçu peut repartir chez un autre copain ou chez un villageois', () => {
    const r = ok(recevoirCadeau(calme(), cadeauBebe(), 'Lulu', 'c', T0));
    const recu = r.ferme.cochons.find((c) => c.offertPar)!;
    expect(peutOffrir(r.ferme, recu.id, T0)).toBe(true);
    expect(peutServir(r.ferme, recu.id).ok).toBe(true);
  });

  it('pseudo trop long : coupé à 16 caractères', () => {
    const r = ok(recevoirCadeau(calme(), cadeauBebe(), 'A'.repeat(30), 'c', T0));
    expect(r.ferme.cochons.find((c) => c.offertPar)!.offertPar).toBe('A'.repeat(16));
  });

  it('migrerFerme garde `offertPar`', () => {
    const r = ok(recevoirCadeau(calme(), cadeauBebe(), 'Lulu', 'c', T0));
    const m = migrerFerme(JSON.parse(JSON.stringify(r.ferme)) as unknown);
    expect(m?.cochons.find((c) => c.offertPar)?.offertPar).toBe('Lulu');
  });

  it('aller-retour : offrir chez l’un puis recevoir chez l’autre garde l’âge exact', () => {
    const b = bebe({ neLe: T0 - 7 * MIN, type: 'teddy' });
    const donneur = avec(calme(), b);
    const o = ok(offrirCadeau(donneur, { type: 'cochon', cochonId: b.id }, T0));
    // Le cadeau passe le schéma strict du protocole, tel quel.
    expect(CadeauSchema.parse(o.cadeau)).toEqual(o.cadeau);
    const plusTard = T0 + 5 * HEURE;
    const r = ok(recevoirCadeau(calme(), o.cadeau, 'Lulu', 'c', plusTard));
    const recu = r.ferme.cochons.find((c) => c.offertPar)!;
    expect(plusTard - recu.neLe).toBe(7 * MIN);
    expect(recu.type).toBe('teddy');
  });
});

describe('propriétés', () => {
  const T = TYPES.filter((t) => t.source === 'naissance' && t.obtenable).map((t) => t.id);

  it('un cochon d’Inde n’est jamais à deux endroits ; la cabane ne déborde jamais', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            type: fc.constantFrom(...T),
            ageMs: fc.integer({ min: 0, max: 10 * ADULTE }),
            id: fc.string({ minLength: 1, maxLength: 12 }),
          }),
          { maxLength: 15 },
        ),
        (cadeaux) => {
          let f = calme();
          for (const c of cadeaux) {
            const r = recevoirCadeau(f, cadeauBebe(c), 'Lulu', c.id, T0);
            if ('ferme' in r) f = r.ferme;
            const ids = f.cochons.map((x) => x.id);
            expect(new Set(ids).size).toBe(ids.length);
            expect(f.cochons.length).toBeLessThanOrEqual(capaciteCabane(f));
          }
          expect(FermeSchema.safeParse(f).success).toBe(true);
        },
      ),
    );
  });

  it('les champignons ne sont jamais négatifs', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5 }), fc.integer({ min: 0, max: 10 }), (s, k) => {
        let f: Ferme = { ...calme(), champignons: s, champignonsMajLe: T0 };
        for (let i = 0; i < k; i++) {
          const r = offrirCadeau(f, { type: 'champignon' }, T0);
          if ('ferme' in r) f = r.ferme;
          expect(f.champignons).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });

  it('jamais un héros offert, quelle que soit l’heure', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('popcorn', 'chocolat'),
        fc.integer({ min: 0, max: 1e9 }),
        (id, dt) => {
          expect(offrirCadeau(calme(), { type: 'cochon', cochonId: id }, T0 + dt)).toEqual({
            erreur: 'heros',
          });
        },
      ),
    );
  });
});

describe('classement', () => {
  it('scoreClassement : XP, niveau et pages obtenues du carnet', () => {
    const f = {
      ...calme(),
      xp: 120,
      carnet: { types: { popcorn: 1, chocolat: 2, teddy: 0 }, recettes: [] },
    };
    expect(scoreClassement(f)).toEqual({ xp: 120, niveau: niveauDe(120).niveau, carnet: 2 });
  });

  it('retenirProgression sans précédent : avance de départ', () => {
    const { xpDepart, carnetDepart } = AMIS.plafonds;
    const petit = { ...calme(), xp: 0 };
    expect(retenirProgression(null, petit, 0)).toEqual({
      xp: 0,
      carnet: 2 > carnetDepart ? carnetDepart : 2,
    });
    const gros = {
      ...calme(),
      xp: xpDepart + 1_000_000,
      carnet: { types: Object.fromEntries(TYPES.map((t) => [t.id, 1])), recettes: [] },
    };
    expect(retenirProgression(null, gros, 10 * HEURE)).toEqual({
      xp: xpDepart,
      carnet: Math.min(TYPES.length, carnetDepart),
    });
  });

  it('retenirProgression avec précédent : plafond par heure écoulée', () => {
    const { xpParHeure, carnetParHeure } = AMIS.plafonds;
    const gros = {
      ...calme(),
      xp: 1_000_000,
      carnet: { types: Object.fromEntries(TYPES.map((t) => [t.id, 1])), recettes: [] },
    };
    const prec = { xp: 10, carnet: 2 };
    const r = retenirProgression(prec, gros, 2 * HEURE);
    expect(r.xp).toBeCloseTo(10 + 2 * xpParHeure);
    expect(r.carnet).toBeCloseTo(Math.min(TYPES.length, 2 + 2 * carnetParHeure));
    // Honnête : la valeur de la ferme, telle quelle.
    const honnete = { ...calme(), xp: 12 };
    expect(retenirProgression(prec, honnete, 2 * HEURE)).toEqual({ xp: 12, carnet: 2 });
    // Temps négatif ou invalide : rien de plus que le précédent.
    expect(retenirProgression(prec, gros, -HEURE)).toEqual(prec);
    expect(retenirProgression(prec, gros, Number.NaN)).toEqual(prec);
  });

  it('sauvegardes fréquentes : la somme des petits pas vaut un grand pas', () => {
    const { xpParHeure } = AMIS.plafonds;
    const gros = { ...calme(), xp: 1_000_000 };
    let r = { xp: 0, carnet: 2 };
    for (let i = 0; i < 60; i++) r = retenirProgression(r, gros, MIN);
    expect(r.xp).toBeCloseTo(xpParHeure);
  });

  it('propriété : jamais au-dessus de la ferme, jamais négatif', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1e7 }),
        fc.integer({ min: 0, max: 1e7 }),
        fc.integer({ min: 0, max: 30 }),
        fc.double({ min: -1e9, max: 1e10, noNaN: true }),
        (xp, px, pc, dt) => {
          const f = { ...calme(), xp };
          const r = retenirProgression({ xp: px, carnet: pc }, f, dt);
          const s = scoreClassement(f);
          expect(r.xp).toBeGreaterThanOrEqual(0);
          expect(r.carnet).toBeGreaterThanOrEqual(0);
          expect(r.xp).toBeLessThanOrEqual(s.xp);
          expect(r.carnet).toBeLessThanOrEqual(s.carnet);
        },
      ),
    );
  });
});
