import { describe, expect, it } from 'vitest';
import type { Commande, Heros, Monde, Niveau } from './index';
import {
  ANKYLO,
  avancer,
  creerMonde,
  enSelle,
  MONTURE,
  OEUF,
  REINE,
  RIEN,
  SOL,
  STEGO,
  TREX,
  TRICE,
} from './index';
import { ajouterEnnemi, ajouterTir, frapper } from './avancer';

const PLAINE: Niveau = {
  id: 'fougeres',
  medaille: 1,
  longueur: 3000,
  plateformes: [],
  boue: [],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const TOUS = ['popcorn', 'chocolat', 'mimou', 'poupi'] as const;
const monde = (heros: Heros = 'popcorn', niveau = PLAINE, x = 300): Monde => {
  const m = creerMonde(heros, { niveau });
  m.joueur.x = x;
  m.joueur.invincible = 0;
  return m;
};
const jouer = (m: Monde, c: Partial<Commande>, pas: number): number => {
  let coups = 0;
  for (let i = 0; i < pas; i++) {
    avancer(m, { ...RIEN, ...c });
    coups += m.evenements.filter((e) => e.type === 'aie').length;
  }
  return coups;
};

describe('les légumes-dinosaures préviennent toujours', () => {
  it('l’œuf dort tant qu’on est loin, puis craque avant de cracher', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'oeuf', m.joueur.x + OEUF.reveil + 60, SOL);
    e.etat = 'dort';
    jouer(m, {}, 200);
    expect(e.etat).toBe('dort');
    m.joueur.x = e.x - OEUF.reveil + 20;
    expect(jouer(m, {}, OEUF.eclosion + OEUF.pause)).toBe(0);
    expect(m.tirs).toEqual([]);
    jouer(m, {}, OEUF.visee + 10);
    expect(m.tirs.some((t) => t.type === 'crachat')).toBe(true);
  });

  it('les pointes du stégo tombent autour de nous : on ne bouge pas, on n’a rien', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'stego', m.joueur.x + 180, SOL);
    e.etat = 'lance';
    e.t = 0;
    expect(jouer(m, {}, STEGO.visee + 5)).toBe(0);
    expect(m.tirs.filter((t) => t.type === 'pointe')).toHaveLength(STEGO.pointes.length);
    e.vie = 0;
    expect(jouer(m, {}, 160)).toBe(0);
  });

  it('en boule, l’ankylo renvoie les tirs ; étourdi, il les prend', () => {
    const m = monde('popcorn', PLAINE, 120);
    const e = ajouterEnnemi(m, 'ankylo', 400, SOL);
    const { vie } = e;
    const tirer = (): void => {
      const pose = { x: e.x - 30, y: SOL - 18, vx: 8, vy: 0, g: 0, reste: 20 };
      ajouterTir(m, { type: 'mais', ami: true, ...pose });
      jouer(m, {}, 6);
    };
    e.etat = 'charge';
    e.t = 0;
    e.dir = 1;
    tirer();
    expect(e.vie).toBe(vie);
    e.etat = 'attente';
    e.t = 0;
    tirer();
    expect(e.vie).toBeLessThan(vie);
    expect(ANKYLO.tournis).toBeGreaterThan(60);
  });
});

describe('la monture', () => {
  const PISTE: Niveau = { ...PLAINE, id: 'cavalcade', monture: { de: 200, a: 1400 } };

  it.each(TOUS)('%s galope tout seul, casse les barrages, puis descend', (h) => {
    const m = monde(h, { ...PISTE, obstacles: [{ type: 'sacs', x: 700 }] }, 190);
    jouer(m, { droite: true }, 20);
    expect(m.joueur.selle).toBe(true);
    const x = m.joueur.x;
    expect(jouer(m, {}, 260)).toBe(0);
    expect(m.joueur.x).toBeGreaterThan(x + 200 * MONTURE.defile);
    expect(m.obstacles).toEqual([]);
    jouer(m, { droite: true }, 400);
    expect(m.joueur.selle).toBe(false);
    expect(enSelle(m)).toBe(false);
  });

  it.each(TOUS)(
    '%s : la corne donne ce que la caisse contient, et on ne remonte pas en selle',
    (h) => {
      const caisse = { type: 'caisse' as const, x: 700, contenu: 'carotte' as const };
      const m = monde(h, { ...PISTE, obstacles: [caisse] }, 210);
      let lache = false;
      for (let i = 0; i < 230; i++) {
        avancer(m, RIEN);
        lache ||= m.bonus.some((b) => b.type === 'carotte');
      }
      expect(lache).toBe(true);
      for (let i = 0; i < 400 && !m.joueur.descendu; i++) avancer(m, RIEN);
      expect(m.joueur.descendu).toBe(true);
      const camera = m.camera;
      for (let i = 0; i < 200; i++) {
        avancer(m, { ...RIEN, gauche: true });
        expect(m.evenements.some((e) => e.type === 'enSelle')).toBe(false);
      }
      expect(m.camera - camera).toBeLessThan(40);
    },
  );

  it('rebondit sur la tête des légumes sans se faire mal', () => {
    const m = monde('chocolat', PISTE, 400);
    jouer(m, {}, 2);
    const e = ajouterEnnemi(m, 'patate', m.joueur.x + 10, SOL);
    m.joueur.y = SOL - 70;
    m.joueur.vy = 3;
    m.joueur.auSol = false;
    expect(jouer(m, {}, 10)).toBe(0);
    expect(e.vie).toBeLessThan(e.vieMax);
  });
});

describe('les boss des dinosaures', () => {
  const contre = (
    type: 'trice' | 'reine' | 'trex',
    h: Heros = 'chocolat',
  ): { m: Monde; e: Monde['ennemis'][0] } => {
    const m = monde(h);
    const e = ajouterEnnemi(m, type, m.largeurVue - 84);
    e.etat = 'attente';
    return { m, e };
  };

  it.each(TOUS)('%s recule devant la charge du Tricéra-Chou, qui gratte d’abord', (h) => {
    const { m, e } = contre('trice', h);
    e.etat = 'charge';
    e.t = 0;
    expect(jouer(m, {}, TRICE.gratte - 1)).toBe(0);
    expect(jouer(m, { gauche: true }, 90)).toBe(0);
    expect(e.x).toBeGreaterThan(m.camera + m.largeurVue * 0.3);
  });

  it.each(TOUS)('%s saute par-dessus la Reine Ptéro quand elle fonce', (h) => {
    const { m, e } = contre('reine', h);
    e.etat = 'charge';
    e.t = 0;
    expect(jouer(m, {}, REINE.suit + REINE.signal - 1)).toBe(0);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, 60)).toBeGreaterThan(0);
    // Elle garde sa ligne : un seul saut suffit, au bon moment.
    const avant = Math.round((e.x - 50 - m.joueur.x) / REINE.charge) - 12;
    let coups = jouer(m, {}, Math.max(0, avant));
    coups += jouer(m, { saut: true }, 60);
    expect(coups).toBe(0);
  });

  it.each(TOUS)('%s échappe aux dents du Cornichon-Rex, même furieux', (h) => {
    const { m, e } = contre('trex', h);
    e.vie = e.vieMax * 0.4;
    e.etat = 'aspire';
    e.t = 0;
    const { vie } = e;
    frapper(m, e, 10);
    expect(vie - e.vie).toBeCloseTo(10 * TREX.gueuleOuverte);
    expect(jouer(m, {}, TREX.gueule - 1)).toBe(0);
    expect(jouer(m, { gauche: true }, 90)).toBe(0);
  });
});
