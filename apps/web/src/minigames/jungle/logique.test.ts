import { describe, expect, it } from 'vitest';
import { CACHETTES, GRAND_ARBRE, JUNGLE, LIANES } from '@foliii/content';
import { auNiveau } from '../pas';
import {
  NB_CACHETTES,
  avancerArbre,
  avancerCachettes,
  avancerLianes,
  chercher,
  cheminEau,
  demarrerArbre,
  demarrerCachettes,
  demarrerLianes,
  fenetreLacher,
  lacher,
  lianesPerdues,
  tirerJardin,
  tirerParcours,
  suivreTour,
  tourDepart,
  tournerCase,
  trajectoire,
  visibleDans,
  type EtatArbre,
} from './logique';

const DT = 1 / 30;
const NIVEAUX = [0, 3, CACHETTES.niveauMax, 20];
const graines = (n: number) => Array.from({ length: n }, (_, i) => i * 7717 + 3);

describe('qui se cache ?', () => {
  it('un joueur attentif la trouve : il touche ce qui trahit la Liane, jamais un leurre', () => {
    for (const niveau of NIVEAUX) {
      for (const g of graines(20)) {
        let e = demarrerCachettes(g, niveau);
        let temps = 0;
        let vu = 0;
        while (!e.fin && temps < 60) {
          const place = Array.from({ length: NB_CACHETTES }, (_, k) => k).find((k) => {
            const a = visibleDans(e, k);
            return a?.genre === 'yeux' || a?.genre === 'feuille';
          });
          vu = place === undefined ? 0 : vu + DT;
          // Le temps de le voir et de poser le doigt.
          if (place !== undefined && vu > 0.7) e = chercher(e, place);
          e = avancerCachettes(e, DT);
          temps += DT;
        }
        expect(e.fin).toBe(true);
        expect(e.erreurs).toBe(0);
        expect(temps).toBeLessThan(35);
      }
    }
  });

  it('un leurre ou une cachette vide : elle change de place, et rien n’est perdu', () => {
    const e = demarrerCachettes(5, 3);
    const leurre = e.apparitions.find((a) => a.genre === 'fruit' || a.genre === 'papillon')!;
    let n = e;
    while (n.t < leurre.debut + 0.1) n = avancerCachettes(n, DT);
    n = chercher(n, leurre.place);
    expect(n.dernier?.quoi).toBe(leurre.genre);
    expect(n.trouvees).toBe(0);
    // Pendant la pause, un doigt pressé ne compte pas.
    expect(chercher(n, n.liane)).toBe(n);
    while (n.pause > 0) n = avancerCachettes(n, DT);
    expect(n.liane).not.toBe(e.liane);
  });

  it('un indice et des leurres ne partagent jamais une cachette', () => {
    for (const niveau of NIVEAUX) {
      for (const g of graines(20)) {
        let e = demarrerCachettes(g, niveau);
        for (let k = 0; k < 600; k++) {
          const places = e.apparitions.map((a) => a.place);
          expect(new Set(places).size).toBe(places.length);
          expect(e.apparitions[0]?.place).toBe(e.liane);
          e = avancerCachettes(e, 0.1);
        }
      }
    }
  });
});

describe('de liane en liane', () => {
  it('il y a toujours un bon moment, assez long, pour lâcher', () => {
    for (const niveau of NIVEAUX) {
      const mini = auNiveau(LIANES.fenetre, niveau, CACHETTES.niveauMax);
      for (const g of graines(12)) {
        const p = tirerParcours(g, niveau);
        p.attaches.forEach((_, liane) => {
          expect(fenetreLacher({ ...p, liane, niveau })).toBeGreaterThanOrEqual(mini - 0.03);
        });
      }
    }
  });

  it('un joueur qui vise gagne la confiance ; un joueur qui tape au hasard finit par perdre', () => {
    for (const niveau of NIVEAUX) {
      for (const g of graines(6)) {
        let e = demarrerLianes(g, niveau);
        let temps = 0;
        let bon = 0;
        while (e.reussites < JUNGLE.confiance && !lianesPerdues(e) && temps < 150) {
          // Il voit que le pointillé touche l'anneau, et lâche un petit moment après.
          bon = !e.vol && trajectoire(e, e.phase).attrape ? bon + DT : 0;
          if (bon > 0.09) e = lacher(e);
          e = avancerLianes(e, DT);
          temps += DT;
        }
        expect(e.reussites).toBe(JUNGLE.confiance);
        expect(temps).toBeLessThan(120);
      }
    }
    let e = demarrerLianes(1, 3);
    for (let k = 0; k < 3000 && !lianesPerdues(e); k++) {
      if (k % 7 === 0) e = lacher(e);
      e = avancerLianes(e, DT);
    }
    expect(lianesPerdues(e)).toBe(true);
  });

  it('un plouf la ramène à la même liane', () => {
    // Lâchée tout de suite, elle tombe tout droit.
    let e = lacher(demarrerLianes(3, 0));
    while (e.vol) e = avancerLianes(e, DT);
    expect(e.dernier).toBe('plouf');
    expect(e.erreurs).toBe(1);
    while (e.plouf > 0) e = avancerLianes(e, DT);
    expect(e.liane).toBe(0);
    expect(e.vol).toBeNull();
  });
});

describe('le grand arbre', () => {
  /** Cherche un chemin de la source à la fleur : combien de quarts de tour pour chaque case. */
  function resoudre(e: EtatArbre): number[] | null {
    const pas = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const;
    const suivre = (x: number, y: number, entree: number, tours: Map<number, number>): boolean => {
      if (y >= e.rangees) return x === e.fleur;
      const k = y * e.colonnes + x;
      const m = e.cases[k];
      if (x < 0 || x >= e.colonnes || y < 0 || !m || tours.has(k)) return false;
      const sorties =
        m.genre === 'droit'
          ? [[(entree + 2) % 4, entree] as const]
          : [[(entree + 1) % 4, entree] as const, [(entree + 3) % 4, (entree + 3) % 4] as const];
      for (const [sortie, tour] of sorties) {
        tours.set(k, (tour - m.tour + 4) % 4);
        const [dx, dy] = pas[sortie]!;
        if (suivre(x + dx, y + dy, (sortie + 2) % 4, tours)) return true;
        tours.delete(k);
      }
      return false;
    };
    const tours = new Map<number, number>();
    return suivre(e.source, 0, 0, tours) ? e.cases.map((_, k) => tours.get(k) ?? 0) : null;
  }

  it('chaque jardin a une solution, et n’est jamais déjà relié', () => {
    for (const g of graines(40)) {
      GRAND_ARBRE.tableaux.forEach((_, tableau) => {
        const j = tirerJardin(g, tableau);
        expect(cheminEau(j).arrive).toBe(false);
        expect(resoudre({ ...demarrerArbre(g), ...j })).not.toBeNull();
      });
    }
  });

  it('trois jardins reliés : l’eau coule, puis c’est gagné', () => {
    let e = demarrerArbre(11);
    for (let j = 0; j < GRAND_ARBRE.tableaux.length; j++) {
      expect(e.tableau).toBe(j);
      resoudre(e)!.forEach((n, k) => {
        for (let i = 0; i < n; i++) e = tournerCase(e, k);
      });
      expect(e.coule).toBeGreaterThan(0);
      // L'eau coule : on ne tourne plus rien.
      expect(tournerCase(e, 0)).toBe(e);
      for (let k = 0; k < 400 && !e.fin && e.tableau === j; k++) e = avancerArbre(e, DT);
    }
    expect(e.fin).toBe(true);
  });
});

describe('le tour montré à l’écran suit la règle', () => {
  it.each([0, 1, 2, 3])(
    'départ %i : même sens après chaque toucher, jamais en arrière',
    (depart) => {
      let vu = tourDepart(depart);
      for (let n = 1; n <= 9; n++) {
        const avant = vu.total;
        vu = suivreTour(vu, (depart + n) % 4);
        expect(vu.total).toBe(avant + 1);
        expect(vu.total % 4).toBe((depart + n) % 4);
        expect(suivreTour(vu, vu.tour)).toBe(vu);
      }
    },
  );
});
