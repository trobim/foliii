import { describe, expect, it } from 'vitest';
import type { Commande, Monde, Niveau } from './index';
import { avancer, creerMonde, enSelle, NIVEAUX, reprendre, RIEN, SOL } from './index';
import { ajouterEnnemi, ajouterTir } from './avancer';
import { bande } from './bossPyramides';
import { boule } from './pieges';
import {
  ATTAQUES,
  BALANCIER,
  BANDE,
  GARDIEN,
  JARRE,
  MOMIE,
  OKRA,
  RUNE,
  SCARABEE,
  VAUTOUR,
} from './reglages';

const SABLE: Niveau = {
  id: 'dunes',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const monde = (niveau = SABLE, x = 300): Monde => {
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
/** Ce que perd un légume quand on lui tire dessus, de face, dans cet état. */
const perdu = (type: 'jarre' | 'gardien', etat: 'marche' | 'lance' | 'frappe'): number => {
  const m = monde();
  const e = ajouterEnnemi(m, type, m.joueur.x + 260, SOL);
  e.dir = -1;
  e.etat = etat;
  e.t = 0;
  const { vie } = e;
  const pose = { x: e.x - 60, y: SOL - 24, vx: 9, vy: 0, g: 0, reste: 60 };
  ajouterTir(m, { type: 'mais', ami: true, ...pose });
  jouer(m, {}, 12);
  return vie - e.vie;
};

describe('les légumes du désert préviennent toujours', () => {
  it.each([
    ['momie', 'lance', MOMIE.visee],
    ['scarabee', 'elan', SCARABEE.elan],
    ['jarre', 'elan', JARRE.elan + JARRE.visee],
    ['okra', 'lance', OKRA.visee],
    ['vautour', 'elan', VAUTOUR.elan],
    ['gardien', 'frappe', GARDIEN.visee],
  ] as const)('%s', (type, etat, signal) => {
    const m = monde();
    const vole = type === 'scarabee' || type === 'vautour';
    const e = ajouterEnnemi(m, type, m.joueur.x + 120, vole ? SOL - 150 : SOL);
    e.dir = -1;
    e.etat = etat;
    e.t = 0;
    const { x } = e;
    expect(jouer(m, {}, signal - 1)).toBe(0);
    expect(m.tirs).toEqual([]);
    expect(Math.abs(e.x - x)).toBeLessThan(2);
  });

  it('une jarre fermée renvoie tout, ouverte elle encaisse', () => {
    expect(perdu('jarre', 'marche')).toBe(0);
    expect(perdu('jarre', 'lance')).toBeGreaterThan(0);
  });

  it('le gardien se cache derrière son or, sauf quand il tape le sol', () => {
    expect(perdu('gardien', 'marche')).toBe(0);
    expect(perdu('gardien', 'frappe')).toBeGreaterThan(0);
  });

  it('un gardien poussé hors de l’écran revient toujours', () => {
    const m = monde();
    m.joueur.x = m.camera + m.largeurVue - 22;
    const e = ajouterEnnemi(m, 'gardien', m.camera + m.largeurVue + 20, SOL);
    e.etat = 'marche';
    jouer(m, {}, 80, () => (m.joueur.invincible = 99));
    expect(e.x).toBeLessThan(m.camera + m.largeurVue - 14);
  });
});

describe('les boules à pics', () => {
  it('touchent en bas de leur course, et laissent passer quand elles remontent', () => {
    const b = { x: 500, decalage: 0 };
    const bas = boule(b, BALANCIER.periode / 4);
    expect(bas.x).toBeCloseTo(b.x);
    const m = monde({ ...SABLE, balanciers: [b] }, b.x);
    // Au départ, la boule est tout en haut à droite.
    expect(jouer(m, {}, BALANCIER.periode / 4 - 20)).toBe(0);
    expect(jouer(m, {}, 40)).toBe(1);
  });
});

describe('les attaques des boss du désert', () => {
  const face = (type: 'sphinx' | 'momiarque', x: number) => {
    const m = monde(SABLE, x);
    const e = ajouterEnnemi(m, type, m.camera + m.largeurVue - 78);
    e.etat = 'canon';
    e.t = 0;
    return { m, e };
  };

  it('l’énigme du sphinx a toujours une bonne dalle, tout près', () => {
    const { m } = face('sphinx', 300);
    jouer(m, {}, ATTAQUES.visee + 2);
    const dalles = m.tirs.filter((t) => t.type === 'rune');
    const bonnes = dalles.filter((t) => t.gros);
    expect(bonnes.length).toBeGreaterThan(0);
    const bonne = Math.min(...bonnes.map((t) => Math.abs(t.x - m.joueur.x)));
    expect(bonne).toBeLessThan(RUNE.l * 2);
    // Sur la bonne dalle, rien. Sur une autre, aïe.
    m.joueur.x = bonnes[0]!.x;
    expect(jouer(m, {}, RUNE.alerte + RUNE.duree)).toBe(0);
    const { m: n } = face('sphinx', 300);
    jouer(n, {}, ATTAQUES.visee + 2);
    n.joueur.x = n.tirs.find((t) => t.type === 'rune' && !t.gros)!.x;
    expect(jouer(n, {}, RUNE.alerte + RUNE.duree)).toBe(1);
  });

  it('la bandelette géante tremble trois fois, puis claque : en l’air, on ne sent rien', () => {
    const signal = ATTAQUES.visee + BANDE.deroule + BANDE.temps * 3;
    const { m, e } = face('momiarque', 300);
    expect(jouer(m, {}, signal - 2)).toBe(0);
    expect(bande(m, e)!.avant).toBeLessThanOrEqual(3);
    expect(jouer(m, {}, 10)).toBe(1);

    const saut = face('momiarque', 300);
    jouer(saut.m, {}, signal - 10);
    expect(jouer(saut.m, { saut: true }, 20)).toBe(0);
  });
});

describe('le tapis volant', () => {
  it('nous emmène au-dessus du souk, et nous repose', () => {
    const niveau: Niveau = { ...SABLE, id: 'souk', monture: { de: 400, a: 900, engin: 'tapis' } };
    const m = monde(niveau);
    jouer(m, { droite: true }, 60);
    expect(enSelle(m)).toBe(true);
    jouer(m, { droite: true }, 400);
    expect(enSelle(m)).toBe(false);
  });

  it('est là aussi quand on reprend au milieu du souk', () => {
    const { reprises, monture } = NIVEAUX.souk!;
    const reprise = reprises.findIndex((x) => x < monture!.de && x > monture!.de - 120);
    expect(reprise).toBeGreaterThan(0);
    const m = creerMonde('popcorn', { niveau: NIVEAUX.souk!, reprise });
    m.phase = 'perdu';
    const suite = reprendre(m);
    jouer(suite, { droite: true }, 90);
    expect(enSelle(suite)).toBe(true);
  });
});
