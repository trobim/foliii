import { Hasard, graine } from './hasard';
import { ecartSorties } from './epreuves';
import {
  CACHE,
  COLONNES,
  ENNEMIS,
  EPREUVE_MAX,
  IMPREVUS,
  IMPREVUS_DES,
  PASTEQUE,
  QUILLES,
  RANGS,
  RECETTE,
  TRAIN,
} from './reglages';
import { renfortsDe } from './renforts';
import { DEBUTANT, VIF, jouerSeul } from './robot';
import { reserve, terrainDe } from './terrains';
import type { Arrivee, Defenseur, Ennemi, Genre, Imprevu, Monde, Niveau, Surprise } from './types';

export const TOUS: readonly Defenseur[] = ['mais', 'bebe', 'geant', 'mimou', 'chocolat', 'popcorn'];
const a = (t: number, qui: Ennemi, rang: number): Arrivee => ({ t, qui, rang });

/** Les cinq premiers niveaux, faits à la main : un nouveau cochon et un nouvel ennemi à la fois. */
const A_LA_MAIN: readonly Omit<
  Niveau,
  'numero' | 'genre' | 'monde' | 'terrain' | 'rochers' | 'surprise' | 'imprevus'
>[] = [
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

/** Les épreuves tournent, une par niveau pair ; tous les deux mondes, elles changent de place. */
const EPREUVES: readonly Exclude<Genre, 'garde'>[] = ['cache', 'pasteque', 'quilles', 'train'];
export function genreDe(numero: number): Genre {
  if (numero <= FAITS_MAIN || numero % 2 || numero % 10 === 0) return 'garde';
  const tour = Math.floor(numero / 20);
  return EPREUVES[((numero % 10) / 2 - 1 + tour) % EPREUVES.length]!;
}

/** Dix niveaux par monde ; après le dernier, on refait le tour. */
export const NIVEAUX_PAR_MONDE = 10;
const ORDRE: readonly Monde[] = ['jardin', 'foret', 'minuit', 'neige', 'volcan', 'espace'];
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
const PRESENTES: Readonly<Record<number, Ennemi>> = { 7: 'pot', 9: 'traineau', 11: 'geante' };

/** Un ou deux imprévus par niveau, jamais au tout début ni pendant la dernière vague. */
function imprevusDe(numero: number, genre: Genre): Niveau['imprevus'] {
  if (genre === 'quilles' || genre === 'cache') return [];
  const h = new Hasard(graine(numero, 23));
  const possibles = (Object.keys(IMPREVUS_DES) as Imprevu[]).filter(
    (q) =>
      IMPREVUS_DES[q] <= numero &&
      // Le vent pousserait vers la pastèque, et le train ne se paie pas en popcorn.
      (genre === 'garde' || q === 'cadeau') &&
      (!aBoss(numero) || q !== 'vent'),
  );
  // Le premier niveau de chacun le montre à coup sûr.
  const premier = possibles.find((q) => IMPREVUS_DES[q] === numero);
  const choix = h.melanger(possibles.filter((q) => q !== premier));
  const liste = (premier ? [premier, ...choix] : choix).slice(0, numero < 10 ? 1 : 2);
  return liste.map((quoi, i) => ({
    t: IMPREVUS.debut + i * IMPREVUS.ecart + h.entier(IMPREVUS.hasard),
    quoi,
  }));
}

function budgetDe(n: number): number {
  const doux = Math.min(n, RECETTE.douceur);
  const b = RECETTE.budget + doux * RECETTE.parNiveau + (n - doux) * RECETTE.apres;
  return b * (respire(n) ? RECETTE.respiration : aBoss(n) ? 0.55 : 1);
}

function essayer(numero: number, essai: number): Niveau {
  const genre = genreDe(numero);
  if (genre !== 'garde') return epreuve(numero, genre, essai);
  const h = new Hasard(graine(numero, 11));
  const monde = mondeDe(numero);
  const terrain = terrainDe(numero, monde, genre, aBoss(numero));
  const nouveau = PRESENTES[numero];
  const surprise = respire(numero)
    ? 'pluie'
    : aBoss(numero) || nouveau
      ? 'aucune'
      : // La brume cacherait ce que le terrain a de particulier.
        h.choisir(SURPRISES.filter((s) => s !== 'brume' || !terrain));
  const rochers =
    surprise === 'rochers'
      ? h
          .melanger(
            Array.from({ length: RANGS * 5 }, (_, i) => Math.floor(i / 5) * COLONNES + (i % 5) + 2),
          )
          .slice(0, 4 + h.entier(3))
          .filter((i) => !reserve(terrain, i))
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
    genre,
    imprevus: imprevusDe(numero, genre),
    surprise,
    ambiance: 'jour',
    monde,
    terrain,
    rochers,
    equipe: [...TOUS, ...renfortsDe(numero, monde, genre)],
    arrivees: arrivees.sort((x, y) => x.t - y.t),
    vagues,
  };
}

/** Des ennemis répartis sur toute la durée, de plus en plus serrés, avec un bouquet final. */
function epreuve(numero: number, genre: Exclude<Genre, 'garde'>, essai: number): Niveau {
  const h = new Hasard(graine(numero, 31));
  const base = {
    numero,
    genre,
    surprise: 'aucune',
    ambiance: 'jour',
    monde: mondeDe(numero),
    terrain: terrainDe(numero, mondeDe(numero), genre, false),
    rochers: [],
    equipe: genre === 'pasteque' ? [...TOUS, ...renfortsDe(numero, mondeDe(numero), genre)] : [],
    imprevus: imprevusDe(numero, genre),
  } as const;
  if (genre === 'cache') return { ...base, arrivees: sorties(numero, h, essai), vagues: [] };
  const { budget, parNiveau, duree } = { quilles: QUILLES, train: TRAIN, pasteque: PASTEQUE }[
    genre
  ];
  const total = (budget + Math.min(numero, EPREUVE_MAX) * parNiveau) * RECETTE.rabot ** essai;
  const bande = (Object.keys(ENNEMIS) as Ennemi[]).filter((e) => ENNEMIS[e].des <= numero);
  const debut = genre === 'quilles' ? 3 : genre === 'train' ? 12 : 18;
  const arrivees: Arrivee[] = [];
  let dernier = -1;
  for (let mis = 0; mis < total;) {
    const part = mis / total;
    const qui = h.choisir(bande.filter((e) => ENNEMIS[e].prix <= 1 + part * 8));
    mis += ENNEMIS[qui].prix;
    // Le temps file plus vite que le budget : ils arrivent de plus en plus serrés.
    const t = debut + duree * Math.sqrt(part) + h.tirer();
    let rang = genre === 'pasteque' ? h.choisir<number>(PASTEQUE.rangs) : h.entier(RANGS);
    if (rang === dernier && genre !== 'pasteque') rang = (rang + 1 + h.entier(RANGS - 1)) % RANGS;
    dernier = rang;
    arrivees.push(
      genre === 'pasteque' && arrivees.length % 2
        ? { ...a(t, qui, rang), gauche: true }
        : a(t, qui, rang),
    );
  }
  arrivees.sort((x, y) => x.t - y.t);
  return { ...base, arrivees, vagues: [debut + duree * 0.8] };
}
/** Le cache-cache : qui sort, de quel terrier, à quel moment. Jamais deux fois de suite du même. */
function sorties(numero: number, h: Hasard, essai: number): Arrivee[] {
  const ecart = ecartSorties(numero) * (1 + essai * 0.12);
  const { court, hasard, pause } = CACHE.rythme;
  const arrivees: Arrivee[] = [];
  let recents: number[] = [];
  for (let k = 0, t = 2.5; k < CACHE.nombre; k++) {
    const trou = h.choisir([...CACHE.trous.keys()].filter((i) => !recents.includes(i)));
    recents = [trou, ...recents].slice(0, 4);
    const [rang, col] = CACHE.trous[trou]!;
    const qui: Ennemi =
      k > 3 && k % 9 === 5
        ? 'taupe'
        : h.choisir<Ennemi>(k < 4 ? ['carotte'] : ['carotte', 'carotte', 'robot', 'renard', 'pot']);
    arrivees.push({ ...a(t, qui, rang), col });
    // Des petits groupes, puis une respiration.
    t += k % 6 === 5 ? ecart * pause : ecart * (court + h.tirer() * hasard);
  }
  return arrivees;
}

const gagnable = (niveau: Niveau): boolean =>
  [DEBUTANT, VIF].every((joueur) => jouerSeul(niveau, joueur).fin === 'gagne');

/**
 * Le même numéro donne toujours le même niveau. Le robot le joue comme un débutant, puis vite :
 * perdu une fois, le niveau est allégé.
 */
export function creerNiveau(numero: number): Niveau {
  const main = A_LA_MAIN[numero - 1];
  if (main)
    return {
      numero,
      genre: 'garde',
      monde: 'jardin',
      terrain: null,
      surprise: 'aucune',
      rochers: [],
      imprevus: imprevusDe(numero, 'garde'),
      ...main,
    };
  let niveau = essayer(numero, 0);
  for (let e = 1; e <= RECETTE.essais && !gagnable(niveau); e++) niveau = essayer(numero, e);
  return niveau;
}
