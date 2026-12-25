import { describe, expect, it } from 'vitest';
import { DIFFICULTES_METAL, NIVEAUX_METAL, type DifficulteMetal } from '@foliii/protocol';
import { ajouterEnnemi, ajouterTir, avancer, blesser, frapper } from './avancer';
import { creerMonde, reprendre } from './monde';
import { JARDIN, type Niveau } from './niveau';
import { NIVEAUX } from './progression';
import { DIFFICULTES, ENNEMIS, HEROS, SOL, type Heros } from './reglages';
import { robot } from './robot';
import { RIEN, type Monde } from './types';

const VIDE: Niveau = {
  ...JARDIN,
  apparitions: [],
  arenes: [],
  obstacles: [],
  plateformes: [],
  boue: [],
};
const monde = (difficulte: DifficulteMetal, niveau = VIDE): Monde =>
  creerMonde('popcorn', { difficulte, niveau });
const parDifficulte = <T>(quoi: (d: DifficulteMetal) => T): T[] => DIFFICULTES_METAL.map(quoi);
const monte = (v: number[]): void => {
  expect(v).toEqual([...v].sort((a, b) => a - b));
  expect(new Set(v).size).toBe(v.length);
};

describe('la difficulté', () => {
  it('le moyen est le jeu de toujours', () => {
    expect(DIFFICULTES.moyen).toMatchObject({
      vie: 1,
      vieBoss: 1,
      degats: 1,
      tirs: 1,
      hate: 0,
      renfortTousLes: 0,
      points: 1,
    });
  });

  it('plus c’est dur, plus les légumes sont solides, plus un coup fait mal, plus ça rapporte', () => {
    monte(parDifficulte((d) => ajouterEnnemi(monde(d), 'patate', 300).vie));
    monte(parDifficulte((d) => ajouterEnnemi(monde(d), 'tank', 300).vieMax));
    monte(
      parDifficulte((d) => {
        const m = monde(d);
        m.joueur.invincible = 0;
        blesser(m, 1, 0);
        return HEROS.popcorn.vie - m.joueur.vie;
      }),
    );
    monte(
      parDifficulte((d) => {
        const m = monde(d);
        frapper(m, ajouterEnnemi(m, 'patate', 300), 99);
        return m.score;
      }),
    );
  });

  it('un boulet plus rapide tombe au même endroit', () => {
    const chutes = parDifficulte((d) => {
      const m = monde(d);
      ajouterTir(m, {
        type: 'boulet',
        ami: false,
        x: 500,
        y: SOL - 60,
        vx: -1.5,
        vy: -5,
        g: 0.13,
        reste: 400,
      });
      let [x, pas] = [0, 0];
      for (; m.tirs[0]; pas++) {
        x = m.tirs[0].x;
        avancer(m, RIEN);
      }
      return { x, pas };
    });
    for (const c of chutes) expect(Math.abs(c.x - chutes[1]!.x)).toBeLessThan(6);
    monte(chutes.map((c) => c.pas).reverse());
  });

  it('un légume qui vise se décide plus vite en difficile, plus lentement en facile', () => {
    const premier = parDifficulte((d) => {
      const m = monde(d);
      ajouterEnnemi(m, 'pois', 420);
      let pas = 0;
      while (!m.tirs.some((t) => !t.ami) && pas < 900) {
        avancer(m, RIEN);
        pas++;
      }
      return pas;
    });
    monte([...premier].reverse());
  });

  it('en difficile, les vagues ont des renforts, mais jamais un deuxième boss', () => {
    const compter = (d: DifficulteMetal, vague: Niveau['arenes'][number]['vagues'][number]) => {
      const m = monde(d, { ...VIDE, arenes: [{ x: 0, vagues: [vague] }] });
      m.joueur.invincible = 9999;
      for (let i = 0; i < 300; i++) avancer(m, RIEN);
      return m.prochainId - 1 >= 0 ? m.ennemis.filter((e) => e.vie > 0).length : 0;
    };
    const trois = [1, 2, 3].map((n) => ({ type: 'aubergine', cote: 'droite', apres: n }) as const);
    expect(compter('moyen', trois)).toBe(3);
    expect(compter('difficile', trois)).toBe(4);
    const boss = [{ type: 'tank', cote: 'droite', apres: 1 } as const];
    expect(compter('difficile', boss)).toBe(1);
  });

  it('survit à une chute', () => {
    expect(reprendre(monde('difficile')).difficulte).toBe('difficile');
  });
});

/** Tout ce qui existe en moyen doit aussi se finir en facile et en difficile. */
describe.each(NIVEAUX_METAL.filter((n) => n in NIVEAUX))('le niveau %s', (id) => {
  const niveau = NIVEAUX[id]!;
  const finir = (heros: Heros, difficulte: DifficulteMetal): Monde => {
    const arme = NIVEAUX_METAL.indexOf(id);
    let m = creerMonde(heros, { graine: 7, largeurVue: 780, niveau, arme, difficulte });
    for (let i = 0; i < 60 * 60 * 12 && m.phase !== 'gagne'; i++) {
      if (m.phase === 'perdu') m = reprendre(m);
      avancer(m, robot(m));
    }
    if (process.env.BILAN)
      process.stderr.write(
        `BILAN ${id} ${heros} ${difficulte} ${Math.round(m.t / 60)}s chutes=${m.chutes} score=${m.score} legumes=${m.legumes} ${m.phase}\n`,
      );
    return m;
  };
  it.each(['popcorn', 'chocolat', 'mimou', 'poupi'] as const)('se finit avec %s', (heros) => {
    for (const d of process.env.BILAN ? DIFFICULTES_METAL : (['facile', 'difficile'] as const)) {
      const m = finir(heros, d);
      expect(m.phase, d).toBe('gagne');
      expect(m.legumes, d).toBeGreaterThanOrEqual(niveau.medaille);
    }
  });
});
