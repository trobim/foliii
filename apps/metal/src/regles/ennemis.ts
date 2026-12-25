import { ajouterTir, blesser, souffler, toucheHeros } from './avancer';
import { avancerBaron, avancerBrocolosse, avancerTank } from './boss';
import { hasard } from './monde';
import { porte } from './pieges';
import {
  AIL,
  AUBERGINE,
  BARON,
  CHOURAVE,
  ENNEMIS,
  GRAVITE,
  OIGNON,
  PATATE,
  PIMENT,
  POIS,
  RADIS,
  SOL,
  TOMATE,
} from './reglages';
import type { Ennemi, EtatEnnemi, Monde } from './types';

export function passer(e: Ennemi, etat: EtatEnnemi): void {
  e.etat = etat;
  e.t = 0;
}

/** Ce qu'on peut toucher : de la foreuse qui perce, seule la pointe dépasse. */
export const boite = (e: Ennemi): { l: number; h: number } =>
  e.etat === 'perce' ? BARON.foret : ENNEMIS[e.type];
/** Sous terre, rien ne l'atteint. */
export const sousTerre = (e: Ennemi): boolean => e.etat === 'creuse' && e.y > SOL + 60;

/** Le Baron ne blesse pas en remontant ni juste après (il repousse), ni quand sa foreuse rentre déjà. */
const inoffensif = (e: Ennemi): boolean =>
  sousTerre(e) ||
  e.etat === 'remonte' ||
  (e.type === 'baron' && e.etat === 'attente') ||
  (e.etat === 'perce' && e.t > BARON.perce - BARON.rentre);

export function avancerEnnemi(m: Monde, e: Ennemi): void {
  if (e.vie <= 0) return;
  e.t++;
  if (e.touche > 0) e.touche--;
  if (e.type === 'tank') avancerTank(m, e);
  else if (e.type === 'brocolosse') avancerBrocolosse(m, e);
  else if (e.type === 'baron') avancerBaron(m, e);
  else if (e.type === 'piment') avancerPiment(m, e);
  else if (e.type === 'ail') avancerAil(m, e);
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
    else if (e.type === 'aubergine') avancerAubergine(m, e);
    else if (e.type === 'oignon') avancerOignon(m, e);
    else if (e.type === 'radis') avancerRadis(m, e);
    else if (e.type === 'chourave') avancerChourave(m, e);
    else avancerTomate(m, e);
  }
  if (m.fin > 0 || e.vie <= 0 || e.type === 'tomate') return;
  const { boss } = ENNEMIS[e.type];
  const { l, h } = boite(e);
  // Patate, piment et ail ne font mal qu'en attaquant ; les autres, si on leur rentre dedans.
  const plonge = e.type === 'patate' || e.type === 'piment' || e.type === 'ail';
  if ((plonge && e.etat !== 'bond') || inoffensif(e)) return;
  const marge = boss && e.etat !== 'perce' ? 14 : 4;
  if (toucheHeros(m, e.x, e.y - h / 2, l / 2 - marge, h / 2 - marge))
    blesser(m, boss ? 2 : 1, Math.sign(e.x - m.joueur.x) || 1);
}

function solSous(m: Monde, e: Ennemi): number {
  let sol = SOL;
  for (const p of m.plateformes)
    if (porte(p) && e.x > p.x && e.x < p.x + p.l && e.y <= p.y + 0.01) sol = Math.min(sol, p.y);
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

/** Ça tourne au-dessus du héros, ça tremble, ça pique, puis ça remonte. */
function avancerPiment(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  const altitude = SOL - PIMENT.altitude + Math.sin(e.id * 2 + m.t / 17) * 9;
  if (e.etat === 'elan') {
    if (e.t < PIMENT.elan) return;
    const dy = j.y - 14 - e.y;
    const d = Math.max(1, Math.hypot(ecart, dy));
    passer(e, 'bond');
    e.vx = (ecart / d) * PIMENT.pique;
    e.vy = (Math.max(40, dy) / d) * PIMENT.pique;
    return;
  }
  if (e.etat === 'bond') {
    e.x += e.vx;
    e.y += e.vy;
    if (e.y >= SOL - 2 || e.t > 70) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Garde un peu ses distances : on le voit venir, on peut l'avoir en diagonale.
  const but = j.x - e.dir * 90;
  e.vx = Math.max(-PIMENT.vitesse, Math.min(PIMENT.vitesse, (but - e.x) * 0.05));
  e.x += e.vx;
  e.y += Math.max(-2.2, Math.min(2.2, (altitude - e.y) * 0.08));
  if (m.fin > 0 || e.t < PIMENT.pause || Math.abs(ecart) > PIMENT.portee) return;
  if (Math.abs(e.y - altitude) < 12) passer(e, 'elan');
}

/** Lente, cachée derrière son couvercle : elle met du temps à se retourner. */
function avancerAubergine(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    const sens = ecart > 0 ? 1 : -1;
    // `tour` compte le temps passé à nous tourner le dos.
    e.tour = sens === e.dir ? 0 : e.tour + 1;
    if (e.tour > AUBERGINE.demiTour) {
      e.dir = sens;
      e.tour = 0;
    }
    if (e.tour === 0 && Math.abs(ecart) > 30) e.x += e.dir * AUBERGINE.vitesse;
    if (e.tour === 0 && Math.abs(ecart) < AUBERGINE.portee && e.t > 30) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < AUBERGINE.elan) return;
    passer(e, 'frappe');
    const x = e.x + e.dir * 34;
    m.evenements.push({ type: 'frappe', x, y: e.y });
    if (m.fin === 0 && toucheHeros(m, x, e.y - 12, 26, 14)) blesser(m, 1, -e.dir);
  } else if (e.t >= AUBERGINE.repos) passer(e, 'marche');
}

/** Pleure de rage et lance ses bulbes en cloche, par-dessus les obstacles. */
function avancerOignon(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'lance') {
    e.dir = ecart > 0 ? 1 : -1;
    const visible = e.x < m.camera + m.largeurVue - 8 && e.x > m.camera + 8;
    if (e.t >= OIGNON.pause && visible && Math.abs(ecart) < OIGNON.portee) passer(e, 'lance');
    return;
  }
  if (e.t === OIGNON.visee && m.fin === 0)
    lancer(m, 'bulbe', e.x + e.dir * 10, e.y - 44, m.joueur.x, OIGNON.elan, OIGNON.gravite);
  if (e.t >= OIGNON.visee + 20) passer(e, 'attente');
}

/** S'arrête à bonne distance et lance ses pioches par-dessus tout. */
function avancerRadis(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'lance') {
    e.dir = ecart > 0 ? 1 : -1;
    const visible = e.x < m.camera + m.largeurVue - 12 && e.x > m.camera + 12;
    e.vx = Math.abs(ecart) > RADIS.distance || !visible ? e.dir * RADIS.vitesse : 0;
    e.x += e.vx;
    if (e.t >= RADIS.pause && visible && Math.abs(ecart) < RADIS.portee) passer(e, 'lance');
    return;
  }
  e.vx = 0;
  if (e.t === RADIS.visee && m.fin === 0)
    lancer(m, 'pioche', e.x + e.dir * 14, e.y - 34, m.joueur.x, RADIS.elan, RADIS.gravite);
  if (e.t >= RADIS.visee + 20) passer(e, 'marche');
}

function avancerAil(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat === 'dort') {
    if (Math.abs(ecart) < AIL.reveil || e.touche > 0) passer(e, 'elan');
    return;
  }
  if (e.etat === 'elan') {
    if (e.t < AIL.elan) return;
    passer(e, 'bond');
    // Une belle courbe : au plus bas sur le héros, puis aussi haut de l'autre côté.
    const v = (ecart * 2) / AIL.plongeon;
    e.vx = Math.sign(v || e.dir) * Math.max(1.6, Math.min(4.6, Math.abs(v)));
    e.vy = (4 * Math.max(30, j.y - 14 - e.y)) / AIL.plongeon;
    return;
  }
  if (Math.abs(ecart) > 8 && e.etat !== 'bond') e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'bond') {
    e.dir = e.vx > 0 ? 1 : -1;
    e.x += e.vx;
    e.y = Math.min(SOL - 6, e.y + e.vy);
    // La vitesse s'inverse à mi-chemin.
    if (e.t === 1) e.tour = e.vy;
    e.vy -= (2 * e.tour) / AIL.plongeon;
    if (e.t >= AIL.plongeon) passer(e, 'marche');
    return;
  }
  const altitude = SOL - AIL.altitude + Math.sin(e.id * 2 + m.t / 15) * 10;
  // Il reste à l'écran : on doit pouvoir lui tirer dessus et le voir trembler.
  const but = Math.max(m.camera + 40, Math.min(m.camera + m.largeurVue - 40, j.x - e.dir * 100));
  e.vx = Math.max(-AIL.vitesse, Math.min(AIL.vitesse, (but - e.x) * 0.05));
  e.x += e.vx;
  e.y += Math.max(-2.4, Math.min(2.4, (altitude - e.y) * 0.08));
  if (m.fin > 0 || e.t < AIL.pause || Math.abs(ecart) > AIL.portee) return;
  if (Math.abs(e.y - altitude) < 14) passer(e, 'elan');
}

/** Se met en boule, fonce, rebondit au bord de l'écran, puis a le tournis. */
function avancerChourave(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * CHOURAVE.vitesse;
    if (Math.abs(ecart) < CHOURAVE.portee && e.t > 40) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= CHOURAVE.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * CHOURAVE.roule;
    if (e.x < m.camera + 18) e.dir = 1;
    else if (e.x > m.camera + m.largeurVue - 18) e.dir = -1;
    if (e.t >= CHOURAVE.duree) passer(e, 'attente');
  } else if (e.t >= CHOURAVE.tournis) passer(e, 'marche');
}

/** Un tir en cloche qui retombe exactement sur `cible`, marquée au sol. */
export function lancer(
  m: Monde,
  type: 'boulet' | 'bulbe' | 'fleuron' | 'pioche',
  x: number,
  y: number,
  cible: number,
  elan: number,
  g: number,
): void {
  const vy = -elan;
  const duree = (-vy + Math.sqrt(vy * vy + 2 * g * (SOL - 2 - y))) / g;
  ajouterTir(m, {
    type,
    ami: false,
    x,
    y,
    vx: (cible - x) / duree,
    vy,
    g,
    reste: 400,
    cible,
  });
  m.evenements.push({ type: 'tirEnnemi', quoi: type, x, y });
}
