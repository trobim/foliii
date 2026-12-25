import { abimer, ajouterEnnemi, ajouterTir, frapper } from './avancer';
import { AUTOUR, choisir, entrer, frapperSol } from './boss';
import { approcher, lancer, passer } from './ennemis';
import { borner, hasard } from './monde';
import { tomberMeteore } from './pieges';
import {
  ANKYLO,
  CRACHEUR,
  ENNEMIS,
  MONTURE,
  OEUF,
  PLAFOND,
  PTERO,
  REINE,
  ROCHER,
  SOL,
  STEGO,
  TREX,
  TRICE,
} from './reglages';
import type { Ennemi, Monde } from './types';

const glisser = (de: number, but: number, v: number, part = 0.1): number =>
  de + borner((but - de) * part, -v, v);

/** Un rocher qui roule vers la gauche : on le saute. */
export function roulerRocher(m: Monde, x: number, y: number): void {
  const pose = { x, y, vx: -ROCHER.vitesse, vy: 0, g: ROCHER.gravite, reste: 400 };
  ajouterTir(m, { type: 'rocher', ami: false, ...pose, roule: true });
  m.evenements.push({ type: 'tirEnnemi', quoi: 'rocher', x, y });
}

/**
 * Ptéro-laitue : une fois sur deux il plonge en arc sur le héros, l'autre fois il passe au-dessus
 * et lâche ses coquilles sur des repères. Il tremble toujours avant.
 */
export function avancerPtero(m: Monde, e: Ennemi): void {
  const r = PTERO;
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    e.tour++;
    if (e.tour % 2 === 0) {
      e.vx = (e.dir * r.passage) / r.survol;
      return passer(e, 'lance');
    }
    const v = borner((ecart * 2) / r.plongeon, -4.6, 4.6);
    e.vx = Math.sign(v || e.dir) * Math.max(1.6, Math.abs(v));
    e.ancre = e.y;
    e.coups = Math.max(30, j.y - 14 - e.y);
    return passer(e, 'bond');
  }
  if (e.etat === 'bond') {
    const part = e.t / r.plongeon;
    e.dir = e.vx > 0 ? 1 : -1;
    e.x += e.vx;
    e.y = Math.min(SOL - 6, e.ancre! + 4 * e.coups * part * (1 - part));
    if (part >= 1) passer(e, 'marche');
    return;
  }
  if (e.etat === 'lance') {
    e.x += e.vx;
    const bord = e.x < m.camera + 24 || e.x > m.camera + m.largeurVue - 24;
    if (e.t % r.ecart === 0 && !bord && m.fin === 0)
      lancer(m, 'coquille', e.x, e.y + 4, e.x, 0, r.gravite);
    if (e.t >= r.survol || (bord && e.t > 12)) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 15) * 8;
  const but = borner(j.x - e.dir * r.distance, m.camera + 40, m.camera + m.largeurVue - 40);
  e.vx = borner((but - e.x) * 0.05, -r.vitesse, r.vitesse);
  e.x += e.vx;
  e.y = glisser(e.y, altitude, 2.4);
  if (m.fin > 0 || e.t < r.pause || Math.abs(ecart) > r.portee) return;
  if (Math.abs(e.y - altitude) < 14) passer(e, 'elan');
}

/** Carotte dans son œuf : elle dort, la coquille craque, puis elle crache sa purée sans bouger. */
export function avancerOeuf(m: Monde, e: Ennemi): void {
  const r = OEUF;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'dort' || e.etat === 'marche') {
    if (e.etat === 'dort' && !m.arene && Math.abs(ecart) > r.reveil && e.touche === 0) return;
    passer(e, 'elan');
    m.evenements.push({ type: 'fissure', x: e.x, y: e.y - 20 });
    return;
  }
  e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'elan') {
    if (e.t >= r.eclosion) passer(e, 'attente');
    return;
  }
  if (e.etat === 'attente') {
    const vu = e.x > m.camera + 8 && e.x < m.camera + m.largeurVue - 8;
    if (e.t >= r.pause && vu && Math.abs(ecart) < r.portee) passer(e, 'lance');
    return;
  }
  if (e.t === r.visee && m.fin === 0)
    lancer(m, 'crachat', e.x + e.dir * 8, e.y - 34, m.joueur.x, r.jet, r.gravite);
  if (e.t >= r.visee + 18) passer(e, 'attente');
}

/** Ankylo-patate : il se met en boule et roule d'un bord à l'autre, ou tape de la queue (une onde). */
export function avancerAnkylo(m: Monde, e: Ennemi): void {
  const r = ANKYLO;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * r.vitesse;
    const vu = e.x > m.camera + 20 && e.x < m.camera + m.largeurVue - 20;
    if (!vu || Math.abs(ecart) > r.portee || e.t < 40 || m.fin > 0) return;
    passer(e, e.tour++ % 2 === 0 ? 'elan' : 'frappe');
  } else if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * r.roule;
    if (e.x < m.camera + 18) e.dir = 1;
    else if (e.x > m.camera + m.largeurVue - 18) e.dir = -1;
    if (e.t >= r.duree) passer(e, 'attente');
  } else if (e.etat === 'frappe') {
    if (e.t === r.visee && m.fin === 0 && e.y >= SOL) frapperSol(m, e.x + e.dir * 28, e.dir);
    if (e.t >= r.visee + 26) passer(e, 'marche');
  } else if (e.t >= r.tournis) passer(e, 'marche');
}

/** Radis cracheur : sa collerette s'ouvre, puis il crache une flaque qui pique un moment. */
export function avancerCracheur(m: Monde, e: Ennemi): void {
  const r = CRACHEUR;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0)
    // Un sur le héros, un entre eux deux : reculer suffit.
    for (const ecart of [0, -90 * e.dir])
      lancer(m, 'vinaigre', e.x + e.dir * 18, e.y - 34, m.joueur.x + ecart, r.jet, r.gravite);
  if (e.t >= r.visee + 20) passer(e, 'marche');
}

/** Stégo-asperge : ses pointes retombent en rang autour du héros. Le trou est là où il est ! */
export function avancerStego(m: Monde, e: Ennemi): void {
  const r = STEGO;
  if (e.etat !== 'lance') return approcher(m, e, r);
  if (e.t === r.visee && m.fin === 0)
    for (const ecart of r.pointes)
      lancer(m, 'pointe', e.x, e.y - 42, m.joueur.x + ecart, r.jet, r.gravite);
  if (e.t >= r.visee + 24) passer(e, 'marche');
}

/** Un renfort arrive en courant du bord, comme dans une arène : jamais d'un coup sur le héros. */
function entrerParLaGauche(m: Monde, type: 'raptor' | 'ptero'): void {
  ajouterEnnemi(m, type, m.camera - 24, type === 'ptero' ? SOL - PTERO.altitude : SOL);
}

// --- Les boss -----------------------------------------------------------------------------------

/** Tricéra-Chou : il gratte la terre et charge, tape du pied, et fait dévaler des rochers. */
export function avancerTrice(m: Monde, e: Ennemi): void {
  const r = TRICE;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 88;
  if (e.etat === 'recule') {
    e.x = Math.min(place, e.x + r.retour);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  const pas = e.t - r.visee;
  if (e.etat === 'charge') {
    if (m.fin > 0 || e.t < r.gratte) return;
    e.x -= r.charge;
    // Il reste toujours de la place derrière.
    if (e.x > m.camera + m.largeurVue * 0.47) return;
    m.evenements.push({ type: 'frappe', x: e.x - 50, y: SOL });
    return passer(e, 'recule');
  }
  if (entrer(m, e, place, r.recul)) return;
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, ['frappe', 'charge', 'lance', 'charge']))
      return;
    if (colere && e.tour % 4 === 3 && m.ennemis.length < 3) entrerParLaGauche(m, 'raptor');
    return;
  }
  if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas >= 0 && pas % r.ecartOndes === 0 && pas < r.ecartOndes * coups)
      frapperSol(m, e.x - 66, -1);
    if (pas >= r.ecartOndes * (coups - 1) + 34) passer(e, 'attente');
    return;
  }
  const coups = colere ? 4 : 3;
  if (pas >= 0 && pas % r.ecartRochers === 0) roulerRocher(m, e.x - 50, SOL - 70);
  if (pas >= r.ecartRochers * (coups - 1)) passer(e, 'attente');
}

/**
 * La Reine Ptéro : elle survole tout en lâchant ses coquilles, s'aligne et fonce, ou bat des ailes
 * (le vent pousse le héros, et des pointes arrivent avec).
 */
export function avancerReine(m: Monde, e: Ennemi): void {
  const r = REINE;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 88;
  const pas = e.t - r.visee;
  if (e.etat === 'recule') {
    e.y = glisser(e.y, SOL - r.haut, 5, 0.14);
    if (e.t < r.demiTour) return;
    e.x = Math.min(place, e.x + r.retour);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'lance') {
    if (m.fin > 0) return;
    e.y = glisser(e.y, SOL - r.haut, 5, 0.14);
    if (pas < 0) return;
    e.x -= r.passage;
    const large = e.x > m.camera + 20 && e.x < m.camera + m.largeurVue - 130;
    if (large && pas % r.ecartCoquilles === 0)
      lancer(m, 'coquille', e.x, e.y + 4, e.x, 0, r.gravite);
    if (e.x < m.camera + 70) passer(e, 'recule');
    return;
  }
  if (e.etat === 'charge') {
    if (m.fin > 0) return;
    // Elle se met à la hauteur du héros, puis ne bouge plus : la ligne montre son chemin.
    if (e.t < r.suit) {
      e.ancre = borner(m.joueur.y - 2, PLAFOND + 90, SOL - 4);
      e.y = glisser(e.y, e.ancre, 5, 0.2);
    }
    if (e.t < r.suit + r.signal) return;
    e.x -= r.charge;
    if (e.x < m.camera + 70) passer(e, 'recule');
    return;
  }
  if (e.etat === 'arrive') e.y = SOL - r.repose;
  if (entrer(m, e, place, r.recul)) return;
  e.y = glisser(e.y, SOL - r.repose + Math.sin(m.t / 20) * 6, 4, 0.12);
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, ['lance', 'charge', 'rugit', 'charge']))
      return;
    if (e.tour % 4 === 3) m.evenements.push({ type: 'rafale' });
    if (colere && e.tour % 4 === 1 && m.ennemis.length < 3)
      ajouterEnnemi(m, 'oeuf', m.camera + m.largeurVue * 0.3, -20);
    return;
  }
  // Elle bat des ailes : on marche contre le vent, entre les pointes.
  if (pas < 0) return;
  if (pas >= r.vent) return passer(e, 'attente');
  m.vent = -Math.min(1, pas / 20) * r.souffle;
  if (pas % r.ecartPointes === 0) {
    const n = pas / r.ecartPointes;
    const cible = m.joueur.x + AUTOUR[n % 5]! + (hasard(m) - 0.5) * 16;
    lancer(m, 'pointe', e.x - 40, e.y - 50, Math.min(e.x - 90, cible), 4, r.gravite);
  }
}

/**
 * Le Cornichon-Rex : il tape du pied, crache ses petits cornichons, allonge le cou pour mordre (la
 * gueule ouverte, il a plus mal), et rugit : le ciel lui répond par des étoiles filantes.
 */
export function avancerTrex(m: Monde, e: Ennemi): void {
  const r = TREX;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 84;
  const pas = e.t - r.visee;
  if (e.etat === 'recule') {
    e.x = Math.min(place, e.x + r.retour);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'aspire') {
    // Il ouvre la gueule et avance : on recule, on tire dedans.
    if (m.fin > 0 || e.t < r.gueule) return;
    e.x -= colere ? r.morsure * 1.2 : r.morsure;
    if (e.x > m.camera + m.largeurVue * 0.45) return;
    m.evenements.push({ type: 'frappe', x: e.x - 50, y: SOL });
    return passer(e, 'recule');
  }
  if (entrer(m, e, place, r.recul)) return;
  if (e.etat === 'attente') {
    const attaques = ['frappe', 'lance', 'aspire', 'rugit', 'aspire'] as const;
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, attaques)) return;
    if (e.tour % 5 === 4)
      m.evenements.push({ type: 'hurle', x: e.x - 40, y: SOL - 100, grave: true });
    if (colere && e.tour % 5 === 1 && m.ennemis.length < 2)
      entrerParLaGauche(m, e.tour % 2 ? 'raptor' : 'ptero');
    return;
  }
  if (pas < 0) return;
  if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas % r.ecartOndes === 0 && pas < r.ecartOndes * coups) frapperSol(m, e.x - 62, -1);
    if (pas >= r.ecartOndes * (coups - 1) + 34) passer(e, 'attente');
    return;
  }
  const cible = (n: number): number =>
    Math.min(e.x - 70, m.joueur.x + AUTOUR[n % 5]! + (hasard(m) - 0.5) * 16);
  if (e.etat === 'lance') {
    const coups = colere ? 8 : 6;
    if (pas % r.ecartCornichons === 0)
      lancer(m, 'cornichon', e.x - 46, SOL - 92, cible(pas / r.ecartCornichons), 5.5, r.gravite);
    if (pas >= r.ecartCornichons * (coups - 1)) passer(e, 'attente');
    return;
  }
  const coups = colere ? 8 : 5;
  if (pas % r.ecartEtoiles === 0) tomberMeteore(m, cible(pas / r.ecartEtoiles));
  if (pas >= r.ecartEtoiles * (coups - 1)) passer(e, 'attente');
}

// --- La monture --------------------------------------------------------------------------------

/** Sur le dos du petit dinosaure ? Une fois la plaine passée, il s'arrête et nous laisse finir à pied. */
export function enSelle(m: Monde): boolean {
  const { monture } = m.niveau;
  const { x, descendu } = m.joueur;
  return monture !== undefined && !descendu && x > monture.de && x < monture.a;
}

/** Il galope tout seul, casse les barrages d'un coup de corne et rebondit sur les légumes. */
export function galoper(m: Monde): void {
  const j = m.joueur;
  if (!j.selle) m.evenements.push({ type: 'enSelle', x: j.x, y: j.y });
  j.selle = true;
  for (const o of m.obstacles)
    if (o.x > j.x - 20 && o.x - j.x < MONTURE.corne && j.y > SOL - o.h) abimer(m, o, o.vie);
  if (j.vy <= 0) return;
  for (const e of m.ennemis) {
    const { l, h, boss } = ENNEMIS[e.type];
    if (boss || e.vie <= 0 || Math.abs(e.x - j.x) > l / 2 + 16) continue;
    if (j.y < e.y - h - 6 || j.y > e.y - h * 0.35) continue;
    frapper(m, e, MONTURE.degats);
    j.vy = -MONTURE.rebond;
    j.auSol = false;
    j.sautsFaits = 1;
    j.invincible = Math.max(j.invincible, 14);
    m.evenements.push({ type: 'ressort', x: j.x, y: j.y });
    return;
  }
}
