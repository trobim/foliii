import { Hasard, graine } from './hasard';
import { COLONNES, ENNEMIS, RANGS, RECETTE } from './reglages';
import { DEBUTANT, VIF, jouerSeul } from './robot';
import type { Ambiance, Arrivee, Defenseur, Ennemi, Niveau, Surprise } from './types';

const TOUS: readonly Defenseur[] = ['mais', 'bebe', 'geant', 'mimou', 'chocolat', 'popcorn'];
const a = (t: number, qui: Ennemi, rang: number): Arrivee => ({ t, qui, rang });

/** Les cinq premiers niveaux, faits à la main : un nouveau cochon et un nouvel ennemi à la fois. */
const A_LA_MAIN: readonly Omit<Niveau, 'numero' | 'rochers' | 'surprise'>[] = [
  {
    ambiance: 'jour',
    equipe: ['mais', 'bebe'],
    arrivees: [
      a(20, 'carotte', 2),
      a(34, 'carotte', 1),
      a(45, 'carotte', 3),
      a(55, 'carotte', 2),
      a(66, 'carotte', 1),
      a(67, 'carotte', 3),
      a(70, 'carotte', 2),
    ],
    vagues: [64],
  },
  {
    ambiance: 'jour',
    equipe: ['mais', 'bebe', 'geant'],
    arrivees: [
      a(18, 'carotte', 1),
      a(30, 'robot', 3),
      a(42, 'carotte', 0),
      a(50, 'robot', 2),
      a(58, 'carotte', 4),
      a(70, 'robot', 1),
      a(71, 'carotte', 3),
      a(74, 'robot', 3),
      a(76, 'carotte', 2),
      a(78, 'carotte', 0),
    ],
    vagues: [68],
  },
  {
    ambiance: 'jour',
    equipe: ['mais', 'bebe', 'geant', 'mimou'],
    arrivees: [
      a(17, 'carotte', 3),
      a(26, 'carotte', 1),
      a(36, 'robot', 0),
      a(44, 'carotte', 4),
      a(46, 'carotte', 4),
      a(55, 'carotte', 2),
      a(56, 'robot', 2),
      a(72, 'carotte', 0),
      a(73, 'carotte', 1),
      a(74, 'carotte', 2),
      a(75, 'carotte', 3),
      a(76, 'carotte', 4),
      a(80, 'robot', 1),
      a(81, 'robot', 3),
    ],
    vagues: [70],
  },
  {
    ambiance: 'soir',
    equipe: ['mais', 'bebe', 'geant', 'mimou', 'chocolat'],
    arrivees: [
      a(20, 'carotte', 2),
      a(34, 'renard', 1),
      a(46, 'robot', 3),
      a(57, 'carotte', 0),
      a(66, 'renard', 2),
      a(74, 'carotte', 4),
      a(90, 'renard', 3),
      a(92, 'carotte', 1),
      a(95, 'robot', 0),
      a(98, 'carotte', 2),
      a(101, 'carotte', 4),
    ],
    vagues: [88],
  },
  {
    ambiance: 'nuit',
    equipe: TOUS,
    arrivees: [
      a(17, 'carotte', 1),
      a(25, 'robot', 3),
      a(36, 'renard', 2),
      a(44, 'carotte', 0),
      a(46, 'robot', 4),
      a(68, 'boss', 2),
      a(82, 'carotte', 0),
      a(94, 'robot', 4),
    ],
    vagues: [66],
  },
];
export const FAITS_MAIN = A_LA_MAIN.length;

export const aBoss = (numero: number): boolean => numero === 5 || numero % 10 === 0;
export const respire = (numero: number): boolean => numero > 5 && numero % 10 === 5;

/** Dix niveaux par monde ; après le dernier, on refait le tour. Chacun a sa lumière au jardin. */
export const NIVEAUX_PAR_MONDE = 10;
const LUMIERES = {
  jardin: 'jour',
  foret: 'soir',
  minuit: 'nuit',
  neige: 'neige',
  volcan: 'soir',
  espace: 'nuit',
} as const satisfies Record<string, Ambiance>;
export type Monde = keyof typeof LUMIERES;
const ORDRE = Object.keys(LUMIERES) as Monde[];
/** Combien de mondes traversés avant ce niveau. */
export const tourDe = (numero: number): number => Math.floor((numero - 1) / NIVEAUX_PAR_MONDE);
export const mondeDe = (numero: number): Monde => ORDRE[tourDe(numero) % ORDRE.length]!;

const SURPRISES: readonly Surprise[] = [
  'aucune',
  'brume',
  'rochers',
  'carottes',
  'renards',
  'aspirateurs',
];
const BANDES: Partial<Record<Surprise, readonly Ennemi[]>> = {
  carottes: ['carotte', 'pot', 'geante'],
  renards: ['renard', 'carotte'],
  aspirateurs: ['robot', 'traineau'],
};

/** L'ennemi présenté à ce niveau (voir NOUVEAUTES) : il vient à coup sûr. */
const PRESENTES: Readonly<Record<number, Ennemi>> = { 6: 'pot', 7: 'traineau', 11: 'geante' };

function budgetDe(n: number): number {
  const doux = Math.min(n, RECETTE.douceur);
  const b = RECETTE.budget + doux * RECETTE.parNiveau + (n - doux) * RECETTE.apres;
  return b * (respire(n) ? RECETTE.respiration : aBoss(n) ? 0.55 : 1);
}

function essayer(numero: number, essai: number): Niveau {
  const h = new Hasard(graine(numero, 11));
  const nouveau = PRESENTES[numero];
  const surprise = respire(numero)
    ? 'pluie'
    : aBoss(numero) || nouveau
      ? 'aucune'
      : h.choisir(SURPRISES);
  const rochers =
    surprise === 'rochers'
      ? h
          .melanger(
            Array.from({ length: RANGS * 5 }, (_, i) => Math.floor(i / 5) * COLONNES + (i % 5) + 2),
          )
          .slice(0, 4 + h.entier(3))
      : [];
  const bande = (BANDES[surprise] ?? (Object.keys(ENNEMIS) as Ennemi[])).filter(
    (e) => ENNEMIS[e].des <= numero,
  );
  let reste = budgetDe(numero) * RECETTE.rabot ** essai;
  const total = reste;
  const arrivees: Arrivee[] = [];
  const vagues: number[] = [];
  let dernier = -1;
  if (nouveau) {
    arrivees.push(a(RECETTE.debut + RECETTE.entreVagues, nouveau, h.entier(RANGS)));
    reste -= ENNEMIS[nouveau].prix;
  }
  for (let v = 0; v < RECETTE.vagues; v++) {
    // Chaque vague est plus grosse que la précédente ; la dernière prend tout ce qui reste.
    const fini = v === RECETTE.vagues - 1;
    let part = fini ? reste : total * (0.1 + v * 0.09);
    let t = RECETTE.debut + v * RECETTE.entreVagues + (v > 0 ? 6 : 0);
    if (fini) vagues.push(t - 3);
    while (part >= 1) {
      const qui = h.choisir(
        bande.filter((e) => ENNEMIS[e].prix <= Math.max(part, 1)).concat(bande[0]!),
      );
      let rang = h.entier(RANGS);
      if (rang === dernier) rang = (rang + 1 + h.entier(RANGS - 1)) % RANGS;
      dernier = rang;
      arrivees.push(a(t, qui, rang));
      part -= ENNEMIS[qui].prix;
      reste -= ENNEMIS[qui].prix;
      t += (fini ? 1.1 : 3.2) + h.tirer() * (fini ? 1.4 : 3.5);
    }
  }
  if (aBoss(numero)) arrivees.push(a(vagues[0]! + 2, 'boss', 2));
  return {
    numero,
    surprise,
    ambiance: LUMIERES[mondeDe(numero)],
    rochers,
    equipe: TOUS,
    arrivees: arrivees.sort((x, y) => x.t - y.t),
    vagues,
  };
}

const gagnable = (niveau: Niveau): boolean =>
  [DEBUTANT, VIF].every((joueur) => jouerSeul(niveau, joueur).fin === 'gagne');

/**
 * Le même numéro donne toujours le même niveau. Le robot le joue comme un débutant, puis vite :
 * perdu une fois, le niveau est allégé.
 */
export function creerNiveau(numero: number): Niveau {
  const main = A_LA_MAIN[numero - 1];
  if (main) return { numero, surprise: 'aucune', rochers: [], ...main };
  let niveau = essayer(numero, 0);
  for (let e = 1; e <= RECETTE.essais && !gagnable(niveau); e++) niveau = essayer(numero, e);
  return niveau;
}
