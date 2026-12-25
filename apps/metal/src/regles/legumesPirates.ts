import { ajouterEnnemi, ajouterTir } from './avancer';
import { choisir, entrer, AUTOUR } from './boss';
import { approcher, avancerBandit, passer } from './ennemis';
import { hasard } from './monde';
import { roulerTonneau, tomberMeteore } from './pieges';
import { CANONNIER, CAPITAINE, FLIBUSTIER, GRAVITE, MATELOT, SOL } from './reglages';
import type { Ennemi, Monde } from './types';

/** Piment pirate : il court, lève son sabre, puis fonce droit devant. */
export function avancerFlibustier(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * FLIBUSTIER.vitesse;
    if (Math.abs(ecart) < FLIBUSTIER.portee && e.t > 24) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= FLIBUSTIER.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * FLIBUSTIER.charge;
    if (e.t >= FLIBUSTIER.duree) passer(e, 'attente');
  } else if (e.t >= FLIBUSTIER.repos) passer(e, 'marche');
}

/** Concombre matelot : pendu à sa corde, il lâche prise au-dessus du héros, puis bondit. */
export function avancerMatelot(m: Monde, e: Ennemi): void {
  if (e.etat !== 'balance') return avancerBandit(m, e);
  e.ancre ??= e.x;
  const { corde, altitude, angle, periode, lache, patience } = MATELOT;
  const phase = (2 * Math.PI * e.t) / periode;
  const a = angle * Math.sin(phase);
  const avant = e.x;
  e.x = e.ancre + Math.sin(a) * corde;
  // Il arrive d'en haut, le temps de dérouler sa corde.
  const bas = SOL - altitude - Math.max(0, 40 - e.t) * 6;
  e.y = bas - (1 - Math.cos(a)) * corde;
  e.vx = e.t > 1 ? e.x - avant : 0;
  if (Math.abs(e.vx) > 0.2) e.dir = e.vx > 0 ? 1 : -1;
  if (e.t < 60 || (Math.abs(m.joueur.x - e.x) > lache && e.t < patience)) return;
  passer(e, 'bond');
  e.vy = -GRAVITE * 6;
  e.vx = Math.max(-2, Math.min(2, e.vx));
}

/** Oignon canonnier : son boulet roule jusqu'au héros, à sauter. */
export function avancerCanonnier(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, CANONNIER);
  if (e.t === CANONNIER.visee && m.fin === 0) {
    const [x, y] = [e.x + e.dir * 34, e.y - 24];
    ajouterTir(m, {
      type: 'boulet-fer',
      ami: false,
      x,
      y,
      vx: e.dir * CANONNIER.boulet,
      vy: 0,
      g: 0.28,
      reste: 260,
      roule: true,
    });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'boulet-fer', x, y });
  }
  if (e.t >= CANONNIER.visee + 26) passer(e, 'marche');
}

/**
 * Capitaine Poireau : son crochet file au ras du pont et revient (deux sauts), il fait rouler des
 * tonneaux et ordonne la bordée (des boulets tombent du ciel sur des repères).
 */
export function avancerCapitaine(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 66;
  if (entrer(m, e, place, CAPITAINE.recul)) return;
  if (e.etat === 'attente') {
    const attaques = ['lance', 'canon', 'rugit', 'lance', 'rugit'] as const;
    if (!choisir(e, colere ? CAPITAINE.repos * 0.65 : CAPITAINE.repos, attaques)) return;
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3)
      ajouterEnnemi(m, 'flibustier', m.camera + m.largeurVue * 0.15, -20);
    return;
  }
  const pas = e.t - CAPITAINE.visee;
  if (pas < 0) return;
  if (e.etat === 'lance') {
    if (pas === 0) {
      const [x, y] = [e.x - 50, SOL - CAPITAINE.altitude];
      const vx = -CAPITAINE.crochet * (colere ? 1.15 : 1);
      ajouterTir(m, { type: 'crochet', ami: false, x, y, vx, vy: 0, g: 0, reste: 600 });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'crochet', x, y });
    } else if (!m.tirs.some((t) => t.type === 'crochet')) passer(e, 'attente');
  } else if (e.etat === 'canon') {
    const coups = colere ? 4 : 3;
    if (pas % CAPITAINE.ecartTonneaux === 0) roulerTonneau(m, e.x - 40);
    if (pas >= CAPITAINE.ecartTonneaux * (coups - 1)) passer(e, 'attente');
  } else {
    const coups = colere ? 7 : 5;
    if (pas % CAPITAINE.ecartBoulets === 0) {
      const autour = AUTOUR[(pas / CAPITAINE.ecartBoulets) % 5]! + (hasard(m) - 0.5) * 16;
      tomberMeteore(m, m.joueur.x + autour, 'boulet-fer');
    }
    if (pas >= CAPITAINE.ecartBoulets * (coups - 1)) passer(e, 'attente');
  }
}
