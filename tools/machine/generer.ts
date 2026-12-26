/**
 * Trouve les niveaux sans fin de Popcorn Machine : on tire des plateaux au hasard, et on ne garde
 * que ceux qui ont une seule solution, à l'endroit comme en miroir, et qui se servent de tout.
 *
 *   pnpm exec esbuild tools/machine/generer.ts --bundle --platform=node --format=cjs --outfile=/tmp/generer.js
 *   node /tmp/generer.js chercher <part> <parts> <secondes> >> /tmp/niveaux.txt   (à relancer, une part par cœur)
 *   node /tmp/generer.js ranger /tmp/niveaux.txt > apps/machine/src/regles/infinis.ts
 *   node /tmp/generer.js verifier <part> <parts>
 *
 * Un même numéro donne toujours le même niveau.
 */
import { readFileSync } from 'node:fs';
import {
  lire,
  niveauDe,
  suivre,
  gagne,
  type Etape,
  type Niveau,
  type Outil,
} from '../../apps/machine/src/regles';
import { solutions } from '../../apps/machine/src/regles/chercher';
import { STOCK } from '../../apps/machine/src/regles/infinis';
import { decoder, encoder, retourner } from '../../apps/machine/src/regles/stock';

/** Des tours de dix niveaux, comme les mondes du chemin. */
const TOURS = 48;
const [MI, CI, LO, PR]: Outil[] = ['miroir', 'ciseaux', 'loupe', 'prisme'];
const POIDS: Outil[] = ['poids1', 'poids2', 'poids3'];

interface Recette {
  tiroir: Outil[];
  /** Combien d'objets demande la solution. */
  besoin: number;
  /** Ce qui pend à deux cordes. */
  pendu?: 'o' | 'X';
  poulies?: { poids: number; caisse?: boolean }[];
  /** La marmite est sous la porte ; une caisse tombe à côté de la nacelle. */
  gene?: 'marmite' | 'nacelle';
  /** Ce qui attend sur un glaçon. */
  gele?: string;
  glacons?: number;
  marmite?: boolean;
  /** Grains fixes et trous jumeaux. */
  poses?: string;
  torches?: number;
  /** Nombre d'obstacles pour 48 cases. */
  murs: number;
  exige?: Etape['quoi'][];
}
const LUMIERE: Recette[] = [
  { tiroir: [MI, MI, MI], besoin: 3, poses: 'j', torches: 1, murs: 10 },
  { tiroir: [PR, MI, MI], besoin: 3, poses: 'jrb', torches: 1, murs: 7 },
  { tiroir: [MI, MI, 'rouge', 'bleu'], besoin: 3, poses: 'r', torches: 1, murs: 9 },
  { tiroir: [MI, MI, MI], besoin: 3, poses: 'j11', torches: 1, murs: 11 },
  { tiroir: [PR, MI, MI, MI], besoin: 4, poses: 'jrb', torches: 1, murs: 8 },
  { tiroir: [MI, MI, MI, MI], besoin: 4, poses: 'j', torches: 1, murs: 11 },
];
const GLACE: Recette[] = [
  {
    tiroir: [MI, MI, LO],
    besoin: 3,
    gele: 'o',
    marmite: true,
    torches: 1,
    murs: 11,
    exige: ['fond'],
  },
  {
    tiroir: [MI, MI, MI, LO],
    besoin: 4,
    gele: 'oX',
    marmite: true,
    torches: 1,
    murs: 11,
    exige: ['fond'],
  },
];
const CORDES: Recette[] = [
  { tiroir: [CI, CI, MI, MI], besoin: 4, pendu: 'o', marmite: true, murs: 8, exige: ['balance'] },
  {
    tiroir: [CI, CI, MI, LO],
    besoin: 4,
    pendu: 'o',
    glacons: 1,
    marmite: true,
    torches: 1,
    murs: 8,
    exige: ['balance', 'fond'],
  },
];
const POULIES: Recette[] = [
  {
    tiroir: [MI, MI, ...POIDS],
    besoin: 3,
    poulies: [{ poids: 2 }],
    torches: 1,
    poses: 'j',
    murs: 8,
    exige: ['leve'],
  },
  {
    tiroir: [MI, MI, ...POIDS],
    besoin: 4,
    poulies: [{ poids: 1 }, { poids: 2 }],
    torches: 1,
    poses: 'j',
    murs: 5,
    exige: ['leve'],
  },
  {
    tiroir: [MI, MI, LO],
    besoin: 3,
    poulies: [{ poids: 0, caisse: true }],
    torches: 2,
    poses: 'j',
    murs: 6,
    exige: ['fond', 'leve'],
  },
];
const MELANGES: Recette[] = [
  {
    tiroir: [CI, CI, MI, ...POIDS],
    besoin: 4,
    pendu: 'o',
    marmite: true,
    poulies: [{ poids: 2 }],
    murs: 6,
    exige: ['balance', 'leve'],
  },
  {
    tiroir: [CI, CI, MI, MI],
    besoin: 4,
    pendu: 'X',
    poulies: [{ poids: 2 }],
    gene: 'nacelle',
    torches: 1,
    poses: 'j',
    murs: 5,
    exige: ['balance', 'leve'],
  },
  {
    tiroir: [CI, CI, MI, MI, LO],
    besoin: 5,
    pendu: 'o',
    poulies: [{ poids: 0, caisse: true }],
    gene: 'marmite',
    torches: 1,
    murs: 5,
    exige: ['fond', 'balance', 'leve'],
  },
];
/** Les familles d'un tour : jamais deux fois la même d'affilée. */
const SUITE = [
  LUMIERE,
  CORDES,
  POULIES,
  LUMIERE,
  GLACE,
  POULIES,
  LUMIERE,
  CORDES,
  POULIES,
  MELANGES,
];

function tirage(graine: number): (n: number) => number {
  let g = (graine * 7919 + 13) % 2147483647;
  for (let i = 0; i < 5; i++) g = (g * 48271) % 2147483647;
  return (n) => (g = (g * 48271) % 2147483647) % n;
}
/** Un niveau au hasard ; `null` quand ses pièces ne tiennent pas ensemble. */
function tirer(s: Recette, l: number, h: number, r: (n: number) => number): Niveau | null {
  const g = Array.from({ length: h }, () => Array<string>(l).fill('.'));
  const prises = new Set<string>();
  const cle = (x: number, y: number): string => `${x},${y}`;
  const vide = (x: number, y: number): boolean => g[y]?.[x] === '.' && !prises.has(cle(x, y));
  const cordes: NonNullable<Niveau['cordes']>[number][] = [];
  const poulies: NonNullable<Niveau['poulies']>[number][] = [];

  for (const { poids, caisse } of s.poulies ?? []) {
    const [px, py, cx, cy] = [r(l), 4 + r(h - 4), r(l), 2 + r(h - 5)];
    if (Math.abs(px - cx) < 2) return null;
    const zone: string[] = [];
    for (let y = 0; y <= py; y++) zone.push(cle(px, y));
    for (let y = 0; y <= cy + 2; y++) zone.push(cle(cx, y));
    for (let x = Math.min(px, cx); x <= Math.max(px, cx); x++) zone.push(cle(x, 0));
    if (zone.some((k) => prises.has(k))) return null;
    zone.forEach((k) => prises.add(k));
    if (caisse) {
      g[cy]![cx] = 'X';
      g[cy + 1]![cx] = 'g';
    }
    poulies.push({ porte: [px, py], charge: [cx, cy], poids });
  }
  if (s.pendu) {
    const [x, y] = [r(l), 2 + r(3)];
    if (!vide(x, y)) return null;
    const zone = [cle(x, y)];
    for (const cote of [-1, 1]) {
      const [cx, cy] = [x + cote * (1 + r(3)), r(2)];
      if (y - cy < 1 || !vide(cx, cy)) return null;
      // Toute la place que balaie la corde doit être vide.
      const long = Math.hypot(cx - x, cy - y);
      const de = Math.atan2(y - cy, x - cx);
      for (let i = 0; i <= 24; i++) {
        const a = de + ((Math.PI / 2 - de) * i) / 24;
        for (let k = 0; k <= 1; k += 0.1) {
          const [ax, ay] = [
            Math.round(cx + Math.cos(a) * long * k),
            Math.round(cy + Math.sin(a) * long * k),
          ];
          if ((ax !== x || ay !== y) && !vide(ax, ay)) return null;
          zone.push(cle(ax, ay));
        }
      }
      cordes.push({ clou: [cx, cy], vers: [x, y] });
    }
    g[y]![x] = s.pendu;
    zone.forEach((k) => prises.add(k));
  }
  const [poulie] = poulies;
  if (s.gene === 'nacelle') {
    const pres = cordes.some(
      ({ clou, vers }) =>
        Math.abs(poulie!.charge[0] - clou[0]) === 1 && poulie!.charge[1] >= vers[1] + 2,
    );
    if (!pres) return null;
  }
  if (s.gene === 'marmite') {
    const [x, y] = poulie!.porte;
    if (y > h - 2 || !vide(x, h - 1)) return null;
    g[h - 1]![x] = 'M';
  }
  const poser = (lettre: string, de = 0, a = h): boolean => {
    for (let i = 0; i < 60; i++) {
      const [x, y] = [r(l), de + r(a - de)];
      if (!vide(x, y)) continue;
      g[y]![x] = lettre;
      return true;
    }
    return false;
  };
  for (const lettre of s.gele ?? '') {
    const [x, y] = [r(l), r(h - 3)];
    if (!vide(x, y) || !vide(x, y + 1)) return null;
    g[y]![x] = lettre;
    g[y + 1]![x] = 'g';
  }
  if (s.marmite && !poser('M', h - 1)) return null;
  for (let i = 0; i < (s.glacons ?? 0); i++) if (!poser('g', 4, h - 1)) return null;
  for (const lettre of s.poses ?? '') if (!poser(lettre)) return null;
  for (let i = 0; i < (s.torches ?? 0); i++) {
    let x = r(2) * (l - 1);
    let y = s.gene === 'nacelle' ? poulie!.porte[1] - r(2) : r(h);
    if (s.gene === 'marmite') {
      // Une seule place pour la loupe : la torche éclaire d'à côté, sous le glaçon.
      const [cx, cy] = poulie!.charge;
      if (cx !== 1 && cx !== l - 2) return null;
      x = cx === 1 ? 0 : l - 1;
      y = cy + 4;
    }
    if (!vide(x, y)) return null;
    g[y]![x] = x ? '<' : '>';
  }
  for (let i = 0; i < Math.round((s.murs * l * h) / 48); i++) if (!poser('#')) return null;
  return { carte: g.map((ligne) => ligne.join('')), tiroir: s.tiroir, cordes, poulies };
}

/** Une seule solution, qui se sert de tout ce que la recette a mis sur le plateau. */
function bon(n: Niveau, s: Recette): boolean {
  const p = lire(n);
  if (suivre(p, [], p.depart) || gagne(p, [], p.depart)) return false;
  const [une, ...autres] = solutions(p, 3);
  if (!une || autres.length || une.length !== s.besoin) return false;
  const vus = new Set<string>();
  let etat = p.depart;
  for (let e = suivre(p, une, etat); e; e = suivre(p, une, etat)) {
    vus.add(e.quoi);
    etat = e.etat;
  }
  if ((s.exige ?? []).some((q) => !vus.has(q)) || !etat.levees.every(Boolean)) return false;
  if (n.carte.join('').includes('1'))
    for (const autre of ['.', '#']) {
      const carte = n.carte.map((ligne) => ligne.replace(/1/g, autre));
      if (solutions(lire({ ...n, carte }), 1).length) return false;
    }
  return true;
}
const recetteDe = (rang: number): Recette => {
  const tour = Math.floor(rang / 10);
  const famille = SUITE[rang % 10]!;
  // Les premiers tours piochent dans le début de chaque famille, le plus facile.
  const ouvertes = Math.min(famille.length, Math.ceil(famille.length * (0.5 + tour * 0.1)));
  return famille[(tour * 5 + (rang % 10)) % ouvertes]!;
};
function tailleDe(rang: number, r: (n: number) => number): [number, number] {
  // Les plateaux grandissent, avec de temps en temps un petit pour souffler.
  const force = Math.min(4, 1 + Math.floor(rang / 40));
  return (
    [
      [6, 8],
      [7, 8],
      [7, 9],
      [8, 9],
      [8, 10],
    ] as [number, number][]
  )[r(4) ? force : r(force + 1)]!;
}
function trouver(rang: number, fin: number): string | null {
  const r = tirage(rang + 1);
  const s = recetteDe(rang);
  const [l, h] = tailleDe(rang, r);
  while (Date.now() < fin) {
    const n = tirer(s, l, h, r);
    if (n && bon(n, s) && bon(retourner(n), s)) return encoder(n);
  }
  return null;
}

const [ordre, a, b, c] = process.argv.slice(2);
if (ordre === 'chercher') {
  const [part, parts, fin] = [Number(a), Number(b), Date.now() + Number(c) * 1000];
  const deja = new Set(
    (process.env.DEJA ? readFileSync(process.env.DEJA, 'utf8') : '')
      .split('\n')
      .map((q) => q.split(' ')[0]),
  );
  for (let rang = part; rang < TOURS * 10 && Date.now() < fin; rang += parts) {
    if (deja.has(String(rang))) continue;
    const ligne = trouver(rang, fin);
    if (ligne) console.log(`${rang} ${ligne}`);
    if (process.env.CHRONO) console.error(rang, recetteDe(rang).tiroir.join('+'), fin - Date.now());
  }
} else if (ordre === 'ranger') {
  const niveaux = new Map(
    readFileSync(a!, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((q) => [Number(q.slice(0, q.indexOf(' '))), q.slice(q.indexOf(' ') + 1)]),
  );
  const lignes = Array.from({ length: TOURS * 10 }, (_, i) => niveaux.get(i));
  const manque = lignes.flatMap((q, i) => (q ? [] : [i]));
  if (manque.length) throw new Error(`Il manque ${manque.length} niveaux : ${manque.join()}`);
  console.log(
    `/** Écrit par tools/machine/generer.ts : ne pas modifier à la main. */\nexport const STOCK: readonly string[] = \`\n${lignes.join('\n')}\n\`\n  .trim()\n  .split('\\n');`,
  );
} else {
  let mauvais = 0;
  for (let i = Number(a); i < STOCK.length; i += Number(b))
    for (const n of [decoder(STOCK[i]!), niveauDe(21 + i + STOCK.length)])
      if (!bon(n, recetteDe(i))) mauvais += 1;
  console.log(`${mauvais} mauvais niveaux sur ${STOCK.length}`);
}
