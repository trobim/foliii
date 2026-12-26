import { colonne, construire } from './base';
import { longueur } from './exact';
import { Hasard } from './hasard';
import {
  BLOC,
  CHUTE,
  FEU,
  FORCE_MIN,
  GLACE_TOUS_LES,
  GRAVITE,
  HAUTEUR,
  LARGEUR,
  MONDES,
  OBUS,
  PAS,
  POIS,
  PUISSANCE,
  PV,
  REPARE_TOUS_LES,
} from './reglages';
import { creerRelief, milieuDe } from './relief';
import type { Bloc, Camp, Champignon, Heros, Niveau, Obus, Partie, Visee } from './types';
import { creerObus, voler } from './vol';

export const autre = (c: Camp): Camp => (c === 0 ? 1 : 0);

export function creerPartie(
  niveau: Niveau,
  equipes: [Heros[], Heros[]],
  puissance: [number, number] = [0, 0],
): Partie {
  const hasard = new Hasard(niveau.graine);
  const relief = creerRelief(niveau, hasard);
  let id = 0;
  const suivant = (): number => ++id;
  // En duel, les deux bases ont exactement les mêmes blocs.
  const tirage = (): Hasard => (niveau.duel ? new Hasard(niveau.graine + 7) : hasard);
  const a = construire(0, niveau.bases[0], tirage(), suivant);
  const b = construire(1, niveau.bases[1], tirage(), suivant);
  const cx = milieuDe(niveau);
  const champignons: Champignon[] =
    niveau.monde === 'jungle'
      ? [cx - 78 - hasard.tirer() * 14, cx + 78 + hasard.tirer() * 14].map((x) => ({
          x,
          y: relief.sommet(x - 4, 8, 60) - 24,
          r: 13,
        }))
      : [];
  const p: Partie = {
    niveau,
    relief,
    blocs: [...a.blocs, ...b.blocs],
    canons: [a.canon, b.canon],
    champignons,
    equipes,
    puissance,
    munitions: [{ ...niveau.munitions[0] }, { ...niveau.munitions[1] }],
    obus: [],
    eboulis: [],
    phase: 'vise',
    tour: 0,
    tirs: [0, 0],
    vent: 0,
    gagnant: null,
    depart: [a.blocs.length, b.blocs.length],
    hasard,
    faits: [],
    prochainId: id + 1,
    calme: 0,
  };
  soufflerVent(p);
  return p;
}
function soufflerVent(p: Partie): void {
  p.vent = Math.round((p.hasard.tirer() * 2 - 1) * p.niveau.ventMax);
}

/** Tire, si c'est bien à ce camp et s'il lui reste de ces obus. */
export function tirer(p: Partie, camp: Camp, v: Visee): boolean {
  if (p.phase !== 'vise' || p.tour !== camp || v.force < FORCE_MIN) return false;
  const reste = p.munitions[camp][v.sorte];
  if (v.sorte !== 'boulet') {
    if (!reste) return false;
    p.munitions[camp][v.sorte] = reste - 1;
  }
  const c = p.canons[camp];
  const o = creerObus(p, camp, c, { ...v, force: Math.min(1, v.force) });
  p.tirs[camp]++;
  o.feu = p.equipes[camp].includes('mimou');
  o.glace = p.equipes[camp].includes('poupi') && p.tirs[camp] % GLACE_TOUS_LES === 0;
  c.abri = false;
  p.obus.push(o);
  p.phase = 'vol';
  p.faits.push({ quoi: 'tir', camp, x: o.x, y: o.y, angle: v.angle });
  return true;
}

/** Un toucher pendant le vol : l'obus guidé file vers le doigt. */
export function guider(p: Partie, x: number, y: number): boolean {
  const o = p.obus.find((u) => u.guide && p.phase === 'vol');
  if (!o) return false;
  const l = longueur(x - o.x, y - o.y);
  if (l < 6) return false;
  const v = Math.max(170, longueur(o.vx, o.vy));
  o.vx = ((x - o.x) / l) * v;
  o.vy = ((y - o.y) / l) * v;
  o.guide = false;
  return true;
}

function casser(p: Partie, b: Bloc, force: number): void {
  b.pv -= force;
  if (b.pv > 0) {
    p.faits.push({ quoi: 'fele', bloc: b });
    return;
  }
  p.blocs = p.blocs.filter((x) => x !== b);
  p.faits.push({ quoi: 'casse', bloc: b });
  if (b.matiere === 'cloche' && p.gagnant === null) {
    p.gagnant = autre(b.camp);
    p.faits.push({ quoi: 'cloche', camp: b.camp, x: b.x + BLOC / 2, y: b.y + BLOC / 2 });
  }
}
function bloquer(p: Partie, camp: Camp, gele: boolean): void {
  const c = p.canons[camp];
  if (c.bloque || c.abri || p.gagnant !== null) return;
  c.bloque = 1;
  c.gele = gele;
  p.faits.push({ quoi: gele ? 'gele' : 'bloque', camp, x: c.x, y: c.y });
}

function exploser(p: Partie, o: Obus): void {
  const r =
    OBUS[o.sorte].souffle * (1 + (p.puissance[o.camp] * PUISSANCE) / 11) + (o.feu ? FEU : 0);
  p.faits.push({ quoi: 'boum', x: o.x, y: o.y, r, feu: o.feu, glace: o.glace });
  p.relief.creuser(o.x, o.y, r * MONDES[p.niveau.monde].creuse);
  const loin = (b: Bloc): number =>
    longueur(Math.max(b.x - o.x, 0, o.x - b.x - BLOC), Math.max(b.y - o.y, 0, o.y - b.y - BLOC));
  const touches = p.blocs.map((b) => ({ b, d: loin(b) })).filter(({ d }) => d <= r);
  const pres = Math.min(...touches.map(({ d }) => d));
  for (const { b, d } of touches) {
    // La cloche ne craint rien tant qu'un mur prend le coup pour elle.
    if (b.matiere === 'cloche' && d > pres) continue;
    casser(p, b, 1);
  }
  for (const c of p.canons)
    if (c.camp !== o.camp) {
      const d = longueur(c.x - o.x, c.y - 8 - o.y);
      if (d < r + 5) bloquer(p, c.camp, false);
      else if (o.glace && d < 90) bloquer(p, c.camp, true);
    }
  p.champignons = p.champignons.filter((c) => longueur(c.x - o.x, c.y + 12 - o.y) > r);
}

/** Les blocs et les canons posés sur rien descendent. Vrai tant que quelque chose bouge. */
function tomber(p: Partie, dt: number): boolean {
  let bouge = false;
  const rangs = [...p.blocs].sort((a, b) => b.y - a.y);
  const appui = new Map<string, number>();
  const cle = (camp: Camp, x: number): string => `${camp}:${Math.round(x)}`;
  const descendre = (
    c: { y: number; vy: number; depuis: number | null },
    bas: number,
    sol: number,
  ): number | null => {
    if (bas >= sol - 0.01 && c.depuis === null) return null;
    if (c.depuis === null) c.depuis = c.y;
    c.vy += GRAVITE * 2.6 * dt;
    const pas = Math.min(c.vy * dt, sol - bas);
    c.y += pas;
    bouge = true;
    if (bas + pas < sol - 0.01) return null;
    const chute = c.y - c.depuis;
    c.vy = 0;
    c.depuis = null;
    return chute;
  };
  for (const b of rangs) {
    const k = cle(b.camp, b.x);
    const sol = appui.get(k) ?? p.relief.sommet(b.x, BLOC, b.y + BLOC - 1);
    const chute = descendre(b, b.y + BLOC, sol);
    if (chute !== null && chute > 2) p.faits.push({ quoi: 'chute', bloc: b });
    if (chute !== null && chute > CHUTE && b.matiere !== 'cloche') casser(p, b, 1);
    appui.set(k, b.y);
  }
  for (const c of p.canons) {
    const x = c.x - BLOC / 2;
    const sol = appui.get(cle(c.camp, x)) ?? p.relief.sommet(x, BLOC, c.y - 1);
    const chute = descendre(c, c.y, sol);
    if (chute !== null && chute > CHUTE) bloquer(p, c.camp, false);
  }
  for (const e of [...p.eboulis]) {
    bouge = true;
    e.vy = Math.min(260, e.vy + GRAVITE * MONDES[p.niveau.monde].gravite * 2 * dt);
    const pas = Math.max(1, Math.round(e.vy * dt));
    let fini = false;
    for (let i = 0; i < pas && !fini; i++) {
      const dessous = p.blocs.filter(
        (b) => b.x < e.x + e.l && b.x + BLOC > e.x && b.y < e.y + e.h && b.y + BLOC > e.y,
      );
      const canon = p.canons.find(
        (c) => c.x > e.x - 4 && c.x < e.x + e.l + 4 && c.y > e.y && c.y - 10 < e.y + e.h,
      );
      if (dessous.length || canon) {
        for (const b of dessous)
          if (b.matiere !== 'cloche' || dessous.length === 1) casser(p, b, 2);
        if (canon) bloquer(p, canon.camp, false);
        fini = true;
      } else if (p.relief.touche(e)) {
        p.relief.reposer(e);
        fini = true;
      } else {
        e.y++;
        if (e.y > HAUTEUR) fini = true;
      }
    }
    if (fini) {
      p.eboulis = p.eboulis.filter((x) => x !== e);
      p.faits.push({ quoi: 'eboule-fini', x: e.x + e.l / 2, y: e.y + e.h });
    }
  }
  for (const c of p.champignons) {
    const sol = p.relief.sommet(c.x - 4, 8, c.y + 20) - 24;
    if (sol > c.y + 0.5) c.y = Math.min(sol, c.y + 120 * dt);
  }
  return bouge;
}

/** Chocolat remet un bloc fêlé d'aplomb, ou en repose un. */
function reparer(p: Partie, camp: Camp): void {
  const miens = p.blocs.filter((b) => b.camp === camp);
  const fele = miens.find((b) => b.pv < PV[b.matiere]);
  if (fele) fele.pv++;
  else if (miens.length < p.depart[camp]) {
    const canon = Math.round(p.canons[camp].x - BLOC / 2);
    // La colonne la plus basse, du côté de l'autre base d'abord ; jamais sous le canon.
    const { colonnes } = p.niveau.bases[camp];
    const xs = Array.from({ length: colonnes }, (_, i) => colonne(camp, colonnes - 1 - i)).filter(
      (x) => x !== canon,
    );
    const haut = (x: number): number =>
      Math.min(
        p.relief.sommet(x, BLOC, 60),
        ...miens.filter((b) => Math.round(b.x) === x).map((b) => b.y),
      );
    const x = xs.reduce((m, v) => (haut(v) > haut(m) ? v : m));
    p.blocs.push({
      id: p.prochainId++,
      camp,
      matiere: 'bois',
      x,
      y: haut(x) - BLOC,
      vy: 0,
      depuis: null,
      pv: 1,
    });
    p.faits.push({ quoi: 'repare', camp, x: x + BLOC / 2, y: haut(x) });
    return;
  } else return;
  p.faits.push({ quoi: 'repare', camp, x: fele.x + BLOC / 2, y: fele.y + BLOC / 2 });
}

function passerLaMain(p: Partie): void {
  if (p.gagnant !== null) {
    p.phase = 'fini';
    return;
  }
  p.tour = autre(p.tour);
  const c = p.canons[p.tour];
  if (c.bloque) {
    // Coincé ou gelé : il passe ce tour, et sera prêt au suivant.
    c.bloque = 0;
    c.gele = false;
    c.abri = true;
    p.tour = autre(p.tour);
  }
  const tirs = p.tirs[p.tour];
  if (p.equipes[p.tour].includes('chocolat') && tirs > 0 && tirs % REPARE_TOUS_LES === 0)
    reparer(p, p.tour);
  soufflerVent(p);
  p.phase = 'vise';
  p.faits.push({ quoi: 'tour', camp: p.tour });
}

/** Un soixantième de seconde. */
export function avancer(p: Partie, dt = PAS): void {
  if (p.phase === 'vise' || p.phase === 'fini') return;
  if (p.phase === 'vol') {
    for (const o of [...p.obus]) {
      const c = voler(p, o, dt);
      if (!c) continue;
      const fait = { x: o.x, y: o.y };
      const oter = (): void => void (p.obus = p.obus.filter((x) => x !== o));
      if (c.quoi === 'perce') {
        p.relief.creuser(o.x, o.y, 6.5);
        p.faits.push({ quoi: 'perce', ...fait });
      } else if (c.quoi === 'rebond' || c.quoi === 'champignon')
        p.faits.push({ quoi: 'rebond', ...fait });
      else if (c.quoi === 'ouvre') {
        oter();
        p.faits.push({ quoi: 'ouvre', ...fait });
        for (let i = 0; i < POIS; i++) {
          const k = i - (POIS - 1) / 2;
          p.obus.push({ ...o, sorte: 'pois', vx: o.vx + k * 13, vy: o.vy + Math.abs(k) * 5 });
        }
      } else {
        oter();
        if (c.quoi === 'eau') p.faits.push({ quoi: 'plouf', ...fait });
        else if (c.quoi === 'dehors') p.faits.push({ quoi: 'perdu', ...fait });
        else exploser(p, o);
      }
    }
    // Les murs n'attendent pas la fin du vol pour descendre.
    tomber(p, dt);
    if (p.obus.length === 0) {
      p.eboulis.push(...p.relief.detacher());
      for (const e of p.eboulis) p.faits.push({ quoi: 'eboule', x: e.x + e.l / 2, y: e.y });
      p.phase = 'chute';
      p.calme = 0;
    }
    return;
  }
  p.calme = tomber(p, dt) ? 0 : p.calme + dt;
  if (p.calme > 0.5) passerLaMain(p);
}

/** De une à trois étoiles, selon ce qui tient encore debout. */
export function etoilesDe(p: Partie): number {
  if (p.gagnant !== 0) return 0;
  const reste = p.blocs.filter((b) => b.camp === 0).length / p.depart[0];
  return reste >= 0.75 ? 3 : reste >= 0.45 ? 2 : 1;
}
export const dansLeChamp = (x: number): boolean => x >= 0 && x <= LARGEUR;
