import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  ANGLE_MAX,
  ANGLE_MIN,
  SORTES,
  Hasard,
  HAUTEUR,
  LARGEUR,
  BLOC,
  VERSION_DUEL,
  avancer,
  creerDuel,
  guider,
  jouerTir,
  rejouerDuel,
  tirer,
  viser,
  PLUIE,
  TIRS_DUEL_MAX,
  PV,
  PV_DUEL,
  plusFort,
  type Ameliorations,
  type DepartDuel,
  type Partie,
  type TirDuel,
} from '.';

/** Un petit château, ou un grand : trois canons, cave, bouclier, obus et amis entraînés. */
const GRAND: Ameliorations = {
  ...AMELIORATIONS_VIDES,
  ...{ murs: 9, taille: 8, bouclier: 3, cave: 3, reparation: 2, ventilateur: 2, canon: 7 },
  ...{ canons: 2, munitions: 4, vigie: 2, boulet: 5, grappe: 5, rebond: 5, guide: 5, foreuse: 5 },
  ...{ mortier: 5, fusee: 5, popcorn: 4, chocolat: 7, mimou: 6, poupi: 9 },
};
const de = (graine: number, chateau = AMELIORATIONS_VIDES): DepartDuel => ({
  graine,
  chateau,
  equipe: graine % 2 ? ['popcorn', 'chocolat'] : ['mimou', 'poupi'],
});
/** Tout ce qui compte, en un nombre : le relief, les blocs, les canons, le vent. */
function empreinte(p: Partie): number {
  const texte = JSON.stringify([
    p.blocs,
    p.canons,
    p.vent,
    p.tour,
    p.munitions,
    p.jauges,
    p.gagnant,
  ]);
  let h = 7;
  for (const c of texte) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  for (const c of p.relief.grille) h = (Math.imul(h, 31) + c) | 0;
  return h;
}
/** Un tir vers l'autre château, sans chercher le meilleur : viser entre deux grands châteaux est lent. */
function auJuge(p: Partie, h: Hasard): TirDuel {
  const sortes = SORTES.filter((s) => s === 'boulet' || (p.munitions[p.tour][s] ?? 0) > 0);
  return { sorte: h.parmi(sortes), angle: 0.5 + h.tirer() * 0.6, force: 0.7 + h.tirer() * 0.3 };
}
/** Un duel entier. `vite` : des tirs au jugé, sinon des robots qui visent. */
function duelDeRobots(d: DepartDuel, vite = false): { p: Partie; tirs: TirDuel[] } {
  const p = rejouerDuel(d, [])!;
  const h = new Hasard(d.graine + 3);
  const tirs: TirDuel[] = [];
  while (p.phase !== 'fini' && tirs.length <= TIRS_DUEL_MAX * 2) {
    const t = vite ? auJuge(p, h) : viser(p, p.tour, 1, h, 0.2);
    t.angle = Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, t.angle));
    expect(jouerTir(p, t)).toBe(true);
    tirs.push(t);
  }
  return { p, tirs };
}

describe('les duels', () => {
  it('tout est pareil des deux côtés : châteaux, amis, réserve, terrain', () => {
    for (let graine = 1; graine <= 60; graine++) {
      const p = creerDuel(de(graine, graine % 3 ? GRAND : undefined));
      const camp = (c: 0 | 1) =>
        p.blocs
          .filter((b) => b.camp === c)
          .map((b) => `${c ? LARGEUR - b.x - BLOC : b.x} ${b.y} ${b.matiere} ${b.pv}`);
      expect(camp(1)).toEqual(camp(0));
      expect(p.munitions[1]).toEqual(p.munitions[0]);
      expect(p.atouts[1]).toEqual(p.atouts[0]);
      expect(p.boucliers[1]).toBe(p.boucliers[0]);
      expect(p.equipes[1]).toEqual(p.equipes[0]);
      const canons = [0, 1].map((c) => [p.canons[c]!, ...p.renforts[c]!]);
      expect(canons[1]!.map((c) => [LARGEUR - c.x, c.y])).toEqual(
        canons[0]!.map((c) => [c.x, c.y]),
      );
      const [a, b] = p.champignons;
      if (a) expect([b!.x, b!.y]).toEqual([LARGEUR - a.x, a.y]);
      let autres = 0;
      for (let y = 0; y < HAUTEUR; y++)
        for (let x = 0; x < LARGEUR / 2; x++)
          if (p.relief.lire(x, y) !== p.relief.lire(LARGEUR - 1 - x, y)) autres++;
      expect([graine, autres]).toEqual([graine, 0]);
    }
  }, 30_000);

  it('le même tir fait le même effet des deux côtés', () => {
    for (let graine = 1; graine <= 12; graine++)
      for (const sorte of ['boulet', 'mortier', 'fusee', 'grappe'] as const) {
        const effet = (camp: 0 | 1) => {
          const p = creerDuel(de(graine, graine % 3 ? GRAND : undefined));
          p.tour = camp;
          p.vent = camp ? -9 : 9;
          tirer(p, camp, { sorte, angle: 0.9, force: 0.95 });
          while (p.phase !== 'vise' && p.phase !== 'fini') avancer(p);
          const vu = (x: number) => Math.round((camp ? LARGEUR - x : x) * 100) / 100;
          return p.blocs
            .map(
              (b) =>
                `${b.camp === camp} ${vu(b.x + BLOC / 2)} ${b.y.toFixed(2)} ${b.pv.toFixed(2)}`,
            )
            .sort();
        };
        expect(effet(1), `${graine} ${sorte}`).toEqual(effet(0));
      }
  }, 30_000);

  it('la pluie de carottes et la porte rare font la même chose des deux côtés', () => {
    let portes = 0;
    for (let graine = 1; graine <= 20; graine++) {
      const effet = (camp: 0 | 1) => {
        const p = creerDuel(de(graine));
        for (const { x, servie } of p.portes) {
          portes++;
          expect([x, ...servie]).toEqual([LARGEUR / 2, false, false]);
        }
        expect(p.jauges).toEqual([0, 0]);
        p.tour = camp;
        p.jauges[camp] = PLUIE.pleine;
        tirer(p, camp, { sorte: 'boulet', angle: 0, force: 1, pluie: true });
        while (p.phase !== 'vise' && p.phase !== 'fini') avancer(p);
        const vu = (x: number) => Math.round((camp ? LARGEUR - x : x) * 100) / 100;
        return p.blocs
          .map(
            (b) => `${b.camp === camp} ${vu(b.x + BLOC / 2)} ${b.y.toFixed(2)} ${b.pv.toFixed(2)}`,
          )
          .sort();
      };
      expect(effet(1), `${graine}`).toEqual(effet(0));
    }
    expect(portes).toBeGreaterThan(0);
  }, 30_000);

  it('dans une manche, le vent souffle autant pour l’un que pour l’autre', () => {
    const p = creerDuel(de(8));
    // Il tombe devant sa propre base : rien ne casse, personne ne passe son tour.
    const t = { sorte: 'boulet', angle: 0.5, force: 0.35 } as const;
    const vents: number[] = [];
    for (let i = 0; i < 24; i++) {
      vents.push(p.tour === 0 ? p.vent : -p.vent);
      jouerTir(p, t);
    }
    for (let i = 0; i < 24; i += 2) expect(vents[i + 1]).toBeCloseTo(vents[i]!);
    expect(new Set(vents).size).toBeGreaterThan(2);
  });

  it('aucune base n’est enterrée dans la montagne', () => {
    for (let graine = 1; graine <= 200; graine++) {
      const { relief, blocs, niveau } = creerDuel(de(graine, graine % 2 ? GRAND : undefined));
      // Une stalactite peut descendre assez bas ; un pan de roche, jamais.
      const pris = blocs.filter((b) => relief.lire(b.x + BLOC / 2, b.y + BLOC / 2));
      expect([graine, niveau.obstacle, pris.length]).toEqual([graine, niveau.obstacle, 0]);
    }
  }, 60_000);

  it('se rejouent à l’identique depuis la liste des tirs, et se finissent', () => {
    for (const [graine, vite, chateau] of [
      [5, false],
      [6, true],
      [7, true],
      [8, true, GRAND],
    ] as const) {
      const { p, tirs } = duelDeRobots(de(graine, chateau), vite);
      expect(p.phase).toBe('fini');
      // Comme après un passage par le réseau et la base.
      const relus = JSON.parse(JSON.stringify(tirs)) as TirDuel[];
      expect(empreinte(rejouerDuel(de(graine, chateau), relus)!)).toBe(empreinte(p));
    }
  }, 60_000);

  /** Il tombe devant sa propre base, sans rien toucher. */
  const RATE = { sorte: 'boulet', angle: 0.5, force: 0.35 } as const;
  /** La cloche de ce camp, à découvert, et un tir de l'autre qui la fait sonner. */
  const sonnerLa = (p: Partie, camp: 0 | 1): void => {
    const cloche = p.blocs.find((b) => b.camp === camp && b.matiere === 'cloche')!;
    p.boucliers = [0, 0];
    p.blocs = p.blocs.filter((b) => b.camp !== camp || b === cloche);
    tirer(p, p.tour, RATE);
    Object.assign(p.obus[0]!, { x: cloche.x + BLOC / 2, y: cloche.y - 12, vx: 0, vy: 60 });
    p.obus[0]!.sorti = true;
    while (p.phase === 'vol' || p.phase === 'chute') avancer(p);
  };

  it('la première cloche qui sonne gagne, tout de suite, et il n’y a jamais d’égalité', () => {
    const p = creerDuel(de(3));
    sonnerLa(p, 1);
    expect(p).toMatchObject({ phase: 'fini', gagnant: 0 });
    const q = creerDuel(de(3));
    jouerTir(q, RATE);
    sonnerLa(q, 0);
    expect(q).toMatchObject({ phase: 'fini', gagnant: 1 });
  });

  it('un tir, puis deux chacun, avec un canon comme avec trois', () => {
    for (const chateau of [AMELIORATIONS_VIDES, GRAND]) {
      const p = creerDuel(de(3, chateau));
      const tours: number[] = [];
      while (tours.length < 13) {
        tours.push(p.tour);
        jouerTir(p, RATE);
      }
      expect(tours).toEqual([0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0]);
    }
  });

  it('les deux ont le château du plus fort, quel que soit l’ordre', () => {
    const petit = { chateau: { ...AMELIORATIONS_VIDES, murs: 2 } };
    const grand = { chateau: GRAND };
    expect(plusFort(petit, grand)).toBe(grand);
    expect(plusFort(grand, petit)).toBe(grand);
    expect(plusFort(petit, { ...petit })).toBe(petit);
  });

  it('chaque bloc tient moins longtemps qu’en niveau, et le plus cher reste le plus dur', () => {
    const murs = ['foin', 'bois', 'pierre', 'metal', 'or', 'cristal'] as const;
    murs.forEach((m, i) => {
      if (i) expect(PV_DUEL[m]).toBeGreaterThan(PV_DUEL[murs[i - 1]!]);
      if (i) expect(PV_DUEL[m]).toBeLessThan(PV[m]);
    });
    // Des murs achetés sans fin ne font pas un duel sans fin.
    const p = creerDuel(de(3, { ...GRAND, murs: 500 }));
    expect(Math.max(...p.blocs.map((b) => b.pv))).toBe(PV_DUEL.cristal);
  });

  it('un canon visé à chaque tour passe aussi souvent son tour des deux côtés', () => {
    const rythme = (victime: 0 | 1): number[] => {
      const p = creerDuel(de(3));
      const joues: [number[], number[]] = [[], []];
      while (p.tours[0] < 9 || p.tours[1] < 9) {
        const camp = p.tour;
        joues[camp].push(p.tours[camp]);
        tirer(p, camp, RATE);
        if (camp !== victime) {
          const c = p.canons[victime];
          Object.assign(p.obus[0]!, { x: c.x, y: c.y - 24, vx: 0, vy: 60, sorti: true });
          // Seul le canon compte ici : les murs ne craignent rien.
          p.boucliers = [0, 0];
          for (const b of p.blocs) b.pv = 1e6;
        }
        while (p.phase === 'vol' || p.phase === 'chute') avancer(p);
      }
      return joues[victime].filter((n) => n < 9);
    };
    expect(rythme(1)).toEqual(rythme(0));
    expect(rythme(0)).toEqual([0, 2, 3, 5, 6, 8]);
  });

  it('un canon touché tire encore, puis passe la manche suivante, qui que ce soit', () => {
    for (const touche of [0, 1] as const) {
      const p = creerDuel(de(3));
      if (touche === 0) jouerTir(p, RATE);
      const c = p.canons[touche];
      tirer(p, p.tour, RATE);
      Object.assign(p.obus[0]!, { x: c.x, y: c.y - 24, vx: 0, vy: 60, sorti: true });
      p.boucliers = [0, 0];
      while (p.phase === 'vol' || p.phase === 'chute') avancer(p);
      expect(c.bientot || c.bloque > 0).toBe(true);
      const tours: number[] = [];
      while (tours.length < 5) {
        tours.push(p.tour);
        jouerTir(p, RATE);
      }
      // La manche en cours se finit, l'autre joue seul la suivante, puis tout reprend.
      expect(tours).toEqual(touche === 1 ? [1, 0, 0, 1, 1] : [1, 0, 1, 1, 0]);
      expect(Math.abs(p.tours[0] - p.tours[1])).toBeLessThanOrEqual(1);
    }
  });

  it('un duel finit toujours, avec un gagnant', () => {
    // Personne ne touche jamais rien : le sort décide.
    const p = creerDuel(de(3));
    let tirs = 0;
    while (p.phase !== 'fini' && tirs < TIRS_DUEL_MAX * 2 + 2) {
      jouerTir(p, RATE);
      tirs++;
    }
    expect(p.gagnant).not.toBeNull();
    expect(p.tirs[0]).toBe(p.tirs[1]);
  }, 60_000);

  it('le piment guidé tourne au même instant chez les deux joueurs', () => {
    const v = { sorte: 'guide', angle: 1.2, force: 0.8 } as const;
    const direct = rejouerDuel(de(9), [])!;
    tirer(direct, 0, v);
    for (let i = 0; i < 40; i++) avancer(direct);
    expect(guider(direct, 380, 150)).toBe(true);
    while (direct.phase !== 'vise') avancer(direct);
    const chezLui = rejouerDuel(de(9), [{ ...v, touche: { pas: 40, x: 380, y: 150 } }])!;
    expect(empreinte(chezLui)).toBe(empreinte(direct));
  });

  it('refusent un tir qui n’est pas permis', () => {
    const essayer = (t: Partial<TirDuel>) =>
      rejouerDuel(de(4), [{ sorte: 'boulet', angle: 0.8, force: 0.6, ...t }]);
    expect(essayer({})).not.toBeNull();
    expect(essayer({ angle: 3 })).toBeNull();
    expect(essayer({ angle: NaN })).toBeNull();
    expect(essayer({ force: 1.5 })).toBeNull();
    expect(essayer({ force: 0.01 })).toBeNull();
    expect(essayer({ touche: { pas: 10, x: 1, y: 1 } })).toBeNull();
    // Un toucher après l'explosion n'a pas pu arriver.
    expect(essayer({ sorte: 'guide', touche: { pas: 3000, x: 1, y: 1 } })).toBeNull();
    const deux = { sorte: 'guide', angle: 0.8, force: 0.6 } as const;
    const autre = { sorte: 'boulet', angle: 1.5, force: 0.2 } as const;
    expect(rejouerDuel(de(4), [deux, autre, deux])).toBeNull();
  });

  it('les règles n’ont pas changé sans changer de version', () => {
    // Ce nombre a bougé ? Les duels en cours ne se rejoueraient plus pareil : augmenter
    // VERSION_DUEL, puis recopier le nouveau nombre.
    const sortes = ['mortier', 'grappe', 'foreuse', 'rebond', 'fusee', 'guide'] as const;
    const parties = sortes.map((sorte, i) =>
      rejouerDuel(de(100 + i), [
        { sorte, angle: 1.02 + i * 0.03, force: sorte === 'mortier' ? 0.8 : 1 },
        { sorte: 'boulet', angle: 1.1, force: 1 },
      ])!,
    );
    // Et tous les obus à la suite.
    for (const graine of [201, 202, 203]) {
      const tirs = sortes.map((sorte) => ({ sorte, angle: 1.05, force: 0.95 }));
      parties.push(rejouerDuel(de(graine, graine % 2 ? GRAND : undefined), tirs)!);
    }
    expect(parties.some((p) => p.blocs.length < p.depart[0] + p.depart[1])).toBe(true);
    const total = parties.reduce((n, p) => (Math.imul(n, 31) + empreinte(p)) | 0, 0);
    expect([VERSION_DUEL, total]).toEqual([7, -203311830]);
  });

  it('n’emploient aucun calcul qui change d’un navigateur à l’autre', () => {
    const dossier = new URL('.', import.meta.url);
    // niveaux.ts et progression.ts ne servent pas à rejouer un duel.
    const fichiers = readdirSync(dossier).filter(
      (f) => !/test|^(niveaux|progression|exact)\.ts/.test(f),
    );
    for (const f of fichiers) {
      const code = readFileSync(new URL(f, dossier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(code, f).not.toMatch(/Math\.(sin|cos|tan|atan2?|hypot|pow|exp|log\w*|cbrt)|\*\*/);
    }
  });
});
