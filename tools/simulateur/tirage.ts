/**
 * Tirages partagés par les simulateurs (naissances, marché) : hasard à graine, type d'un bébé,
 * taille de portée, famille. Référence lisible de la règle de docs/game-design.md (section 6.5) ;
 * la vraie règle vit dans packages/game-core.
 */
import type { SexeId, TypeId } from '../../packages/content/src/index.ts';
import { contenu } from './contenu.ts';

const { RARETES, RECETTES, REPRODUCTION: R, TYPES } = contenu;

export function hasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Cochon {
  id: number;
  /** Identifiants des deux parents (vide pour le duo de départ). */
  parents: number[];
  type: TypeId;
  sexe: SexeId;
  neLe: number;
  pauseJusque: number;
}

export const typeDe = (id: TypeId) => TYPES.find((t) => t.id === id)!;
export const raceHeritage = (id: TypeId): TypeId => typeDe(id).heritage ?? id;
const communs = TYPES.filter(
  (t) => t.rarete === 'commun' && t.source === 'naissance' && t.obtenable,
);
const peuCommuns = TYPES.filter(
  (t) => t.rarete === 'peu-commun' && t.source === 'naissance' && t.obtenable,
);
const ordreRarete = RARETES.map((r) => r.id);

/** Jamais en famille : ni parent × enfant, ni un parent en commun. */
export const enFamille = (a: Cochon, b: Cochon) =>
  a.parents.includes(b.id) ||
  b.parents.includes(a.id) ||
  a.parents.some((p) => b.parents.includes(p));

export function recette(a: TypeId, b: TypeId) {
  const [x, y] = [raceHeritage(a), raceHeritage(b)].sort();
  return RECETTES.find((r) => {
    const [p, q] = [...r.parents].sort();
    return p === x && q === y;
  });
}

export function typeDuBebe(a: TypeId, b: TypeId, mult: number, h: () => number): TypeId {
  // 1. Tirage surprise (rare et plus).
  const surprises = RARETES.filter((r) => r.surprise);
  const total = surprises.reduce((s, r) => s + r.chance * mult, 0);
  const echelle = Math.min(1, R.plafondSurprise / total);
  let u = h() * 100;
  for (const r of [...surprises].reverse()) {
    const c = r.chance * mult * echelle;
    if (u < c) {
      for (let i = ordreRarete.indexOf(r.id); i >= 0; i--) {
        const pool = TYPES.filter(
          (t) => t.rarete === ordreRarete[i] && t.source === 'naissance' && t.obtenable,
        );
        if (pool.length) return pool[Math.floor(h() * pool.length)]!.id;
        if (!R.repliRarete) break;
      }
      break;
    }
    u -= c;
  }
  // 2. Recette.
  const rec = recette(a, b);
  if (rec && h() * 100 < rec.chance) return rec.resultat;
  // 3. Héritage : peu commun au hasard, puis autre commun, puis race d'un parent.
  if (h() * 100 < R.heritage.chancePeuCommun && peuCommuns.length)
    return peuCommuns[Math.floor(h() * peuCommuns.length)]!.id;
  const parents = [raceHeritage(a), raceHeritage(b)];
  if (h() * 100 < R.heritage.chanceAutreCommun) {
    const autres = communs.filter((t) => !parents.includes(t.id));
    if (autres.length) return autres[Math.floor(h() * autres.length)]!.id;
  }
  return parents[h() < 0.5 ? 0 : 1]!;
}

export function taillePortee(bonus: boolean, h: () => number): number {
  let u = h() * 100;
  let n = 1;
  for (const p of R.portee) {
    if (u < p.chance) {
      n = p.bebes;
      break;
    }
    u -= p.chance;
  }
  if (bonus && h() * 100 < R.miniDefiReussi.chanceBebeEnPlus) n += 1;
  return Math.min(n, R.porteeMax);
}
