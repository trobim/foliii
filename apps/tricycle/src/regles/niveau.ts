import { graine, Hasard } from './hasard';
import { CLIENT, PARTS, POPCORN, ROUTE } from './reglages';
import { CLIENTS, type Chose, type Client, type Niveau } from './types';

/**
 * Un parcours se lit de gauche à droite, une lettre par bout de route :
 * `g` `d` client à gauche, à droite ; `f` `F` `q` flaque à gauche, à droite, au milieu ;
 * `p` `P` `n` pigeon à gauche, à droite, au milieu ; `t` `T` pigeon qui traverse vers la droite,
 * vers la gauche ; `s` sac de popcorn ; `.` rien.
 */
interface Plan {
  readonly vitesse: readonly [number, number];
  readonly virages: number;
  /** Popcorn en plus d'un par client. */
  readonly reserve: number;
  readonly parcours: string;
}

/** Le village, réglé à la main : une nouveauté par niveau. */
const VILLAGE: readonly Plan[] = [
  { vitesse: [185, 215], virages: 26, reserve: 3, parcours: 'g...d...d...g..g...d...g...d' },
  { vitesse: [200, 235], virages: 40, reserve: 2, parcours: 'd..g.q.g...d.f.d..g.F.g..d.q.d..g' },
  {
    vitesse: [210, 250],
    virages: 48,
    reserve: 1,
    parcours: 'g..d.n.d..g.p.g..d.s.d.q.g..g.P.d..g.n.d',
  },
  {
    vitesse: [225, 270],
    virages: 60,
    reserve: 4,
    parcours: 'd.g..d.q.d..g.n.g.s.d.F.d..g.f.g.s.d..g.q.d.P.d..g',
  },
  {
    vitesse: [235, 290],
    virages: 66,
    reserve: 4,
    parcours: 'g..d.t.d..g.q.g.s.d..T.g..d.F.d..g.t.g.s.d..n.d.s.g.T.g.f.d..g',
  },
];
export const DERNIER_NIVEAU = VILLAGE.length;

const CHOSES: Readonly<Record<string, Omit<Chose, 's'>>> = {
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
    } else if (CHOSES[lettre]) choses.push({ s, ...CHOSES[lettre] });
  });
  return {
    numero,
    graine: g,
    longueur: ROUTE.avant + plan.parcours.length * ROUTE.case + ROUTE.apres - CLIENT.rayon,
    vitesse: plan.vitesse,
    virages: plan.virages,
    popcorn: Math.min(
      POPCORN.plein,
      clients.length + plan.reserve - (plan.parcours.split('s').length - 1) * (POPCORN.sac - 1),
    ),
    clients,
    choses,
    but: Math.ceil(clients.length * PARTS.gagner),
  };
}
