import { ajouterEnnemi, ajouterTir } from './avancer';
import { AUTOUR, choisir, entrer } from './boss';
import { approcher, avancerBandit, lancer, passer } from './ennemis';
import { ARTICHAUT, HARICOT, MECANO, PARA, SOL } from './reglages';
import type { Ennemi, Monde } from './types';

/** Brocoli parachutiste : il descend en se balançant, puis court et bondit. */
export function avancerPara(m: Monde, e: Ennemi): void {
  if (e.etat !== 'parachute') return avancerBandit(m, e);
  e.dir = m.joueur.x > e.x ? 1 : -1;
  e.y += PARA.descente;
  e.x += Math.sin(e.t / 22 + e.id) * PARA.balance;
  const { vol, boue } = m.niveau;
  // Sous l'avion, il n'y a que des nuages : il s'y enfonce et on l'oublie.
  if (vol && e.x > vol.de && e.x < vol.a) {
    if (e.y > SOL + 70) e.vie = 0;
    return;
  }
  if (boue.some((b) => e.x > b.x - 12 && e.x < b.x + b.l + 12)) e.x += e.dir * 0.8;
  if (e.y < SOL) return;
  e.y = SOL;
  m.evenements.push({ type: 'atterrit', x: e.x, y: e.y });
  passer(e, 'marche');
}

/** Haricot-fusée : il vise au bord de l'écran, tremble, puis traverse tout d'un trait. */
export function avancerHaricot(m: Monde, e: Ennemi): void {
  const [gauche, droite] = [m.camera + 40, m.camera + m.largeurVue - 40];
  const cote = e.dir < 0 ? droite : gauche;
  if (e.etat === 'charge') {
    e.x += e.dir * HARICOT.charge;
    if (e.dir > 0 ? e.x < droite : e.x > gauche) return;
    return passer(e, 'pose');
  }
  if (e.etat === 'pose') {
    if (e.t < HARICOT.freine) return;
    e.dir = e.dir > 0 ? -1 : 1;
    return passer(e, 'marche');
  }
  // Il reste collé au bord, même quand l'écran avance.
  e.x += Math.max(-HARICOT.vitesse, Math.min(HARICOT.vitesse, cote - e.x));
  if (e.etat === 'elan') {
    if (e.t >= HARICOT.elan) passer(e, 'charge');
    return;
  }
  e.dir = m.joueur.x > e.x ? 1 : -1;
  const but = Math.max(86, Math.min(SOL - 4, m.joueur.y - 4));
  e.y += Math.max(-3, Math.min(3, but - e.y));
  if (m.fin === 0 && e.t > HARICOT.pause && Math.abs(cote - e.x) < 4) passer(e, 'elan');
}

/** Chou-fleur mécano : sa clé part à plat, et revient : on la saute deux fois. */
export function avancerMecano(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, MECANO);
  if (e.t === MECANO.visee && m.fin === 0) {
    const [x, y] = [e.x + e.dir * 22, e.y - 24];
    ajouterTir(m, {
      type: 'cle',
      ami: false,
      x,
      y,
      vx: e.dir * MECANO.cle,
      vy: 0,
      g: 0,
      reste: Math.round((2 * MECANO.cle) / MECANO.rappel),
      rappel: -e.dir * MECANO.rappel,
    });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'cle', x, y });
  }
  if (e.t >= MECANO.visee + 100) passer(e, 'marche');
}

/** Une bombe-artichaut qui tombe droit sur son repère. */
function larguer(m: Monde, e: Ennemi): void {
  if (e.x < m.camera + 20 || e.x > m.camera + m.largeurVue - 130) return;
  lancer(m, 'bombe', e.x, e.y - 14, e.x, -0.5, ARTICHAUT.gravite);
}

/**
 * Le Baron Artichaut, dans sa machine volante : il passe en lâchant ses bombes (repères au sol),
 * pique sur le héros et reste planté dans le pont, ouvre sa trappe à parachutistes, et bat des ailes : le vent pousse
 * alors qu'il faut sauter ses bombes qui roulent.
 */
export function avancerArtichaut(m: Monde, e: Ennemi): void {
  const r = ARTICHAUT;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 84;
  const planer = (but: number, v = 4): void => {
    e.y += Math.max(-v, Math.min(v, (but - e.y) * 0.12));
  };
  const pas = e.t - r.visee;
  if (e.etat === 'recule') {
    // Il revient par le haut ; furieux, il lâche encore quelques bombes.
    planer(SOL - r.haut);
    e.x = Math.min(place, e.x + r.retour);
    if (colere && e.coups > 0 && e.t % r.ecartBombes === 0) larguer(m, e);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'lance') {
    if (m.fin > 0) return;
    planer(SOL - r.haut);
    if (pas < 0) return;
    e.x -= r.passage;
    if (pas % r.ecartBombes === 0) larguer(m, e);
    if (e.x > m.camera + 60) return;
    e.coups = 1;
    return passer(e, 'recule');
  }
  if (e.etat === 'charge') {
    if (m.fin > 0) return;
    // Il se place au-dessus du héros, s'arrête (c'est le signal), puis pique.
    planer(SOL - r.haut);
    if (e.t <= r.suit) e.ancre = Math.min(place - 60, Math.max(m.camera + 40, m.joueur.x));
    e.x += Math.max(-r.suivi, Math.min(r.suivi, e.ancre! + r.biais - e.x));
    if (e.t < r.suit + r.signal) return;
    passer(e, 'tombe');
    e.coups = 1;
    e.vx = (e.ancre! - e.x) / r.chute;
    e.vy = (SOL - 6 - e.y) / r.chute;
    return;
  }
  if (e.etat === 'tombe') {
    e.x += e.vx;
    e.y += e.vy;
    if (e.t < r.chute) return;
    m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
    return passer(e, 'pose');
  }
  if (e.etat === 'pose') {
    // Le nez planté dans le pont : c'est là qu'on tire.
    if (e.t < r.plante) return;
    e.coups = 0;
    return passer(e, 'recule');
  }
  if (e.etat === 'arrive') e.y = SOL - r.repose;
  if (entrer(m, e, place, r.recul)) return;
  planer(SOL - r.repose + Math.sin(m.t / 24) * 8);
  if (e.etat === 'attente') {
    const attaques = ['lance', 'charge', 'rugit', 'charge', 'aspire'] as const;
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, attaques)) return;
    if (e.tour % attaques.length === 0) m.evenements.push({ type: 'rafale' });
    return;
  }
  if (pas < 0) return;
  if (e.etat === 'rugit') {
    if (pas === 0 && m.ennemis.length < 3) {
      ajouterEnnemi(m, 'para', m.camera + m.largeurVue * 0.5, -20);
      if (colere) ajouterEnnemi(m, 'para', m.camera + m.largeurVue * 0.2, -50);
    }
    const coups = colere ? 6 : 4;
    if (pas % 18 === 0)
      lancer(
        m,
        'bombe',
        e.x - 20,
        e.y - 20,
        Math.min(e.x - 80, m.joueur.x + AUTOUR[(pas / 18) % 5]!),
        5,
        r.gravite,
      );
    if (pas >= 18 * (coups - 1)) passer(e, 'attente');
    return;
  }
  // Il bat des ailes.
  const coups = colere ? 3 : 2;
  const duree = r.ecartRoule * coups + 30;
  m.vent = -Math.min(1, pas / 20, (duree - pas) / 20) * r.souffle;
  if (pas % r.ecartRoule === 0 && pas < r.ecartRoule * coups) {
    const [x, y] = [e.x - 50, SOL - 40];
    const vol = { vx: -r.roule, vy: 0, g: 0.28, reste: 300, roule: true };
    ajouterTir(m, { type: 'bombe', ami: false, x, y, ...vol });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'bombe', x, y });
  }
  if (pas >= duree) passer(e, 'attente');
}
