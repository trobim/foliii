import { ajouterEnnemi, ajouterTir, blesser, souffler, toucheHeros } from './avancer';
import { hasard } from './monde';
import { ENNEMIS, GRAVITE, PATATE, POIS, SOL, TANK, TOMATE } from './reglages';
import type { Ennemi, EtatEnnemi, Monde } from './types';

function passer(e: Ennemi, etat: EtatEnnemi): void {
  e.etat = etat;
  e.t = 0;
}

export function avancerEnnemi(m: Monde, e: Ennemi): void {
  if (e.vie <= 0) return;
  e.t++;
  if (e.touche > 0) e.touche--;
  if (e.type === 'tank') avancerTank(m, e);
  else {
    // Tombé du ciel ou d'une plateforme : il touche terre avant d'agir.
    const sol = solSous(m, e);
    if (e.y < sol) {
      e.vy = Math.min(6, e.vy + GRAVITE);
      e.y = Math.min(sol, e.y + e.vy);
      e.x += e.vx;
      if (e.y >= sol) {
        e.vy = 0;
        m.evenements.push({ type: 'atterrit', x: e.x, y: e.y });
      }
    } else if (e.type === 'patate') avancerPatate(m, e);
    else if (e.type === 'pois') avancerPois(m, e);
    else avancerTomate(m, e);
  }
  if (m.fin > 0 || e.vie <= 0 || e.type === 'tomate') return;
  const { l, h } = ENNEMIS[e.type];
  // Une patate ne fait mal qu'en mordant ; un pois, seulement si on lui rentre dedans.
  if (e.type === 'patate' && e.etat !== 'bond') return;
  const marge = e.type === 'tank' ? 14 : 4;
  if (toucheHeros(m, e.x, e.y - h / 2, l / 2 - marge, h / 2 - marge))
    blesser(m, e.type === 'tank' ? 2 : 1, Math.sign(e.x - m.joueur.x) || 1);
}

function solSous(m: Monde, e: Ennemi): number {
  let sol = SOL;
  for (const p of m.niveau.plateformes)
    if (e.x > p.x && e.x < p.x + p.l && e.y <= p.y + 0.01) sol = Math.min(sol, p.y);
  return sol;
}

function avancerPatate(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * PATATE.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < PATATE.portee && e.t > 20) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= PATATE.elan) {
      passer(e, 'bond');
      e.vx = e.dir * PATATE.bond;
    }
  } else if (e.etat === 'bond') {
    e.x += e.vx;
    e.vx *= 0.94;
    if (e.t >= 26) passer(e, 'attente');
  } else if (e.t >= PATATE.repos) passer(e, 'marche');
}

function avancerPois(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  e.dir = ecart > 0 ? 1 : -1;
  const visible = e.x < m.camera + m.largeurVue - 8 && e.x > m.camera + 8;
  if (e.etat === 'attente') {
    if (e.t >= POIS.pause && visible && Math.abs(ecart) < POIS.portee) passer(e, 'canon');
    return;
  }
  const pas = e.t - POIS.visee;
  if (pas >= 0 && pas % POIS.ecart === 0 && m.fin === 0) {
    const x = e.x + e.dir * 26;
    const y = e.y - 34;
    // Vise un peu vers le héros, sans jamais tirer trop en pente.
    const pente = Math.max(-0.45, Math.min(0.45, (j.y - 26 - y) / Math.max(60, Math.abs(ecart))));
    const a = pente + (hasard(m) - 0.5) * 0.08;
    ajouterTir(m, {
      type: 'pois',
      ami: false,
      x,
      y,
      vx: e.dir * POIS.vitesse * Math.cos(a),
      vy: POIS.vitesse * Math.sin(a),
      g: 0,
      reste: 260,
    });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'pois', x, y });
  }
  if (pas >= (POIS.rafale - 1) * POIS.ecart) passer(e, 'attente');
}

function avancerTomate(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat !== 'gonfle') {
    if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * TOMATE.vitesse;
    if (Math.abs(ecart) < TOMATE.portee && Math.abs(j.y - e.y) < 90) {
      passer(e, 'gonfle');
      m.evenements.push({ type: 'meche', x: e.x, y: e.y });
    }
    return;
  }
  if (e.t < TOMATE.meche) return;
  m.evenements.push({ type: 'explosion', x: e.x, y: e.y - 16, rayon: TOMATE.rayon });
  if (m.fin === 0 && toucheHeros(m, e.x, e.y - 16, TOMATE.rayon - 12, TOMATE.rayon - 12))
    blesser(m, 2, Math.sign(e.x - j.x) || 1);
  souffler(m, e.x, e.y - 16, TOMATE.rayon, TOMATE.degatsLegumes, e);
  // Elle éclate toute seule : ni points, ni rage.
  e.vie = 0;
}

/**
 * Le tank-patate : il alterne tir droit (à sauter), mortier (repères au sol à éviter) et charge.
 * Chaque attaque s'annonce, et il se fatigue plus vite que le joueur.
 */
function avancerTank(m: Monde, e: Ennemi): void {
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
      const vy = -7.5;
      const duree = (-vy + Math.sqrt(vy * vy + 2 * TANK.gravite * (SOL - 2 - y))) / TANK.gravite;
      ajouterTir(m, {
        type: 'boulet',
        ami: false,
        x,
        y,
        vx: (cible - x) / duree,
        vy,
        g: TANK.gravite,
        reste: 400,
        cible,
      });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'boulet', x, y });
    }
    if (pas >= 16 * (coups - 1)) passer(e, 'attente');
    return;
  }
  // Charge : s'arrête avant le bord gauche, il reste toujours de la place derrière.
  if (pas < 0) return;
  e.x -= TANK.charge;
  if (e.x < m.camera + m.largeurVue * 0.46) passer(e, 'recule');
}
