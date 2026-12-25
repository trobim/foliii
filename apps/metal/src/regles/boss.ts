import { ajouterEnnemi, ajouterTir } from './avancer';
import { lancer, passer } from './ennemis';
import { hasard } from './monde';
import { BROCOLOSSE, ENNEMIS, SOL, TANK } from './reglages';
import type { Ennemi, Monde } from './types';

export const trouverBoss = (m: Monde): Ennemi | undefined =>
  m.ennemis.find((e) => ENNEMIS[e.type].boss && e.vie > 0);

/**
 * Le tank-patate : il alterne tir droit (à sauter), mortier (repères au sol à éviter) et charge.
 * Chaque attaque s'annonce, et il se fatigue plus vite que le joueur.
 */
export function avancerTank(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const place = m.camera + m.largeurVue - 78;
  const colere = e.vie < e.vieMax / 2;
  e.dir = -1;
  if (e.etat === 'arrive' || e.etat === 'recule') {
    e.x += e.etat === 'arrive' ? -TANK.recul : TANK.recul;
    if (e.etat === 'arrive' ? e.x <= place : e.x >= place) {
      e.x = place;
      passer(e, 'attente');
    }
    return;
  }
  if (m.fin > 0) return;
  if (e.etat === 'attente') {
    if (e.t < (colere ? TANK.repos * 0.65 : TANK.repos)) return;
    const attaques = ['canon', 'mortier', 'canon', 'charge'] as const;
    passer(e, attaques[e.tour % attaques.length]!);
    e.tour++;
    if (colere && e.tour % 4 === 2 && m.ennemis.length < 4) {
      ajouterEnnemi(m, 'patate', m.camera + m.largeurVue * 0.55, -20);
      ajouterEnnemi(m, 'patate', m.camera + m.largeurVue * 0.25, -60);
    }
    return;
  }
  const pas = e.t - TANK.visee;
  if (e.etat === 'canon') {
    const coups = colere ? 3 : 2;
    if (pas >= 0 && pas % 42 === 0) {
      // La patate sort du canon, retombe devant le tank et roule vers le héros : on la saute.
      const x = e.x - TANK.bouche[0];
      const y = SOL - TANK.bouche[1];
      ajouterTir(m, {
        type: 'boulet',
        ami: false,
        x,
        y,
        vx: -TANK.boulet,
        vy: 1,
        g: 0.3,
        reste: 300,
        roule: true,
      });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'boulet', x, y });
    }
    if (pas >= 42 * (coups - 1)) passer(e, 'attente');
    return;
  }
  if (e.etat === 'mortier') {
    const coups = colere ? 5 : 3;
    if (pas >= 0 && pas % 16 === 0) {
      const n = pas / 16;
      const x = e.x - TANK.boucheMortier[0];
      const y = SOL - TANK.boucheMortier[1];
      // Autour du héros : un sur lui, les autres à côté, il y a toujours un trou où se mettre.
      const cible = j.x + [0, -95, 95, -190, 190][n % 5]! + (hasard(m) - 0.5) * 16;
      lancer(m, 'boulet', x, y, cible, 7.5, TANK.gravite);
    }
    if (pas >= 16 * (coups - 1)) passer(e, 'attente');
    return;
  }
  // Charge : s'arrête avant le bord gauche, il reste toujours de la place derrière.
  if (pas < 0) return;
  e.x -= TANK.charge;
  if (e.x < m.camera + m.largeurVue * 0.46) passer(e, 'recule');
}

/** Autour du héros : un coup sur lui, les autres à côté ; il reste toujours un trou. */
const AUTOUR = [0, -95, 95, -190, 190] as const;

/**
 * Brocolosse : il frappe le sol (une onde à sauter), lance ses fleurons (repères au sol) et rugit
 * (les pots de la verrière tombent en rangée, on court dans l'autre sens).
 */
export function avancerBrocolosse(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  e.dir = -1;
  const place = m.camera + m.largeurVue - 72;
  if (e.etat === 'arrive') {
    e.x -= BROCOLOSSE.recul;
    if (e.x > place) return;
    e.x = place;
    passer(e, 'attente');
    return;
  }
  if (m.fin > 0) return;
  // L'écran a changé de taille : il reste au bord, toujours à portée de tir.
  e.x += Math.max(-6, Math.min(6, place - e.x));
  if (e.etat === 'attente') {
    if (e.t < (colere ? BROCOLOSSE.repos * 0.65 : BROCOLOSSE.repos)) return;
    const attaques = ['frappe', 'lance', 'frappe', 'rugit'] as const;
    passer(e, attaques[e.tour % attaques.length]!);
    e.tour++;
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3) {
      ajouterEnnemi(m, 'piment', m.camera + m.largeurVue * 0.5, -20);
      ajouterEnnemi(m, 'piment', m.camera + m.largeurVue * 0.2, -60);
    }
    return;
  }
  const pas = e.t - BROCOLOSSE.visee;
  if (e.etat === 'frappe') {
    const coups = colere ? 2 : 1;
    if (pas >= 0 && pas % BROCOLOSSE.ecartOndes === 0) {
      const x = e.x - 62;
      ajouterTir(m, {
        type: 'onde',
        ami: false,
        x,
        y: SOL - 3,
        vx: -BROCOLOSSE.onde,
        vy: 0,
        g: 0,
        reste: 400,
      });
      m.evenements.push({ type: 'frappe', x, y: SOL });
    }
    // Il reste penché un moment après le dernier coup : c'est là qu'on tire.
    if (pas >= BROCOLOSSE.ecartOndes * (coups - 1) + 34) passer(e, 'attente');
    return;
  }
  const coups = colere ? 5 : 3;
  if (e.etat === 'lance') {
    if (pas >= 0 && pas % 18 === 0) {
      const cible = m.joueur.x + AUTOUR[(pas / 18) % 5]! + (hasard(m) - 0.5) * 16;
      const [dx, dy] = BROCOLOSSE.main;
      lancer(m, 'fleuron', e.x - dx, SOL - dy, cible, 6.5, BROCOLOSSE.gravite);
    }
    if (pas >= 18 * (coups - 1)) passer(e, 'attente');
    return;
  }
  // Rugit : les pots tombent l'un après l'autre, en partant du héros vers le boss.
  if (pas >= 0 && pas % 14 === 0) {
    const cible = Math.min(e.x - 70, m.joueur.x + (pas / 14) * 62);
    lancer(m, 'fleuron', cible, -30, cible, 0, 0.09);
  }
  if (pas >= 14 * (coups - 1)) passer(e, 'attente');
}
