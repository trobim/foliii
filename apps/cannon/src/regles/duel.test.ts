import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANGLE_MAX,
  ANGLE_MIN,
  SORTES,
  Hasard,
  LARGEUR,
  BLOC,
  VERSION_DUEL,
  avancer,
  creerPartie,
  guider,
  jouerTir,
  niveauDuel,
  rejouerDuel,
  tirer,
  viser,
  AMELIORATIONS_VIDES,
  TIRS_DUEL_MAX,
  permises,
  renforcer,
  type Ameliorations,
  type DepartDuel,
  type Heros,
  type Partie,
  type TirDuel,
} from '.';

const EQUIPES: [Heros[], Heros[]] = [
  ['popcorn', 'chocolat'],
  ['mimou', 'poupi'],
];
const avec = (a: Partial<Ameliorations>): Ameliorations => ({ ...AMELIORATIONS_VIDES, ...a });
/** Un grand château : trois canons, cave, bouclier, obus et amis entraînés. */
const GRAND = avec({
  ...{ murs: 9, taille: 8, bouclier: 3, cave: 3, reparation: 2, ventilateur: 2, canon: 7 },
  ...{ canons: 2, munitions: 4, vigie: 2, boulet: 5, grappe: 5, rebond: 5, guide: 5, foreuse: 5 },
  ...{ mortier: 5, fusee: 5, popcorn: 4, chocolat: 7, mimou: 6, poupi: 9 },
});
const VIDE = AMELIORATIONS_VIDES;
const depart = (graine: number, a = VIDE, b = VIDE): DepartDuel => ({
  graine,
  equipes: EQUIPES,
  ameliorations: [a, b],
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
  while (p.phase !== 'fini' && tirs.length < TIRS_DUEL_MAX) {
    const t = vite ? auJuge(p, h) : viser(p, p.tour, 1, h, 0.2);
    t.angle = Math.max(ANGLE_MIN, Math.min(ANGLE_MAX, t.angle));
    expect(jouerTir(p, t)).toBe(true);
    tirs.push(t);
  }
  return { p, tirs };
}

describe('les duels', () => {
  it('à châteaux pareils, deux bases pareilles, face à face', () => {
    for (const [graine, chateau] of [
      [1, VIDE],
      [22, GRAND],
      [333, GRAND],
    ] as const) {
      const p = creerPartie(niveauDuel(depart(graine, chateau, chateau)), EQUIPES);
      const camp = (c: 0 | 1) =>
        p.blocs
          .filter((b) => b.camp === c)
          .map((b) => `${c ? LARGEUR - b.x - BLOC : b.x} ${b.y} ${b.matiere}`);
      expect(camp(1)).toEqual(camp(0));
      expect(p.munitions[1]).toEqual(p.munitions[0]);
      expect(p.canons[1].x).toBe(LARGEUR - p.canons[0].x);
    }
  });

  it('aucune base n’est enterrée dans la montagne', () => {
    for (let graine = 1; graine <= 200; graine++) {
      const { relief, blocs, niveau } = creerPartie(
        niveauDuel(
          depart(graine, ...(graine % 2 ? ([GRAND, VIDE] as const) : ([VIDE, GRAND] as const))),
        ),
        EQUIPES,
      );
      // Une stalactite peut descendre assez bas ; un pan de roche, jamais.
      const pris = blocs.filter((b) => relief.lire(b.x + BLOC / 2, b.y + BLOC / 2));
      expect([graine, niveau.obstacle, pris.length]).toEqual([graine, niveau.obstacle, 0]);
    }
  }, 60_000);

  it('se rejouent à l’identique depuis la liste des tirs, et se finissent', () => {
    for (const [d, vite] of [
      [depart(5), false],
      [depart(6, GRAND, GRAND), true],
      [depart(7, renforcer(VIDE, GRAND), GRAND), true],
      [depart(8, GRAND, renforcer(VIDE, GRAND)), true],
    ] as const) {
      const { p, tirs } = duelDeRobots(d, vite);
      expect(p.phase).toBe('fini');
      // Comme après un passage par le réseau et la base.
      const relus = JSON.parse(JSON.stringify(tirs)) as TirDuel[];
      expect(empreinte(rejouerDuel(d, relus)!)).toBe(empreinte(p));
    }
  }, 60_000);

  it('le piment guidé tourne au même instant chez les deux joueurs', () => {
    const v = { sorte: 'guide', angle: 1.2, force: 0.8 } as const;
    const direct = rejouerDuel(depart(9), [])!;
    tirer(direct, 0, v);
    for (let i = 0; i < 40; i++) avancer(direct);
    expect(guider(direct, 380, 150)).toBe(true);
    while (direct.phase !== 'vise') avancer(direct);
    const chezLui = rejouerDuel(depart(9), [{ ...v, touche: { pas: 40, x: 380, y: 150 } }])!;
    expect(empreinte(chezLui)).toBe(empreinte(direct));
  });

  it('chacun amène son château, ses canons et sa réserve', () => {
    const p = creerPartie(niveauDuel(depart(3, GRAND, VIDE)), EQUIPES);
    expect(p.renforts.map((r) => r.length)).toEqual([2, 0]);
    expect(p.boucliers).toEqual([3, 0]);
    expect(p.munitions.map((m) => m.mortier)).toEqual([6, 2]);
    expect(p.depart[0]).toBeGreaterThan(p.depart[1]);
    // Trois canons : trois tirs, puis c'est à l'autre.
    const t = { sorte: 'boulet', angle: 1.5, force: 0.2 } as const;
    expect(rejouerDuel(depart(3, GRAND, VIDE), [t, t])!.tour).toBe(0);
    expect(rejouerDuel(depart(3, GRAND, VIDE), [t, t, t])!.tour).toBe(1);
  });

  it('un bien plus petit château reçoit du renfort, sans dépasser l’autre', () => {
    const aide = renforcer(VIDE, GRAND);
    expect(aide).not.toEqual(VIDE);
    for (const q of Object.keys(GRAND) as (keyof Ameliorations)[])
      expect(aide[q]).toBeLessThanOrEqual(GRAND[q]);
    // Ce qu'il a déjà, il le garde ; le plus grand, ou presque aussi grand, ne change pas.
    expect(renforcer(avec({ murs: 12 }), GRAND).murs).toBe(12);
    expect(renforcer(GRAND, VIDE)).toBe(GRAND);
    const presque = { ...GRAND, murs: 7 };
    expect(renforcer(presque, GRAND)).toBe(presque);
  });

  it('même entre deux forteresses, un duel a toujours un gagnant', () => {
    // Beaucoup de murs et de réparations, peu de puissance.
    const mur = avec({
      ...{ murs: 12, taille: 6, bouclier: 2, cave: 2, reparation: 2, canon: 4 },
      ...{ canons: 1, chocolat: 5 },
    });
    for (const graine of [11, 12, 13]) {
      const { p, tirs } = duelDeRobots(depart(graine, mur, mur), true);
      expect(p.gagnant).not.toBeNull();
      expect(tirs.length).toBeLessThanOrEqual(TIRS_DUEL_MAX);
    }
    // Personne ne touche rien : la cloche sonne quand même.
    const t = { sorte: 'boulet', angle: 1.5, force: 0.2 } as const;
    const p = rejouerDuel(depart(3), Array<TirDuel>(TIRS_DUEL_MAX).fill(t))!;
    expect(p.phase).toBe('fini');
    expect(p.gagnant).not.toBeNull();
  }, 60_000);

  it('une sauvegarde trafiquée ne dépasse pas la boutique', () => {
    const triche = Object.fromEntries(Object.keys(VIDE).map((q) => [q, 9999])) as Ameliorations;
    const a = permises(triche);
    expect([a.canons, a.taille, a.bouclier, a.murs]).toEqual([2, 8, 3, 9999]);
    expect(creerPartie(niveauDuel(depart(3, a, a)), EQUIPES).depart[0]).toBeLessThan(150);
  });

  it('refusent un tir qui n’est pas permis', () => {
    const essayer = (t: Partial<TirDuel>) =>
      rejouerDuel(depart(4), [{ sorte: 'boulet', angle: 0.8, force: 0.6, ...t }]);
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
    expect(rejouerDuel(depart(4), [deux, autre, deux])).toBeNull();
  });

  it('les règles n’ont pas changé sans changer de version', () => {
    // Ce nombre a bougé ? Les duels en cours ne se rejoueraient plus pareil : augmenter
    // VERSION_DUEL, puis recopier le nouveau nombre.
    const sortes = ['mortier', 'grappe', 'foreuse', 'rebond', 'fusee', 'guide'] as const;
    const parties = sortes.map((sorte, i) =>
      rejouerDuel(depart(100 + i), [
        { sorte, angle: 1.02 + i * 0.03, force: sorte === 'mortier' ? 0.8 : 1 },
        { sorte: 'boulet', angle: 1.1, force: 1 },
      ])!,
    );
    // Et avec tout ce qui s'achète.
    for (const graine of [201, 202, 203]) {
      const tirs = sortes.map((sorte) => ({ sorte, angle: 1.05, force: 0.95 }));
      parties.push(rejouerDuel(depart(graine, GRAND, GRAND), tirs)!);
    }
    expect(parties.some((p) => p.blocs.length < p.depart[0] + p.depart[1])).toBe(true);
    const total = parties.reduce((n, p) => (Math.imul(n, 31) + empreinte(p)) | 0, 0);
    expect([VERSION_DUEL, total]).toEqual([5, -640041671]);
  });

  it('n’emploient aucun calcul qui change d’un navigateur à l’autre', () => {
    const dossier = new URL('.', import.meta.url);
    // niveaux.ts et progression.ts ne servent pas à rejouer un duel (renforcer : une fois, au serveur).
    const fichiers = readdirSync(dossier).filter(
      (f) => !/test|^(niveaux|progression|exact)\.ts/.test(f),
    );
    for (const f of fichiers) {
      const code = readFileSync(new URL(f, dossier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(code, f).not.toMatch(/Math\.(sin|cos|tan|atan2?|hypot|pow|exp|log\w*|cbrt)|\*\*/);
    }
  });
});
