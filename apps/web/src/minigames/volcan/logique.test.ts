import { describe, expect, it } from 'vitest';
import { GRIMPE, PIERRES_CHAUDES, SOUFFLE, VOLCAN } from '@foliii/content';
import {
  avancerGrimpe,
  avancerPierres,
  avancerSouffle,
  demarrerGrimpe,
  demarrerPierres,
  demarrerSouffle,
  etatPlongeuse,
  grimperVers,
  prises,
  sauterVers,
  sautsPossibles,
  soufflePerdu,
  tirerCheminee,
  tirerRiviere,
  vapeurSouffle,
  type EtatGrimpe,
  type EtatPierres,
} from './logique';

const DT = 1 / 30;
const NIVEAUX = [0, 3, PIERRES_CHAUDES.niveauMax, 20];
const graines = (n: number) => Array.from({ length: n }, (_, i) => i * 7717 + 3);

describe('les pierres chaudes', () => {
  /** Un joueur soigneux : il attend que la pierre visée soit sortie pour un bon moment. */
  function robot(depart: EtatPierres, reaction: number, prudent: boolean) {
    let e = depart;
    let attente = reaction;
    while (!e.fin && e.t < 120) {
      attente = e.vers || e.plouf > 0 ? reaction : attente - DT;
      const choix = sautsPossibles(e);
      if (attente <= 0 && choix.length > 0) {
        const note = (c: { rang: number; col: number }) => {
          const p = e.rangees[c.rang]?.[c.col];
          if (!p) return 3;
          if (p.genre === 'grise') return 2;
          if (p.genre === 'orange') return 1;
          // Le temps d’arriver, puis de repartir.
          const ok = [0.42, 1.05].every((d) => etatPlongeuse(p, e.t + d, e.niveau) !== 'sous');
          return ok ? 1.5 : -1;
        };
        const mieux = choix.toSorted((a, b) => note(b) - note(a))[0]!;
        if (!prudent || note(mieux) >= 0) e = sauterVers(e, mieux.col);
      }
      e = avancerPierres(e, DT);
    }
    return e;
  }

  it('un chemin relie toujours les deux rives', () => {
    for (const niveau of NIVEAUX) {
      for (const g of graines(60)) {
        let ici = [0, 1, 2];
        for (const r of tirerRiviere(g, niveau)) {
          ici = [0, 1, 2].filter(
            (c) =>
              r[c] && (r === tirerRiviere(g, niveau)[0] || ici.some((d) => Math.abs(c - d) <= 1)),
          );
          expect(ici.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('se traverse à tous les niveaux, avec une réaction d’enfant', () => {
    for (const niveau of NIVEAUX) {
      const fins = graines(40).map((g) => robot(demarrerPierres(g, niveau), 0.55, true));
      expect(fins.every((e) => e.fin)).toBe(true);
      const ploufs = fins.reduce((s, e) => s + e.ploufs, 0) / fins.length;
      expect(ploufs).toBeLessThan(1);
    }
  });

  it('rester sur place fait plouf, et on repart de la rive sans rien perdre d’autre', () => {
    let e = demarrerPierres(5, 0);
    e = sauterVers(e, sautsPossibles(e)[0]!.col);
    for (let i = 0; i < 400 && e.ploufs === 0; i++) e = avancerPierres(e, DT);
    expect(e.ploufs).toBe(1);
    for (let i = 0; i < 60; i++) e = avancerPierres(e, DT);
    expect(e).toMatchObject({ rang: -1, plouf: 0, fin: false });
  });
});

describe('souffler sur les braises', () => {
  /** Vise le milieu du vert, avec un temps de retard. */
  function robot(graine: number, niveau: number, retard: number) {
    let e = demarrerSouffle(graine, niveau);
    const file: boolean[] = Array.from({ length: Math.round(retard / DT) }, () => true);
    let t = 0;
    while (!soufflePerdu(e) && e.reussites < VOLCAN.confiance && t < 90) {
      file.push(e.h + e.v * 0.32 < e.vert.milieu);
      e = avancerSouffle(e, DT, file.shift()!);
      t += DT;
    }
    return { e, t };
  }

  it('se gagne à tous les niveaux avec un retard d’enfant', () => {
    for (const niveau of NIVEAUX) {
      const fins = graines(40).map((g) => robot(g, niveau, 0.15));
      const gagnes = fins.filter((f) => f.e.reussites >= VOLCAN.confiance).length;
      expect(gagnes / fins.length, `niveau ${niveau}`).toBeGreaterThan(0.9);
    }
  });

  it('rien ne bouge avant le premier souffle ; tenir sans arrêt fait fumer', () => {
    let e = demarrerSouffle(1, 0);
    e = avancerSouffle(e, 5, false);
    expect(e.h).toBe(SOUFFLE.depart);
    for (let i = 0; i < 200 && e.erreurs === 0; i++) e = avancerSouffle(e, DT, true);
    expect(e.dernier).toBe('fort');
    for (let i = 0; i < 300 && e.erreurs < 2; i++) e = avancerSouffle(e, DT, false);
    expect(e.dernier).toBe('faible');
  });
});

describe('la grimpe de Mimou', () => {
  function robot(graine: number, reaction: number, malin: boolean, defaites = 0): EtatGrimpe {
    let e = demarrerGrimpe(graine, defaites);
    let attente = reaction;
    while (!e.fin) {
      attente = e.vers || e.etourdi > 0 || e.depart > 0 ? reaction : attente - DT;
      const choix = prises(e);
      if (attente <= 0 && choix.length > 0) {
        const note = (c: { etage: number; col: number }) => {
          const p = e.etages[c.etage]?.[c.col];
          if (!p || p.genre === 'courant') return 3;
          if (p.genre === 'roche') return 2;
          return p.genre === 'fissuree' ? 1 : vapeurSouffle(p, e.t + GRIMPE.saut) ? -1 : 0;
        };
        const c = malin ? choix.toSorted((a, b) => note(b) - note(a))[0]! : choix[0]!;
        e = grimperVers(e, c.col);
      }
      e = avancerGrimpe(e, DT);
    }
    return e;
  }

  it('de chaque corniche, une roche sûre est à portée', () => {
    for (const g of graines(80)) {
      const c = tirerCheminee(g);
      expect(c).toHaveLength(GRIMPE.etages);
      for (let k = 1; k < c.length; k++) {
        c[k - 1]!.forEach((p, col) => {
          if (p)
            expect(c[k]!.some((q, d) => q?.genre === 'roche' && Math.abs(d - col) <= 1)).toBe(true);
        });
      }
    }
  });

  it('un joueur attentif gagne, un joueur très lent perd contre Mimou', () => {
    const taux = (reaction: number) =>
      graines(40).filter((g) => robot(g, reaction, true).fin === 'gagne').length / 40;
    expect(taux(0.35)).toBeGreaterThan(0.95);
    expect(taux(0.95)).toBeLessThan(0.1);
  });

  it('Mimou ralentit après chaque défaite : un joueur tranquille finit par gagner', () => {
    const taux = (defaites: number) =>
      graines(40).filter((g) => robot(g, 0.7, true, defaites).fin === 'gagne').length / 40;
    expect(taux(0)).toBeLessThan(taux(3));
    expect(taux(3)).toBeGreaterThan(0.9);
    expect(demarrerGrimpe(1, 9).allure).toBe(demarrerGrimpe(1, GRIMPE.repos.max).allure);
  });

  it('sans bouger, la mousse ramène en bas (jamais pendant le compte à rebours)', () => {
    let e = demarrerGrimpe(1);
    for (let i = 0; i < 60; i++) e = avancerGrimpe(e, DT);
    expect(e.mousse).toBe(GRIMPE.mousseDepart);
    expect(prises(e)).toEqual([]);
    while (!e.fin) e = avancerGrimpe(e, DT);
    expect(e.fin).toBe('mousse');
  });
});
