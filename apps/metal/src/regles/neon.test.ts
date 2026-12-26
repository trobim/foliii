import { describe, expect, it } from 'vitest';
import type { Commande, Monde, Niveau } from './index';
import { avancer, creerMonde, enSelle, NIVEAUX, reprendre, RIEN, SOL } from './index';
import { ajouterEnnemi, ajouterTir } from './avancer';
import { mire } from './legumesNeon';
import { EMEUTIER, HELICO, NINJA, ROBODIS, SKATEUR, VISEUR } from './reglages';

const RUE: Niveau = {
  id: 'ruelle',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const monde = (niveau = RUE, x = 300): Monde => {
  const m = creerMonde('popcorn', { niveau, largeurVue: 780 });
  m.joueur.x = x;
  m.joueur.invincible = 0;
  return m;
};
const jouer = (m: Monde, c: Partial<Commande>, pas: number, a?: () => void): number => {
  let coups = 0;
  for (let i = 0; i < pas; i++) {
    avancer(m, { ...RIEN, ...c });
    coups += m.evenements.filter((e) => e.type === 'aie').length;
    a?.();
  }
  return coups;
};

describe('les légumes de la ville néon préviennent toujours', () => {
  it.each([
    ['robodis', 'lance', ROBODIS.visee],
    ['ninja', 'lance', NINJA.visee],
    ['helico', 'lance', HELICO.visee],
    ['viseur', 'canon', VISEUR.suit + VISEUR.signal],
    ['skateur', 'elan', SKATEUR.elan],
    ['emeutier', 'elan', EMEUTIER.elan],
  ] as const)('%s', (type, etat, signal) => {
    const m = monde();
    const e = ajouterEnnemi(m, type, m.joueur.x + 180, type === 'helico' ? SOL - 150 : SOL);
    e.dir = -1;
    e.etat = etat;
    e.t = 0;
    const { x } = e;
    expect(jouer(m, {}, signal - 1)).toBe(0);
    expect(m.tirs).toEqual([]);
    expect(Math.abs(e.x - x)).toBeLessThan(2);
  });

  it('le trait du poireau suit le héros, puis ne bouge plus', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'viseur', m.joueur.x + 240, SOL);
    e.etat = 'canon';
    e.t = 0;
    jouer(m, {}, VISEUR.suit + 2);
    const fige = mire(e)!;
    expect(fige.fige).toBe(true);
    m.joueur.x += 60;
    jouer(m, {}, VISEUR.signal / 2);
    expect(mire(e)!.angle).toBe(fige.angle);
  });

  it('le bouclier de l’agent arrête les tirs, sauf quand il souffle', () => {
    const perdu = (etat: 'marche' | 'attente'): number => {
      const m = monde();
      const e = ajouterEnnemi(m, 'emeutier', m.joueur.x + 260, SOL);
      e.dir = -1;
      e.etat = etat;
      e.t = 0;
      const { vie } = e;
      const pose = { x: e.x - 60, y: SOL - 24, vx: 9, vy: 0, g: 0, reste: 60 };
      ajouterTir(m, { type: 'mais', ami: true, ...pose });
      jouer(m, {}, 12);
      return vie - e.vie;
    };
    expect(perdu('marche')).toBe(0);
    expect(perdu('attente')).toBeGreaterThan(0);
  });
});

describe('la moto', () => {
  it('nous prend au passage, nous emmène, et nous repose', () => {
    const niveau: Niveau = { ...RUE, id: 'autoroute', monture: { de: 400, a: 900, engin: 'moto' } };
    const m = monde(niveau);
    jouer(m, { droite: true }, 60);
    expect(enSelle(m)).toBe(true);
    jouer(m, { droite: true }, 400);
    expect(enSelle(m)).toBe(false);
  });

  it('est là aussi quand on reprend au milieu de l’autoroute', () => {
    // La reprise est juste avant : on fait trois pas, et on est en selle.
    const m = creerMonde('popcorn', { niveau: NIVEAUX.autoroute!, reprise: 2 });
    m.phase = 'perdu';
    const suite = reprendre(m);
    expect(enSelle(suite)).toBe(false);
    jouer(suite, { droite: true }, 60);
    expect(enSelle(suite)).toBe(true);
  });
});
