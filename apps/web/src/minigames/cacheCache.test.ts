import { describe, expect, it } from 'vitest';
import { CACHE_CACHE } from '@foliii/content';
import {
  avancerCacheCache,
  carottePossible,
  demarrerCacheCache,
  DUREE_LEURRES_MS,
  LEURRES_DEMO,
  secousseDe,
  toucherCachette,
  utiliserCarotte,
  type EtatCacheCache,
} from './cacheCache';

const C = CACHE_CACHE;
const IMAGE = 1000 / 60;
const partie = (n: number, bonne: number) => ({ cachettes: Array.from({ length: n }), bonne });

/** Avance image par image (comme la boucle) pendant `ms`. */
function attendre(e: EtatCacheCache, ms: number): EtatCacheCache {
  let x = e;
  let reste = ms;
  while (reste > 1e-9) {
    const pas = Math.min(IMAGE, reste);
    x = avancerCacheCache(x, pas);
    reste -= pas;
  }
  return x;
}

/** Jusqu'au début de la recherche (tout juste après la démo). */
const apresDemo = (e: EtatCacheCache) => attendre(e, C.dureeDemoMs + 1);

describe('cache-cache : robots', () => {
  it('un robot qui attend la fin de la démo puis touche la bonne cachette trouve Chocolat', () => {
    for (let graine = 1; graine <= 20; graine++) {
      const bonne = graine % 7;
      let e = demarrerCacheCache(partie(7, bonne), graine);
      expect(e.phase).toBe('demo');
      e = apresDemo(e);
      expect(e.phase).toBe('recherche');
      e = toucherCachette(e, e.bonne);
      expect(e.phase).toBe('trouvee');
      // L'horloge s'arrête, plus rien ne tremble.
      const fige = avancerCacheCache(e, 5000);
      expect(fige).toBe(e);
      expect(e.secousses).toEqual([]);
      expect(e.couic).toBeNull();
    }
  });

  it('un robot qui touche toutes les mauvaises cachettes et attend : temps écoulé, ratée', () => {
    let e = apresDemo(demarrerCacheCache(partie(6, 2), 42));
    for (const i of [0, 1, 3, 4, 5]) e = toucherCachette(e, i);
    expect(e.phase).toBe('recherche');
    e = attendre(e, C.dureeRechercheMs);
    expect(e.phase).toBe('ratee');
    expect(e.restantMs).toBe(0);
    expect(e.tempsMs).toBe(C.dureeDemoMs + C.dureeRechercheMs);
    // Après la fin, toucher la bonne ne change rien.
    expect(toucherCachette(e, 2)).toBe(e);
  });

  it('un grand saut de temps (onglet en pause) passe directement à ratée', () => {
    const e = avancerCacheCache(demarrerCacheCache(partie(6, 0), 1), 1e9);
    expect(e.phase).toBe('ratee');
  });
});

describe('cache-cache : touchers', () => {
  it('toucher pendant la démo est ignoré', () => {
    const e = attendre(demarrerCacheCache(partie(6, 3), 5), 1000);
    expect(toucherCachette(e, 3)).toBe(e);
    expect(toucherCachette(e, 1)).toBe(e);
    expect(utiliserCarotte(e)).toBe(e);
  });

  it('une mauvaise cachette est marquée fouillée, tremble « vide », puis un nouveau toucher est ignoré', () => {
    let e = apresDemo(demarrerCacheCache(partie(6, 3), 5));
    e = toucherCachette(e, 1);
    expect(e.phase).toBe('recherche');
    expect(e.fouillees).toEqual([1]);
    expect(e.vide?.index).toBe(1);
    expect(secousseDe(e, 1)).toBe('legere');
    expect(toucherCachette(e, 1)).toBe(e);
    e = attendre(e, 2000);
    expect(e.vide).toBeNull();
    expect(secousseDe(e, 1)).toBeNull();
    expect(e.fouillees).toEqual([1]);
  });

  it('un index hors liste est ignoré', () => {
    const e = apresDemo(demarrerCacheCache(partie(6, 0), 5));
    expect(toucherCachette(e, -1)).toBe(e);
    expect(toucherCachette(e, 6)).toBe(e);
    expect(toucherCachette(e, 1.5)).toBe(e);
  });
});

describe('cache-cache : carottes', () => {
  it('chaque carotte fait trembler fort la bonne et laisse voir un bout ; on descend jusqu’à 0', () => {
    let e = apresDemo(demarrerCacheCache(partie(8, 4), 9));
    expect(e.indicesRestants).toBe(C.indices);
    for (let k = C.indices; k > 0; k--) {
      expect(carottePossible(e)).toBe(true);
      e = utiliserCarotte(e);
      expect(e.indicesRestants).toBe(k - 1);
      expect(secousseDe(e, 4)).toBe('forte');
      expect(e.bout).toBe(true);
      // Pendant une carotte, une autre n'est pas gaspillée.
      expect(utiliserCarotte(e)).toBe(e);
      e = attendre(e, C.dureeIndiceCarotteMs + 1);
      expect(e.bout).toBe(false);
    }
    expect(e.indicesRestants).toBe(0);
    expect(carottePossible(e)).toBe(false);
    expect(utiliserCarotte(e)).toBe(e);
  });
});

describe('cache-cache : indices automatiques', () => {
  it('la bonne frémit avec un « couic » aux moments de CACHE_CACHE.indicesAutoMs, et pas avant', () => {
    const debut = apresDemo(demarrerCacheCache(partie(7, 5), 3));
    const tr = (e: EtatCacheCache) => e.tempsMs - C.dureeDemoMs;
    let e = debut;
    const vus: number[] = [];
    let avant = false;
    while (e.phase === 'recherche') {
      const actif = e.couic !== null;
      if (actif && !avant) vus.push(tr(e));
      if (actif) {
        expect(e.couic?.index).toBe(5);
        expect(secousseDe(e, 5)).toBe('legere');
      } else {
        expect(secousseDe(e, 5)).toBeNull();
      }
      avant = actif;
      e = avancerCacheCache(e, IMAGE);
    }
    expect(vus).toHaveLength(C.indicesAutoMs.length);
    vus.forEach((t, k) => {
      expect(t).toBeGreaterThanOrEqual(C.indicesAutoMs[k]!);
      expect(t).toBeLessThan(C.indicesAutoMs[k]! + IMAGE + 1);
    });
    // Rien pendant les premières secondes.
    expect(attendre(debut, C.indicesAutoMs[0]! - 100).couic).toBeNull();
  });

  it('une carotte pendant un indice automatique rend la secousse forte', () => {
    let e = attendre(apresDemo(demarrerCacheCache(partie(7, 2), 3)), C.indicesAutoMs[0]! + 100);
    expect(secousseDe(e, 2)).toBe('legere');
    e = utiliserCarotte(e);
    expect(secousseDe(e, 2)).toBe('forte');
    expect(e.secousses.filter((s) => s.index === 2)).toHaveLength(1);
  });
});

describe('cache-cache : démo', () => {
  it('Chocolat fait un détour puis va à la bonne ; des leurres tremblent avec elle à la fin', () => {
    for (let graine = 0; graine < 30; graine++) {
      let e = demarrerCacheCache(partie(7, 3), graine);
      expect(e.demo.parcours.at(-1)).toBe(3);
      expect(e.demo.parcours.length).toBe(2);
      expect(e.demo.leurres).toHaveLength(LEURRES_DEMO);
      expect(e.demo.leurres).not.toContain(3);
      expect(new Set(e.demo.leurres).size).toBe(LEURRES_DEMO);
      expect(e.secousses).toEqual([]);
      e = attendre(e, C.dureeDemoMs - DUREE_LEURRES_MS + 1);
      expect(e.phase).toBe('demo');
      const qui = e.secousses.map((s) => s.index);
      expect(qui).toEqual([...e.demo.leurres, 3].sort((a, b) => a - b));
      expect(e.secousses.every((s) => s.force === 'legere')).toBe(true);
    }
  });

  it('avec peu de cachettes, les leurres sont toutes les autres', () => {
    expect(demarrerCacheCache(partie(2, 1), 1).demo.leurres).toEqual([0]);
    const seule = demarrerCacheCache(partie(1, 0), 1);
    expect(seule.demo.leurres).toEqual([]);
    expect(seule.demo.parcours).toEqual([0]);
  });

  it('progression de 0 à 1, temps de recherche entier pendant la démo', () => {
    let e = demarrerCacheCache(partie(6, 0), 1);
    expect(e.demo.progression).toBe(0);
    e = attendre(e, C.dureeDemoMs / 2);
    expect(e.demo.progression).toBeCloseTo(0.5, 2);
    expect(e.restantMs).toBe(C.dureeRechercheMs);
    e = apresDemo(e);
    expect(e.demo.progression).toBe(1);
  });
});

describe('cache-cache : déterminisme', () => {
  it('même partie et même graine : même démo et même déroulé', () => {
    const jouer = (graine: number) => {
      let e = demarrerCacheCache(partie(8, 6), graine);
      const trace: string[] = [];
      for (let k = 0; k < 3000 && e.phase !== 'ratee'; k++) {
        e = avancerCacheCache(e, IMAGE);
        if (k === 400) e = toucherCachette(e, e.demo.leurres[0]!);
        if (k === 900) e = utiliserCarotte(e);
        trace.push(JSON.stringify(e));
      }
      return trace;
    };
    expect(jouer(77)).toEqual(jouer(77));
    const demos = new Set(
      Array.from({ length: 20 }, (_, g) => demarrerCacheCache(partie(8, 6), g).demo.leurres.join()),
    );
    expect(demos.size).toBeGreaterThan(1);
  });

  it('une bonne hors liste est ramenée à 0', () => {
    expect(demarrerCacheCache(partie(6, 9), 1).bonne).toBe(0);
  });
});
