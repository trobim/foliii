import { describe, expect, it } from 'vitest';
import { AVENTURE_NEIGE, HUMEURS_GIVRE, NEIGE } from '@foliii/content';
import {
  avancerApproche,
  avancerMoment,
  ciblesPossibles,
  courirVers,
  dansLeVert,
  demarrerApproche,
  demarrerMoment,
  GIVRE,
  jouerApproche,
  jouerMoment,
  momentPerdu,
  niveauAventure,
  nombreEmbranchements,
  offrir,
  regardA,
  tirerPistes,
} from './logique';

const GRAINES = Array.from({ length: 40 }, (_, k) => k * 7919 + 13);
const NIVEAUX = [0, 1, 2, 3, 4, 5, 6];

describe('aventure : les pistes', () => {
  it('trois pistes, une seule fraîche, à toutes les places ; même graine, mêmes pistes', () => {
    const places = new Set<number>();
    for (const n of NIVEAUX) {
      for (const g of GRAINES) {
        const p = tirerPistes(g, n);
        expect(p).toHaveLength(3);
        expect(p.filter((x) => x === 'fraiche')).toHaveLength(1);
        expect(new Set(p).size).toBe(3);
        expect(tirerPistes(g, n)).toEqual(p);
        places.add(p.indexOf('fraiche'));
      }
    }
    expect(places.size).toBe(3);
  });

  it('les pas à l’envers n’arrivent qu’à partir de leur niveau', () => {
    const aRetour = (n: number) => GRAINES.some((g) => tirerPistes(g, n).includes('retour'));
    expect(aRetour(1)).toBe(false);
    expect(aRetour(2)).toBe(true);
  });

  it('plus de Givre adoptés, plus d’embranchements ; un seul quand il vient de filer', () => {
    expect(nombreEmbranchements(0)).toBe(1);
    expect(nombreEmbranchements(6)).toBeGreaterThan(nombreEmbranchements(0));
    expect(nombreEmbranchements(6, true)).toBe(1);
    expect(niveauAventure(0)).toBe(0);
    expect(niveauAventure(500)).toBe(AVENTURE_NEIGE.niveauMax);
  });
});

describe('aventure : l’approche', () => {
  it('toujours faisable : un robot attentif arrive sans être vu, à tous les niveaux', () => {
    for (const n of NIVEAUX) {
      for (const h of HUMEURS_GIVRE) {
        const temps = GRAINES.map((g) => {
          const e = jouerApproche(demarrerApproche(g, n, h), 'attentif');
          expect(e.fin, `niveau ${n}, ${h}, graine ${g}`).toBe('arrive');
          return e.t;
        });
        const mediane = temps.sort((a, b) => a - b)[Math.floor(temps.length / 2)]!;
        expect(mediane).toBeLessThan(30);
      }
    }
  });

  it('courir sans regarder ne marche pas souvent, et de moins en moins', () => {
    const reussite = (n: number) => {
      const fins = GRAINES.flatMap((g) =>
        HUMEURS_GIVRE.map((h) => jouerApproche(demarrerApproche(g, n, h), 'presse').fin),
      );
      return fins.filter((f) => f === 'arrive').length / fins.length;
    };
    expect(reussite(0)).toBeLessThan(0.6);
    expect(reussite(6)).toBeLessThan(0.3);
    expect(reussite(6)).toBeLessThan(reussite(0));
  });

  it('caché, Popcorn n’est jamais repéré ; il ne saute pas de rangée', () => {
    let e = demarrerApproche(5, 6, 'timide');
    for (let k = 0; k < 600; k++) e = avancerApproche(e, 0.1);
    expect(e.fin).toBeNull();
    const cibles = ciblesPossibles(e);
    expect(cibles).not.toContain(GIVRE);
    for (const c of cibles) expect(e.cachettes[c]!.rangee).toBe(1);
    expect(courirVers(e, GIVRE)).toBe(e);
  });

  it('les oreilles se dressent avant que la tête tourne', () => {
    const { regards } = demarrerApproche(9, 3, 'curieux');
    const suivant = regards[1]!;
    expect(regardA(regards, suivant.debut - 0.1).alerte).toBe(true);
    expect(regardA(regards, suivant.debut - 0.1).angle).toBe(regards[0]!.angle);
    expect(regardA(regards, suivant.debut + suivant.tourne).angle).toBeCloseTo(suivant.angle);
  });
});

describe('aventure : le bon moment', () => {
  const taux = (n: number, ecart: number) => {
    const fins = GRAINES.flatMap((g) =>
      HUMEURS_GIVRE.map((h) => jouerMoment(demarrerMoment(g, n, h), NEIGE.flocons, ecart)),
    );
    return fins.filter((e) => e.reussites === NEIGE.flocons).length / fins.length;
  };

  it('un doigt précis remplit la jauge à tous les niveaux', () => {
    for (const n of NIVEAUX) expect(taux(n, 0.05), `niveau ${n}`).toBe(1);
  });

  it('un doigt hésitant réussit au début et peine à la fin', () => {
    expect(taux(0, 0.25)).toBeGreaterThan(0.7);
    expect(taux(6, 0.25)).toBeLessThan(taux(0, 0.25) - 0.3);
  });

  it('dans le vert : une réussite et un nouveau vert ; à côté : une erreur, puis il file', () => {
    let e = { ...demarrerMoment(3, 2, 'timide'), pause: 0 };
    e = { ...e, boule: e.vert.angle };
    expect(dansLeVert(e)).toBe(true);
    const r = offrir(e);
    expect(r).toMatchObject({ reussites: 1, erreurs: 0, dernier: 'reussi', sens: -1 });
    expect(dansLeVert(r)).toBe(false);
    // Pendant la pause, un second appui ne compte pas (double toucher).
    expect(offrir(r)).toBe(r);
    let x = r;
    for (let k = 0; k < AVENTURE_NEIGE.moment.erreurs; k++) {
      x = offrir({ ...x, pause: 0, boule: x.vert.angle + Math.PI });
    }
    expect(x.reussites).toBe(1);
    expect(momentPerdu(x)).toBe(true);
    expect(offrir({ ...x, pause: 0 }).reussites).toBe(1);
  });

  it('la boule attend pendant la pause, puis tourne', () => {
    const e = demarrerMoment(3, 0, 'curieux');
    expect(avancerMoment(e, 0.1).boule).toBe(e.boule);
    expect(avancerMoment({ ...e, pause: 0 }, 0.1).boule).not.toBe(e.boule);
  });
});
