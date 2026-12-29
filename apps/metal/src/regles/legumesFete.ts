import { approcher, lancer, passer, sauterSur, solSous } from './ennemis';
import { borner } from './monde';
import { ARTIFICIER, AUTOTAMPON, CHOUFLEUR, DIABLOTIN, ECHASSIER, ESPRIT, SOL } from './reglages';
import type { Ennemi, Monde } from './types';

/** Les légumes de la fête foraine. */

const vu = (m: Monde, x: number, marge = 14): boolean =>
  x > m.camera + marge && x < m.camera + m.largeurVue - marge;

/** Tomate en auto tamponneuse : elle fonce, rebondit sur le bord de l'écran, et revient. */
export function avancerAutotampon(m: Monde, e: Ennemi): void {
  const r = AUTOTAMPON;
  const ecart = m.joueur.x - e.x;
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    e.coups = 1;
    passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.vx = e.dir * r.charge;
    e.x += e.vx;
    if (!vu(m, e.x + e.dir * 18, 8)) {
      if (e.coups-- <= 0) return passer(e, 'attente');
      e.dir = e.dir === 1 ? -1 : 1;
      e.t = 0;
      m.evenements.push({ type: 'tampon', x: e.x - e.dir * 20, y: e.y - 14 });
    }
    if (e.t >= r.duree) passer(e, 'attente');
  } else if (e.etat === 'attente') {
    // Le moteur a calé.
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * r.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < r.portee && e.t > 26 && vu(m, e.x, 24) && m.fin === 0) passer(e, 'elan');
  }
}

/** Chou-fleur ballon : il dérive au-dessus du héros, puis lâche son pétard droit dessous. */
export function avancerChoufleur(m: Monde, e: Ennemi): void {
  const r = CHOUFLEUR;
  const ecart = m.joueur.x - e.x;
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 26) * 7;
  e.y += borner((altitude - e.y) * 0.08, -2, 2);
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t === r.elan) lancer(m, 'petard', e.x, e.y + 6, e.x, 0, r.gravite);
    if (e.t >= r.elan + 20) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) {
    e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * (vu(m, e.x, 20) ? r.vitesse : r.vitesse * 2);
    e.x += e.vx;
  }
  if (Math.abs(ecart) < r.portee && e.t >= r.pause && vu(m, e.x, 20) && m.fin === 0)
    passer(e, 'elan');
}

/** Cornichon sur échasses : il se penche en arrière, puis fait une enjambée géante. */
export function avancerEchassier(m: Monde, e: Ennemi): void {
  const r = ECHASSIER;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, borner(ecart, -r.enjambee, r.enjambee), r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.etat === 'attente') {
    // Il cherche son équilibre.
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * r.vitesse;
    if (Math.abs(ecart) < r.portee && e.t > 30 && vu(m, e.x, 24) && m.fin === 0) passer(e, 'elan');
  }
}

/** Oignon dans sa boîte à surprise : le couvercle tremble, il jaillit et lance trois tartes. */
export function avancerDiablotin(m: Monde, e: Ennemi): void {
  const r = DIABLOTIN;
  const ecart = m.joueur.x - e.x;
  if (Math.abs(ecart) > 8 && e.etat !== 'lance') e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'lance');
  } else if (e.etat === 'lance') {
    // Une sur le héros, deux autour : on bouge un peu, jamais entre les deux premières.
    if (e.t === r.jaillit && m.fin === 0)
      for (const d of [0, 74, -74])
        lancer(m, 'tarte', e.x, e.y - 52, m.joueur.x + d, r.jet, r.gravite);
    if (e.t >= r.ouvert) passer(e, 'marche');
  } else {
    // Dans une arène, la boîte entre en sautillant.
    if (m.arene && !vu(m, e.x, 34)) e.x += (e.x < m.camera + m.largeurVue / 2 ? 1 : -1) * r.vitesse;
    else if (Math.abs(ecart) < r.portee && e.t >= r.pause && vu(m, e.x, 10) && m.fin === 0)
      passer(e, 'elan');
  }
}

/** Fantôme d'ail : tant qu'on voit à travers lui, rien ne le touche. Pour nous attraper, il doit se montrer. */
export function avancerEsprit(m: Monde, e: Ennemi): void {
  const r = ESPRIT;
  const j = m.joueur;
  const [dx, dy] = [j.x - e.x, j.y - 8 - e.y];
  e.vx = 0;
  if (e.etat === 'elan') {
    if (e.t < r.elan) {
      if (e.t < r.elan / 2) {
        const d = Math.hypot(dx, dy) || 1;
        [e.ancre, e.vy] = [(dx / d) * r.file, (dy / d) * r.file];
        e.dir = dx > 0 ? 1 : -1;
      }
      return;
    }
    passer(e, 'bond');
  } else if (e.etat === 'bond') {
    e.vx = e.ancre ?? 0;
    e.x += e.vx;
    e.y = borner(e.y + e.vy, 70, SOL - 4);
    if (e.t >= r.duree || !vu(m, e.x, -10)) passer(e, 'attente');
  } else if (e.etat === 'attente') {
    // Tout essoufflé, il oublie de redevenir invisible.
    e.vy = 0;
    if (e.t >= r.repos) passer(e, 'marche');
  } else {
    if (Math.abs(dx) > 8) e.dir = dx > 0 ? 1 : -1;
    const loin = Math.abs(dx) > r.distance;
    e.vx = loin || !vu(m, e.x, 26) ? e.dir * (Math.abs(dx) > 260 ? r.vitesse * 1.8 : r.vitesse) : 0;
    e.x += e.vx;
    const but = Math.min(SOL - 26, j.y - 18) + Math.sin(e.id * 2 + m.t / 18) * 7;
    e.y += borner((but - e.y) * 0.08, -1.8, 1.8);
    if (e.t >= r.pause && Math.abs(dx) < r.portee && vu(m, e.x, 20) && m.fin === 0)
      passer(e, 'elan');
  }
}
/** On voit à travers : rien ne le touche, et il ne touche rien. */
export const translucide = (e: Ennemi): boolean => e.type === 'esprit' && e.etat === 'marche';

/** Piment-fusée : il allume sa mèche, monte au ciel, et retombe là où était le héros. */
export function avancerArtificier(m: Monde, e: Ennemi): void {
  const r = ARTIFICIER;
  if (e.etat === 'elan') {
    if (e.t === 1) m.evenements.push({ type: 'meche', x: e.x, y: e.y - 40 });
    if (e.t >= r.elan) passer(e, 'saute');
  } else if (e.etat === 'saute') {
    e.y -= Math.min(r.monte, 1 + e.t * 0.3);
    if (e.y > -60) return;
    // Tout en haut, il choisit où tomber, et il attend un peu : on a le temps de filer.
    e.ancre = borner(m.joueur.x, m.camera + 24, m.camera + m.largeurVue - 24);
    // Jamais au fond d'un trou : il préfère le bord.
    const but = e.ancre;
    const trou = m.niveau.boue.find((b) => but > b.x - 14 && but < b.x + b.l + 14);
    if (trou) e.ancre = but < trou.x + trou.l / 2 ? trou.x - 16 : trou.x + trou.l + 16;
    e.x = e.ancre;
    passer(e, 'bond');
  } else if (e.etat === 'bond') {
    if (e.t < r.vise) return;
    e.y += r.tombe;
    const sol = solSous(m, { x: e.x, y: Math.min(e.y - r.tombe, SOL) });
    if (e.y < sol) return;
    e.y = sol;
    m.evenements.push({ type: 'explosion', x: e.x, y: e.y - 8, rayon: 30 });
    passer(e, 'pose');
  } else if (e.etat === 'pose') {
    // Tout noir et tout étourdi : c'est le moment.
    delete e.ancre;
    if (e.t >= r.pose) passer(e, 'marche');
  } else if (e.etat === 'lance') passer(e, 'elan');
  else {
    const sol = solSous(m, e);
    if (e.y < sol) e.y = Math.min(sol, e.y + 4);
    else approcher(m, e, r);
  }
}
/** Où il va retomber, et dans combien de pas. */
export const chuteFusee = (e: Ennemi): { x: number; avant: number } | null =>
  e.type === 'artificier' && e.etat === 'bond' && e.ancre !== undefined
    ? { x: e.ancre, avant: Math.max(0, ARTIFICIER.vise - e.t) }
    : null;
