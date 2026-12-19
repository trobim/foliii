/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { REPRODUCTION, SOINS, TEXTES, TYPES, type TypeId } from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  actionsNid,
  agir,
  apparenceNid,
  avancerFerme,
  chancesBebe,
  coupleDuNid,
  creerFerme,
  evenementsEntre,
  messageNid,
  migrerFerme,
  texteDe,
  type Action,
  type Cochon,
  type Ferme,
  type Message,
} from './index';

const MIN = 60_000;
const HEURE = 60 * MIN;
const T0 = 1_000 * HEURE;
const GESTATION = REPRODUCTION.gestationMinutes * MIN;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;
const PAUSE = REPRODUCTION.pauseMinutes * MIN;
const CAPACITE = REPRODUCTION.capaciteCabane;
const INVITATION = REPRODUCTION.invitationCalinMinutes * MIN;

/** Ferme heureuse : tout le monde à 100, cabane propre. */
function heureuse(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
  };
}

/** Ferme triste : personne n'est assez content pour venir au nid. */
function triste(t = T0): Ferme {
  const f = creerFerme(t);
  return { ...f, cochons: f.cochons.map((c) => ({ ...c, bonheur: 0, satiete: 40 })) };
}

let n = 0;
/** Un cochon d'Inde né à la ferme, adulte, très content ; parents fictifs uniques par défaut. */
function ne(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `t-${n}`,
    nom: `Test${n}`,
    satiete: 100,
    hydratation: 100,
    bonheur: 100,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'male',
    neLe: T0 - ADULTE,
    parents: [`pere-${n}`, `mere-${n}`],
    ...p,
  };
}

const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({ ...f, cochons: [...f.cochons, ...cs] });
const sans = (f: Ferme, ...ids: string[]): Ferme => ({
  ...f,
  cochons: f.cochons.filter((c) => !ids.includes(c.id)),
});
const modifie = (f: Ferme, id: string, p: Partial<Cochon>): Ferme => ({
  ...f,
  cochons: f.cochons.map((c) => (c.id === id ? { ...c, ...p } : c)),
});
const preparer = (graine = 1, miniDefiReussi = true): Action => ({
  type: 'preparerNid',
  miniDefiReussi,
  graine,
});

/** Tous les textes d'un message, suite comprise. */
const MOTS_INTERDITS = ['couple', 'sexe', 'partenaire', 'recette', '💞'];
function sansMotInterdit(m: Message) {
  const texte = texteDe(m).toLowerCase();
  for (const mot of MOTS_INTERDITS) expect(texte).not.toContain(mot);
}

describe('le nid à 3 états', () => {
  it('une nouvelle ferme a un nid vide (plat), en version 6', () => {
    const f = creerFerme(T0);
    expect(f.version).toBe(6);
    expect(f.nid).toEqual({ etat: 'vide' });
    expect(apparenceNid(f)).toBe('plat');
    expect(actionsNid(f)).toEqual(['preparerNid']);
    expect(texteDe(messageNid(f, T0))).toBe(TEXTES.reproduction.nidPlat);
  });

  it('mini-défi réussi : nid doré, le duo s’installe tout de suite', () => {
    const r = agir(heureuse(), preparer(42, true), T0);
    expect(r.ok).toBe(true);
    expect(texteDe(r.message)).toBe(TEXTES.reproduction.nidDore);
    expect(r.ferme.nid).toEqual({
      etat: 'occupe',
      parents: ['popcorn', 'chocolat'],
      debut: T0,
      finPrevue: T0 + GESTATION,
      bonusMiniDefi: true,
      tresContents: true,
      graine: 42,
    });
    expect(apparenceNid(r.ferme)).toBe('occupe');
    expect(actionsNid(r.ferme)).toEqual([]);
    const installation = r.evenements.find((e) => e.type === 'installation');
    expect(installation).toMatchObject({ parents: ['popcorn', 'chocolat'] });
    expect(texteDe(installation!.message)).toBe('Popcorn et Chocolat font la sieste au nid 💤');
  });

  it('mini-défi raté : rien ne change, Piquou propose de retenter', () => {
    const f = heureuse();
    const r = agir(f, preparer(7, false), T0);
    expect(r.ok).toBe(false);
    expect(r.message).toEqual({ groupe: 'reproduction', cle: 'nidPasReussi', valeurs: {} });
    expect(texteDe(r.message)).toBe(TEXTES.reproduction.nidPasReussi);
    expect(r.ferme).toEqual(f);
    expect(r.evenements).toEqual([]);
    expect(apparenceNid(r.ferme)).toBe('plat');
    expect(actionsNid(r.ferme)).toEqual(['preparerNid']);
    // On rejoue, on réussit : nid doré.
    expect(agir(r.ferme, preparer(7, true), T0).ferme.nid).toMatchObject({ bonusMiniDefi: true });
  });

  it('vieille sauvegarde : un nid préparé sans bonus reste valable et s’affiche doré', () => {
    const f: Ferme = { ...triste(), nid: { etat: 'prepare', bonusMiniDefi: false, graine: 3 } };
    FermeSchema.parse(f);
    expect(apparenceNid(f)).toBe('dore');
    expect(actionsNid(f)).toEqual(['defaireNid']);
    expect(agir(f, { type: 'defaireNid' }, T0).ferme.nid).toEqual({ etat: 'vide' });
  });

  it('sans duo possible, le nid préparé attend sans limite et Piquou dit pourquoi', () => {
    const f = triste();
    const r = agir(f, preparer(3, true), T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.nid).toEqual({ etat: 'prepare', bonusMiniDefi: true, graine: 3 });
    expect(apparenceNid(r.ferme)).toBe('dore');
    expect(actionsNid(r.ferme)).toEqual(['defaireNid']);
    expect(r.evenements).toEqual([]);
    expect(texteDe(messageNid(r.ferme, T0))).toBe(
      `${TEXTES.reproduction.nidAttend} ${TEXTES.reproduction.attentePasContents}`,
    );
    // Il ne se gâte jamais : une semaine plus tard, toujours préparé.
    const g = avancerFerme(r.ferme, T0 + 7 * 24 * HEURE);
    expect(g.nid).toEqual(r.ferme.nid);
  });

  it('le duo s’installe dès qu’il est possible : après un coup de balai', () => {
    const base = heureuse();
    let f: Ferme = {
      ...base,
      proprete: 0,
      cochons: base.cochons.map((c) => ({ ...c, hydratation: 40, bonheur: 50 })),
    };
    expect(coupleDuNid(f, T0)).toEqual({ ok: false, raison: 'attentePasContents' });
    f = agir(f, preparer(5), T0).ferme;
    expect(f.nid.etat).toBe('prepare');
    const r = agir(f, { type: 'nettoyer' }, T0 + MIN);
    expect(r.ok).toBe(true);
    expect(r.ferme.nid).toMatchObject({ etat: 'occupe', debut: T0 + MIN, graine: 5 });
    expect(r.evenements.map((e) => e.type)).toEqual(['installation']);
  });

  it('le duo s’installe au retour quand la pause est finie (temps calculé)', () => {
    const f = heureuse();
    const enPause = {
      ...f,
      cochons: f.cochons.map((c) => ({ ...c, pauseJusquA: T0 + PAUSE })),
    };
    const g = agir(enPause, preparer(9), T0).ferme;
    expect(g.nid.etat).toBe('prepare');
    expect(texteDe(messageNid(g, T0))).toContain(TEXTES.reproduction.attenteEnPause);
    const h = avancerFerme(g, T0 + PAUSE + MIN);
    expect(h.nid).toMatchObject({ etat: 'occupe', debut: T0 + PAUSE + MIN });
    // Le marché (J3) annonce aussi des villageois et des envies : ici, seul le nid compte.
    const j3 = ['villageoisArrive', 'villageoisParti', 'enviePropose', 'niveauGagne', 'queteFinie'];
    const ev = evenementsEntre(g, h).filter((e) => !j3.includes(e.type));
    expect(ev.map((e) => e.type)).toEqual(['installation']);
  });

  it('naissance : surprise dans le nid, puis le nid redevient plat', () => {
    const f = agir(heureuse(), preparer(7, true), T0).ferme;
    const g = avancerFerme(f, T0 + GESTATION);
    expect(g.nid).toEqual({ etat: 'vide' });
    expect(g.cochons.length).toBeGreaterThan(2);
    const ev = evenementsEntre(f, g);
    const naissance = ev.find((e) => e.type === 'naissance')!;
    expect(texteDe(naissance.message)).toMatch(/^Surprise dans le nid !/);
    const plat = ev.find((e) => e.type === 'nidDefait');
    expect(texteDe(plat!.message)).toBe(TEXTES.reproduction.nidApresNaissance);
    // Une seule portée : rien de plus, même bien plus tard.
    const h = avancerFerme(g, T0 + 10 * HEURE);
    expect(h.cochons).toHaveLength(g.cochons.length);
    expect(h.nid).toEqual({ etat: 'vide' });
  });

  it('défaire le nid préparé : gratuit, il redevient plat', () => {
    const f = agir(triste(), preparer(1, true), T0).ferme;
    const r = agir(f, { type: 'defaireNid' }, T0 + MIN);
    expect(r.ok).toBe(true);
    expect(r.ferme.nid).toEqual({ etat: 'vide' });
    expect(texteDe(r.message)).toBe(TEXTES.reproduction.nidDefait);
    expect(r.ferme.champignons).toBe(f.champignons);
  });

  it('refus gentils : défaire un nid plat ou occupé, préparer un nid déjà prêt', () => {
    const plat = creerFerme(T0);
    const r1 = agir(plat, { type: 'defaireNid' }, T0);
    expect(r1.ok).toBe(false);
    expect(r1.ferme.nid).toEqual({ etat: 'vide' });
    expect(texteDe(r1.message)).toBe(TEXTES.reproduction.nidPlat);

    const occupe = agir(heureuse(), preparer(1), T0).ferme;
    const r2 = agir(occupe, { type: 'defaireNid' }, T0 + MIN);
    expect(r2.ok).toBe(false);
    expect(r2.ferme.nid).toEqual(occupe.nid);
    const r3 = agir(occupe, preparer(2, true), T0 + MIN);
    expect(r3.ok).toBe(false);
    expect(r3.ferme.nid).toEqual(occupe.nid);
    expect(texteDe(r3.message)).toContain('sieste au nid');

    const prepare = agir(triste(), preparer(1), T0).ferme;
    const r4 = agir(prepare, preparer(2, true), T0);
    expect(r4.ok).toBe(false);
    expect(r4.ferme.nid).toEqual(prepare.nid);
  });

  it('messageNid pendant la sieste : minutes restantes, puis « bientôt »', () => {
    const f = agir(heureuse(), preparer(1), T0).ferme;
    expect(texteDe(messageNid(f, T0))).toBe('Chut, sieste au nid 💤 Bébés dans 3 min');
    expect(texteDe(messageNid(f, T0 + GESTATION - 30_000))).toBe(
      TEXTES.reproduction.nidSiesteBientot,
    );
  });

  it('jamais un parent au nid ne part au Pérou', () => {
    const m = ne({ id: 'm', sexe: 'male' });
    const fe = ne({ id: 'fe', sexe: 'femelle' });
    const f = avec(sans(heureuse(), 'popcorn', 'chocolat'), m, fe);
    const g = agir(f, preparer(1), T0).ferme;
    expect(g.nid).toMatchObject({ etat: 'occupe', parents: ['m', 'fe'] });
    const r = agir(g, { type: 'perou', cochonId: 'fe' }, T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.cochons.map((c) => c.id)).toContain('fe');
  });
});

describe('coupleDuNid : qui s’installe', () => {
  it('Popcorn et Chocolat contents', () => {
    expect(coupleDuNid(heureuse(), T0)).toEqual({
      ok: true,
      maleId: 'popcorn',
      femelleId: 'chocolat',
    });
  });

  it('raisons d’attente, la première qui bloque', () => {
    const plein = avec(heureuse(), ...Array.from({ length: CAPACITE - 2 }, () => ne({ neLe: T0 })));
    expect(coupleDuNid(plein, T0)).toEqual({ ok: false, raison: 'attenteCabanePleine' });

    const bebes = avec(
      sans(heureuse(), 'popcorn', 'chocolat'),
      ne({ neLe: T0 }),
      ne({ sexe: 'femelle', neLe: T0 }),
    );
    expect(coupleDuNid(bebes, T0)).toEqual({ ok: false, raison: 'attentePasAdultes' });

    expect(coupleDuNid(triste(), T0)).toEqual({ ok: false, raison: 'attentePasContents' });

    const pause = modifie(heureuse(), 'chocolat', { pauseJusquA: T0 + 1 });
    expect(coupleDuNid(pause, T0)).toEqual({ ok: false, raison: 'attenteEnPause' });
    expect(coupleDuNid(pause, T0 + 1).ok).toBe(true);

    const males = avec(sans(heureuse(), 'chocolat'), ne());
    expect(coupleDuNid(males, T0)).toEqual({ ok: false, raison: 'attentePasDeCopains' });
  });

  it('jamais en famille : parent × enfant, frères et sœurs, demi-frères et sœurs', () => {
    // Seuls des duos en famille sont possibles : Popcorn et Chocolat en pause.
    const base = {
      ...heureuse(),
      cochons: heureuse().cochons.map((c) => ({ ...c, pauseJusquA: T0 + PAUSE })),
    };
    const fille = ne({ id: 'fille', sexe: 'femelle', parents: ['popcorn', 'chocolat'] });
    const fils = ne({ id: 'fils', sexe: 'male', parents: ['popcorn', 'chocolat'] });
    const demi = ne({ id: 'demi', sexe: 'male', parents: ['popcorn', 'autre'] });
    const sansPause = (f: Ferme) => ({
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'chocolat' ? c : { ...c, pauseJusquA: undefined })),
    });
    // Popcorn × sa fille.
    expect(coupleDuNid(sansPause(avec(base, fille)), T0).ok).toBe(false);
    // Frère et sœur.
    expect(coupleDuNid(avec(base, fille, fils), T0).ok).toBe(false);
    // Demi-frère et demi-sœur (un parent commun).
    expect(coupleDuNid(avec(base, fille, demi), T0).ok).toBe(false);
    // Un copain sans lien : oui.
    const copain = ne({ id: 'copain', sexe: 'male' });
    expect(coupleDuNid(avec(base, fille, copain), T0)).toEqual({
      ok: true,
      maleId: 'copain',
      femelleId: 'fille',
    });
  });

  it('le mâle et la femelle câlinés il y a moins de 10 min passent avant les plus contents', () => {
    const a = ne({ id: 'a', sexe: 'male', bonheur: 70, dernierCalinLe: T0 - 5 * MIN });
    const b = ne({ id: 'b', sexe: 'femelle', bonheur: 70, dernierCalinLe: T0 - 3 * MIN });
    const f = avec(heureuse(), a, b);
    expect(coupleDuNid(f, T0)).toEqual({ ok: true, maleId: 'a', femelleId: 'b' });
    // Le câlin le plus récent gagne ; à égalité, le deuxième câlin compte.
    const c = ne({ id: 'c', sexe: 'male', bonheur: 100, dernierCalinLe: 0 });
    expect(coupleDuNid(avec(f, c), T0)).toEqual({ ok: true, maleId: 'a', femelleId: 'b' });
    // Trop ancien : retour à la paire la plus contente.
    expect(coupleDuNid(f, T0 + INVITATION + 3 * MIN)).toEqual({
      ok: true,
      maleId: 'popcorn',
      femelleId: 'chocolat',
    });
    // Un seul câliné : il vient avec le plus content de l'autre côté.
    const seul = modifie(f, 'b', { dernierCalinLe: 0 });
    expect(coupleDuNid(seul, T0)).toEqual({ ok: true, maleId: 'a', femelleId: 'chocolat' });
  });

  it('sans câlin récent : la paire la plus contente, puis la plus ancienne', () => {
    const a = ne({ id: 'a', sexe: 'male' });
    const b = ne({ id: 'b', sexe: 'femelle' });
    const f = avec(heureuse(), a, b);
    // Tous à 100 : Popcorn et Chocolat sont les plus anciens (nés avant).
    const vieux = {
      ...f,
      cochons: f.cochons.map((c) => (c.parents ? c : { ...c, neLe: T0 - 100 * ADULTE })),
    };
    expect(coupleDuNid(vieux, T0)).toEqual({ ok: true, maleId: 'popcorn', femelleId: 'chocolat' });
    // Popcorn moins content : a prend sa place.
    expect(coupleDuNid(modifie(vieux, 'popcorn', { bonheur: 70 }), T0)).toEqual({
      ok: true,
      maleId: 'a',
      femelleId: 'chocolat',
    });
  });
});

describe('invariants du nid (propriétés)', () => {
  const arbCochon = (i: number) =>
    fc.record({
      sexe: fc.constantFrom('male' as const, 'femelle' as const),
      bonheur: fc.integer({ min: 0, max: 100 }),
      calin: fc.option(fc.integer({ min: 0, max: 20 * MIN }), { nil: undefined }),
      age: fc.integer({ min: 0, max: 2 * ADULTE }),
      pause: fc.boolean(),
      pere: fc.integer({ min: 0, max: i + 1 }),
      mere: fc.integer({ min: 0, max: i + 1 }),
    });
  /** Ferme au hasard : liens de famille entre cochons d'Inde présents ou partis. */
  const arbFerme = fc
    .array(fc.nat(), { minLength: 0, maxLength: CAPACITE - 2 })
    .chain((xs) => fc.tuple(...xs.map((_, i) => arbCochon(i))))
    .map((specs) => {
      const f = heureuse();
      const ids = ['popcorn', 'chocolat', ...specs.map((_, i) => `c${i}`)];
      const enfants: Cochon[] = specs.map((s, i) => ({
        id: `c${i}`,
        nom: `C${i}`,
        satiete: 100,
        hydratation: 100,
        bonheur: s.bonheur,
        dernierCalinLe: s.calin === undefined ? 0 : T0 - s.calin,
        type: 'americain' as TypeId,
        sexe: s.sexe,
        neLe: T0 - s.age,
        parents: [ids[s.pere] ?? 'parti', ids[s.mere] ?? 'parti'] as [string, string],
        ...(s.pause ? { pauseJusquA: T0 + PAUSE } : {}),
      }));
      return avec(f, ...enfants);
    });

  it('le duo choisi est toujours un mâle et une femelle éligibles, jamais de la même famille', () => {
    fc.assert(
      fc.property(arbFerme, (f) => {
        const r = coupleDuNid(f, T0);
        expect(coupleDuNid(f, T0)).toEqual(r); // déterministe
        if (!r.ok) {
          expect(Object.keys(TEXTES.reproduction)).toContain(r.raison);
          return;
        }
        const m = f.cochons.find((c) => c.id === r.maleId)!;
        const fe = f.cochons.find((c) => c.id === r.femelleId)!;
        expect(m.sexe).toBe('male');
        expect(fe.sexe).toBe('femelle');
        expect(f.cochons.length).toBeLessThan(CAPACITE);
        const parentsM: string[] = m.parents ?? [];
        const parentsF: string[] = fe.parents ?? [];
        expect(parentsM).not.toContain(fe.id);
        expect(parentsF).not.toContain(m.id);
        const communs = parentsM.filter((p) => parentsF.includes(p));
        expect(communs).toEqual([]);
      }),
    );
  });

  it('aucune naissance sans nid préparé ; une portée au plus par nid préparé', () => {
    const pas = fc.record({
      genre: fc.constantFrom('calin', 'nettoyer', 'preparer', 'defaire', 'attendre'),
      choix: fc.nat(),
      graine: fc.integer(),
      defi: fc.boolean(),
      dt: fc.integer({ min: 0, max: 3 * HEURE }),
    });
    fc.assert(
      fc.property(fc.array(pas, { maxLength: 30 }), (suite) => {
        let f = heureuse();
        let t = T0;
        let preparations = 0;
        let portees = 0;
        for (const p of suite) {
          t += p.dt;
          const c = f.cochons[p.choix % f.cochons.length]!;
          const avant = f;
          let action: Action | null = null;
          if (p.genre === 'calin') action = { type: 'calin', cochonId: c.id };
          if (p.genre === 'nettoyer') action = { type: 'nettoyer' };
          if (p.genre === 'preparer') action = preparer(p.graine, p.defi);
          if (p.genre === 'defaire') action = { type: 'defaireNid' };
          if (action) {
            const r = agir(f, action, t);
            if (action.type === 'preparerNid' && r.ok) preparations += 1;
            f = r.ferme;
            ActionSchema.parse(action);
          } else {
            f = avancerFerme(f, t);
          }
          portees += evenementsEntre(avant, f).filter((e) => e.type === 'naissance').length;
          // Cochons gardés contents pour que les naissances aient lieu.
          f = {
            ...f,
            proprete: 100,
            cochons: f.cochons.map((x) => ({ ...x, satiete: 100, hydratation: 100, bonheur: 100 })),
          };
          expect(portees).toBeLessThanOrEqual(preparations);
          expect(f.cochons.length).toBeLessThanOrEqual(CAPACITE);
          FermeSchema.parse(f);
        }
      }),
      { numRuns: 150 },
    );
  });

  it('après agir, un nid préparé n’attend que si aucun duo n’est possible', () => {
    fc.assert(
      fc.property(arbFerme, fc.integer(), fc.boolean(), (f, graine, defi) => {
        const r = agir(f, preparer(graine, defi), T0);
        if (!defi) expect(r.ferme).toEqual(f);
        else if (r.ferme.nid.etat === 'prepare') expect(coupleDuNid(r.ferme, T0).ok).toBe(false);
        else expect(r.ferme.nid.etat).toBe('occupe');
      }),
    );
  });

  it('mini-défi raté : la ferme ne change jamais, quel que soit son état', () => {
    fc.assert(
      fc.property(arbFerme, fc.integer(), (f, graine) => {
        const avant = structuredClone(f);
        const r = agir(f, preparer(graine, false), T0);
        expect(r.ok).toBe(false);
        expect(r.message.cle).toBe('nidPasReussi');
        expect(r.ferme).toEqual(avant);
        expect(r.evenements).toEqual([]);
      }),
    );
  });

  it('tout nid préparé par le joueur est doré', () => {
    fc.assert(
      fc.property(arbFerme, fc.integer(), fc.boolean(), (f, graine, defi) => {
        const r = agir({ ...f, nid: { etat: 'vide' } }, preparer(graine, defi), T0);
        if (r.ok) {
          expect(r.ferme.nid).toMatchObject({ bonusMiniDefi: true });
          if (r.ferme.nid.etat === 'prepare') expect(apparenceNid(r.ferme)).toBe('dore');
        }
      }),
    );
  });

  it('8 h d’absence avec un nid préparé : au plus une naissance, jamais plus de 8', () => {
    fc.assert(
      fc.property(arbFerme, fc.integer(), fc.boolean(), (f, graine, defi) => {
        // Préparé sans installation (comme une vieille sauvegarde) : le temps l'installe.
        const g: Ferme = { ...f, nid: { etat: 'prepare', bonusMiniDefi: defi, graine } };
        const h = avancerFerme(g, T0 + 8 * HEURE);
        const ev = evenementsEntre(g, h).filter((e) => e.type === 'naissance');
        expect(ev.length).toBeLessThanOrEqual(1);
        expect(h.cochons.length).toBeLessThanOrEqual(CAPACITE);
        if (ev.length === 1) expect(h.nid).toEqual({ etat: 'vide' });
        // Une seule portée en tout, même en revenant plus tard.
        const k = avancerFerme(h, T0 + 16 * HEURE);
        const anciens = new Set(g.cochons.map((c) => c.id));
        const nes = k.cochons.filter((c) => !anciens.has(c.id));
        expect(new Set(nes.map((c) => c.neLe)).size).toBeLessThanOrEqual(1);
        expect(k.cochons.length).toBeLessThanOrEqual(CAPACITE);
      }),
    );
  });

  it('même câlins, même graine, même heure : même duo et mêmes bébés', () => {
    fc.assert(
      fc.property(arbFerme, fc.integer(), fc.boolean(), (f, graine, defi) => {
        const a = avancerFerme(agir(f, preparer(graine, defi), T0).ferme, T0 + GESTATION);
        const b = avancerFerme(
          agir(structuredClone(f), preparer(graine, defi), T0).ferme,
          T0 + GESTATION,
        );
        expect(a).toEqual(b);
      }),
      { numRuns: 50 },
    );
  });
});

describe('héritage : le peu commun reste plus fréquent que le rare', () => {
  it('Popcorn × Chocolat : chancePeuCommun réparti entre les peu communs naissables', () => {
    const c = chancesBebe('popcorn', 'chocolat', { tresContents: false, miniDefi: false });
    const parRarete = (r: string) =>
      TYPES.filter((t) => t.rarete === r).reduce((s, t) => s + (c[t.id] ?? 0), 0);
    expect(parRarete('peu-commun')).toBeGreaterThan(parRarete('rare'));
    const peuCommuns = TYPES.filter(
      (t) => t.rarete === 'peu-commun' && t.obtenable && t.source === 'naissance',
    );
    for (const t of peuCommuns) expect(c[t.id]).toBeGreaterThan(0);
  });
});

describe('textes à l’écran', () => {
  it('aucun texte du nid ne parle de couple, sexe, partenaire, recette ou 💞', () => {
    const f = triste();
    sansMotInterdit(messageNid(f, T0));
    for (const raison of [
      'attenteCabanePleine',
      'attentePasAdultes',
      'attentePasContents',
      'attenteEnPause',
      'attentePasDeCopains',
    ] as const) {
      sansMotInterdit({ groupe: 'reproduction', cle: raison, valeurs: {} });
    }
    const prepare = agir(f, preparer(1, true), T0);
    sansMotInterdit(prepare.message);
    sansMotInterdit(messageNid(prepare.ferme, T0));
    sansMotInterdit(agir(prepare.ferme, { type: 'defaireNid' }, T0).message);
    const r = agir(heureuse(), preparer(1, true), T0);
    sansMotInterdit(r.message);
    for (const e of r.evenements) sansMotInterdit(e.message);
    sansMotInterdit(messageNid(r.ferme, T0));
    for (let graine = 0; graine < 300; graine++) {
      const g = agir(heureuse(), preparer(graine, true), T0).ferme;
      for (const e of evenementsEntre(g, avancerFerme(g, T0 + GESTATION))) {
        sansMotInterdit(e.message);
      }
    }
  });
});

describe('sauvegarde v2 → v3', () => {
  const v2 = (nid: unknown) => {
    const f = JSON.parse(JSON.stringify(heureuse())) as Record<string, unknown>;
    return { ...f, version: 2, nid };
  };

  it('nid null devient un nid vide, rien d’autre ne bouge', () => {
    const ancienne = v2(null);
    const f = migrerFerme(ancienne)!;
    expect(f).not.toBeNull();
    expect(f.version).toBe(6);
    expect(f.nid).toEqual({ etat: 'vide' });
    // Tutoriel : une ferme d'avant le tuto se voit proposer un petit tour (tuto.test.ts).
    expect(f.tuto?.etape).toBe('propose');
    expect({
      ...f,
      version: 2,
      nid: null,
      tuto: (ancienne as Record<string, unknown>).tuto,
    }).toEqual(ancienne);
    expect(FermeSchema.parse(f)).toEqual(f);
  });

  it('une naissance en cours est gardée et se termine', () => {
    const ancien = {
      parents: ['popcorn', 'chocolat'],
      debut: T0,
      finPrevue: T0 + GESTATION,
      bonusMiniDefi: true,
      tresContents: true,
      graine: 12,
    };
    const f = migrerFerme(v2(ancien))!;
    expect(f.nid).toEqual({ etat: 'occupe', ...ancien });
    const g = avancerFerme(f, T0 + GESTATION);
    expect(g.cochons.length).toBeGreaterThan(2);
    expect(g.nid).toEqual({ etat: 'vide' });
  });

  it('une v3 passe telle quelle, dans ses 3 états', () => {
    const vide = creerFerme(T0);
    const prepare = agir(triste(), preparer(4, true), T0).ferme;
    expect(prepare.nid.etat).toBe('prepare');
    const occupe = agir(heureuse(), preparer(4, true), T0).ferme;
    for (const f of [vide, prepare, occupe]) {
      expect(migrerFerme(JSON.parse(JSON.stringify(f)))).toEqual(f);
    }
  });

  it('refuse un nid v3 abîmé', () => {
    const f = creerFerme(T0);
    for (const nid of [
      null,
      { etat: 'autre' },
      { etat: 'prepare', bonusMiniDefi: 'oui', graine: 1 },
      { etat: 'prepare', bonusMiniDefi: true, graine: 1.5 },
      {
        etat: 'occupe',
        parents: ['popcorn', 'fantome'],
        debut: 0,
        finPrevue: 1,
        bonusMiniDefi: false,
        tresContents: false,
        graine: 1,
      },
    ]) {
      expect(migrerFerme({ ...f, nid })).toBeNull();
    }
    expect(migrerFerme({ ...f, version: 7 })).toBeNull();
  });
});

it('les réglages du nid viennent du contenu', () => {
  expect(REPRODUCTION.invitationCalinMinutes).toBeGreaterThan(0);
  expect(SOINS.humeur.content).toBe(REPRODUCTION.seuilSatisfaction);
});
