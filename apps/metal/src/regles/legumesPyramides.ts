import { ajouterTir } from './avancer';
import { frapperSol } from './boss';
import { approcher, lancer, passer, solSous } from './ennemis';
import { viser } from './legumesNeon';
import { borner } from './monde';
import { GARDIEN, JARRE, MOMIE, OKRA, ROULANT, SCARABEE, SOL, VAUTOUR } from './reglages';
import type { Ennemi, Monde } from './types';

/** Les légumes du désert. */

const vu = (m: Monde, x: number, marge = 14): boolean =>
  x > m.camera + marge && x < m.camera + m.largeurVue - marge;

/** Momie-navet : elle défait ses bandelettes, et le rouleau file au ras du sol. On saute. */
export function avancerMomie(m: Monde, e: Ennemi): void {
  const r = MOMIE;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0) {
    const tir = { x: e.x + e.dir * 22, y: e.y - 22, vx: e.dir * r.rouleau, vy: 0, reste: 320 };
    ajouterTir(m, { type: 'bandelette', ami: false, ...tir, g: ROULANT.gravite, roule: true });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'bandelette', x: tir.x, y: tir.y });
  }
  if (e.t >= r.visee + 22) passer(e, 'marche');
}

/** Scarabée-aubergine : il descend à notre hauteur, tremble, puis file tout droit. */
export function avancerScarabee(m: Monde, e: Ennemi): void {
  const r = SCARABEE;
  const j = m.joueur;
  const ecart = j.x - e.x;
  e.vx = 0;
  if (e.etat === 'elan') {
    // Il se cale dans la première moitié ; ensuite on sait où il va passer.
    if (e.t < r.elan / 2) e.y += borner(Math.min(SOL, j.y) - 6 - e.y, -8, 8);
    if (e.t >= r.elan) passer(e, 'bond');
  } else if (e.etat === 'bond') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    if (e.t >= r.duree || -ecart * e.dir > 120 || !vu(m, e.x + e.dir * 10, 16)) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 13) * 9;
    e.y += borner((altitude - e.y) * 0.1, -2.6, 2.6);
    const [gauche, droite] = [m.camera + 34, m.camera + m.largeurVue - 34];
    // Coincé contre le bord de l'écran, il passe de l'autre côté du héros.
    const place = j.x - e.dir * 90;
    const cote = place < gauche || place > droite ? e.dir : -e.dir;
    const but = borner(j.x + cote * r.distance, gauche, droite);
    e.vx = borner((but - e.x) * 0.06, -r.vitesse, r.vitesse);
    e.x += e.vx;
    const pret = e.t >= r.pause && vu(m, e.x, 24) && Math.abs(ecart) > 70 && Math.abs(ecart) < 320;
    if (pret && m.fin === 0) passer(e, 'elan');
  }
}

/** Oignon en jarre : fermé, rien ne l'abîme. Il sort la tête, lance son caillou, et se referme. */
export function avancerJarre(m: Monde, e: Ennemi): void {
  const r = JARRE;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'lance');
    return;
  }
  e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'lance') {
    if (e.t === r.visee && m.fin === 0)
      lancer(m, 'caillou', e.x + e.dir * 10, e.y - 46, m.joueur.x, r.jet, r.gravite);
    if (e.t >= r.ouverte) passer(e, 'marche');
    return;
  }
  // Dans une arène, elle avance par petits sauts jusqu'à être bien en vue.
  if (m.arene && !vu(m, e.x, 40)) e.x += e.dir * 1.6;
  else if (e.t >= r.pause && vu(m, e.x) && Math.abs(ecart) < r.portee && m.fin === 0)
    passer(e, 'elan');
}

/** Gombo archer : il bande son arc, et sa flèche part presque à plat. */
export function avancerOkra(m: Monde, e: Ennemi): void {
  const r = OKRA;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0)
    viser(m, 'fleche', { x: e.x + e.dir * 22, y: e.y - 34, dir: e.dir }, r.fleche);
  if (e.t >= r.visee + 20) passer(e, 'marche');
}

/** Vautour-chou frisé : il choisit un point, tremble, pique dessus, et y reste planté. */
export function avancerVautour(m: Monde, e: Ennemi): void {
  const r = VAUTOUR;
  const j = m.joueur;
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 18) * 8;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t === 1) {
      e.ancre = j.x;
      // Il vise ce qui nous porte, jamais le vide sous un saut.
      e.coups = solSous(m, j);
      e.dir = j.x > e.x ? 1 : -1;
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
    m.evenements.push({ type: 'impact', x: e.x, y: e.y - 2 });
    passer(e, 'pose');
  } else if (e.etat === 'pose') {
    if (e.t >= r.pose) passer(e, 'marche');
  } else {
    const ecart = j.x - e.x;
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.y += borner((altitude - e.y) * 0.08, -2.4, 2.4);
    const but = borner(
      j.x - e.dir * 80 + ((e.id % 3) - 1) * 30,
      m.camera + 40,
      m.camera + m.largeurVue - 40,
    );
    e.vx = borner((but - e.x) * 0.05, -r.vitesse, r.vitesse);
    e.x += e.vx;
    const pret = e.t >= r.pause && Math.abs(e.y - altitude) < 16 && vu(m, e.x, 24);
    if (m.fin === 0 && pret && Math.abs(ecart) < r.portee) passer(e, 'elan');
  }
}

/** Poivron gardien : il avance derrière son bouclier d'or, et le baisse pour taper le sol. */
export function avancerGardien(m: Monde, e: Ennemi): void {
  const r = GARDIEN;
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'frappe') {
    if (e.t === r.visee && m.fin === 0 && e.y >= SOL) frapperSol(m, e.x + e.dir * 32, e.dir);
    if (e.t >= r.visee + r.repos) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
  // Poussé hors de l’écran, il y revient toujours : sinon la vague ne finirait jamais.
  if (Math.abs(ecart) > 46 || !vu(m, e.x, 24)) e.vx = e.dir * r.vitesse;
  e.x += e.vx;
  if (Math.abs(ecart) < r.portee && e.t > 46 && vu(m, e.x) && m.fin === 0) passer(e, 'frappe');
}
