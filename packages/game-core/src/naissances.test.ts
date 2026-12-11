/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  RARETES,
  RECETTES,
  REPRODUCTION,
  SOINS,
  TEXTES,
  TYPES,
  type TypeId,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  chancesBebe,
  creerFerme,
  creerHasard,
  estAdulte,
  evenementsEntre,
  messageNid,
  peutReproduire,
  progressionNid,
  satisfaction,
  tailleCochon,
  texteDe,
  tirerBebe,
  tirerTaillePortee,
  type Action,
  type Cochon,
  type Ferme,
} from './index';

const MIN = 60_000;
const T0 = 1_000 * 3_600_000;
const GESTATION = REPRODUCTION.gestationMinutes * MIN;
const ADULTE = REPRODUCTION.adulteMinutes * MIN;
const PAUSE = REPRODUCTION.pauseMinutes * MIN;
const CAPACITE = REPRODUCTION.capaciteCabane;

const typeDe = (id: TypeId) => TYPES.find((t) => t.id === id)!;
const NAISSABLES = new Set(
  TYPES.filter((t) => t.obtenable && t.source === 'naissance').map((t) => t.id),
);

/** Ferme heureuse : tout le monde à 100, cabane propre. */
function heureuse(t = T0): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    cochons: f.cochons.map((c) => ({ ...c, satiete: 100, hydratation: 100, bonheur: 100 })),
  };
}

let n = 0;
/** Un cochon d'Inde né à la ferme (adulte par défaut). */
function ne(p: Partial<Cochon> = {}): Cochon {
  n += 1;
  return {
    id: `test-${n}`,
    nom: `Test${n}`,
    satiete: 100,
    hydratation: 100,
    bonheur: 100,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'male',
    neLe: T0 - ADULTE,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}

const avec = (f: Ferme, ...cs: Cochon[]): Ferme => ({ ...f, cochons: [...f.cochons, ...cs] });

const reproduire = (
  cochonId = 'popcorn',
  graine = 1,
  miniDefiReussi = false,
  partenaireId?: string,
): Action => ({
  type: 'reproduire',
  cochonId,
  miniDefiReussi,
  graine,
  ...(partenaireId ? { partenaireId } : {}),
});

function enNaissance(f: Ferme, graine = 1, miniDefiReussi = false): Ferme {
  const r = agir(f, reproduire('popcorn', graine, miniDefiReussi), f.majLe);
  expect(r.ok).toBe(true);
  return r.ferme;
}

describe('estAdulte et tailleCochon', () => {
  it('les cochons d’Inde du départ sont toujours adultes et de taille 1', () => {
    for (const c of creerFerme(T0).cochons) {
      expect(estAdulte(c, T0)).toBe(true);
      expect(estAdulte(c, 0)).toBe(true);
      expect(tailleCochon(c, T0)).toBe(1);
    }
  });

  it('un bébé grandit de tailleBebe à 1 en adulteMinutes', () => {
    const b = ne({ neLe: T0 });
    expect(estAdulte(b, T0)).toBe(false);
    expect(estAdulte(b, T0 + ADULTE - 1)).toBe(false);
    expect(estAdulte(b, T0 + ADULTE)).toBe(true);
    expect(tailleCochon(b, T0)).toBe(REPRODUCTION.tailleBebe);
    expect(tailleCochon(b, T0 + ADULTE / 2)).toBeCloseTo((REPRODUCTION.tailleBebe + 1) / 2);
    expect(tailleCochon(b, T0 + ADULTE)).toBe(1);
    expect(tailleCochon(b, T0 + 100 * ADULTE)).toBe(1);
  });

  it('une heure invalide ou passée ne casse rien', () => {
    const b = ne({ neLe: T0 });
    expect(tailleCochon(b, T0 - 1000 * MIN)).toBe(REPRODUCTION.tailleBebe);
    expect(tailleCochon(b, Number.NaN)).toBe(REPRODUCTION.tailleBebe);
    expect(estAdulte(b, Number.NaN)).toBe(false);
  });
});

describe('peutReproduire', () => {
  it('Popcorn et Chocolat contents : oui, avec l’autre comme partenaire', () => {
    expect(peutReproduire(heureuse(), 'popcorn', T0)).toEqual({
      ok: true,
      partenaireId: 'chocolat',
    });
    expect(peutReproduire(heureuse(), 'chocolat', T0)).toEqual({
      ok: true,
      partenaireId: 'popcorn',
    });
  });

  it('refuse un bébé', () => {
    const f = avec(heureuse(), ne({ id: 'bb', neLe: T0 }));
    expect(peutReproduire(f, 'bb', T0)).toEqual({ ok: false, raison: 'refusPasAdulte' });
  });

  it('refuse un cochon d’Inde en pause, puis accepte après la pause', () => {
    const f = heureuse();
    const g = { ...f, cochons: f.cochons.map((c) => ({ ...c, pauseJusquA: T0 + PAUSE })) };
    expect(peutReproduire(g, 'popcorn', T0)).toEqual({ ok: false, raison: 'refusEnPause' });
    expect(peutReproduire(g, 'popcorn', T0 + PAUSE).ok).toBe(true);
  });

  it('refuse un cochon d’Inde pas assez content', () => {
    const f = creerFerme(T0);
    const g = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'popcorn' ? { ...c, bonheur: 0, satiete: 40 } : c)),
    };
    expect(satisfaction(g.cochons[0]!, g)).toBeLessThan(REPRODUCTION.seuilSatisfaction);
    expect(peutReproduire(g, 'popcorn', T0)).toEqual({ ok: false, raison: 'refusPasContent' });
  });

  it('sans partenaire adulte, content, de l’autre sexe : refus', () => {
    const f = heureuse();
    const triste = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'chocolat' ? { ...c, bonheur: 0, satiete: 0 } : c)),
    };
    expect(peutReproduire(triste, 'popcorn', T0)).toEqual({
      ok: false,
      raison: 'refusPasPartenaire',
    });
    const males = avec(heureuse(), ne({ id: 'm', sexe: 'male' }));
    expect(peutReproduire(males, 'popcorn', T0, 'm')).toEqual({
      ok: false,
      raison: 'refusPasPartenaire',
    });
    const enPause = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'chocolat' ? { ...c, pauseJusquA: T0 + 1 } : c)),
    };
    expect(peutReproduire(enPause, 'popcorn', T0).raison).toBe('refusPasPartenaire');
    const bebe = avec(heureuse(), ne({ id: 'bf', sexe: 'femelle', neLe: T0 }));
    expect(peutReproduire(bebe, 'popcorn', T0, 'bf').raison).toBe('refusPasPartenaire');
  });

  it('refuse quand la cabane est pleine', () => {
    const autres = Array.from({ length: CAPACITE - 2 }, () => ne({ neLe: T0 }));
    const f = avec(heureuse(), ...autres);
    expect(f.cochons).toHaveLength(CAPACITE);
    expect(peutReproduire(f, 'popcorn', T0)).toEqual({ ok: false, raison: 'refusCabanePleine' });
  });

  it('refuse quand le nid est occupé', () => {
    const f = avec(heureuse(), ne({ id: 'm2' }), ne({ id: 'f2', sexe: 'femelle' }));
    const g = enNaissance(f);
    expect(peutReproduire(g, 'm2', T0)).toEqual({ ok: false, raison: 'refusNidOccupe' });
  });

  it('chaque raison est une clé de TEXTES.reproduction', () => {
    for (const r of [
      'refusPasAdulte',
      'refusEnPause',
      'refusPasContent',
      'refusPasPartenaire',
      'refusCabanePleine',
      'refusNidOccupe',
    ]) {
      expect(Object.keys(TEXTES.reproduction)).toContain(r);
    }
  });
});

describe('agir : reproduire', () => {
  it('remplit le nid et annonce le départ des parents', () => {
    const r = agir(heureuse(), reproduire('popcorn', 42, true), T0);
    expect(r.ok).toBe(true);
    expect(r.cochonId).toBe('popcorn');
    expect(r.ferme.nid).toEqual({
      parents: ['popcorn', 'chocolat'],
      debut: T0,
      finPrevue: T0 + GESTATION,
      bonusMiniDefi: true,
      tresContents: true,
      graine: 42,
    });
    expect(texteDe(r.message)).toBe('Popcorn et Chocolat filent au nid douillet 💞');
    expect(r.ferme.cochons).toHaveLength(2);
  });

  it('refus gentil avec le texte de la raison, la ferme ne bouge pas', () => {
    const f = { ...heureuse(), nid: null };
    const bebe = avec(f, ne({ id: 'bb', nom: 'Bidule', neLe: T0 }));
    const r = agir(bebe, reproduire('bb'), T0);
    expect(r.ok).toBe(false);
    expect(r.ferme.nid).toBeNull();
    expect(texteDe(r.message)).toBe('Bidule est encore un bébé. Patience, ça pousse vite !');
  });

  it('pas « très contents » sous le seuil', () => {
    const f = creerFerme(T0); // SOINS.depart partout
    expect(satisfaction(f.cochons[0]!, f)).toBeLessThan(REPRODUCTION.tresContent.seuil);
    const r = agir(f, reproduire(), T0);
    expect(r.ok).toBe(true);
    expect(r.ferme.nid?.tresContents).toBe(false);
  });

  it('lève une erreur pour un cochon d’Inde inconnu', () => {
    expect(() => agir(heureuse(), reproduire('personne'), T0)).toThrow();
    expect(() => agir(heureuse(), reproduire('popcorn', 1, false, 'personne'), T0)).toThrow();
  });
});

describe('naissance', () => {
  it('rien ne naît avant la fin de la gestation', () => {
    const f = enNaissance(heureuse());
    const g = avancerFerme(f, T0 + GESTATION - 1);
    expect(g.cochons).toHaveLength(2);
    expect(g.nid).not.toBeNull();
  });

  it('les bébés naissent à finPrevue, le nid se vide, les parents se reposent', () => {
    const f = enNaissance(heureuse(), 7);
    const g = avancerFerme(f, T0 + GESTATION);
    expect(g.nid).toBeNull();
    const bebes = g.cochons.slice(2);
    expect(bebes.length).toBeGreaterThanOrEqual(1);
    expect(bebes.length).toBeLessThanOrEqual(REPRODUCTION.porteeMax);
    bebes.forEach((b, i) => {
      expect(b.id).toBe(`bebe-${i + 1}`);
      expect(b.parents).toEqual(['popcorn', 'chocolat']);
      expect(b.neLe).toBe(T0 + GESTATION);
      expect(NAISSABLES.has(b.type)).toBe(true);
      expect(['male', 'femelle']).toContain(b.sexe);
      expect(b.nom.length).toBeGreaterThan(0);
      expect(b.nomDonne).toBeUndefined();
      expect(estAdulte(b, T0 + GESTATION)).toBe(false);
      expect([b.satiete, b.hydratation, b.bonheur]).toEqual([
        SOINS.depart,
        SOINS.depart,
        SOINS.depart,
      ]);
    });
    expect(g.prochainId).toBe(bebes.length + 1);
    for (const p of g.cochons.slice(0, 2)) expect(p.pauseJusquA).toBe(T0 + GESTATION + PAUSE);
    // Le carnet compte chaque bébé.
    for (const b of bebes) expect(g.carnet.types[b.type]).toBeGreaterThanOrEqual(1);
    const total = Object.values(g.carnet.types).reduce((s, v) => s + (v ?? 0), 0);
    expect(total).toBe(2 + bebes.length);
  });

  it('même graine, même heure : mêmes bébés', () => {
    const a = avancerFerme(enNaissance(heureuse(), 99, true), T0 + GESTATION);
    const b = avancerFerme(enNaissance(heureuse(), 99, true), T0 + GESTATION);
    expect(a).toEqual(b);
  });

  it('hors-jeu : la naissance a lieu en temps réel, les bébés grandissent', () => {
    const f = enNaissance(heureuse(), 3);
    const loin = T0 + 30 * 24 * 60 * MIN;
    const g = avancerFerme(f, loin);
    expect(g.nid).toBeNull();
    expect(g.cochons.length).toBeGreaterThan(2);
    for (const b of g.cochons.slice(2)) expect(estAdulte(b, loin)).toBe(true);
    // Une seule naissance pendant l'absence, et les soins restent au plancher au pire.
    expect(g.cochons.length).toBeLessThanOrEqual(2 + REPRODUCTION.porteeMax);
    for (const c of g.cochons) expect(c.satiete).toBeGreaterThanOrEqual(SOINS.plancher);
  });

  it('le temps de soin reste plafonné, même coupé par une naissance', () => {
    const f = enNaissance(heureuse(), 3);
    const loin = avancerFerme(f, T0 + 1000 * 3_600_000);
    const plafond = avancerFerme(f, T0 + SOINS.plafondHeures * 3_600_000);
    expect(loin.cochons.slice(0, 2).map((c) => c.bonheur)).toEqual(
      plafond.cochons.slice(0, 2).map((c) => c.bonheur),
    );
  });

  it('la portée est coupée par la place de la cabane', () => {
    const autres = Array.from({ length: CAPACITE - 3 }, () => ne({ neLe: T0 }));
    for (let graine = 0; graine < 50; graine++) {
      const f = enNaissance(avec(heureuse(), ...autres), graine, true);
      const g = avancerFerme(f, T0 + GESTATION);
      expect(g.cochons).toHaveLength(CAPACITE);
    }
  });

  it('un nid dont un parent a disparu se vide sans bébé', () => {
    const f = enNaissance(heureuse());
    const abime = { ...f, cochons: f.cochons.filter((c) => c.id !== 'chocolat') };
    const g = avancerFerme(abime, T0 + GESTATION);
    expect(g.nid).toBeNull();
    expect(g.cochons).toHaveLength(1);
  });

  it('les bébés reçoivent des noms différents de ceux déjà pris', () => {
    for (let graine = 0; graine < 30; graine++) {
      const g = avancerFerme(enNaissance(heureuse(), graine, true), T0 + GESTATION);
      const noms = g.cochons.map((c) => c.nom.toLowerCase());
      expect(new Set(noms).size).toBe(noms.length);
    }
  });
});

describe('tirage du type', () => {
  const sansBonus = { tresContents: false, miniDefi: false };

  it('les chances font 100 % et ne donnent que des types qui naissent', () => {
    const naissables = TYPES.filter((t) => NAISSABLES.has(t.id) || t.heritage).map((t) => t.id);
    fc.assert(
      fc.property(
        fc.constantFrom(...naissables),
        fc.constantFrom(...naissables),
        fc.boolean(),
        fc.boolean(),
        (a, b, tresContents, miniDefi) => {
          const chances = chancesBebe(a, b, { tresContents, miniDefi });
          const somme = Object.values(chances).reduce((s, v) => s + (v ?? 0), 0);
          expect(somme).toBeCloseTo(1, 9);
          for (const [id, p] of Object.entries(chances)) {
            expect(NAISSABLES.has(id as TypeId)).toBe(true);
            expect(p).toBeGreaterThan(0);
          }
        },
      ),
    );
  });

  it('Popcorn × Chocolat : chances calculées depuis le contenu', () => {
    const c = chancesBebe('popcorn', 'chocolat', sansBonus);
    const chance = (id: string) => RARETES.find((r) => r.id === id)!.chance / 100;
    const surprise = chance('rare') + chance('legendaire');
    const recette = RECETTES.find((r) => r.resultat === 'couronne')!.chance / 100;
    const autre = REPRODUCTION.heritage.chanceAutreCommun / 100;
    const reste = 1 - surprise;
    expect(c.skinny).toBeCloseTo(chance('rare'));
    expect(c.dore).toBeCloseTo(chance('legendaire'));
    expect(c.couronne).toBeCloseTo(reste * (recette + (1 - recette) * (autre / 2)));
    expect(c.teddy).toBeCloseTo(reste * (1 - recette) * (autre / 2));
    expect(c.americain).toBeCloseTo(reste * (1 - recette) * (1 - autre) * 0.5);
    expect(c.abyssin).toBeCloseTo(c.americain!);
    expect(c.popcorn).toBeUndefined();
    expect(c.chocolat).toBeUndefined();
  });

  it('les bonus augmentent la surprise, plafonnée', () => {
    const base = chancesBebe('popcorn', 'chocolat', sansBonus);
    const bonus = chancesBebe('popcorn', 'chocolat', { tresContents: true, miniDefi: true });
    const m =
      REPRODUCTION.tresContent.multiplicateurSurprise *
      REPRODUCTION.miniDefiReussi.multiplicateurSurprise;
    expect(bonus.skinny).toBeCloseTo(base.skinny! * m);
    expect((bonus.skinny ?? 0) + (bonus.dore ?? 0)).toBeLessThanOrEqual(
      REPRODUCTION.plafondSurprise / 100,
    );
  });

  it('10 000 tirages suivent les chances, sans type interdit', () => {
    for (const opts of [sansBonus, { tresContents: true, miniDefi: true }]) {
      const attendu = chancesBebe('popcorn', 'chocolat', opts);
      const h = creerHasard(2026);
      const vus: Record<string, number> = {};
      const N = 10_000;
      for (let i = 0; i < N; i++) {
        const t = tirerBebe('popcorn', 'chocolat', opts, h);
        expect(NAISSABLES.has(t.type)).toBe(true);
        expect(t.surprise).toBe(RARETES.find((r) => r.id === typeDe(t.type).rarete)!.surprise);
        vus[t.type] = (vus[t.type] ?? 0) + 1;
      }
      for (const [id, p] of Object.entries(attendu)) {
        expect(Math.abs((vus[id] ?? 0) / N - (p ?? 0))).toBeLessThan(0.015);
      }
      for (const id of Object.keys(vus)) expect(attendu[id as TypeId]).toBeDefined();
    }
  });

  it('la recette est notée seulement quand elle donne le bébé', () => {
    const h = creerHasard(5);
    for (let i = 0; i < 2000; i++) {
      const t = tirerBebe('popcorn', 'chocolat', sansBonus, h);
      if (t.recette) expect(t.type).toBe('couronne');
    }
  });

  it('taille de portée : 10 000 tirages suivent REPRODUCTION.portee', () => {
    const h = creerHasard(11);
    const N = 10_000;
    const vus = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) vus[tirerTaillePortee(false, h)]! += 1;
    for (const p of REPRODUCTION.portee) {
      expect(Math.abs(vus[p.bebes]! / N - p.chance / 100)).toBeLessThan(0.015);
    }
    // Avec le mini-défi : jamais plus que porteeMax, et en moyenne plus de bébés.
    let total = 0;
    for (let i = 0; i < N; i++) {
      const k = tirerTaillePortee(true, h);
      expect(k).toBeLessThanOrEqual(REPRODUCTION.porteeMax);
      total += k;
    }
    const moyenne = REPRODUCTION.portee.reduce((s, p) => s + (p.bebes * p.chance) / 100, 0);
    expect(total / N).toBeGreaterThan(moyenne);
  });
});

describe('progressionNid et messageNid', () => {
  it('nid vide', () => {
    expect(progressionNid(heureuse(), T0)).toBeNull();
    expect(texteDe(messageNid(heureuse(), T0))).toBe(TEXTES.reproduction.nidVide);
  });

  it('progression de 0 à 1 et minutes restantes arrondies au-dessus', () => {
    const f = enNaissance(heureuse());
    expect(progressionNid(f, T0)).toEqual({
      progression: 0,
      minutesRestantes: 3,
      msRestantes: GESTATION,
    });
    expect(progressionNid(f, T0 + GESTATION / 2)?.progression).toBeCloseTo(0.5);
    expect(progressionNid(f, T0 + GESTATION / 2)?.minutesRestantes).toBe(2);
    expect(progressionNid(f, T0 + GESTATION + MIN)).toEqual({
      progression: 1,
      minutesRestantes: 0,
      msRestantes: 0,
    });
    // Horloge qui recule : on reste à 0 et à la durée de gestation.
    expect(progressionNid(f, T0 - 10 * MIN)).toEqual({
      progression: 0,
      minutesRestantes: 3,
      msRestantes: GESTATION,
    });
    expect(texteDe(messageNid(f, T0))).toBe('Naissance dans 3 min');
    expect(texteDe(messageNid(f, T0 + GESTATION - 30_000))).toBe(TEXTES.reproduction.nidBientot);
  });
});

describe('evenementsEntre', () => {
  it('annonce une naissance, les nouvelles pages, et rien sans changement', () => {
    const f = enNaissance(heureuse(), 7);
    expect(evenementsEntre(f, f)).toEqual([]);
    const g = avancerFerme(f, T0 + GESTATION);
    const ev = evenementsEntre(f, g);
    const bebes = g.cochons.slice(2);
    const naissance = ev.find((e) => e.type === 'naissance');
    expect(naissance).toMatchObject({
      parents: ['popcorn', 'chocolat'],
      bebes: bebes.map((b) => b.id),
    });
    const texte = texteDe(naissance!.message);
    if (bebes.length === 1) expect(texte).toContain(bebes[0]!.nom);
    else expect(texte).toContain(`${bebes.length} bébés`);
    const nouveaux = [...new Set(bebes.map((b) => b.type))];
    expect(
      ev
        .filter((e) => e.type === 'nouvellePage')
        .map((e) => (e.type === 'nouvellePage' ? e.typeId : '')),
    ).toEqual(TYPES.map((t) => t.id).filter((id) => nouveaux.includes(id)));
  });

  it('annonce une recette découverte', () => {
    for (let graine = 0; graine < 500; graine++) {
      const f = enNaissance(heureuse(), graine);
      const g = avancerFerme(f, T0 + GESTATION);
      if (g.carnet.recettes.length === 0) continue;
      expect(g.carnet.recettes).toEqual(['americain+abyssin']);
      const e = evenementsEntre(f, g).find((x) => x.type === 'nouvelleRecette');
      expect(texteDe(e!.message)).toBe('Recette découverte : Américain + Abyssin = Couronné ! 📖');
      expect(g.cochons.some((c) => c.type === 'couronne')).toBe(true);
      return;
    }
    throw new Error('Aucune recette en 500 graines');
  });

  it('annonce une rareté surprise', () => {
    for (let graine = 0; graine < 2000; graine++) {
      const f = enNaissance(heureuse(), graine, true);
      const g = avancerFerme(f, T0 + GESTATION);
      const skinny = g.cochons.find((c) => c.type === 'skinny');
      if (!skinny) continue;
      const e = evenementsEntre(f, g).find((x) => x.type === 'rareteSurprise');
      expect(e).toMatchObject({ cochonId: skinny.id, typeId: 'skinny' });
      expect(texteDe(e!.message)).toContain('Skinny');
      return;
    }
    throw new Error('Aucun Skinny en 2000 graines');
  });

  it('annonce un bébé devenu adulte', () => {
    const f = avec(heureuse(), ne({ id: 'bb', nom: 'Pompon', neLe: T0 }));
    const g = avancerFerme(f, T0 + ADULTE);
    const ev = evenementsEntre(f, g);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: 'devenuAdulte', cochonId: 'bb' });
    expect(texteDe(ev[0]!.message)).toBe(
      'Le bébé Pompon est maintenant adulte. Que le temps passe vite !',
    );
    expect(evenementsEntre(g, avancerFerme(g, T0 + 2 * ADULTE))).toEqual([]);
  });

  it('agir renvoie aussi les événements du temps écoulé', () => {
    const f = enNaissance(heureuse(), 7);
    const r = agir(f, { type: 'nettoyer' }, T0 + GESTATION);
    expect(r.evenements.some((e) => e.type === 'naissance')).toBe(true);
  });
});

describe('invariants des naissances (propriétés)', () => {
  /** Suite d'actions au hasard, cochons choisis parmi ceux présents. */
  const pas = fc.record({
    choix: fc.nat(),
    partenaire: fc.nat(),
    genre: fc.constantFrom('reproduire', 'perou', 'nommer', 'calin', 'attendre'),
    graine: fc.integer(),
    defi: fc.boolean(),
    dt: fc.integer({ min: 0, max: 30 * MIN }),
    nom: fc.constantFrom('Biscotte', 'X', 'Popcorn', 'Éloïse', '1234'),
  });

  it('jamais plus que la capacité, ids uniques, nid cohérent, jamais de héros bébé', () => {
    fc.assert(
      fc.property(fc.array(pas, { maxLength: 40 }), (suite) => {
        let f = heureuse();
        let t = T0;
        for (const p of suite) {
          t += p.dt;
          const c = f.cochons[p.choix % f.cochons.length]!;
          const autre = f.cochons[p.partenaire % f.cochons.length]!;
          let action: Action;
          switch (p.genre) {
            case 'reproduire':
              action = reproduire(c.id, p.graine, p.defi, p.partenaire % 2 ? autre.id : undefined);
              break;
            case 'perou':
              action = { type: 'perou', cochonId: c.id };
              break;
            case 'nommer':
              action = { type: 'nommer', cochonId: c.id, nom: p.nom };
              break;
            case 'calin':
              action = { type: 'calin', cochonId: c.id };
              break;
            default:
              action = { type: 'nettoyer' };
          }
          const avant = f;
          f = p.genre === 'attendre' ? avancerFerme(f, t) : agir(f, action, t).ferme;
          // Cochons gardés bien nourris pour que les naissances aient lieu.
          f = {
            ...f,
            proprete: 100,
            cochons: f.cochons.map((x) => ({ ...x, satiete: 100, hydratation: 100, bonheur: 100 })),
          };
          expect(f.cochons.length).toBeLessThanOrEqual(CAPACITE);
          const ids = f.cochons.map((x) => x.id);
          expect(new Set(ids).size).toBe(ids.length);
          for (const x of f.cochons) {
            if (x.parents) expect(NAISSABLES.has(x.type)).toBe(true);
            if (x.id.startsWith('bebe-')) {
              expect(Number(x.id.slice(5))).toBeLessThan(f.prochainId);
            }
          }
          expect(f.cochons.some((x) => x.id === 'popcorn')).toBe(true);
          expect(f.cochons.some((x) => x.id === 'chocolat')).toBe(true);
          if (f.nid) for (const id of f.nid.parents) expect(ids).toContain(id);
          // Le carnet ne perd jamais de page.
          for (const [id, k] of Object.entries(avant.carnet.types)) {
            expect(f.carnet.types[id as TypeId]).toBeGreaterThanOrEqual(k ?? 0);
          }
          FermeSchema.parse(f);
        }
      }),
      { numRuns: 200 },
    );
  });
});
