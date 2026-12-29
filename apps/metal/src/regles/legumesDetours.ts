import { approcher, lancer, passer, sauterSur } from './ennemis';
import { ajouterTir } from './avancer';
import { borner } from './monde';
import {
  BOTTE,
  BOULETTE,
  CAVALIER,
  COWBOY,
  FOURCHETTE,
  FOURCHEUR,
  MINEUR,
  SKIEUR,
  SPOREUX,
  TASSE,
} from './reglages';
import type { Ennemi, Monde } from './types';

/** Les légumes de la grange, de la cave, de la cuisine, de la piste de ski et du western. */

const vu = (m: Monde, x: number, marge = 14): boolean =>
  x > m.camera + marge && x < m.camera + m.largeurVue - marge;

interface Lanceur {
  vitesse: number;
  distance: number;
  portee: number;
  pause: number;
  visee: number;
  repos: number;
}
interface Fonceur {
  vitesse: number;
  portee: number;
  elan: number;
  charge: number;
  duree: number;
  repos: number;
}

/** Il s'approche, vise, lance (`tirer`, une seule fois), puis souffle. */
function jeter(m: Monde, e: Ennemi, r: Lanceur, tirer: () => void): void {
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0) tirer();
  if (e.t >= r.visee + r.repos) passer(e, 'marche');
}

/** Il gratte le sol, fonce tout droit, puis reste étourdi : c'est le moment de tirer. */
function charger(m: Monde, e: Ennemi, r: Fonceur): void {
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    if (e.t >= r.duree || (e.t > 10 && !vu(m, e.x, 16))) passer(e, 'attente');
  } else if (e.etat === 'attente') {
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < r.portee && e.t > 26 && vu(m, e.x, 24) && m.fin === 0) passer(e, 'elan');
  }
}

/** Cornichon fermier : sa fourche part en cloche là où était le héros. */
export const avancerFourcheur = (m: Monde, e: Ennemi): void =>
  jeter(m, e, FOURCHEUR, () =>
    lancer(m, 'fourche', e.x + e.dir * 14, e.y - 40, m.joueur.x, 3.6, 0.12),
  );

/** Carotte dans sa botte de foin : elle ne bouge pas, puis jaillit sur le héros. */
export function avancerBotte(m: Monde, e: Ennemi): void {
  const r = BOTTE;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, borner(ecart, -r.saute, r.saute), r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.etat === 'attente') {
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    // Dans une arène, le tas de foin entre en se dandinant.
    if (m.arene && !vu(m, e.x, 40)) e.x += (e.x < m.camera + m.largeurVue / 2 ? 1 : -1) * r.vitesse;
    else if (m.arene && Math.abs(ecart) > r.portee) e.x += e.dir * r.vitesse * 0.6;
    else if (Math.abs(ecart) < r.portee && e.t > 24 && vu(m, e.x, 20) && m.fin === 0)
      passer(e, 'elan');
  }
}

/** Champignon : ses spores flottent lentement vers le héros. Un tir, et elles éclatent. */
export const avancerSporeux = (m: Monde, e: Ennemi): void =>
  jeter(m, e, SPOREUX, () => {
    for (const [i, vy] of [-0.12, 0.16].entries())
      ajouterTir(m, {
        type: 'spore',
        ami: false,
        x: e.x + e.dir * (18 + i * 6),
        y: e.y - 34,
        vx: e.dir * (SPOREUX.v - i * 0.35),
        vy,
        g: 0,
        reste: SPOREUX.duree,
        vie: 1,
      });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'spore', x: e.x, y: e.y - 34 });
  });

export const avancerMineur = (m: Monde, e: Ennemi): void => charger(m, e, MINEUR);
export const avancerSkieur = (m: Monde, e: Ennemi): void => charger(m, e, SKIEUR);
export const avancerCavalier = (m: Monde, e: Ennemi): void => charger(m, e, CAVALIER);

/** Radis piqué sur sa fourchette : il se tord, saute très haut, et reste planté. */
export function avancerFourchette(m: Monde, e: Ennemi): void {
  const r = FOURCHETTE;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, borner(ecart, -r.saute, r.saute), r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.etat === 'attente') {
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * r.vitesse;
    if (Math.abs(ecart) < r.portee && e.t > 34 && vu(m, e.x, 24) && m.fin === 0) passer(e, 'elan');
  }
}

/** Oignon dans sa tasse à roulettes : il éternue une grosse goutte. */
export const avancerTasse = (m: Monde, e: Ennemi): void =>
  jeter(m, e, TASSE, () => lancer(m, 'goutte', e.x + e.dir * 18, e.y - 28, m.joueur.x, 3.4, 0.13));

/** Chou de Bruxelles des neiges : deux boules de neige, puis il se roule dedans et dévale. */
export function avancerBoulette(m: Monde, e: Ennemi): void {
  const r = BOULETTE;
  if (e.etat === 'charge') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    if (e.t >= r.duree || (e.t > 10 && !vu(m, e.x, 16))) passer(e, 'attente');
  } else if (e.etat === 'elan') {
    if (e.t >= r.visee) passer(e, 'charge');
  } else if (e.etat === 'attente') {
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (e.etat === 'lance' && e.tour % 2 === 1) {
      e.tour++;
      return passer(e, 'elan');
    }
    jeter(m, e, r, () => {
      e.tour++;
      for (const d of [-30, 44]) lancer(m, 'boule-neige', e.x, e.y - 38, m.joueur.x + d, 4.2, 0.13);
    });
  }
}

/** Tomate cow-boy : une boîte de conserve sur le héros, une autre là où il va. */
export const avancerCowboy = (m: Monde, e: Ennemi): void =>
  jeter(m, e, COWBOY, () => {
    for (const d of [0, m.joueur.vx * 26])
      lancer(m, 'canette', e.x - e.dir * 8, e.y - 40, m.joueur.x + d, d === 0 ? 3.8 : 5, 0.14);
  });
