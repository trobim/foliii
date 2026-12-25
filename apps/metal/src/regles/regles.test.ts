import { describe, expect, it } from 'vitest';
import type { Commande, Heros, Monde, Niveau } from './index';
import {
  avancer,
  creerMonde,
  HEROS,
  JARDIN,
  RAGE,
  reprendre,
  RIEN,
  robot,
  SOL,
  TOMATE,
} from './index';
import { ajouterEnnemi, ajouterTir, blesser } from './avancer';

const VIDE: Niveau = {
  longueur: 3000,
  plateformes: [{ x: 200, y: SOL - 56, l: 130 }],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60, 900],
};
const monde = (heros: Heros = 'popcorn', niveau = VIDE): Monde => creerMonde(heros, { niveau });
const jouer = (m: Monde, c: Partial<Commande>, pas: number): void => {
  for (let i = 0; i < pas; i++) avancer(m, { ...RIEN, ...c });
};

describe('le héros', () => {
  it('court, et Popcorn court plus vite que Chocolat', () => {
    const [p, c] = [monde('popcorn'), monde('chocolat')];
    jouer(p, { droite: true }, 60);
    jouer(c, { droite: true }, 60);
    expect(p.joueur.x).toBeGreaterThan(180);
    expect(p.joueur.x).toBeGreaterThan(c.joueur.x);
  });

  it('chaque héros monte sur une plateforme d’un seul saut', () => {
    for (const heros of ['popcorn', 'chocolat'] as const) {
      const m = monde(heros);
      m.joueur.x = 260;
      jouer(m, { saut: true }, 80);
      expect(m.joueur.y).toBe(SOL - 56);
      // Et en redescend avec bas + saut.
      jouer(m, {}, 2);
      jouer(m, { bas: true, saut: true }, 60);
      expect(m.joueur.y).toBe(SOL);
    }
  });

  it('une pression très brève suffit pour monter, même depuis la boue', () => {
    const niveau = { ...VIDE, boue: [{ x: 180, l: 200 }] };
    for (const heros of ['popcorn', 'chocolat'] as const) {
      const m = monde(heros, niveau);
      m.joueur.x = 200;
      jouer(m, { droite: true }, 5);
      jouer(m, { droite: true, saut: true }, 2);
      jouer(m, { droite: true }, 45);
      expect(m.joueur.y).toBe(SOL - 56);
      expect(m.joueur.auSol).toBe(true);
    }
  });

  it('vise dans les huit directions, tout droit vers le bas seulement en l’air ou perché', () => {
    const m = monde();
    const vise = (c: Partial<Commande>): string => {
      jouer(m, c, 1);
      return m.joueur.visee;
    };
    expect(vise({ bas: true })).toBe('diagonale-bas');
    expect(vise({ bas: true, droite: true })).toBe('diagonale-bas');
    expect(vise({ haut: true, droite: true })).toBe('diagonale');
    jouer(m, { saut: true }, 5);
    expect(vise({ bas: true })).toBe('bas');
    expect(vise({ bas: true, gauche: true })).toBe('diagonale-bas');
    expect(m.joueur.dir).toBe(-1);
  });

  it('sur une plateforme, bas + saut descend, mais bas + direction + saut saute', () => {
    for (const heros of ['popcorn', 'chocolat'] as const) {
      const m = monde(heros);
      m.joueur.x = 260;
      m.joueur.y = SOL - 56;
      jouer(m, {}, 3);
      jouer(m, { bas: true, droite: true, saut: true }, 6);
      expect(m.joueur.y).toBeLessThan(SOL - 70);
    }
  });

  it('perché sur une plateforme, touche un légume juste en dessous', () => {
    for (const heros of ['popcorn', 'chocolat'] as const) {
      const m = monde(heros);
      m.joueur.x = 260;
      m.joueur.y = SOL - 56;
      const pois = ajouterEnnemi(m, 'pois', 262, SOL);
      jouer(m, { bas: true, tir: true }, 40);
      expect(m.joueur.y).toBe(SOL - 56);
      expect(pois.vie).toBeLessThan(pois.vieMax);
    }
  });

  it('seul Popcorn fait un double saut', () => {
    const sommet = (heros: Heros): number => {
      const m = monde(heros);
      let haut = SOL;
      for (let i = 0; i < 90; i++) {
        avancer(m, { ...RIEN, saut: i % 20 < 18 });
        haut = Math.min(haut, m.joueur.y);
      }
      return SOL - haut;
    };
    expect(sommet('popcorn')).toBeGreaterThan(100);
    expect(sommet('chocolat')).toBeLessThan(80);
  });

  it('tire devant, en diagonale et en l’air', () => {
    const tir = (c: Partial<Commande>): { vx: number; vy: number } => {
      const m = monde();
      jouer(m, { tir: true, ...c }, 1);
      return m.tirs[0]!;
    };
    expect(tir({}).vx).toBeGreaterThan(8);
    expect(tir({ haut: true }).vy).toBeLessThan(-8);
    const diagonale = tir({ haut: true, gauche: true });
    expect(diagonale.vx).toBeLessThan(-5);
    expect(diagonale.vy).toBeLessThan(-5);
  });

  it('un coup rend invincible un moment, zéro vie fait recommencer au point de reprise', () => {
    const m = monde();
    jouer(m, { droite: true }, 400);
    expect(m.reprise).toBe(1);
    m.score = 700;
    blesser(m, 1, 1);
    blesser(m, 1, 1);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie - 1);
    m.joueur.invincible = 0;
    blesser(m, 99, 1);
    jouer(m, {}, 200);
    expect(m.phase).toBe('perdu');
    const neuf = reprendre(m);
    expect(neuf.phase).toBe('jeu');
    expect(neuf.joueur.x).toBe(900);
    expect(neuf.joueur.vie).toBe(HEROS.popcorn.vie);
    expect(neuf.score).toBe(700);
  });
});

describe('les légumes', () => {
  it('le popcorn écrase une patate, qui donne des points et de la rage', () => {
    const m = monde();
    ajouterEnnemi(m, 'patate', 260, SOL);
    jouer(m, { tir: true }, 60);
    expect(m.ennemis).toHaveLength(0);
    expect(m.score).toBe(100);
    expect(m.joueur.rage).toBeGreaterThan(0);
  });

  it('la tomate prévient avant d’exploser, et une tomate écrasée souffle ses voisines', () => {
    const m = monde();
    ajouterEnnemi(m, 'tomate', 90, SOL);
    jouer(m, {}, TOMATE.meche - 4);
    expect(m.joueur.vie).toBe(HEROS.popcorn.vie);
    const n = monde('chocolat');
    ajouterEnnemi(n, 'tomate', 250, SOL);
    ajouterEnnemi(n, 'patate', 275, SOL);
    jouer(n, { tir: true }, 40);
    expect(n.ennemis).toHaveLength(0);
  });

  it('le solo de guitare nettoie l’écran, seulement quand la jauge est pleine', () => {
    const m = monde();
    ajouterEnnemi(m, 'pois', 200, SOL);
    ajouterTir(m, { type: 'pois', ami: false, x: 250, y: 60, vx: -1, vy: 0, g: 0, reste: 99 });
    jouer(m, { solo: true }, 1);
    expect(m.ennemis).toHaveLength(1);
    jouer(m, {}, 1);
    m.joueur.rage = RAGE.max;
    jouer(m, { solo: true }, 1);
    expect(m.ennemis).toHaveLength(0);
    expect(m.tirs).toHaveLength(0);
    expect(m.joueur.rage).toBe(0);
  });
});

describe('le niveau du jardin', () => {
  const finir = (heros: Heros, graine: number, largeurVue: number): Monde => {
    let m = creerMonde(heros, { graine, largeurVue });
    for (let i = 0; i < 60 * 60 * 12 && m.phase !== 'gagne'; i++) {
      if (m.phase === 'perdu') m = reprendre(m);
      avancer(m, robot(m));
    }
    return m;
  };

  it.each([
    ['popcorn', 480],
    ['popcorn', 780],
    ['popcorn', 880],
    ['chocolat', 480],
    ['chocolat', 780],
    ['chocolat', 880],
  ] as const)('se finit avec %s sur un écran de %i', (heros, largeur) => {
    const m = finir(heros, 7, largeur);
    if (process.env.BILAN)
      console.log(
        heros,
        largeur,
        `${Math.round(m.t / 60)} s`,
        `chutes ${m.chutes}`,
        m.score,
        `légumes ${m.legumes}`,
        m.camera,
      );
    expect(m.phase).toBe('gagne');
  });

  it('un pois dépassé sans l’écraser ne bloque pas l’arène', () => {
    const m = creerMonde('popcorn', { largeurVue: 640 });
    m.apparitionsFaites = 99;
    m.camera = 1420;
    m.joueur.x = 1600;
    ajouterEnnemi(m, 'pois', 1350, SOL);
    for (let i = 0; i < 60 * 90 && m.arenesFaites === 0; i++) avancer(m, robot(m));
    expect(m.arenesFaites).toBe(1);
  });

  it('un tir encore en vol ne détruit pas le tank après la chute du héros', () => {
    const m = monde();
    const tank = ajouterEnnemi(m, 'tank', 300, SOL);
    tank.vie = 1;
    m.joueur.invincible = 0;
    ajouterTir(m, { type: 'mais', ami: true, x: 200, y: 260, vx: 8, vy: 0, g: 0, reste: 60 });
    blesser(m, 99, 1);
    jouer(m, {}, 200);
    expect(tank.vie).toBe(1);
    expect(m.phase).toBe('perdu');
  });

  it('est rangé dans l’ordre et ses reprises sont hors de la boue', () => {
    const xs = JARDIN.apparitions.map((a) => a.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    for (const r of JARDIN.reprises)
      expect(JARDIN.boue.some((b) => r > b.x && r < b.x + b.l)).toBe(false);
  });

  it('même graine et mêmes boutons donnent exactement la même partie', () => {
    const a = creerMonde('popcorn', { graine: 3 });
    const b = creerMonde('popcorn', { graine: 3 });
    for (let i = 0; i < 1500; i++) {
      avancer(a, robot(a));
      avancer(b, robot(b));
    }
    expect(a).toEqual(b);
  });
});
