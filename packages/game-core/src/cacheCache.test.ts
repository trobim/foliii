/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  ACHATS,
  CACHE_CACHE,
  NIVEAUX,
  OBJETS_CACHETTES,
  estPlante,
  TEXTES_CACHE_CACHE,
  type AchatId,
} from '@foliii/content';
// Test seulement : protocol reste indépendant de game-core à l'exécution.
import { ActionSchema, FermeSchema } from '../../protocol/src/index';
import {
  agir,
  avancerFerme,
  cacheCacheDebloque,
  cachettesCacheCache,
  casesAcces,
  casesAccesFerme,
  casesCultures,
  casesDe,
  cheminCabane,
  creerFerme,
  dispositionValide,
  jourDansFuseau,
  migrerFerme,
  objetsPresents,
  partiesCacheCacheRestantes,
  portillonDe,
  rectangleFerme,
  tailleGrille,
  texteDe,
  type Ferme,
} from './index';

/** 15 décembre 2026, 10:00 à Zurich (09:00 UTC). */
const T0 = Date.UTC(2026, 11, 15, 9, 0);
const MIN = 60_000;
const XP_DEBLOCAGE = NIVEAUX.find((n) => n.niveau === CACHE_CACHE.niveauDeblocage)!.xp;

const debloquee = (t = T0): Ferme => ({ ...creerFerme(t), xp: XP_DEBLOCAGE });
const jouer = (f: Ferme, trouvee: boolean, t = T0) => agir(f, { type: 'cacheCache', trouvee }, t);
const cle = (c: { i: number; j: number }) => `${c.i},${c.j}`;

/** Une ferme qui a acheté tout ce qui s'achète, posé par le jeu (beaucoup de cachettes). */
function pleine(): Ferme {
  let f: Ferme = { ...creerFerme(T0), xp: 10_000, pieces: 100_000 };
  for (const a of ACHATS) {
    const r = agir(f, { type: 'acheter', achat: a.id as AchatId }, T0);
    if (r.ok) f = r.ferme;
  }
  return f;
}

describe('jourDansFuseau : le jour change à minuit à Zurich', () => {
  it('hiver (UTC+1) et été (UTC+2)', () => {
    expect(jourDansFuseau(Date.UTC(2026, 11, 12, 22, 59), CACHE_CACHE.fuseau)).toBe('2026-12-12');
    expect(jourDansFuseau(Date.UTC(2026, 11, 12, 23, 1), CACHE_CACHE.fuseau)).toBe('2026-12-13');
    expect(jourDansFuseau(Date.UTC(2026, 6, 1, 21, 59), CACHE_CACHE.fuseau)).toBe('2026-07-01');
    expect(jourDansFuseau(Date.UTC(2026, 6, 1, 22, 1), CACHE_CACHE.fuseau)).toBe('2026-07-02');
  });
});

describe('cache-cache avec Chocolat : déblocage', () => {
  it(`bloqué avant le niveau ${CACHE_CACHE.niveauDeblocage}, débloqué à partir de là`, () => {
    const f = creerFerme(T0);
    expect(cacheCacheDebloque(f)).toBe(false);
    expect(cacheCacheDebloque({ ...f, xp: XP_DEBLOCAGE - 1 })).toBe(false);
    expect(cacheCacheDebloque({ ...f, xp: XP_DEBLOCAGE })).toBe(true);
  });

  it('une partie gagnée avant le déblocage ne rapporte rien (refus gentil)', () => {
    const f = creerFerme(T0);
    const r = jouer(f, true);
    expect(r.ok).toBe(false);
    expect(r.ferme.pieces).toBe(avancerFerme(f, T0).pieces);
    expect(r.ferme.cacheCache).toBeUndefined();
    expect(r.message).toEqual({
      groupe: 'cacheCache',
      cle: 'pasEncore',
      valeurs: { n: CACHE_CACHE.niveauDeblocage },
    });
    expect(texteDe(r.message)).toBe(
      TEXTES_CACHE_CACHE.pasEncore.replace('{n}', String(CACHE_CACHE.niveauDeblocage)),
    );
  });

  it('aucune partie restante tant que ce n’est pas débloqué', () => {
    expect(partiesCacheCacheRestantes(creerFerme(T0), T0)).toBe(0);
    expect(partiesCacheCacheRestantes(debloquee(), T0)).toBe(
      CACHE_CACHE.partiesRecompenseesParJour,
    );
  });
});

describe('cache-cache avec Chocolat : récompense', () => {
  it(`trouvée : +${CACHE_CACHE.pieces} pièces, compteur du jour +1, message gagné`, () => {
    const f = debloquee();
    const r = jouer(f, true);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(avancerFerme(f, T0).pieces + CACHE_CACHE.pieces);
    expect(r.ferme.xp).toBe(avancerFerme(f, T0).xp + CACHE_CACHE.xp);
    expect(r.ferme.cacheCache).toEqual({ jour: '2026-12-15', parties: 1 });
    expect(r.message).toEqual({
      groupe: 'cacheCache',
      cle: 'fin.gagne',
      valeurs: { n: CACHE_CACHE.pieces },
    });
    expect(texteDe(r.message)).toBe(`+${CACHE_CACHE.pieces} pièces ! Chocolat est bluffée`);
    expect(partiesCacheCacheRestantes(r.ferme, T0)).toBe(
      CACHE_CACHE.partiesRecompenseesParJour - 1,
    );
  });

  it('au-delà de la limite du jour : trouvée sans pièces', () => {
    let f = debloquee();
    for (let k = 0; k < CACHE_CACHE.partiesRecompenseesParJour; k++) {
      f = jouer(f, true, T0 + k * MIN).ferme;
    }
    expect(partiesCacheCacheRestantes(f, T0 + 10 * MIN)).toBe(0);
    const r = jouer(f, true, T0 + 10 * MIN);
    expect(r.ok).toBe(true);
    expect(r.ferme.pieces).toBe(avancerFerme(f, T0 + 10 * MIN).pieces);
    expect(r.ferme.cacheCache).toEqual({
      jour: '2026-12-15',
      parties: CACHE_CACHE.partiesRecompenseesParJour,
    });
    expect(r.message).toEqual({ groupe: 'cacheCache', cle: 'fin.gagneSansPieces', valeurs: {} });
    expect(texteDe(r.message)).toBe(TEXTES_CACHE_CACHE.fin.gagneSansPieces);
  });

  it('le compteur repart à minuit, heure de Zurich (pas à minuit UTC)', () => {
    // 23:50 à Zurich le 15 (22:50 UTC).
    const soir = Date.UTC(2026, 11, 15, 22, 50);
    let f = debloquee(soir);
    for (let k = 0; k < CACHE_CACHE.partiesRecompenseesParJour; k++) {
      f = jouer(f, true, soir + k * MIN).ferme;
    }
    expect(partiesCacheCacheRestantes(f, soir + 5 * MIN)).toBe(0);
    // 23:59 à Zurich : toujours le 15.
    expect(partiesCacheCacheRestantes(f, Date.UTC(2026, 11, 15, 22, 59))).toBe(0);
    // 00:01 à Zurich, le 16 (23:01 UTC, encore le 15 en UTC).
    const minuit = Date.UTC(2026, 11, 15, 23, 1);
    expect(partiesCacheCacheRestantes(f, minuit)).toBe(CACHE_CACHE.partiesRecompenseesParJour);
    const r = jouer(f, true, minuit);
    expect(r.ferme.pieces).toBe(avancerFerme(f, minuit).pieces + CACHE_CACHE.pieces);
    expect(r.ferme.cacheCache).toEqual({ jour: '2026-12-16', parties: 1 });
  });

  it('ratée : la ferme ne change pas (rien perdu, rien gagné)', () => {
    const f = { ...debloquee(), cacheCache: { jour: '2026-12-15', parties: 1 } };
    const r = jouer(f, false);
    expect(r.ok).toBe(false);
    expect(r.ferme).toEqual(avancerFerme(f, T0));
    expect(r.message).toEqual({ groupe: 'cacheCache', cle: 'fin.rate', valeurs: {} });
    expect(texteDe(r.message)).toBe(TEXTES_CACHE_CACHE.fin.rate);
  });

  it('propriété : les pièces ne baissent jamais, au plus la limite par jour est payée', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ trouvee: fc.boolean(), pas: fc.integer({ min: 0, max: 6 * 60 }) }), {
          maxLength: 20,
        }),
        fc.boolean(),
        (parties, ouverte) => {
          let f = ouverte ? debloquee() : creerFerme(T0);
          let t = T0;
          const payees = new Map<string, number>();
          for (const p of parties) {
            t += p.pas * MIN;
            const avant = avancerFerme(f, t);
            const r = jouer(f, p.trouvee, t);
            const gain = r.ferme.pieces - avant.pieces;
            expect(gain).toBeGreaterThanOrEqual(0);
            expect(r.ferme.pieces).toBeGreaterThanOrEqual(0);
            if (gain > 0) {
              expect(gain).toBe(CACHE_CACHE.pieces);
              const j = jourDansFuseau(t, CACHE_CACHE.fuseau);
              payees.set(j, (payees.get(j) ?? 0) + 1);
            }
            expect(FermeSchema.safeParse(r.ferme).success).toBe(true);
            f = r.ferme;
          }
          for (const n of payees.values()) {
            expect(n).toBeLessThanOrEqual(CACHE_CACHE.partiesRecompenseesParJour);
          }
          if (!ouverte) expect(payees.size).toBe(0);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('cache-cache avec Chocolat : protocole et migration', () => {
  it('l’action passe le schéma du protocole', () => {
    expect(ActionSchema.safeParse({ type: 'cacheCache', trouvee: true }).success).toBe(true);
    expect(ActionSchema.safeParse({ type: 'cacheCache', trouvee: 'oui' }).success).toBe(false);
    expect(ActionSchema.safeParse({ type: 'cacheCache' }).success).toBe(false);
  });

  it('une ferme sans compteur reste valide, telle quelle (version 6)', () => {
    const f = creerFerme(T0);
    expect('cacheCache' in f).toBe(false);
    const m = migrerFerme(JSON.parse(JSON.stringify(f)));
    expect(m).not.toBeNull();
    expect(m!.version).toBe(6);
    expect(m!.cacheCache).toBeUndefined();
    expect(FermeSchema.safeParse(m).success).toBe(true);
  });

  it('une ferme avec compteur le garde à la relecture (migrerFerme puis FermeSchema)', () => {
    const f = jouer(debloquee(), true).ferme;
    const m = migrerFerme(JSON.parse(JSON.stringify(f)));
    expect(m!.cacheCache).toEqual({ jour: '2026-12-15', parties: 1 });
    const lue = FermeSchema.safeParse(m);
    expect(lue.success).toBe(true);
    // FermeSchema garde le champ (zod retire les clés inconnues).
    expect(lue.success && lue.data.cacheCache).toEqual({ jour: '2026-12-15', parties: 1 });
  });

  it('un compteur abîmé est oublié par migrerFerme et refusé par le schéma', () => {
    const f = creerFerme(T0);
    for (const abime of [
      { jour: 'hier', parties: 1 },
      { jour: '2026-12-15', parties: -1 },
      { jour: '2026-12-15', parties: 1.5 },
      'oui',
      null,
    ]) {
      const brute = { ...JSON.parse(JSON.stringify(f)), cacheCache: abime };
      const m = migrerFerme(brute);
      expect(m).not.toBeNull();
      expect(m!.cacheCache).toBeUndefined();
      expect(FermeSchema.safeParse(brute).success).toBe(false);
    }
  });

  it('une ancienne ferme (v5, sans compteur) migre et peut jouer', () => {
    const v5: Record<string, unknown> = { ...creerFerme(T0), version: 5, xp: XP_DEBLOCAGE };
    delete v5.disposition;
    delete v5.extensions;
    delete v5.nidsEnPlus;
    const m = migrerFerme(JSON.parse(JSON.stringify(v5)));
    expect(m).not.toBeNull();
    expect(m!.cacheCache).toBeUndefined();
    const r = jouer(m!, true);
    expect(r.ferme.cacheCache).toEqual({ jour: '2026-12-15', parties: 1 });
  });
});

describe('cache-cache avec Chocolat : cachettes de la partie', () => {
  it('déterministe : même ferme et même graine, mêmes cachettes', () => {
    const f = debloquee();
    expect(cachettesCacheCache(f, 42)).toEqual(cachettesCacheCache(f, 42));
    // Des graines différentes finissent par donner une autre partie.
    const parties = new Set(
      Array.from({ length: 20 }, (_, g) => JSON.stringify(cachettesCacheCache(f, g))),
    );
    expect(parties.size).toBeGreaterThan(1);
  });

  it('ferme de départ : la cabane est une cachette, et des bottes complètent', () => {
    const f = debloquee();
    const p = cachettesCacheCache(f, 7);
    const cabane = p.cachettes.find((c) => c.sorte === 'objet' && c.id === 'cabane');
    expect(cabane).toBeDefined();
    expect(cabane!.cases).toEqual(
      casesDe('cabane', f.disposition.cabane, f.disposition.cabane.rotation, tailleGrille(f)),
    );
    expect(cabane!.acces).toEqual(
      casesAcces('cabane', f.disposition.cabane, f.disposition.cabane.rotation, tailleGrille(f)),
    );
    expect(p.cachettes.length).toBeGreaterThanOrEqual(CACHE_CACHE.cachettes.min);
    expect(p.cachettes.length).toBeLessThanOrEqual(CACHE_CACHE.cachettes.max);
    for (const b of p.cachettes.filter((c) => c.sorte === 'botte')) {
      expect(b.cases).toEqual([b.case]);
      expect(b.rotation).toBe(0);
      expect(b.id).toMatch(/^botte-\d+$/);
    }
  });

  it('les bottes n’entrent jamais dans la ferme', () => {
    const f = debloquee();
    const copie = JSON.parse(JSON.stringify(f));
    cachettesCacheCache(f, 3);
    expect(f).toEqual(copie);
  });

  it('seuls les objets de OBJETS_CACHETTES présents à la ferme sont des cachettes', () => {
    const f = pleine();
    const presents = new Set(objetsPresents(f));
    const p = cachettesCacheCache(f, 11);
    for (const c of p.cachettes.filter((x) => x.sorte === 'objet')) {
      expect(presents.has(c.id)).toBe(true);
      expect((OBJETS_CACHETTES as readonly string[]).includes(c.id)).toBe(true);
    }
  });

  it('propriété : 1 cachette au moins, au plus max, bonne cachette valide, bottes sur des cases libres', () => {
    const fermes = [debloquee(), pleine()];
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 0, max: fermes.length - 1 }), (graine, k) => {
        const f = fermes[k]!;
        const p = cachettesCacheCache(f, graine);
        expect(p.cachettes.length).toBeGreaterThanOrEqual(1);
        expect(p.cachettes.length).toBeLessThanOrEqual(CACHE_CACHE.cachettes.max);
        expect(Number.isInteger(p.bonne)).toBe(true);
        expect(p.bonne).toBeGreaterThanOrEqual(0);
        expect(p.bonne).toBeLessThan(p.cachettes.length);
        // Ids uniques.
        expect(new Set(p.cachettes.map((c) => c.id)).size).toBe(p.cachettes.length);

        const taille = tailleGrille(f);
        const occupees = new Set<string>();
        for (const id of objetsPresents(f)) {
          const pose = f.disposition[id];
          for (const c of casesDe(id, pose, pose.rotation, taille)) occupees.add(cle(c));
        }
        const chemin = new Set(cheminCabane(f).map(cle));
        const portillon = cle(portillonDe(f));
        const r = rectangleFerme(f);
        const vues = new Set<string>();
        for (const b of p.cachettes.filter((c) => c.sorte === 'botte')) {
          const c = b.case;
          expect(occupees.has(cle(c))).toBe(false);
          expect(chemin.has(cle(c))).toBe(false);
          expect(cle(c)).not.toBe(portillon);
          expect(c.i >= r.iMin && c.i <= r.iMax && c.j >= r.jMin && c.j <= r.jMax).toBe(true);
          expect(vues.has(cle(c))).toBe(false);
          vues.add(cle(c));
        }
      }),
      { numRuns: 200 },
    );
  });

  it('propriété : avec les bottes, chaque cachette et chaque objet restent atteignables', () => {
    for (const f of [debloquee(), pleine()]) {
      const taille = tailleGrille(f);
      const r = rectangleFerme(f);
      const presents = objetsPresents(f);
      const chemin = cheminCabane(f);
      fc.assert(
        fc.property(fc.integer(), (graine) => {
          const p = cachettesCacheCache(f, graine);
          const murs = new Set<string>();
          // Les petites plantes ne sont pas des murs.
          for (const id of presents.filter((x) => !estPlante(x))) {
            const pose = f.disposition[id];
            for (const c of casesDe(id, pose, pose.rotation, taille)) murs.add(cle(c));
          }
          // Parcelles du potager et arbres du verger : des murs du décor.
          for (const c of casesCultures(f)) murs.add(cle(c));
          for (const b of p.cachettes) if (b.sorte === 'botte') murs.add(cle(b.case));
          // Remplissage depuis le portillon.
          const vu = new Set<string>([cle(portillonDe(f))]);
          const pile = [portillonDe(f)];
          while (pile.length > 0) {
            const c = pile.pop()!;
            for (const [di, dj] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ] as const) {
              const n = { i: c.i + di, j: c.j + dj };
              if (n.i < r.iMin || n.i > r.iMax || n.j < r.jMin || n.j > r.jMax) continue;
              if (vu.has(cle(n)) || murs.has(cle(n))) continue;
              vu.add(cle(n));
              pile.push(n);
            }
          }
          // Le chemin des villageois reste entier, chaque cachette a un accès atteignable.
          for (const c of chemin) expect(vu.has(cle(c))).toBe(true);
          for (const c of p.cachettes) {
            if (c.acces.length > 0) expect(c.acces.some((a) => vu.has(cle(a)))).toBe(true);
          }
          for (const id of presents) {
            const pose = f.disposition[id];
            // Dans la vraie ferme : un nid posé dans une extension garde tous ses accès.
            const acces = casesAccesFerme(f, id, pose, pose.rotation);
            if (acces.length > 0) expect(acces.some((a) => vu.has(cle(a)))).toBe(true);
          }
        }),
        { numRuns: 60 },
      );
    }
  });
});

describe('cache-cache : fermes de test', () => {
  it('la ferme pleine a tout acheté, sa disposition est valide, toutes les cachettes sont là', () => {
    const f = pleine();
    expect(dispositionValide(f)).toBe(true);
    const objets = OBJETS_CACHETTES.filter((id) => objetsPresents(f).includes(id));
    expect(objets.length).toBe(OBJETS_CACHETTES.length);
    const p = cachettesCacheCache(f, 5);
    expect(p.cachettes.filter((c) => c.sorte === 'objet').length).toBeLessThanOrEqual(
      CACHE_CACHE.cachettes.max,
    );
  });
});
