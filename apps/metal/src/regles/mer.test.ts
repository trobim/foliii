import { describe, expect, it } from 'vitest';
import { DIFFICULTES_METAL } from '@foliii/protocol';
import type { Commande, Heros, Monde, Niveau } from './index';
import {
  avancer,
  BALLON,
  COMMANDANT,
  creerMonde,
  EAU,
  KRAKEN,
  MEDUSE,
  MINE,
  PINCE,
  placeCage,
  PLONGEUR,
  RECIF,
  REQUIN,
  RIEN,
  SOL,
  TENTACULE,
} from './index';
import { ajouterEnnemi, ajouterTir, frapper } from './avancer';

const FOND: Niveau = {
  id: 'recif',
  medaille: 1,
  longueur: 3000,
  nage: true,
  gravite: 0.5,
  trou: 'faille',
  plateformes: [],
  boue: [{ x: 700, l: 200 }],
  obstacles: [],
  apparitions: [],
  arenes: [],
  reprises: [60],
};
const TOUS = ['popcorn', 'chocolat', 'mimou', 'poupi'] as const;
const monde = (heros: Heros = 'popcorn', x = 300): Monde => {
  const m = creerMonde(heros, { niveau: FOND });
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
/** Il tape sur SAUT, relâche, recommence. */
const nager = (m: Monde, pas: number, c: Partial<Commande> = {}): number => {
  let coups = 0;
  for (let i = 0; i < pas; i++) coups += jouer(m, { ...c, saut: i % 8 < 4 }, 1);
  return coups;
};

describe('sous l’eau', () => {
  it.each(TOUS)('%s nage aussi haut et aussi longtemps qu’on tape, sans sortir de l’écran', (h) => {
    const m = monde(h);
    nager(m, 200);
    expect(m.joueur.y).toBeLessThan(EAU.plafond + 40);
    expect(m.joueur.y).toBeGreaterThanOrEqual(EAU.plafond);
    // Puis il coule doucement, sans se faire mal.
    const avant = m.joueur.y;
    jouer(m, {}, 20);
    expect(m.joueur.y - avant).toBeLessThan(20 * EAU.chute + 1);
    expect(jouer(m, {}, 200)).toBe(0);
    expect(m.joueur.y).toBe(SOL);
  });

  it('une faille coûte une vie et ses bulles nous rendent toujours', () => {
    const m = monde('chocolat', 760);
    const { vie } = m.joueur;
    let haut = SOL;
    for (let i = 0; i < 60; i++) {
      jouer(m, {}, 1);
      haut = Math.min(haut, m.joueur.y);
    }
    expect(m.joueur.vie).toBe(vie - 1);
    expect(haut).toBeLessThan(SOL - 40);
  });
});

describe('les légumes de la mer', () => {
  it('le requin montre ses dents avant de foncer, et on nage au-dessus', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'requin', 560);
    while (e.etat !== 'elan') expect(jouer(m, {}, 1)).toBe(0);
    expect(jouer(m, {}, REQUIN.elan - 1)).toBe(0);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, 90)).toBe(1);
    const saute = structuredClone(m);
    expect(nager(saute, 90)).toBe(0);
  });

  it('le harpon de la carotte plongeuse suit sa ligne : un saut suffit', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'plongeur', 520);
    while (e.etat !== 'lance') jouer(m, {}, 1);
    expect(jouer(m, {}, PLONGEUR.visee + 1)).toBe(0);
    expect(m.tirs.some((t) => t.type === 'harpon')).toBe(true);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, 60)).toBe(1);
    // La carotte écrasée ne gêne plus : on ne juge que son harpon.
    m.ennemis = [];
    while (m.tirs[0]!.x - m.joueur.x > 120) jouer(m, {}, 1);
    expect(nager(m, 40)).toBe(0);
  });

  it('la méduse s’allume longtemps, et sa décharge ne dépasse pas son rond', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'meduse', 420, SOL);
    while (e.etat !== 'elan') expect(jouer(m, {}, 1)).toBe(0);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, MEDUSE.elan + MEDUSE.duree)).toBe(1);
    expect(jouer(m, { gauche: true }, MEDUSE.elan + MEDUSE.duree)).toBe(0);
  });

  it('le radis-ballon gonfle, puis lâche ses piquants tout autour', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'ballon', 460, SOL - 80);
    while (e.etat !== 'gonfle') jouer(m, {}, 1);
    jouer(m, {}, BALLON.gonfle);
    expect(m.tirs.filter((t) => t.type === 'piquant')).toHaveLength(BALLON.piquants);
  });

  it('le chou-mine laisse le temps de filer, et saute au nez des autres si on le touche', () => {
    const m = monde();
    const e = ajouterEnnemi(m, 'mine', 360, SOL - 20);
    while (e.etat !== 'gonfle') jouer(m, {}, 1);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, MINE.meche + 2)).toBe(1);
    expect(jouer(m, { gauche: true }, MINE.meche + 2)).toBe(0);

    const n = monde();
    const mine = ajouterEnnemi(n, 'mine', 520, SOL - 20);
    const voisine = ajouterEnnemi(n, 'mine', 560, SOL - 20);
    frapper(n, mine, 99);
    expect(voisine.vie).toBeLessThanOrEqual(0);
  });

  it('un niveau sans boss finit devant la cage, une mine oubliée ne bloque rien', () => {
    const fin: Niveau = {
      ...FOND,
      boue: [],
      arenes: [{ x: 0, vagues: [[{ type: 'patate', cote: 'droite', apres: 5 }]] }],
    };
    const m = creerMonde('popcorn', { niveau: fin });
    expect(placeCage(m)).toBe(m.largeurVue - 70);
    ajouterEnnemi(m, 'mine', 600, SOL - 80);
    for (let i = 0; i < 40; i++) avancer(m, RIEN);
    const patate = m.ennemis.find((e) => e.type === 'patate')!;
    frapper(m, patate, 99);
    for (let i = 0; i < 400 && m.phase !== 'gagne'; i++) avancer(m, RIEN);
    expect(m.phase).toBe('gagne');
  });

  it('le sous-marin s’annonce', () => {
    const vol = { de: 200, a: 1200, engin: 'sous-marin' as const };
    const m = creerMonde('popcorn', { niveau: { ...FOND, boue: [], vol } });
    m.joueur.x = 210;
    avancer(m, RIEN);
    expect(m.evenements).toContainEqual(
      expect.objectContaining({ type: 'decolle', engin: vol.engin }),
    );
    expect(RECIF.vol).toBeUndefined();
  });
});

describe('les boss de la mer', () => {
  const contre = (
    type: 'pince' | 'commandant' | 'kraken',
  ): { m: Monde; e: Monde['ennemis'][0] } => {
    const m = monde('chocolat');
    const e = ajouterEnnemi(m, type, m.largeurVue - 84);
    e.etat = 'attente';
    return { m, e };
  };

  it('le Roi Crabe montre où il retombe : on file, puis on saute son onde', () => {
    const { m, e } = contre('pince');
    e.etat = 'elan';
    e.t = 0;
    jouer(m, {}, PINCE.accroupi + 1);
    expect(e.etat).toBe('bond');
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, PINCE.vol + 4)).toBeGreaterThan(0);
    // Il a visé le héros : on part à gauche, puis on nage par-dessus l'onde.
    let coups = jouer(m, { gauche: true }, PINCE.vol - 6);
    coups += nager(m, 60, { gauche: true });
    expect(coups).toBe(0);
  });

  it('la charge du Commandant montre sa ligne, et ne blesse pas avant', () => {
    const { m, e } = contre('commandant');
    e.etat = 'charge';
    e.t = 0;
    expect(jouer(m, {}, COMMANDANT.suit + COMMANDANT.signal - 1)).toBe(0);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, 90)).toBeGreaterThan(0);

    const n = contre('commandant');
    n.e.etat = 'charge';
    n.e.t = 0;
    jouer(n.m, {}, COMMANDANT.suit);
    expect(nager(n.m, COMMANDANT.signal + 70)).toBe(0);
  });

  it('ses torpilles cherchent le héros, et un tir les casse', () => {
    const m = monde();
    const base = { ami: false, vx: -2, vy: 0, g: 0, reste: 200 };
    ajouterTir(m, { type: 'torpille', x: 500, y: SOL - 120, vie: 1, ...base });
    jouer(m, {}, 40);
    expect(m.tirs.find((t) => t.type === 'torpille')!.vy).toBeGreaterThan(0);
    const t = m.tirs.find((x) => x.type === 'torpille')!;
    ajouterTir(m, { ...base, type: 'mais', ami: true, x: t.x - 6, y: t.y, vx: 6 });
    jouer(m, {}, 3);
    expect(m.tirs.some((x) => x.type === 'torpille')).toBe(false);
  });

  it.each(DIFFICULTES_METAL)('en %s, le tentacule bouillonne aussi longtemps', (difficulte) => {
    const m = monde();
    m.difficulte = difficulte;
    const pose = { x: 300, y: SOL - 10, vx: 0, vy: 0, g: 0, cible: 300 };
    const reste = TENTACULE.alerte + TENTACULE.duree;
    ajouterTir(m, { type: 'tentacule', ami: false, ...pose, reste });
    expect(jouer(m, {}, TENTACULE.alerte - 1)).toBe(0);
    const immobile = structuredClone(m);
    expect(jouer(immobile, {}, 10)).toBe(1);
  });

  it.each(TOUS)('%s échappe au Kraken qui avale l’eau, même furieux, et là il a plus mal', (h) => {
    const m = monde(h);
    const e = ajouterEnnemi(m, 'kraken', m.largeurVue - 78);
    e.vie = e.vieMax * 0.4;
    e.etat = 'aspire';
    e.t = 0;
    e.tour = 1;
    const { vie } = e;
    frapper(m, e, 10);
    expect(vie - e.vie).toBeCloseTo(10 * KRAKEN.boucheOuverte);
    const x = m.joueur.x;
    expect(jouer(m, { gauche: true }, KRAKEN.visee + KRAKEN.aspire - 1)).toBe(0);
    expect(m.joueur.x).toBeLessThan(x + 1);
  });
});
