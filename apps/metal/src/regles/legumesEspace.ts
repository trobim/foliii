import { ajouterEnnemi, ajouterTir, blesser, toucheHeros } from './avancer';
import { AUTOUR, choisir, entrer } from './boss';
import { approcher, passer, sauterSur } from './ennemis';
import { hasard } from './monde';
import { tomberMeteore } from './pieges';
import {
  ASTRO,
  EMPEREUR,
  LASER,
  LASERS,
  ORBE,
  ROBODIS,
  ROBOT,
  SOL,
  SOUCOUPE,
  type TypeEnnemi,
} from './reglages';
import type { Ennemi, Monde } from './types';

/** Carotte astronaute : elle court, se tasse, puis son jetpack l'emporte jusqu'au héros. */
export function avancerAstro(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = 0;
    e.x += e.dir * ASTRO.vitesse;
    if (Math.abs(ecart) < ASTRO.portee && e.t > 30) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < ASTRO.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, ecart, ASTRO.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.t >= ASTRO.repos) passer(e, 'marche');
}

/** Le rayon d'une soucoupe ou d'un robot : `avant` pas avant qu'il parte, 0 ou moins quand il brûle. */
export interface Rayon {
  x: number;
  y: number;
  vertical: boolean;
  avant: number;
}

/** D'où partent les lasers des boss de la ville néon, devant eux. */
const OEILS: Partial<Record<TypeEnnemi, number>> = { metro: 100, araignee: 34, robochou: 52 };

/** Le rayon que ce légume prépare ou tire en ce moment. Il s'éteint avec lui. */
export function rayon(e: Ennemi): Rayon | null {
  if (e.type === 'soucoupe' && e.etat === 'lance') {
    const avant = SOUCOUPE.visee - e.t;
    return avant > -LASER.duree ? { x: e.x, y: e.y - 6, vertical: true, avant } : null;
  }
  if (e.type === 'robot' && e.etat === 'lance') {
    const avant = ROBOT.visee - e.t;
    if (avant <= -LASER.duree) return null;
    return { x: e.x + e.dir * 40, y: e.y - ROBOT.canon, vertical: false, avant };
  }
  if (e.type === 'robodis' && e.etat === 'lance') {
    const avant = ROBODIS.visee - e.t;
    if (avant <= -LASER.duree) return null;
    return { x: e.x + e.dir * 20, y: e.y - ROBODIS.canon, vertical: false, avant };
  }
  const oeil = e.etat === 'canon' && OEILS[e.type];
  if (oeil) {
    const avant = LASERS.signal - (e.t % LASERS.ecart);
    if (avant <= -LASER.duree) return null;
    const haut = Math.floor(e.t / LASERS.ecart) % 2;
    const y = SOL - (haut ? LASERS.haut : LASERS.bas);
    return { x: e.x - oeil, y, vertical: false, avant };
  }
  if (e.type === 'empereur' && e.etat === 'canon') {
    const avant = EMPEREUR.signal - (e.t % EMPEREUR.ecartLasers);
    if (avant <= -LASER.duree) return null;
    // Un en bas (on saute), un en haut (on reste sur ses pattes).
    const haut = Math.floor(e.t / EMPEREUR.ecartLasers) % 2;
    const y = SOL - (haut ? EMPEREUR.laserHaut : EMPEREUR.laserBas);
    return { x: e.x - 40, y, vertical: false, avant };
  }
  return null;
}

/** Il brûle tout ce qu'il traverse, jusqu'au bord de l'écran ou jusqu'au sol. */
export function bruler(m: Monde, e: Ennemi): void {
  const r = rayon(e);
  if (!r || r.avant > 0 || m.fin > 0) return;
  if (r.avant === 0) m.evenements.push({ type: 'tirEnnemi', quoi: 'laser', x: r.x, y: r.y });
  if (r.vertical) {
    if (toucheHeros(m, r.x, (r.y + SOL) / 2, LASER.epais, (SOL - r.y) / 2))
      blesser(m, 1, Math.sign(r.x - m.joueur.x) || 1);
    return;
  }
  const bout = e.dir > 0 ? m.camera + m.largeurVue : m.camera;
  if (toucheHeros(m, (r.x + bout) / 2, r.y, Math.abs(bout - r.x) / 2, LASER.epais))
    blesser(m, 1, -e.dir);
}

/** Radis en soucoupe : il se place au-dessus du héros, s'arrête, puis son rayon descend tout droit. */
export function avancerSoucoupe(m: Monde, e: Ennemi): void {
  const altitude = SOL - SOUCOUPE.altitude + Math.sin(e.id * 2 + m.t / 18) * 8;
  e.y += Math.max(-2.4, Math.min(2.4, (altitude - e.y) * 0.08));
  if (e.etat === 'lance') {
    bruler(m, e);
    if (e.t >= SOUCOUPE.visee + LASER.duree + 14) passer(e, 'marche');
    return;
  }
  const ecart = m.joueur.x - e.x;
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Elle reste à l'écran : on peut toujours lui tirer dessus.
  const but = Math.max(m.camera + 40, Math.min(m.camera + m.largeurVue - 40, m.joueur.x));
  e.vx = Math.max(-SOUCOUPE.vitesse, Math.min(SOUCOUPE.vitesse, (but - e.x) * 0.05));
  e.x += e.vx;
  const prete = e.t >= SOUCOUPE.pause && Math.abs(e.y - altitude) < 12;
  if (m.fin === 0 && prete && Math.abs(ecart) < SOUCOUPE.portee) passer(e, 'lance');
}

/** Maïs robot : une ligne montre où ira son laser, puis il traverse tout l'écran : on saute. */
export function avancerRobot(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, ROBOT);
  bruler(m, e);
  if (e.t >= ROBOT.visee + LASER.duree + 16) passer(e, 'marche');
}

/** Le chou se referme en boule : plus rien ne l'abîme. */
export const enBoule = (e: Ennemi): boolean =>
  (e.type === 'empereur' || e.type === 'tortue') && e.etat === 'charge';

/**
 * L'Empereur Chou, dernier boss du jeu : il lance des orbes qui suivent le héros (un tir les éteint),
 * tire deux lasers de sa couronne (un en bas, un en haut), appelle les météorites, et roule en boule
 * d'un bord à l'autre ; après, il a le tournis et il a plus mal.
 */
export function avancerEmpereur(m: Monde, e: Ennemi): void {
  const r = EMPEREUR;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 84;
  const pas = e.t - r.visee;
  const planer = (but: number): void => {
    e.y += Math.max(-4, Math.min(4, (but - e.y) * 0.14));
  };
  if (e.etat === 'charge') {
    planer(SOL - 1);
    if (pas < 0 || m.fin > 0) return;
    if (pas === 0) {
      e.vx = -(colere ? r.roule * 1.15 : r.roule);
      e.coups = 0;
    }
    e.x += e.vx;
    if (e.vx < 0 && e.x < m.camera + 56) {
      e.vx = -e.vx;
      e.coups++;
      m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
    } else if (e.vx > 0 && e.x >= place) {
      e.x = place;
      e.vx = 0;
      m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
      passer(e, 'pose');
    }
    return;
  }
  if (e.etat === 'arrive') e.y = SOL - r.repose;
  if (entrer(m, e, place, r.recul)) return;
  if (e.etat === 'pose') {
    // Le tournis : c'est le moment de tirer.
    planer(SOL - 1);
    if (e.t >= r.tournis) passer(e, 'attente');
    return;
  }
  planer(SOL - r.repose + Math.sin(m.t / 22) * 7);
  if (e.etat === 'attente') {
    const attaques = ['lance', 'canon', 'charge', 'rugit', 'canon', 'charge'] as const;
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, attaques)) return;
    if (colere && e.tour % attaques.length === 0 && m.ennemis.length < 3)
      ajouterEnnemi(m, 'astro', m.camera + m.largeurVue * 0.3, -20);
    return;
  }
  if (e.etat === 'canon') {
    bruler(m, e);
    if (e.t >= r.ecartLasers * (colere ? 3 : 2) - 30) passer(e, 'attente');
    return;
  }
  if (pas < 0) return;
  if (e.etat === 'lance') {
    const coups = colere ? 5 : 3;
    if (pas % r.ecartOrbes === 0) {
      const a = Math.PI + (((pas / r.ecartOrbes) % 3) - 1) * 0.5;
      const [x, y] = [e.x - 30, e.y - 100];
      ajouterTir(m, {
        type: 'orbe',
        ami: false,
        x,
        y,
        vx: Math.cos(a) * ORBE.vitesse,
        vy: Math.sin(a) * ORBE.vitesse,
        g: 0,
        reste: ORBE.duree,
        vie: ORBE.vie,
      });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'orbe', x, y });
    }
    if (pas >= r.ecartOrbes * (coups - 1)) passer(e, 'attente');
    return;
  }
  const coups = colere ? 7 : 5;
  if (pas % r.ecartMeteores === 0) {
    const cible = m.joueur.x + AUTOUR[(pas / r.ecartMeteores) % 5]! + (hasard(m) - 0.5) * 16;
    tomberMeteore(m, Math.min(e.x - 60, cible), 'meteorite');
  }
  if (pas >= r.ecartMeteores * (coups - 1)) passer(e, 'attente');
}
