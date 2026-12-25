import { ajouterTir } from './avancer';
import { approcher, lancer, passer, sauterSur } from './ennemis';
import { bruler } from './legumesEspace';
import { borner } from './monde';
import { EMEUTIER, HELICO, LASER, NINJA, ROBODIS, SENSEI, SKATEUR, SOL, VISEUR } from './reglages';
import type { Ennemi, Monde, TypeTir } from './types';

/** Les légumes de la ville néon, et ce qui est à eux seuls. */

const vu = (m: Monde, x: number, marge = 14): boolean =>
  x > m.camera + marge && x < m.camera + m.largeurVue - marge;

/** Un tir qui part tout droit vers le héros, jamais trop en pente. */
export function viser(
  m: Monde,
  type: TypeTir,
  de: { x: number; y: number; dir: 1 | -1 },
  vitesse: number,
): void {
  const loin = Math.max(60, Math.abs(m.joueur.x - de.x));
  const a = borner((m.joueur.y - 26 - de.y) / loin, -0.45, 0.45);
  const v = { vx: de.dir * vitesse * Math.cos(a), vy: vitesse * Math.sin(a) };
  ajouterTir(m, { type, ami: false, x: de.x, y: de.y, ...v, g: 0, reste: 280 });
  m.evenements.push({ type: 'tirEnnemi', quoi: type, x: de.x, y: de.y });
}

/** Robo-radis : ses yeux s'allument, puis son laser file au ras du sol. On saute. */
export function avancerRobodis(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, ROBODIS);
  bruler(m, e);
  if (e.t >= ROBODIS.visee + LASER.duree + 16) passer(e, 'marche');
}

/** Asperge ninja : deux étoiles, puis un grand bond par-dessus le héros. */
export function avancerNinja(m: Monde, e: Ennemi): void {
  const r = NINJA;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') return approcher(m, e, r);
  if (e.etat === 'lance') {
    if (m.fin === 0 && (e.t === r.visee || e.t === r.visee + r.ecart))
      viser(m, 'etoile', { x: e.x + e.dir * 20, y: e.y - 32, dir: e.dir }, r.etoile);
    if (e.t >= r.visee + r.ecart + 16) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    const but = borner(
      m.joueur.x + e.dir * r.derriere,
      m.camera + 30,
      m.camera + m.largeurVue - 30,
    );
    passer(e, 'bond');
    sauterSur(m, e, but - e.x, r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    e.dir = ecart > 0 ? 1 : -1;
    passer(e, 'attente');
  } else if (e.t >= r.repos) passer(e, 'marche');
}

/** Hélico-chou de Bruxelles : il vient au-dessus du héros, tremble, et lâche sa grenade. */
export function avancerHelico(m: Monde, e: Ennemi): void {
  const r = HELICO;
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 16) * 8;
  e.y += borner((altitude - e.y) * 0.08, -2.4, 2.4);
  if (e.etat === 'lance') {
    if (e.t === r.visee && m.fin === 0) lancer(m, 'pousse', e.x, e.y + 2, e.x, 0, r.gravite);
    if (e.t >= r.visee + 18) passer(e, 'marche');
    return;
  }
  const ecart = m.joueur.x - e.x;
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Chacun son tour de vol : deux hélicos ne se collent pas.
  const but = m.joueur.x + ((e.id % 3) - 1) * 26;
  const borne = borner(but, m.camera + 40, m.camera + m.largeurVue - 40);
  e.vx = borner((borne - e.x) * 0.05, -r.vitesse, r.vitesse);
  e.x += e.vx;
  const pret = e.t >= r.pause && Math.abs(e.y - altitude) < 14 && vu(m, e.x, 24);
  if (m.fin === 0 && pret && Math.abs(but - e.x) < r.portee) passer(e, 'lance');
}

/** Agent Poivron : il fonce derrière son bouclier, puis reprend son souffle, à découvert. */
export function avancerEmeutier(m: Monde, e: Ennemi): void {
  const r = EMEUTIER;
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < r.portee && e.t > 34 && vu(m, e.x) && m.fin === 0) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * r.charge;
    if (e.t >= r.duree || !vu(m, e.x + e.dir * 12, 10)) passer(e, 'attente');
  } else if (e.t >= r.repos) passer(e, 'marche');
}

const tir = VISEUR.suit + VISEUR.signal;
/** Où va la balle du poireau tireur : le trait suit le héros, puis se fige. */
export function mire(e: Ennemi): { x: number; y: number; angle: number; fige: boolean } | null {
  if (e.type !== 'viseur' || e.etat !== 'canon' || e.ancre === undefined || e.t > tir) return null;
  const [x, y] = [e.x + e.dir * 28, e.y - VISEUR.canon];
  return { x, y, angle: e.ancre, fige: e.t > VISEUR.suit };
}

export function avancerViseur(m: Monde, e: Ennemi): void {
  const r = VISEUR;
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'canon') {
    e.dir = ecart > 0 ? 1 : -1;
    // Il quitte seulement le bord de l'écran : après, il reste à son poste.
    if (m.arene && !vu(m, e.x, 40)) e.x += e.dir * 1.6;
    else if (e.t >= r.pause && vu(m, e.x) && Math.abs(ecart) < r.portee && m.fin === 0) {
      passer(e, 'canon');
      delete e.ancre;
    }
    return;
  }
  if (e.t <= r.suit) {
    e.dir = ecart > 0 ? 1 : -1;
    e.ancre = Math.atan2(m.joueur.y - 24 - (e.y - r.canon), ecart - e.dir * 28);
  }
  if (e.t === tir && m.fin === 0) {
    const [x, y] = [e.x + e.dir * 28, e.y - r.canon];
    const v = { vx: Math.cos(e.ancre!) * r.vitesse, vy: Math.sin(e.ancre!) * r.vitesse };
    ajouterTir(m, { type: 'balle', ami: false, x, y, ...v, g: 0, reste: 200 });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'balle', x, y });
  }
  if (e.t >= tir + 24) passer(e, 'marche');
}

/** Navet skateur : il prend son élan, traverse tout l'écran, freine, et recommence. */
export function avancerSkateur(m: Monde, e: Ennemi): void {
  const r = SKATEUR;
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    if (e.t > 26 && vu(m, e.x, 22) && m.fin === 0) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    const passe = -ecart * e.dir > 130;
    if (passe || e.t >= r.duree || !vu(m, e.x + e.dir * 10, 20)) passer(e, 'pose');
  } else if (e.t >= r.freine) passer(e, 'marche');
}

/** Le maître ninja dans sa fumée : 0, il est là ; 1, on ne le voit plus. */
export function efface(e: Ennemi): number {
  if (e.type !== 'sensei' || e.etat !== 'disparait') return 0;
  const { efface: f, absent, signal, ecart, lances } = SENSEI;
  const retour = f + absent;
  const fin = retour + signal + ecart * lances;
  if (e.t < f) return e.t / f;
  if (e.t < retour) return 1;
  if (e.t < retour + 14) return 1 - (e.t - retour) / 14;
  return e.t < fin ? 0 : Math.min(1, (e.t - fin) / 14);
}
