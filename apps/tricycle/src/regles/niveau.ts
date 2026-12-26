import { graine, Hasard } from './hasard';
import { BUCHE, CLIENT, PARTS, POPCORN, ROUTE } from './reglages';
import { CLIENTS, type Chose, type Client, type Niveau } from './types';

/**
 * Un parcours se lit de gauche à droite, une lettre par bout de route :
 * `g` `d` client à gauche, à droite ; `(` `o` `)` trois popcorns à ramasser à gauche, au milieu, à
 * droite ; `[` `]` bûche qui laisse passer à droite, à gauche ; `f` `F` `q` flaque à gauche, à droite, au
 * milieu ; `p` `P` `n` pigeon à gauche, à droite, au milieu ; `t` `T` pigeon qui traverse vers la
 * droite, vers la gauche ; `s` sac de popcorn ; `.` rien.
 */
interface Plan {
  readonly vitesse: readonly [number, number];
  readonly virages: number;
  readonly parcours: string;
}

/**
 * Le village, réglé à la main : une nouveauté par niveau, un seul souci à la fois, et toujours un
 * bout de route libre avant et après une bûche.
 */
const VILLAGE: readonly Plan[] = [
  {
    vitesse: [165, 195],
    virages: 30,
    parcours: 'o.g.).d.o.g.(.d.o..g.d.).g.o.q.(.d.g.o.d',
  },
  {
    vitesse: [180, 215],
    virages: 38,
    parcours: 'o.g.).d..[..g.o.d.(.g..]..d.).g.q.o.d..[..g.o.d',
  },
  {
    vitesse: [195, 235],
    virages: 46,
    parcours: 'o.g.).d..[.).g.o.d..]..g.(.d.n.o.g..].(.d.).g..[..d.o.g.P.).d',
  },
  {
    vitesse: [210, 255],
    virages: 52,
    parcours: 'oo.g.d..]..g.).d.s.g..[.).d.(.g.f.o.d..]..g.d.o..].(.g.d.s..[..g.o.d.F.g',
  },
  {
    vitesse: [225, 275],
    virages: 58,
    parcours:
      'oo.g.t.d..[..g.o.d..].(.g.T.d.s.g..[..d.).g..].(.d.q.g.o.d..[..g.t.(.d.s..]..g.d.o.T.g.d',
  },
];
/** Après ceux-là, les niveaux se fabriquent tout seuls, sans fin. */
export const FAITS_MAIN = VILLAGE.length;

const buche = { genre: 'buche', demi: BUCHE.demi } as const;
const CHOSES: Readonly<Record<string, Omit<Chose, 's'>>> = {
  '[': { ...buche, dx: BUCHE.demi - ROUTE.demi + 4 },
  ']': { ...buche, dx: ROUTE.demi - 4 - BUCHE.demi },
  f: { genre: 'flaque', dx: -52 },
  F: { genre: 'flaque', dx: 52 },
  q: { genre: 'flaque', dx: 0 },
  p: { genre: 'pigeon', dx: -46 },
  P: { genre: 'pigeon', dx: 46 },
  n: { genre: 'pigeon', dx: 0 },
  t: { genre: 'pigeon', dx: -78, marche: 1 },
  T: { genre: 'pigeon', dx: 78, marche: -1 },
  s: { genre: 'sac', dx: 0 },
};
/** Où se pose une ligne de popcorn. */
const GRAINS: Readonly<Record<string, number>> = { '(': -58, o: 0, ')': 58 };

/** Des bouts de parcours, du plus simple au plus coquin. Chacun donne de quoi servir ses clients. */
const BOUTS: readonly (readonly string[])[] = [
  ['.g.).d.', '.d.(.g.', '.o.g..d', '.o.d..g', '.o.q.g.', '.s.d.g.'],
  ['..[.).g', '..].(.d', '..[..d.o', '..]..g.o', '.o.P.g.', '.o.p.d.', '.n.o.d.'],
  ['.o.t.d.', '.o.T.g.', '..[.).d.g', '..].(.g.d', '.f.).g.d.', '.F.(.d.g.'],
  ['..[.)..]..d.o', '..].(..[..g.o', '.t.o.T.g.', '.s.g.P.d.', '.o.g.d.n.g.'],
];

/** Le popcorn qui reste au bout d'un parcours, en servant tout le monde et en ramassant deux grains sur trois. */
const reserve = (parcours: string): number =>
  [...parcours].reduce<number>(
    (n, l) =>
      l in GRAINS
        ? n + 2 * POPCORN.grain
        : l === 's'
          ? n + POPCORN.sac
          : l === 'g' || l === 'd'
            ? n - POPCORN.cornet
            : n,
    POPCORN.depart,
  );

/**
 * Le parcours d'un niveau après les faits main. La difficulté monte de plus en plus doucement ;
 * tous les cinq niveaux un grand défi, et juste après, on souffle.
 */
function fabriquer(numero: number, hasard: Hasard): Plan {
  const loin = numero - FAITS_MAIN;
  const monte = 1 - Math.exp(-loin / 45);
  const humeur = loin % 5 === 0 ? 0.2 : loin % 5 === 1 ? -0.2 : 0;
  const dur = Math.min(1, Math.max(0, 0.3 + 0.55 * monte + humeur));
  let parcours = 'oo';
  const combien = 9 + Math.round(5 * dur);
  let avant = '';
  for (let i = 0; i < combien; i++) {
    // Le début reste simple, et jamais deux fois le même bout de suite.
    const sorte = i === 0 ? 0 : Math.min(3, Math.floor(hasard.tirer() * (1.6 + 2.6 * dur)));
    const bout = hasard.choisir(BOUTS[sorte]!.filter((b) => b !== avant));
    parcours += bout;
    avant = bout;
    // Il reste toujours de quoi servir les suivants, même en ayant raté un cornet.
    if (reserve(parcours) < 3 * POPCORN.cornet) parcours += '.o';
  }
  return {
    vitesse: [205 + Math.round(45 * dur), 245 + Math.round(60 * dur)],
    virages: 44 + Math.round(26 * dur),
    parcours,
  };
}

/** Le niveau `numero`, toujours le même pour tout le monde. */
export function creerNiveau(numero: number): Niveau {
  const g = graine(numero, 2026);
  const plan = VILLAGE[Math.max(1, numero) - 1] ?? fabriquer(numero, new Hasard(graine(g, 7)));
  const hasard = new Hasard(g);
  const clients: Client[] = [];
  const choses: Chose[] = [];
  let ordre = hasard.melanger(CLIENTS);
  [...plan.parcours].forEach((lettre, i) => {
    const s = ROUTE.avant + i * ROUTE.case;
    if (lettre === 'g' || lettre === 'd') {
      // Jamais deux fois le même de suite, et tout le monde passe.
      if (!ordre.length) {
        const dernier = clients.at(-1)!.qui;
        ordre = hasard.melanger(CLIENTS);
        if (ordre[0] === dernier) ordre.push(ordre.shift()!);
      }
      clients.push({ s, cote: lettre === 'g' ? -1 : 1, qui: ordre.shift()! });
    }
    if (CHOSES[lettre]) choses.push({ s, ...CHOSES[lettre] });
    const dx = GRAINS[lettre];
    if (dx !== undefined)
      for (const k of [-1, 0, 1]) choses.push({ genre: 'grain', s: s + k * 38, dx });
  });
  return {
    numero,
    graine: g,
    longueur: ROUTE.avant + plan.parcours.length * ROUTE.case + ROUTE.apres - CLIENT.rayon,
    vitesse: plan.vitesse,
    virages: plan.virages,
    popcorn: POPCORN.depart,
    clients,
    choses,
    but: Math.ceil(clients.length * PARTS.gagner),
  };
}
