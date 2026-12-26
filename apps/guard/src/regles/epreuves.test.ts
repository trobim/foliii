import { describe, expect, it } from 'vitest';
import {
  CACHE,
  CADEAU,
  COUP_DE_POUCE,
  DORE,
  PAS,
  PASTEQUE,
  PREMIERE_EPREUVE,
  QUILLES,
  TRAIN,
  avancer,
  commencer,
  creerNiveau,
  etoilesDe,
  genreDe,
  ouvrirCadeau,
  poser,
  poserColis,
  taper,
  toucherDore,
  type Arrivee,
  type Colis,
  type Genre,
  type Niveau,
  type Partie,
} from '.';

const niveau = (genre: Genre, arrivees: Arrivee[], plus: Partial<Niveau> = {}): Niveau => ({
  numero: 6,
  genre,
  surprise: 'aucune',
  ambiance: 'jour',
  monde: 'jardin',
  terrain: null,
  rochers: [],
  equipe: genre === 'garde' || genre === 'pasteque' ? ['mais', 'bebe', 'geant'] : [],
  arrivees,
  vagues: [],
  imprevus: [],
  ...plus,
});
const LOIN: Arrivee = { t: 9999, qui: 'carotte', rang: 0 };
function passer(p: Partie, secondes: number, stop?: () => boolean): string[] {
  const vus: string[] = [];
  for (let t = 0; t < secondes && !p.fin && !stop?.(); t += PAS) {
    avancer(p, PAS);
    vus.push(...p.evenements.map((e) => e.quoi));
  }
  return vus;
}
/** Un colis posé tout de suite, quoi qu'il y ait dans la file. */
function donner(p: Partie, qui: Colis, rang: number, col = 0): boolean {
  p.wagons.unshift({ id: 9000 + p.wagons.length, qui });
  return poserColis(p, p.wagons[0]!.id, rang, col);
}

describe('un niveau sur deux est une épreuve', () => {
  it('les quatre passent dans les vingt premiers niveaux, puis changent de place', () => {
    expect([6, 8, 12, 14].map(genreDe)).toEqual(['quilles', 'train', 'cache', 'pasteque']);
    for (let n = 5; n < 120; n++) if (genreDe(n) !== 'garde') expect(genreDe(n + 1)).toBe('garde');
    expect(genreDe(26)).not.toBe(genreDe(6));
    expect([10, 15, 20, 30].map(genreDe)).toEqual(['garde', 'garde', 'garde', 'garde']);
  });
});

describe('le bowling', () => {
  it('une botte renverse le premier, puis part en biais vers un autre rang', () => {
    const p = commencer(niveau('quilles', [{ t: 0, qui: 'carotte', rang: 2 }, LOIN]));
    passer(p, 1);
    expect(donner(p, 'botte', 2)).toBe(true);
    passer(p, 3, () => p.battus > 0);
    expect(p.battus).toBe(1);
    expect(p.boules[0]!.vy).not.toBe(0);
  });
  it('Grosse Touffe traverse tout le rang, le gros grain éclate sur les voisins', () => {
    const file = [0, 1, 2].map((t) => ({ t, qui: 'carotte', rang: 2 }) as const);
    const p = commencer(niveau('quilles', [...file, LOIN]));
    passer(p, 4);
    donner(p, 'touffe', 2);
    passer(p, 3);
    expect(p.battus).toBe(3);
    const q = commencer(
      niveau('quilles', [
        ...[1, 2, 3].map((rang) => ({ t: 0, qui: 'robot', rang }) as const),
        LOIN,
      ]),
    );
    passer(q, 2);
    donner(q, 'petard', 2);
    expect(passer(q, 3)).toContain('eclate');
    expect(q.battus).toBe(3);
  });
  it('un pot de fleurs prend la première botte à la place de la carotte', () => {
    const p = commencer(niveau('quilles', [{ t: 0, qui: 'pot', rang: 2 }, LOIN]));
    passer(p, 1);
    donner(p, 'botte', 2);
    expect(passer(p, 3)).toContain('casse');
    expect(p.battus).toBe(0);
    donner(p, 'botte', 2);
    passer(p, 3);
    expect(p.battus).toBe(1);
  });
  it('après des échecs, elle est pleine au départ et se remplit plus vite, sans déborder', () => {
    for (const genre of ['quilles', 'train'] as const) {
      const file = { quilles: QUILLES, train: TRAIN }[genre].file;
      const p = commencer(niveau(genre, [LOIN]), COUP_DE_POUCE.max);
      expect(p.wagons).toHaveLength(file);
      const q = commencer(niveau(genre, [LOIN]));
      for (const x of [p, q]) {
        x.wagons = [];
        passer(x, 60, () => x.wagons.length === file);
      }
      expect(p.t).toBeLessThan(q.t);
      passer(p, 20);
      expect(p.wagons).toHaveLength(file);
    }
  });
  it('la file se remplit toute seule, sans déborder', () => {
    const p = commencer(niveau('quilles', [LOIN]));
    const avant = p.wagons.length;
    passer(p, 4);
    expect(p.wagons.length).toBeGreaterThan(avant);
    passer(p, 30);
    const plein = p.wagons.length;
    passer(p, 30);
    expect(p.wagons).toHaveLength(plein);
  });
});

describe('le petit train', () => {
  it('un passager se pose sans payer, et pas sur une case prise', () => {
    const p = commencer(niveau('train', [LOIN]));
    const { popcorn } = p;
    expect(donner(p, 'mimou', 1, 2)).toBe(true);
    expect(p.gardes).toMatchObject([{ qui: 'mimou', rang: 1, col: 2 }]);
    expect(donner(p, 'bebe', 1, 2)).toBe(false);
    expect(p.wagons[0]!.qui).toBe('bebe');
    expect(p.popcorn).toBe(popcorn);
    expect(p.grains).toEqual([]);
  });
  it('un échec donne un wagon de plus au départ', () => {
    expect(commencer(niveau('train', [LOIN]), 4).wagons.length).toBe(
      commencer(niveau('train', [LOIN])).wagons.length + 1,
    );
  });
});

describe('la pastèque géante', () => {
  const rang = PASTEQUE.rangs[1];
  it('un garde surveille son côté, et seulement le sien', () => {
    for (const [col, gauche] of [
      [2, true],
      [6, false],
    ] as const) {
      const p = commencer(
        niveau('pasteque', [{ t: 0, qui: 'carotte', rang, ...(gauche && { gauche }) }, LOIN]),
      );
      expect(poser(p, 'bebe', rang, col)).toBe(true);
      passer(p, 30, () => p.battus > 0);
      expect(p.battus).toBe(1);
      const q = commencer(
        niveau('pasteque', [
          { t: 0, qui: 'carotte', rang, ...(!gauche && { gauche: true }) },
          LOIN,
        ]),
      );
      poser(q, 'bebe', rang, col);
      expect(passer(q, 30)).toContain('croque');
      expect(q.battus).toBe(0);
    }
  });
  it('on ne pose rien sur elle, et cinq bouchées la finissent', () => {
    const p = commencer(
      niveau('pasteque', [
        ...[0, 1, 2, 3, 4].map((t) => ({ t, qui: 'carotte', rang }) as const),
        LOIN,
      ]),
    );
    expect(poser(p, 'bebe', rang, PASTEQUE.col)).toBe(false);
    passer(p, 60);
    expect(p.fin).toBe('perdu');
  });
});

describe('le cache-cache', () => {
  const sortie = (t: number, qui: Arrivee['qui'] = 'carotte'): Arrivee => ({
    t,
    qui,
    rang: 2,
    col: 4,
  });
  it('on tape celui qui sort ; un pot demande deux coups', () => {
    const p = commencer(niveau('cache', [sortie(0), sortie(0.1, 'pot')]));
    passer(p, 0.3);
    const [carotte, pot] = p.intrus.map((e) => e.id);
    expect(taper(p, carotte!)).toBe(true);
    expect(taper(p, carotte!)).toBe(false);
    taper(p, pot!);
    expect(p.battus).toBe(1);
    taper(p, pot!);
    expect(p.battus).toBe(2);
    avancer(p, PAS);
    expect(p.fin).toBe('gagne');
    expect(etoilesDe(p)).toBe(3);
  });
  it('trois ratés coûtent une botte ; laisser la taupe tranquille efface l’ardoise', () => {
    const p = commencer(
      niveau('cache', [...Array.from({ length: CACHE.rates }, (_, t) => sortie(t)), LOIN]),
    );
    passer(p, 10);
    expect(p.bottes.filter((b) => b.partie)).toHaveLength(1);
    p.rates = 2;
    const q = commencer(niveau('cache', [sortie(0), sortie(3, 'taupe'), LOIN]));
    passer(q, 2.6);
    expect(q.rates).toBe(1);
    expect(passer(q, 4)).toContain('merci');
    expect(q.rates).toBe(0);
  });
  it('taper la taupe compte comme un raté', () => {
    const p = commencer(niveau('cache', [sortie(0, 'taupe'), LOIN]));
    passer(p, 0.3);
    taper(p, p.intrus[0]!.id);
    expect(p.rates).toBe(1);
    expect(p.battus).toBe(0);
  });
});

describe('les imprévus', () => {
  it('le vent repousse les ennemis', () => {
    const p = commencer(
      niveau('garde', [{ t: 0, qui: 'carotte', rang: 2 }, LOIN], {
        imprevus: [{ t: 10, quoi: 'vent' }],
      }),
    );
    passer(p, 9.9);
    const { x } = p.intrus[0]!;
    expect(passer(p, 2)).toContain('vent');
    expect(p.intrus[0]!.x).toBeGreaterThan(x + 0.5);
  });
  it('le cadeau s’ouvre une fois, et s’envole si personne ne le touche', () => {
    const plus = { imprevus: [{ t: 1, quoi: 'cadeau' }] } as const;
    const p = commencer(niveau('garde', [LOIN], plus));
    passer(p, 2);
    expect(CADEAU.contenus).toContain(ouvrirCadeau(p));
    expect(ouvrirCadeau(p)).toBeNull();
    const q = commencer(niveau('garde', [LOIN], plus));
    passer(q, 2 + CADEAU.reste);
    expect(q.cadeau).toBeNull();
  });
  it('le train ne se paie pas : son cadeau n’est jamais du popcorn', () => {
    for (let hasard = 0; hasard < 30; hasard++) {
      const p = commencer(niveau('train', [LOIN]));
      Object.assign(p, { hasard, cadeau: { x: 4, y: 2, reste: 9 } });
      expect(ouvrirCadeau(p)).not.toBe('popcorn');
    }
  });
  it('le renard doré lâche du popcorn à chaque toucher, puis file', () => {
    const p = commencer(niveau('garde', [LOIN], { imprevus: [{ t: 1, quoi: 'dore' }] }));
    passer(p, 2);
    const avant = p.grains.length;
    for (let i = 0; i < DORE.coups; i++) expect(toucherDore(p)).toBe(true);
    expect(toucherDore(p)).toBe(false);
    expect(p.grains.length).toBe(avant + DORE.coups * DORE.popcorn);
  });
  it('chacun vient à coup sûr dans le premier niveau où il peut', () => {
    const vus = (n: number) => creerNiveau(n).imprevus.map((i) => i.quoi);
    expect(vus(3)).toContain('cadeau');
    expect(vus(4)).toContain('vent');
    expect(vus(7)).toContain('dore');
    expect(vus(1)).toEqual([]);
  });
});

it('« Essayer » ouvre la première épreuve', () => {
  const genres = Array.from({ length: PREMIERE_EPREUVE }, (_, i) => genreDe(i + 1));
  expect(genres.findIndex((g) => g !== 'garde') + 1).toBe(PREMIERE_EPREUVE);
});
