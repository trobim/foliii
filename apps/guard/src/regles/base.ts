import { Hasard } from './hasard';
import { BOSS, CAROTTE, ENNEMIS, GARDES, GRAIN } from './reglages';
import type { Arrivee, Ennemi, Garde, Intrus, Niveau, Partie } from './types';

/** Ce que toutes les sortes de niveau partagent : arriver, semer, blesser. */

export const CAROTTES: readonly Ennemi[] = ['carotte', 'pot', 'geante', 'carottine'];
/** Les rangs que cet ennemi occupe. */
export const dansRang = (e: Intrus, rang: number): boolean =>
  e.qui === 'boss' ? (BOSS.rangs as readonly number[]).includes(rang) : e.rang === rang;
/** Il bondit, il vole ou il flotte : rien ne le touche. */
export const enLair = (e: Intrus): boolean => e.bond > 0 || e.vole > 0 || e.bulle > 0;
/** Le milieu d'un défenseur. */
export const milieu = (g: Garde): number => g.col + 0.5;

export function tirer(p: Partie): number {
  const h = new Hasard(p.hasard);
  const n = h.tirer();
  p.hasard = h.etat;
  return n;
}
export function semer(p: Partie, x: number, y: number, de: number | null): void {
  const id = p.id++;
  p.grains.push({ id, x, y, reste: GRAIN.dure });
  p.evenements.push({ quoi: 'grain', id, de });
}
export function arriver(
  p: Partie,
  { qui, rang, gauche }: Pick<Arrivee, 'qui' | 'rang' | 'gauche'>,
  x: number,
): Intrus {
  const f = ENNEMIS[qui];
  const e: Intrus = {
    id: p.id++,
    qui,
    rang,
    y: 0,
    x,
    pv: pvMax(p.niveau, qui),
    casque: f.casque ?? 0,
    tenu: 0,
    ebloui: 0,
    vole: 0,
    gele: 0,
    glisse: 0,
    bulle: 0,
    saut: qui === 'renard',
    bond: 0,
    pousse: false,
    attente: BOSS.attente / 2,
    sorti: 0,
    sens: gauche ? 1 : -1,
  };
  p.intrus.push(e);
  return e;
}
/** Le premier boss (niveau 5) est plus fragile ; il revient plus solide tous les dix niveaux. */
export const pvMax = (n: Niveau, qui: Ennemi): number =>
  ENNEMIS[qui].pv +
  (qui !== 'boss'
    ? 0
    : n.numero === 5
      ? -BOSS.premiereFois
      : Math.min(BOSS.retours, Math.floor(n.numero / 10)) * BOSS.parRetour);

export function blesser(p: Partie, e: Intrus, degats: number, doux = false): void {
  // Dans sa bulle, rien ne l'atteint : ni Popcorn déjà en l'air, ni une boule.
  if (e.bulle > 0) return;
  if (e.pv <= 0) return;
  if (e.casque > 0) {
    e.casque -= degats;
    if (e.casque <= 0) p.evenements.push({ quoi: 'casse', intrus: e.id });
  } else e.pv -= degats;
  if (!doux) p.evenements.push({ quoi: 'touche', intrus: e.id });
  if (e.pv > 0) return;
  p.battus++;
  p.evenements.push({ quoi: 'battu', intrus: { ...e } });
  if (e.qui === 'geante')
    for (const d of [-0.5, 0.4])
      arriver(
        p,
        { qui: 'carottine', rang: e.rang, ...(e.sens > 0 && { gauche: true as const }) },
        Math.max(e.sens < 0 ? 0.6 : -0.6, e.x + d),
      );
  if (CAROTTES.includes(e.qui)) {
    const faim = p.gardes
      .filter(
        (g) =>
          g.rang === e.rang &&
          g.qui !== 'mais' &&
          g.pv < GARDES[g.qui].pv &&
          Math.abs(milieu(g) - e.x) <= CAROTTE.distance,
      )
      .sort((a, b) => Math.abs(milieu(a) - e.x) - Math.abs(milieu(b) - e.x))[0];
    if (faim) {
      faim.pv = Math.min(GARDES[faim.qui].pv, faim.pv + CAROTTE.soin);
      p.evenements.push({ quoi: 'miam', garde: faim.id, x: e.x });
    }
  }
}

/** Une botte de foin s'en va (une vie de moins) ; `true` : c'était la dernière. */
export function perdreBotte(p: Partie): { rang: number; fini: boolean } {
  const rang = p.bottes.findIndex((b) => !b.partie);
  if (rang >= 0) p.bottes[rang]!.partie = true;
  const fini = p.bottes.every((b) => b.partie);
  if (fini) {
    p.fin = 'perdu';
    p.rangPerdu = Math.max(0, rang);
  }
  return { rang, fini };
}
