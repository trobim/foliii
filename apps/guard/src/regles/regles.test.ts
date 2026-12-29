import { describe, expect, it } from 'vitest';
import {
  BOSS,
  COLONNES,
  COUP_DE_POUCE,
  DEBUT,
  DEBUTANT,
  ENNEMIS,
  mondeDe,
  GARDES,
  PAS,
  VIF,
  aBoss,
  avancer,
  commencer,
  creerNiveau,
  etoilesDe,
  jouerSeul,
  noter,
  popcornEnPlus,
  poser,
  pvMax,
  ramasser,
  rappeler,
  relire,
  type Arrivee,
  type Defenseur,
  type Niveau,
  type Partie,
} from '.';
import { NOUVEAUTES } from '../textes';

const TOUS: Defenseur[] = ['mais', 'bebe', 'geant', 'mimou', 'chocolat', 'popcorn'];
const niveau = (arrivees: Arrivee[], plus: Partial<Niveau> = {}): Niveau => ({
  numero: 1,
  genre: 'garde',
  imprevus: [],
  surprise: 'aucune',
  ambiance: 'jour',
  monde: 'jardin',
  terrain: null,
  rochers: [],
  equipe: TOUS,
  arrivees,
  vagues: [],
  ...plus,
});
const LOIN: Arrivee = { t: 9999, qui: 'carotte', rang: 0 };
/** Une partie riche, avec un seul ennemi au rang 2. */
function duel(qui: Arrivee['qui'], ...gardes: [Defenseur, number][]): Partie {
  const p = commencer(niveau([{ t: 0, qui, rang: 2 }, LOIN]), 100);
  for (const [q, col] of gardes) expect(poser(p, q, 2, col)).toBe(true);
  return p;
}
function passer(p: Partie, secondes: number, stop?: () => boolean): string[] {
  const vus: string[] = [];
  for (let t = 0; t < secondes && !p.fin && !stop?.(); t += PAS) {
    avancer(p, PAS);
    vus.push(...p.evenements.map((e) => e.quoi));
  }
  return vus;
}

describe('poser et ramasser', () => {
  it('paie, recharge, et refuse une case prise, un rocher ou un porte-monnaie vide', () => {
    const p = commencer(niveau([LOIN], { rochers: [2 * COLONNES + 3] }), 10);
    const avant = p.popcorn;
    expect(poser(p, 'bebe', 2, 3)).toBe(false);
    expect(poser(p, 'bebe', 2, 1)).toBe(true);
    expect(p.popcorn).toBe(avant - GARDES.bebe.prix);
    expect(poser(p, 'bebe', 1, 1)).toBe(false);
    expect(poser(p, 'geant', 2, 1)).toBe(false);
    p.popcorn = 1;
    expect(poser(p, 'mais', 0, 0)).toBe(false);
  });
  it('le maïs donne du popcorn, qui se ramasse une fois', () => {
    const p = commencer(niveau([LOIN]));
    poser(p, 'mais', 2, 0);
    passer(p, GARDES.mais.debut + 0.1);
    const grain = p.grains.find((g) => Math.floor(g.y) === 2 && g.x < 1)!;
    const avant = p.popcorn;
    expect(ramasser(p, grain.id)).toBe(true);
    expect(ramasser(p, grain.id)).toBe(false);
    expect(p.popcorn).toBe(avant + 1);
    expect(p.ramasses).toBe(1);
  });
  it('rappeler un garde rend la moitié de son prix', () => {
    const p = commencer(niveau([LOIN]), 10);
    poser(p, 'mimou', 1, 1);
    const avant = p.popcorn;
    expect(rappeler(p, p.gardes[0]!.id)?.qui).toBe('mimou');
    expect(p.popcorn).toBe(avant + GARDES.mimou.prix / 2);
    expect(p.gardes).toHaveLength(0);
  });
});

describe('les gardes et les ennemis', () => {
  it('un bébé arrête une carotte zombie', () => {
    const p = duel('carotte', ['bebe', 1]);
    expect(passer(p, 40, () => p.battus > 0)).toContain('battu');
  });
  it('un garde ne tire pas dans un autre rang', () => {
    const p = commencer(niveau([{ t: 0, qui: 'carotte', rang: 2 }, LOIN]), 100);
    poser(p, 'bebe', 1, 1);
    expect(passer(p, 20)).not.toContain('crache');
  });
  it('Popcorn retourne un aspirateur d’un seul bond', () => {
    const p = duel('robot', ['popcorn', 1]);
    const vus = passer(p, 40, () => p.battus > 0);
    expect(vus.filter((q) => q === 'saute')).toHaveLength(1);
    expect(p.battus).toBe(1);
  });
  it('le renard saute le premier garde, pas le deuxième', () => {
    const p = duel('renard', ['geant', 5], ['mais', 2]);
    expect(
      passer(p, 20, () => p.intrus[0]?.pousse === true).filter((q) => q === 'bond'),
    ).toHaveLength(1);
    expect(p.intrus[0]!.x).toBeLessThan(4);
    expect(p.gardes.find((g) => g.qui === 'geant')!.pv).toBe(GARDES.geant.pv);
  });
  it('les lianes de Chocolat retiennent', () => {
    const p = duel('renard', ['chocolat', 3]);
    passer(p, 20, () => (p.intrus[0]?.tenu ?? 0) > 0);
    const { x } = p.intrus[0]!;
    passer(p, 2);
    expect(p.intrus[0]!.x).toBe(x);
  });
  it('un pot de fleurs se casse avant la carotte', () => {
    const p = duel('pot', ['bebe', 0], ['geant', 6]);
    const vus = passer(p, 60, () => p.battus > 0);
    expect(vus.indexOf('casse')).toBeGreaterThan(0);
    expect(vus.indexOf('casse')).toBeLessThan(vus.indexOf('battu'));
  });
  it('la carotte géante laisse ses deux petits', () => {
    const p = duel('geante');
    passer(p, 3);
    p.intrus[0]!.pv = 0.5;
    poser(p, 'bebe', 2, 2);
    passer(p, 10, () => p.battus > 0);
    expect(p.intrus.map((e) => e.qui)).toEqual(['carottine', 'carottine']);
  });
  it('une carotte battue nourrit le garde fatigué d’à côté', () => {
    const p = duel('carotte', ['geant', 5], ['bebe', 1]);
    p.gardes[0]!.pv = 30;
    expect(passer(p, 60, () => p.battus > 0)).toContain('miam');
  });
  it('le popcorn oublié finit dans l’aspirateur', () => {
    const p = duel('traineau');
    expect(passer(p, 40, () => p.battus > 0)).toContain('aspire');
  });
});

describe('les bottes de foin et la fin', () => {
  it('la botte nettoie le rang une fois, puis le foin part', () => {
    const p = commencer(
      niveau([
        { t: 0, qui: 'carotte', rang: 2 },
        { t: 1, qui: 'robot', rang: 2 },
        { t: 60, qui: 'carotte', rang: 2 },
      ]),
    );
    const vus = passer(p, 200);
    expect(vus.filter((q) => q === 'botte')).toHaveLength(1);
    expect(p.battus).toBe(2);
    expect(p.fin).toBe('perdu');
    expect(p.rangPerdu).toBe(2);
  });
  it('gagner avec toutes ses bottes donne trois étoiles', () => {
    const p = commencer(niveau([{ t: 0, qui: 'carotte', rang: 2 }]), 20);
    poser(p, 'bebe', 2, 1);
    passer(p, 60);
    expect(p.fin).toBe('gagne');
    expect(etoilesDe(p)).toBe(3);
  });
  it('le boss recule devant une botte au lieu de disparaître', () => {
    const p = commencer(niveau([{ t: 0, qui: 'boss', rang: 2 }]));
    passer(p, 1);
    p.intrus[0]!.x = 0.5;
    p.intrus = p.intrus.slice(0, 1);
    const vus = passer(p, 3, () => p.intrus[0]!.x > 2);
    expect(vus.filter((q) => q === 'botte')).toHaveLength(1);
    expect(p.intrus[0]!.x).toBeGreaterThan(BOSS.recul - 0.5);
    expect(p.fin).toBeNull();
  });
});

describe('les niveaux', () => {
  it('le même numéro donne le même niveau', () => {
    expect(creerNiveau(57)).toEqual(creerNiveau(57));
    expect(creerNiveau(57)).not.toEqual(creerNiveau(58));
  });
  it.each([
    ['vif', VIF],
    ['débutant', DEBUTANT],
  ])(
    'un joueur %s gagne tous les niveaux, du premier au cent-vingtième',
    (_, joueur) => {
      const perdus = Array.from({ length: 120 }, (_, i) => i + 1).filter(
        (n) => jouerSeul(creerNiveau(n), joueur).fin !== 'gagne',
      );
      expect(perdus).toEqual([]);
    },
    60_000,
  );
  it('un ennemi présenté vient dans son niveau', () => {
    for (const [n, liste] of Object.entries(NOUVEAUTES))
      for (const { image } of liste)
        if (image in ENNEMIS)
          expect(creerNiveau(Number(n)).arrivees.map((a) => a.qui)).toContain(image);
  });
  it('dix niveaux par monde, puis on refait le tour', () => {
    expect([1, 10, 11, 31, 60, 61].map(mondeDe)).toEqual([
      'jardin',
      'jardin',
      'foret',
      'neige',
      'espace',
      'jardin',
    ]);
    expect(creerNiveau(33).monde).toBe('neige');
  });
  it('un boss au 5, puis tous les dix niveaux', () => {
    const boss = Array.from({ length: 40 }, (_, i) => i + 1).filter((n) =>
      creerNiveau(n).arrivees.some((a) => a.qui === 'boss'),
    );
    expect(boss).toEqual([5, 10, 20, 30, 40]);
    expect(boss.every(aBoss)).toBe(true);
    const pv = boss.map((n) => pvMax(niveau([], { numero: n }), 'boss'));
    expect(pv).toEqual([...pv].sort((x, y) => x - y));
    expect(pv[0]).toBeLessThan(ENNEMIS.boss.pv);
    // Quarante niveaux à bâtir : deux secondes ici, bien plus quand la machine est chargée.
  }, 30_000);
});

describe('la progression', () => {
  const finie = (fin: Partie['fin'], numero = 1): Partie => ({
    ...commencer(niveau([], { numero })),
    fin,
  });
  it('gagner ouvre le suivant et garde le meilleur résultat', () => {
    const p = noter(DEBUT, finie('gagne'));
    expect(p).toMatchObject({ niveau: 2, etoiles: [3] });
    const moins = finie('gagne');
    moins.bottes[0]!.partie = true;
    expect(noter(p, moins).etoiles).toEqual([3]);
  });
  it('chaque échec donne du popcorn en plus, jusqu’à une limite', () => {
    let p = DEBUT;
    expect(popcornEnPlus(p, 1)).toBe(0);
    p = noter(p, finie('perdu'));
    const un = popcornEnPlus(p, 1);
    expect(un).toBeGreaterThan(0);
    p = noter(p, finie('perdu'));
    expect(popcornEnPlus(p, 1)).toBeGreaterThan(un);
    for (let i = 0; i < 20; i++) p = noter(p, finie('perdu'));
    expect(popcornEnPlus(p, 1)).toBe(COUP_DE_POUCE.max);
    expect(noter(p, finie('gagne')).echecs).toBe(0);
  });
  it('une sauvegarde abîmée repart de zéro', () => {
    expect(relire(null)).toEqual(DEBUT);
    expect(relire('{"version":1,"niveau":4,"etoiles":[3]}')).toEqual(DEBUT);
    const bonne = { version: 1, niveau: 2, etoiles: [2], echecs: 1 };
    expect(relire(JSON.stringify(bonne))).toEqual(bonne);
  });
});
