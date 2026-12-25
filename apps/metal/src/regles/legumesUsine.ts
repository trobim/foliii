import { ajouterEnnemi, ajouterTir, blesser } from './avancer';
import { AUTOUR, choisir, entrer, frapperSol } from './boss';
import { approcher, lancer, passer, sauterSur } from './ennemis';
import { hasard } from './monde';
import { BATTEUR, CHEF, ENNEMIS, MIXEUR, PRESSE, SOL, SOLDAT } from './reglages';
import type { Ennemi, Monde } from './types';

/** Tomate chef : une louche de soupe bouillante sur le héros, qui reste à fumer par terre. */
export function avancerChef(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, CHEF);
  if (e.t === CHEF.visee && m.fin === 0)
    lancer(m, 'soupe', e.x + e.dir * 26, e.y - 40, m.joueur.x, CHEF.elan, CHEF.gravite);
  if (e.t >= CHEF.visee + 22) passer(e, 'marche');
}

/** Oignon en conserve : il ferme son couvercle (rien ne passe), puis sa boîte saute sur le héros. */
export function avancerSoldat(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = 0;
    e.x += e.dir * SOLDAT.vitesse;
    if (Math.abs(ecart) < SOLDAT.portee && e.t > 40) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < SOLDAT.ferme) return;
    passer(e, 'bond');
    sauterSur(m, e, ecart, SOLDAT.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.t >= SOLDAT.tournis) passer(e, 'marche');
}

/** Carotte batteur : elle vole au-dessus du héros, tremble, et lâche son fouet. */
export function avancerBatteur(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  // Toujours au-dessus du héros, même perché : le fouet se voit tomber.
  const plafond = Math.max(62, Math.min(SOL - BATTEUR.altitude, m.joueur.y - 96));
  const altitude = plafond + Math.sin(e.id * 2 + m.t / 16) * 8;
  e.y += Math.max(-2.4, Math.min(2.4, (altitude - e.y) * 0.08));
  if (e.etat === 'lance') {
    if (e.t === BATTEUR.visee && m.fin === 0)
      ajouterTir(m, {
        type: 'fouet',
        ami: false,
        x: e.x,
        y: e.y - 6,
        vx: 0,
        vy: 0.5,
        g: BATTEUR.gravite,
        reste: 300,
        cible: e.x,
      });
    if (e.t >= BATTEUR.visee + 24) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Elle reste à l'écran, un peu en avant du héros : on peut toujours lui tirer dessus.
  const but = Math.max(m.camera + 40, Math.min(m.camera + m.largeurVue - 40, m.joueur.x));
  e.vx = Math.max(-BATTEUR.vitesse, Math.min(BATTEUR.vitesse, (but - e.x) * 0.06));
  e.x += e.vx;
  if (m.fin === 0 && e.t >= BATTEUR.pause && Math.abs(ecart) < BATTEUR.portee) passer(e, 'lance');
}

/** Une presse descend du plafond sur `x`, une seule fois, puis remonte. */
function appelerPresse(m: Monde, x: number): void {
  const reste = PRESSE.alerte + PRESSE.chute + PRESSE.pose + PRESSE.monte;
  ajouterTir(m, { type: 'presse', ami: false, x, y: 0, vx: 0, vy: 0, g: 0, reste });
}

/**
 * Le Méga-Mixeur : ses fouets tapent le sol (des ondes à sauter), il éclabousse (repères au sol,
 * et la soupe reste à fumer), appelle les presses de l'usine, et aspire tout vers ses lames.
 * Couvercle ouvert, chaque tir fait plus mal.
 */
export function avancerMixeur(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const r = MIXEUR;
  if (entrer(m, e, m.camera + m.largeurVue - 78, r.recul)) return;
  if (e.etat === 'attente') {
    const attaques = ['frappe', 'lance', 'rugit', 'aspire'] as const;
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, attaques)) return;
    if (e.tour % attaques.length === 0) m.evenements.push({ type: 'rafale' });
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3)
      ajouterEnnemi(m, e.tour % 8 === 0 ? 'soldat' : 'batteur', m.camera + m.largeurVue * 0.2, -20);
    return;
  }
  const pas = e.t - r.visee;
  if (pas < 0) return;
  if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas % r.ecartOndes === 0) frapperSol(m, e.x - 60, -1);
    if (pas >= r.ecartOndes * (coups - 1) + 30) passer(e, 'attente');
  } else if (e.etat === 'lance') {
    const coups = colere ? 7 : 5;
    if (pas % r.ecartSoupe === 0 && pas < r.ecartSoupe * coups) {
      const autour = AUTOUR[(pas / r.ecartSoupe) % 5]! + (hasard(m) - 0.5) * 16;
      const cible = Math.min(e.x - 80, m.joueur.x + autour);
      lancer(m, 'soupe', e.x - 14, SOL - 128, cible, 6, r.gravite);
    }
    if (pas >= r.ecartSoupe * coups + 16) passer(e, 'attente');
  } else if (e.etat === 'rugit') {
    const coups = colere ? 5 : 3;
    if (pas % r.ecartPresses === 0 && pas < r.ecartPresses * coups)
      appelerPresse(m, Math.min(e.x - 100, m.joueur.x));
    // Elles sont remontées avant l'attaque suivante.
    if (pas >= r.ecartPresses * (coups - 1) + PRESSE.alerte + PRESSE.pose) passer(e, 'attente');
  } else {
    if (pas >= r.aspire) return passer(e, 'attente');
    m.vent = Math.min(1, pas / 20) * r.souffle * (colere ? 1.2 : 1);
    if (m.joueur.x > e.x - ENNEMIS.mixeur.boss!.garde - 8) blesser(m, 2, 1);
  }
}
