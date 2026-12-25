import { graine, Hasard } from './hasard';
import { BUCHE, CLIENT, PARTS, POPCORN, ROUTE } from './reglages';
import { CLIENTS, type Chose, type Client, type Niveau } from './types';

/**
 * Un parcours se lit de gauche à droite, une lettre par bout de route :
 * `g` `d` client à gauche, à droite ; `(` `o` `)` trois popcorns à ramasser à gauche, au milieu, à
 * droite ; `=` bûche en travers, il faut sauter ; `^` la même avec du popcorn au-dessus ;
 * `[` `]` bûche qui laisse passer à droite, à gauche ; `f` `F` `q` flaque à gauche, à droite, au
 * milieu ; `p` `P` `n` pigeon à gauche, à droite, au milieu ; `t` `T` pigeon qui traverse vers la
 * droite, vers la gauche ; `s` sac de popcorn ; `.` rien.
 */
interface Plan {
  readonly vitesse: readonly [number, number];
  readonly virages: number;
  readonly parcours: string;
}

/** Le village, réglé à la main : une nouveauté par niveau. */
const VILLAGE: readonly Plan[] = [
  {
    vitesse: [260, 330],
    virages: 34,
    parcours: 'o.g.)d.(g.oo.d.g(.d).g.oo.d.q.g.)d.o.g.d',
  },
  {
    vitesse: [280, 350],
    virages: 44,
    parcours: 'o.^.g.)d.oo.(g.o^.d.g.q.oo.=.d.g.(..)d.q.g.o^.d.g',
  },
  {
    vitesse: [315, 400],
    virages: 54,
    parcours: 'oo.g.d.^.g.d)=.(g.[.)d.oo.n.g.].(.d.g.^.d.oo.[.d.=.g.p.)d.o^.g.d',
  },
  {
    vitesse: [340, 430],
    virages: 62,
    parcours: 'oo.d.g.=.d.g.)[.)d.s.^.g.F.d.].(g.oo.=.d.q.g.oo[.d.^.g.d.s.].g.=.d.f.oo.d.^.g.d',
  },
  {
    vitesse: [365, 460],
    virages: 68,
    parcours:
      'oo.g.t.d.^.g.d.oo.].g.=.d.T.s.g.[.)d.^.g.q.d.oo=.g.t.d.].(g.s.^.d.F.g.=.d.oo.[.d.T.g.^.d.oo.g.=.d.g',
  },
];
export const DERNIER_NIVEAU = VILLAGE.length;

const court = { genre: 'buche', demi: BUCHE.courte } as const;
const CHOSES: Readonly<Record<string, Omit<Chose, 's'>>> = {
  '=': { genre: 'buche', dx: 0, demi: BUCHE.entiere },
  '^': { genre: 'buche', dx: 0, demi: BUCHE.entiere },
  '[': { ...court, dx: BUCHE.courte - ROUTE.demi + 4 },
  ']': { ...court, dx: ROUTE.demi - 4 - BUCHE.courte },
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
const GRAINS: Readonly<Record<string, number>> = { '(': -58, o: 0, ')': 58, '^': 0 };

export function creerNiveau(numero: number): Niveau {
  const plan = VILLAGE[Math.min(DERNIER_NIVEAU, Math.max(1, numero)) - 1]!;
  const g = graine(numero, 2026);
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
