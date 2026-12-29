import { ajouterTir } from './avancer';
import { approcher, passer, sauterSur, solSous } from './ennemis';
import { viser } from './legumesNeon';
import { borner } from './monde';
import { APPRENTI, ARBALETRIER, CHAUVE, CHEVALIER, GARGOUILLE, MIMIC, SOL } from './reglages';
import type { Ennemi, Monde } from './types';

/** Les légumes du château. */

const vu = (m: Monde, x: number, marge = 14): boolean =>
  x > m.camera + marge && x < m.camera + m.largeurVue - marge;

/** Carotte en armure : elle baisse sa fourche, tremble, puis charge tout droit. On saute. */
export function avancerChevalier(m: Monde, e: Ennemi): void {
  const r = CHEVALIER;
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    if (e.t >= r.duree || -ecart * e.dir > 90 || !vu(m, e.x + e.dir * 12)) passer(e, 'attente');
  } else if (e.etat === 'attente') {
    // Essoufflée, elle se laisse approcher.
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < r.portee && e.t > 26 && vu(m, e.x, 24) && m.fin === 0) passer(e, 'elan');
  }
}

/** Champignon apprenti sorcier : son étincelle avance lentement, en ligne droite. */
export function avancerApprenti(m: Monde, e: Ennemi): void {
  const r = APPRENTI;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0)
    viser(m, 'sort', { x: e.x + e.dir * 26, y: e.y - 34, dir: e.dir }, r.sort);
  if (e.t >= r.visee + 26) passer(e, 'marche');
}

/** Échalote-souris : elle dort la tête en bas, tremble, puis plonge et remonte de l'autre côté. */
export function avancerChauve(m: Monde, e: Ennemi): void {
  const r = CHAUVE;
  const j = m.joueur;
  const ecart = j.x - e.x;
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 20) * 5;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    e.dir = ecart > 0 ? 1 : -1;
    // Le creux du plongeon tombe là où est le héros maintenant.
    e.vx = (borner(Math.abs(ecart), 40, r.portee) * 2 * e.dir) / r.duree;
    e.ancre = e.vx;
    passer(e, 'bond');
  } else if (e.etat === 'bond') {
    e.vx = e.ancre!;
    const part = e.t / r.duree;
    e.x = borner(e.x + e.vx, m.camera + 20, m.camera + m.largeurVue - 20);
    e.y = SOL - r.altitude + (r.altitude - 12) * 4 * part * (1 - part);
    if (e.t >= r.duree) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.y += borner((altitude - e.y) * 0.1, -2.6, 2.6);
    // Loin du héros, elle se rapproche en battant des ailes ; tout près, elle se pend.
    if (Math.abs(ecart) > r.distance || !vu(m, e.x, 30)) e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    const pret = e.t >= r.pause && vu(m, e.x, 24) && Math.abs(ecart) < r.portee;
    if (pret && m.fin === 0) passer(e, 'elan');
  }
}

/** Asperge arbalétrière : deux carreaux au ras du sol, l'un après l'autre. */
export function avancerArbaletrier(m: Monde, e: Ennemi): void {
  const r = ARBALETRIER;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if ((e.t === r.visee || e.t === r.visee + r.ecart) && m.fin === 0) {
    const pose = { x: e.x + e.dir * 28, y: e.y - 30, vx: e.dir * r.carreau, vy: 0, g: 0 };
    ajouterTir(m, { type: 'carreau', ami: false, ...pose, reste: 260 });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'carreau', x: pose.x, y: pose.y });
  }
  if (e.t >= r.visee + r.ecart + 20) passer(e, 'marche');
}

/** Gargouille-patate : en pierre rien ne l'abîme. Elle se réveille, pique, et se rendort. */
export function avancerGargouille(m: Monde, e: Ennemi): void {
  const r = GARGOUILLE;
  const j = m.joueur;
  const ecart = j.x - e.x;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t < r.elan / 3) {
      e.ancre = j.x;
      e.coups = solSous(m, j);
      e.dir = ecart > 0 ? 1 : -1;
      // Elle décolle un peu : on voit qu'elle n'est plus en pierre.
      e.y -= 2.4;
    }
    if (e.t >= r.elan) passer(e, 'bond');
  } else if (e.etat === 'bond') {
    const [dx, dy] = [e.ancre! - e.x, e.coups - e.y];
    const d = Math.hypot(dx, dy);
    if (d > r.plonge) {
      e.x += (dx / d) * r.plonge;
      e.y += (dy / d) * r.plonge;
      return;
    }
    [e.x, e.y] = [e.ancre!, e.coups];
    m.evenements.push({ type: 'frappe', x: e.x, y: e.y });
    passer(e, 'pose');
  } else if (e.etat === 'pose') {
    // Étourdie, elle est molle comme une patate.
    if (e.t >= r.pose) passer(e, 'marche');
  } else {
    // Dans une arène, elle vole jusqu'à être bien en vue avant de se changer en pierre.
    if (m.arene && !vu(m, e.x, 60)) {
      // Vers le milieu, pas vers le héros : collé au bord avec lui, elle n'attaquerait jamais.
      e.dir = e.x < m.camera + m.largeurVue / 2 ? 1 : -1;
      e.vx = e.dir * r.vitesse;
      e.x += e.vx;
    } else {
      const sol = solSous(m, e);
      if (e.y < sol) e.y = Math.min(sol, e.y + 4);
      const pret = e.t >= r.pause && vu(m, e.x, 24) && Math.abs(ecart) < r.portee;
      if (pret && m.fin === 0) passer(e, 'elan');
    }
  }
}
/** Dure comme la pierre tant qu'elle dort. */
export const enPierre = (e: Ennemi): boolean => e.type === 'gargouille' && e.etat === 'marche';

/** Coffre-radis : un vrai coffre, croit-on. Il s'ouvre, claque des dents, et saute, saute, saute. */
export function avancerMimic(m: Monde, e: Ennemi): void {
  const r = MIMIC;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, borner(ecart, -r.saute, r.saute), r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    e.coups++;
    passer(e, 'attente');
  } else if (e.etat === 'attente') {
    if (e.t < r.repos) return;
    e.dir = ecart > 0 ? 1 : -1;
    passer(e, 'elan');
  } else {
    const dedans = vu(m, e.x, 20);
    // Dans une arène on ne le prend plus pour un coffre : il entre en sautant.
    if (m.arene && !dedans) {
      e.dir = ecart > 0 ? 1 : -1;
      e.x += e.dir * 1.8;
    } else if ((m.arene || Math.abs(ecart) < r.portee || e.touche > 0) && dedans && m.fin === 0) {
      e.dir = ecart > 0 ? 1 : -1;
      passer(e, 'elan');
    }
  }
}
