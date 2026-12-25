import { ajouterEnnemi, ajouterTir } from './avancer';
import { AUTOUR, choisir, entrer, frapperSol } from './boss';
import { lancer, passer } from './ennemis';
import { hasard } from './monde';
import { FANTOME, FLAMMECHE, FOLLET, SOL, ZOMBIE } from './reglages';
import type { Ennemi, Monde } from './types';

/** Citrouille zombie : elle sort de terre près du héros, puis marche droit sur lui. */
export function avancerZombie(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'enterre') {
    if (Math.abs(ecart) > ZOMBIE.reveil && e.t < ZOMBIE.patience) return;
    m.evenements.push({ type: 'frappe', x: e.x, y: SOL - 2 });
    return passer(e, 'sort');
  }
  if (e.etat === 'sort') {
    if (e.t >= ZOMBIE.sort) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Un pas traînant : elle avance par à-coups.
  e.x += e.dir * ZOMBIE.vitesse * (e.t % 36 < 24 ? 1.3 : 0.4);
}

function flammeche(m: Monde, x: number, y: number, dir: number): void {
  const { vitesse, duree, vie } = FLAMMECHE;
  const vx = dir * vitesse;
  ajouterTir(m, { type: 'flammeche', ami: false, x, y, vx, vy: 0, g: 0, reste: duree, vie });
  m.evenements.push({ type: 'tirEnnemi', quoi: 'flammeche', x, y });
}

/** Navet follet : il crache une flammèche, s'éteint, et se rallume de l'autre côté du héros. */
export function avancerFollet(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  e.y += Math.max(-3, Math.min(3, SOL - FOLLET.hauteur + Math.sin(e.id + m.t / 19) * 9 - e.y));
  if (e.etat === 'disparait') {
    if (e.t !== FOLLET.eteint) {
      if (e.t > FOLLET.eteint + 14) passer(e, 'marche');
      return;
    }
    // De l'autre côté, sauf si l'écran s'arrête là.
    const autre = j.x + Math.sign(ecart || 1) * FOLLET.distance;
    const [gauche, droite] = [m.camera + 36, m.camera + m.largeurVue - 36];
    e.x = autre > gauche && autre < droite ? autre : j.x - Math.sign(ecart || 1) * FOLLET.distance;
    e.x = Math.max(gauche, Math.min(droite, e.x));
    return;
  }
  e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'lance') {
    if (e.t === FOLLET.visee && m.fin === 0) flammeche(m, e.x + e.dir * 22, e.y - 18, e.dir);
    if (e.t >= FOLLET.visee + 22) passer(e, 'disparait');
    return;
  }
  const visible = e.x < m.camera + m.largeurVue - 24 && e.x > m.camera + 24;
  if (Math.abs(ecart) > FOLLET.distance || !visible) e.x += e.dir * 1.4;
  if (visible && e.t >= FOLLET.pause && Math.abs(ecart) < 420) passer(e, 'lance');
}

/**
 * Le Fantôme d'Ail : il lance ses gousses (repères au sol), hurle en haut (on ne saute pas) puis en
 * bas (on saute), et s'efface pour retomber en boule sur le héros (deux ondes à sauter).
 */
export function avancerFantome(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 78;
  const f = FANTOME;
  if (e.etat === 'saute') {
    // Il s'efface sur place, puis suit le héros, invisible, tout en haut.
    if (e.t < f.efface) return;
    e.y = f.haut;
    const temps = e.t - f.efface;
    const pas = m.joueur.x - e.x;
    if (temps < f.suit) e.x += Math.max(-f.suivi, Math.min(f.suivi, pas));
    if (temps === f.suit) m.evenements.push({ type: 'meche', x: e.x, y: SOL });
    if (temps >= f.suit + f.signal) passer(e, 'tombe');
    return;
  }
  if (e.etat === 'tombe') {
    e.y = Math.min(SOL, e.y + f.chute);
    if (e.y < SOL) return;
    frapperSol(m, e.x - 54, -1);
    frapperSol(m, e.x + 54, 1);
    e.coups--;
    return passer(e, 'pose');
  }
  if (e.etat === 'pose') {
    if (e.t >= f.pose) passer(e, e.coups > 0 ? 'saute' : 'remonte');
    return;
  }
  if (e.etat === 'remonte') {
    if (e.t === f.revient / 2) e.x = place;
    if (e.t >= f.revient) passer(e, 'attente');
    return;
  }
  if (entrer(m, e, place, f.recul)) return;
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? f.repos * 0.65 : f.repos, ['lance', 'rugit', 'saute', 'rugit']))
      return;
    e.coups = colere ? 2 : 1;
    if (colere && e.tour % 2 === 0) flammeche(m, e.x - 60, SOL - 60, -1);
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3)
      ajouterEnnemi(m, 'zombie', m.camera + m.largeurVue * 0.15);
    return;
  }
  const pas = e.t - f.visee;
  if (e.etat === 'lance') {
    const coups = colere ? 7 : 5;
    if (pas >= 0 && pas % f.ecartGousses === 0) {
      const cible = m.joueur.x + AUTOUR[(pas / f.ecartGousses) % 5]! + (hasard(m) - 0.5) * 16;
      lancer(m, 'gousse', e.x - 40, SOL - 110, cible, 6, f.gravite);
    }
    if (pas >= f.ecartGousses * (coups - 1)) passer(e, 'attente');
    return;
  }
  const coups = colere ? 4 : 3;
  if (pas >= 0 && pas % f.ecartCris === 0) {
    if ((pas / f.ecartCris) % 2) frapperSol(m, e.x - 60, -1);
    else {
      const y = SOL - f.altitudeCri;
      ajouterTir(m, {
        type: 'cri',
        ami: false,
        x: e.x - 50,
        y,
        vx: -f.cri,
        vy: 0,
        g: 0,
        reste: 400,
      });
      m.evenements.push({ type: 'hurle', x: e.x - 50, y });
    }
  }
  if (pas >= f.ecartCris * (coups - 1) + 24) passer(e, 'attente');
}
