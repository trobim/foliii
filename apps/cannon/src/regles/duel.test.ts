import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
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
  type Heros,
  type Partie,
  type TirDuel,
} from '.';

const EQUIPES: [Heros[], Heros[]] = [
  ['popcorn', 'chocolat'],
  ['mimou', 'poupi'],
];
/** Tout ce qui compte, en un nombre : le relief, les blocs, les canons, le vent. */
function empreinte(p: Partie): number {
  const texte = JSON.stringify([p.blocs, p.canons, p.vent, p.tour, p.munitions, p.gagnant]);
  let h = 7;
  for (const c of texte) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  for (const c of p.relief.grille) h = (Math.imul(h, 31) + c) | 0;
  return h;
}
function duelDeRobots(graine: number): { p: Partie; tirs: TirDuel[] } {
  const p = rejouerDuel(graine, EQUIPES, [])!;
  const h = new Hasard(graine + 3);
  const tirs: TirDuel[] = [];
  while (p.phase !== 'fini' && tirs.length < 60) {
    const t = viser(p, p.tour, 1, h, 0.2);
    expect(jouerTir(p, t)).toBe(true);
    tirs.push(t);
  }
  return { p, tirs };
}

describe('les duels', () => {
  it('deux bases pareilles, face à face', () => {
    for (const graine of [1, 22, 333]) {
      const p = creerPartie(niveauDuel(graine), EQUIPES);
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
      const { relief, blocs, niveau } = creerPartie(niveauDuel(graine), EQUIPES);
      // Une stalactite peut descendre assez bas ; un pan de roche, jamais.
      const pris = blocs.filter((b) => relief.lire(b.x + BLOC / 2, b.y + BLOC / 2));
      expect([graine, niveau.obstacle, pris.length]).toEqual([graine, niveau.obstacle, 0]);
    }
  }, 60_000);

  it('se rejouent à l’identique depuis la liste des tirs, et se finissent', () => {
    for (const graine of [5, 6, 7, 8]) {
      const { p, tirs } = duelDeRobots(graine);
      expect(p.phase).toBe('fini');
      // Comme après un passage par le réseau et la base.
      const relus = JSON.parse(JSON.stringify(tirs)) as TirDuel[];
      expect(empreinte(rejouerDuel(graine, EQUIPES, relus)!)).toBe(empreinte(p));
    }
  }, 60_000);

  it('le piment guidé tourne au même instant chez les deux joueurs', () => {
    const v = { sorte: 'guide', angle: 1.2, force: 0.8 } as const;
    const direct = rejouerDuel(9, EQUIPES, [])!;
    tirer(direct, 0, v);
    for (let i = 0; i < 40; i++) avancer(direct);
    expect(guider(direct, 380, 150)).toBe(true);
    while (direct.phase !== 'vise') avancer(direct);
    const chezLui = rejouerDuel(9, EQUIPES, [{ ...v, touche: { pas: 40, x: 380, y: 150 } }])!;
    expect(empreinte(chezLui)).toBe(empreinte(direct));
  });

  it('refusent un tir qui n’est pas permis', () => {
    const essayer = (t: Partial<TirDuel>) =>
      rejouerDuel(4, EQUIPES, [{ sorte: 'boulet', angle: 0.8, force: 0.6, ...t }]);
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
    expect(rejouerDuel(4, EQUIPES, [deux, autre, deux])).toBeNull();
  });

  it('les règles n’ont pas changé sans changer de version', () => {
    // Ce nombre a bougé ? Les duels en cours ne se rejoueraient plus pareil : augmenter
    // VERSION_DUEL, puis recopier le nouveau nombre.
    const sortes = ['mortier', 'grappe', 'foreuse', 'rebond', 'fusee', 'guide'] as const;
    const parties = sortes.map((sorte, i) =>
      rejouerDuel(100 + i, EQUIPES, [
        { sorte, angle: 1.02 + i * 0.03, force: sorte === 'mortier' ? 0.8 : 1 },
        { sorte: 'boulet', angle: 1.1, force: 1 },
      ])!,
    );
    expect(parties.some((p) => p.blocs.length < p.depart[0] + p.depart[1])).toBe(true);
    const total = parties.reduce((n, p) => (Math.imul(n, 31) + empreinte(p)) | 0, 0);
    expect([VERSION_DUEL, total]).toEqual([2, -998594113]);
  });

  it('n’emploient aucun calcul qui change d’un navigateur à l’autre', () => {
    const dossier = new URL('.', import.meta.url);
    // niveaux.ts et progression.ts ne servent pas aux duels.
    const fichiers = readdirSync(dossier).filter(
      (f) => !/test|^(niveaux|progression|exact)\.ts/.test(f),
    );
    for (const f of fichiers) {
      const code = readFileSync(new URL(f, dossier), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(code, f).not.toMatch(/Math\.(sin|cos|tan|atan2?|hypot|pow|exp|log\w*|cbrt)|\*\*/);
    }
  });
});
