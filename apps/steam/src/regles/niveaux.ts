import { Hasard } from './hasard';
import { COLONNE, PETITS_CHOUX, SIEGE, ZOMBIES } from './reglages';
import { mondeDe, PAR_MONDE, terrainDe } from './terrains';
import type { GenreZombie, Niveau, Vague } from './types';

/** Fait à la main : il apprend le jeu. */
const PREMIER: Niveau = {
  numero: 1,
  vagues: [
    { genre: 'tomate', rangs: 14, large: 2, ecart: 1.05, pause: 1 },
    { genre: 'tomate', rangs: 26, large: 3, ecart: 0.85, pause: 0.5 },
    { genre: 'petit-pois', rangs: 12, large: 2, ecart: 0.45, pause: 2.5 },
    { genre: 'tomate', rangs: 18, large: 3, ecart: 0.8 },
    { genre: 'carotte', rangs: 8, large: 2, ecart: 1.2 },
    { genre: 'tomate', rangs: 28, large: 3, ecart: 0.75 },
    { genre: 'aubergine', rangs: 3, large: 1, ecart: 2.4, pause: 0.5 },
    { genre: 'petit-pois', rangs: 18, large: 3, ecart: 0.42, pause: 1.5 },
    { genre: 'carotte', rangs: 9, large: 3, ecart: 1.2 },
    { genre: 'tomate', rangs: 30, large: 3, ecart: 0.7 },
    { genre: 'citrouille', rangs: 1, large: 1, ecart: 1, pause: 2.5 },
    { genre: 'tomate', rangs: 36, large: 3, ecart: 0.75, pause: 2.5 },
  ],
};

/** Ceux qui marchent en colonne, et le niveau où on les rencontre. */
const COLONNES: readonly (readonly [genre: GenreZombie, des: number])[] = [
  ['tomate', 1],
  ['petit-pois', 1],
  ['carotte', 1],
  ['oignon', 2],
  ['patate', 3],
  ['aubergine', 1],
  ['chou', 6],
];
/** Le radis doré se sauve avec ses rouages, à partir de ce niveau. */
export const DES_RADIS = 5;
/** Un gros chou compte aussi ce qui en sort. */
const vie = (genre: GenreZombie): number =>
  ZOMBIES[genre].pv + (genre === 'chou' ? PETITS_CHOUX * ZOMBIES.bruxelles.pv : 0);
const seul = (genre: GenreZombie): boolean => genre === 'aubergine' || genre === 'chou';

/** Le géant qui ferme la marche ; un niveau sur cinq, c'est la citrouille. */
const GEANTS: readonly GenreZombie[] = ['carotte', 'tomate', 'oignon', 'patate', 'aubergine'];

export const aCitrouille = (numero: number): boolean => numero === 1 || numero % PAR_MONDE === 0;

/** Combien de vie de zombie arrive par seconde : de plus en plus, puis ça se calme en haut. */
function force(numero: number): number {
  const monte = 1 - Math.exp(-(numero - 1) / COLONNE.lenteur);
  // Chaque monde commence plus doucement qu'il ne finit.
  const dansLeMonde = ((numero - 1) % PAR_MONDE) / (PAR_MONDE - 1) - 0.5;
  return COLONNE.depart + (COLONNE.sommet - COLONNE.depart) * monte + dansLeMonde * COLONNE.houle;
}

/** Tous les niveaux existent : le même numéro donne toujours le même. */
export function creerNiveau(numero: number): Niveau {
  if (numero === 1) return PREMIER;
  const h = new Hasard(numero * 6151 + 17);
  const connus = COLONNES.filter(([, des]) => numero >= des).map(([genre]) => genre);
  const neuf = COLONNES.find(([, des]) => des === numero && des > 1)?.[0];
  const vagues: Vague[] = [
    { genre: 'tomate', rangs: 13, large: 2, ecart: 1.05, pause: 1 },
    { genre: 'tomate', rangs: 14, large: 3, ecart: 0.9, pause: 0.5 },
  ];
  const f = force(numero) * terrainDe(numero).force;
  const { nombre, secondes } = COLONNE;
  let avant: GenreZombie = 'tomate';
  for (let i = 0; i < nombre; i++) {
    // Une nuée de petits pois en premier, avant d'avoir bâti : trop brutal.
    const choix = connus.filter((g) => g !== avant && (i > 0 || g !== 'petit-pois'));
    const genre: GenreZombie =
      i === 0 && neuf ? neuf : i % 3 === 1 && avant !== 'tomate' ? 'tomate' : h.parmi(choix);
    avant = genre;
    const pv = vie(genre);
    const large = seul(genre) ? 1 : pv > 4 ? h.parmi([2, 3]) : 3;
    // Ça monte pendant le niveau.
    const ecart = Math.max(0.34, (large * pv) / (f * (0.5 + (0.68 * i) / (nombre - 1))));
    vagues.push({
      genre,
      large,
      ecart,
      rangs: Math.max(seul(genre) ? 2 : 5, Math.round(secondes / ecart)),
      pause: 0.5 + h.tirer() * 1.5,
    });
    if (numero >= DES_RADIS && (i === 2 || i === 5))
      vagues.push({ genre: 'radis', rangs: 1, large: 1, ecart: 0.6 });
  }
  vagues.push(
    aCitrouille(numero)
      ? { genre: 'citrouille', rangs: 1, large: 1, ecart: 1, pause: 2.5 }
      : {
          genre: GEANTS[(mondeDe(numero) + (numero % PAR_MONDE)) % GEANTS.length]!,
          geant: true,
          ...{ rangs: 1, large: 1, ecart: 1, pause: 2.5 },
        },
    { genre: 'tomate', rangs: 26, large: 3, ecart: 6 / f, pause: 2.5 },
  );
  return { numero, vagues };
}

/**
 * Le défi « qui tient le plus longtemps », sur la route de ce niveau : le même numéro donne la même
 * colonne aux deux amis. Le niveau 1 apprend à jouer : son défi prend la route du 2.
 */
export function creerSiege(niveau: number): Niveau {
  const numero = Math.max(2, niveau);
  const h = new Hasard(numero * 4409 + 5);
  const vagues: Vague[] = [];
  let quand = 0;
  const ajouter = (v: Omit<Vague, 'solide'>): void => {
    const solide = SIEGE.solide ** Math.max(0, (quand - SIEGE.calme) / SIEGE.parSecondes);
    vagues.push({ ...v, solide });
    quand += (v.pause ?? 0) + v.rangs * v.ecart;
  };
  ajouter({ genre: 'tomate', rangs: 13, large: 2, ecart: 1.05, pause: 1 });
  let avant: GenreZombie = 'tomate';
  for (let i = 0; quand < SIEGE.duree; i++) {
    const f = SIEGE.depart * SIEGE.hausse ** i * terrainDe(numero).force;
    const ecartDe = (g: GenreZombie): number => ((seul(g) ? 1 : 3) * vie(g)) / f;
    // Une espèce de plus à chaque vague ; quand ça se corse, les petits laissent la place aux gros.
    const connus = COLONNES.slice(0, 2 + i).map(([genre]) => genre);
    const choix = connus.filter((g) => g !== avant && ecartDe(g) > SIEGE.ecart);
    const genre = choix.length ? h.parmi(choix) : 'aubergine';
    avant = genre;
    const ecart = Math.max(SIEGE.ecart, ecartDe(genre));
    const rangs = Math.max(2, Math.round(SIEGE.vague / ecart));
    ajouter({ genre, large: seul(genre) ? 1 : 3, ecart, rangs, pause: 1 });
    if (i % 3 === 1) ajouter({ genre: 'radis', rangs: 1, large: 1, ecart: 0.6 });
    if (i % 3 === 2)
      ajouter({
        genre: h.parmi(GEANTS),
        geant: true,
        rangs: 1 + Math.floor(i / 6),
        large: 1,
        ecart: 1,
      });
  }
  return { numero, vagues, siege: true };
}
