import { describe, expect, it } from 'vitest';
import { pointsPop } from '@foliii/protocol';
import {
  choisirCoup,
  commencer,
  grainesGagnees,
  RECETTE,
  continuer,
  coupsPossibles,
  creerNiveau,
  numeroPuzzle,
  DEBUT,
  coupsEnPlus,
  jouer,
  noter,
  place,
  relire,
  CASES,
  type Aliment,
  type Niveau,
  type Partie,
  type Piece,
} from '.';
import { groupes } from './grille';
import { piece } from './jouer';
import { partiesDuRobot } from './niveau';

const LETTRES: Record<string, Aliment> = {
  c: 'carotte',
  s: 'salade',
  p: 'pissenlit',
  v: 'poivron',
  m: 'myrtille',
  x: 'champignon',
};
/** Un fond sans aucun alignement, où l'on pose les lettres du test. */
const FOND = [
  'vmvmvmv',
  'mvmvmvm',
  'vmvmvmv',
  'mvmvmvm',
  'vmvmvmv',
  'mvmvmvm',
  'vmvmvmv',
  'mvmvmvm',
];

function partie(lignes: string[], plus: Partial<Niveau> = {}): Partie {
  const texte = [...FOND.slice(0, 8 - lignes.length), ...lignes].join('');
  const grille = [...texte].map((l, i): Piece | null =>
    l === ' ' ? null : l === 'o' ? piece(i, null, { pot: true }) : piece(i, LETTRES[l]!),
  );
  return commencer({
    numero: 1,
    monde: 'jardin',
    aliments: ['carotte', 'salade', 'pissenlit', 'poivron', 'myrtille', 'champignon'],
    trous: Array<boolean>(CASES).fill(false),
    grille,
    convives: [{ qui: 'popcorn', envie: 'carotte', faim: 30, recu: 0, tours: 1 }],
    coups: 10,
    graine: 7,
    ...plus,
  });
}
const avec = (p: Partie, i: number, quoi: Partial<Piece>): Partie => ({
  ...p,
  grille: p.grille.map((x, k) => (k === i && x ? { ...x, ...quoi } : x)),
});
const premier = (p: Partie, a: number, b: number) => {
  const r = jouer(p, a, b);
  if (!r) throw new Error('coup refusé');
  return { ...r, eclat: r.etapes.find((e) => e.genre === 'eclat')! };
};

describe('un coup', () => {
  it('refuse un échange qui n’aligne rien, sans perdre de coup', () => {
    expect(jouer(partie([]), 0, 1)).toBeNull();
    expect(jouer(partie(['ccsvmvm']), 0, 2)).toBeNull();
  });
  it('trois carottes nourrissent celui qui en veut et coûtent un coup', () => {
    const { eclat, partie: apres } = premier(
      partie(['mvcmvmv', 'ccsvmvm']),
      place(6, 2),
      place(7, 2),
    );
    expect(eclat.manges).toHaveLength(3);
    expect(eclat.manges.every((m) => m.pour === 0)).toBe(true);
    expect(eclat.convives[0]!.recu).toBe(3);
    expect(apres.coups).toBe(9);
    expect(apres.grille.every(Boolean)).toBe(true);
  });
  it.each([
    ['quatre couchées : une botte qui roule', ['mvcmvmv', 'ccscmvm'], 'botte-h'],
    ['cinq : un champignon arc-en-ciel', ['mvcmvmv', 'ccsccvm'], 'arc'],
    ['un L : une boule de maïs', ['mvsvcmv', 'vmcmvmv', 'mvcmvmv', 'ccsvmvm'], null],
  ])('%s', (_, lignes, special) => {
    const p = partie(lignes);
    if (special === null) {
      // Le L : deux carottes au-dessus, deux à gauche, la dernière arrive par la droite.
      const l = partie(['vmcmvmv', 'mvcmvmv', 'ccscmvm']);
      const { eclat } = premier(l, place(7, 2), place(7, 3));
      expect(eclat.grille[place(7, 2)]).toMatchObject({ special: 'mais', aliment: 'carotte' });
      return;
    }
    const { eclat } = premier(p, place(6, 2), place(7, 2));
    expect(eclat.grille[place(7, 2)]?.special).toBe(special);
  });
  it('une botte emporte sa ligne', () => {
    const p = avec(partie(['mvcmvmv', 'ccsvmvm']), place(7, 0), { special: 'botte-h' });
    const { eclat } = premier(p, place(6, 2), place(7, 2));
    expect(eclat.manges.map((m) => m.i).sort((a, b) => a - b)).toEqual([
      49, 50, 51, 52, 53, 54, 55,
    ]);
  });
  it('un arc-en-ciel échangé avec un aliment l’emporte partout', () => {
    const p = avec(partie(['mvmvmvm', 'csvmvmv']), place(7, 0), { special: 'arc', aliment: null });
    const { eclat } = premier(p, place(7, 0), place(7, 1));
    expect(eclat.manges).toHaveLength(2);
  });
  it('deux arcs-en-ciel vident tout le plateau', () => {
    let p = partie([]);
    for (const i of [0, 1]) p = avec(p, i, { special: 'arc', aliment: null });
    expect(premier(p, 0, 1).eclat.manges).toHaveLength(CASES);
  });
  it('la glace casse d’abord, l’aliment reste ; elle ne se déplace pas', () => {
    const p = avec(partie(['mvcmvmv', 'ccsvmvm']), place(7, 0), { glace: true });
    const { eclat } = premier(p, place(6, 2), place(7, 2));
    expect(eclat.manges).toHaveLength(2);
    expect(eclat.grille[place(7, 0)]).toMatchObject({ aliment: 'carotte', glace: false });
    expect(jouer(avec(p, place(7, 2), { glace: true }), place(6, 2), place(7, 2))).toBeNull();
  });
  it('un pot casse quand on aligne à côté', () => {
    const { eclat } = premier(partie(['mvcmvmv', 'ccsovmv']), place(6, 2), place(7, 2));
    expect(eclat.manges.map((m) => m.i)).toContain(place(7, 3));
  });
});

describe('les convives', () => {
  const repas = (qui: 'popcorn' | 'chocolat' | 'mimou' | 'poupi', tours = 2) =>
    premier(
      partie(['mvcmvmv', 'ccsvmvm'], {
        convives: [{ qui, envie: 'carotte', faim: 3, recu: 0, tours }],
      }),
      place(6, 2),
      place(7, 2),
    );
  it.each([
    ['popcorn', 21],
    ['chocolat', 16],
    ['mimou', 9],
    ['poupi', 0],
  ] as const)('%s rassasié fait son grand pop', (qui, cases) => {
    const { etapes } = repas(qui);
    const pop = etapes.find((e) => e.genre === 'pouvoir')!;
    expect(pop.manges.length).toBeGreaterThanOrEqual(cases);
    expect(pop.convives[0]).toMatchObject({ tours: 1 });
    expect(pop.convives[0]!.envie).not.toBe('carotte');
  });
  it('Poupi offre des coups gratuits', () => {
    const { partie: p } = repas('poupi');
    expect(p.gel).toBeGreaterThanOrEqual(3);
    const [a, b] = choisirCoup(p, null)!;
    expect(jouer(p, a, b)!.partie.coups).toBe(p.coups);
  });
  it('tout le monde a mangé : gagné, et les coups restants rapportent', () => {
    const { partie: p, etapes } = repas('popcorn', 1);
    expect(p.fin).toBe('gagne');
    expect(p.score).toBe(etapes.at(-1)!.score + p.coups * 250);
  });
});

describe('la fin des coups', () => {
  const dernier = (gel: number) => {
    const p = { ...partie(['mvcmvmv', 'ccsvmvm']), coups: 1, gel };
    return jouer(p, place(6, 2), place(7, 2))!.partie;
  };
  it('plus de coups et des ventres vides : perdu', () => {
    expect(dernier(0)).toMatchObject({ coups: 0, fin: 'perdu' });
  });
  it('tant qu’il reste des coups gratuits, on continue', () => {
    expect(dernier(2)).toMatchObject({ coups: 1, gel: 1, fin: null });
  });
});

describe('les niveaux sans fin', () => {
  const numeros = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 20, 23, 30, 37, 45, 50, 75, 100, 250, 1000,
  ];
  it.each(numeros)('niveau %i : jouable, et le robot le gagne avec ses coups', (n) => {
    const niveau = creerNiveau(n);
    expect(groupes(niveau.grille)).toEqual([]);
    expect(coupsPossibles(niveau.grille).length).toBeGreaterThan(0);
    expect(creerNiveau(n)).toEqual(niveau);
    // Preuve directe : le robot gagne une partie avec les coups donnés.
    expect(Math.min(...partiesDuRobot(niveau))).toBeLessThanOrEqual(niveau.coups);
    expect(niveau.coups).toBeLessThanOrEqual(38);
  });
  it('les mêmes gestes donnent la même partie', () => {
    const finir = () => {
      let p = commencer(creerNiveau(12));
      while (!p.fin) p = jouer(p, ...choisirCoup(p, null)!)!.partie;
      return p;
    };
    expect(finir()).toEqual(finir());
  });
  it('après chaque coup, plus rien n’est aligné et on peut toujours jouer', () => {
    let p = commencer({ ...creerNiveau(27), coups: 200 });
    for (let k = 0; k < 60 && !p.fin; k++) {
      p = jouer(p, ...choisirCoup(p, null)!)!.partie;
      if (p.fin) break;
      expect(groupes(p.grille)).toEqual([]);
      expect(coupsPossibles(p.grille).length).toBeGreaterThan(0);
      expect(new Set(p.grille.map((x) => x?.id)).size).toBeGreaterThanOrEqual(50);
    }
  });
});

describe('la progression', () => {
  const finie = (numero: number, fin: 'gagne' | 'perdu', score = 1000): Partie => ({
    ...partie([], { numero }),
    fin,
    score,
    coups: 5,
  });
  it('gagner ouvre le suivant ; rejouer garde le meilleur', () => {
    let p = noter(DEBUT, finie(1, 'gagne', 500));
    expect(p).toMatchObject({ niveau: 2, graines: [3], scores: [500] });
    p = noter(p, finie(1, 'gagne', 300));
    expect(p).toMatchObject({ niveau: 2, scores: [500] });
    expect(pointsPop(noter(p, finie(2, 'gagne', 100)))).toBe(600);
  });
  it('trois échecs donnent des coups en plus, et la victoire remet à zéro', () => {
    let p = DEBUT;
    for (let k = 0; k < 3; k++) p = noter(p, finie(1, 'perdu'));
    expect(coupsEnPlus(p, 1)).toBe(4);
    expect(noter(p, finie(1, 'gagne')).echecs).toBe(0);
  });
  it('relit sa sauvegarde, et repart de zéro si elle est abîmée', () => {
    const p = noter(DEBUT, finie(1, 'gagne'));
    expect(relire(JSON.stringify(p))).toEqual(p);
    for (const t of [null, '', '{}', '{"version":1,"niveau":5,"graines":[],"scores":[]}'])
      expect(relire(t)).toEqual(DEBUT);
  });
});

describe('le puzzle du jour', () => {
  it('est le même pour tous, change chaque jour et se gagne', () => {
    const [a, b] = ['2026-12-25', '2026-12-26'].map((j) => creerNiveau(numeroPuzzle(j)));
    expect(creerNiveau(numeroPuzzle('2026-12-25'))).toEqual(a);
    expect(b!.grille).not.toEqual(a!.grille);
    expect(b!.monde).not.toBe(a!.monde);
  });
  it('se fabrique vite, tous les jours d’un mois', () => {
    for (let j = 1; j <= 28; j++) {
      const n = creerNiveau(numeroPuzzle(`2027-02-${String(j).padStart(2, '0')}`));
      expect(n.convives).toHaveLength(3);
      expect(n.coups).toBeLessThanOrEqual(RECETTE.coups.max);
    }
  }, 15_000);
  it('ne touche pas à la carte', () => {
    const p = { ...commencer(creerNiveau(numeroPuzzle('2026-12-25'))), fin: 'gagne' as const };
    expect(noter(DEBUT, p)).toBe(DEBUT);
  });
});

describe('le goûter', () => {
  it('fait repartir une partie perdue, et la gagner vaut une graine', () => {
    const perdue = { ...commencer(creerNiveau(3)), coups: 0, fin: 'perdu' as const, score: 900 };
    const p = continuer(perdue, 5);
    expect(p).toMatchObject({ coups: 5, fin: null, score: 900 });
    expect(coupsPossibles(p.grille).length).toBeGreaterThan(0);
    expect(grainesGagnees({ ...p, coups: 30, fin: 'gagne' })).toBe(1);
  });
});
