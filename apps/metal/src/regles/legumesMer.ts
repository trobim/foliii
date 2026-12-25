import { ajouterEnnemi, ajouterTir, blesser, souffler, toucheHeros } from './avancer';
import { AUTOUR, choisir, entrer, frapperSol } from './boss';
import { approcher, lancer, passer } from './ennemis';
import { borner, hasard } from './monde';
import {
  AVION,
  BALLON,
  COMMANDANT,
  KRAKEN,
  MEDUSE,
  MINE,
  PINCE,
  PIQUANT,
  PLAFOND,
  PLONGEUR,
  REQUIN,
  SOL,
  TENTACULE,
  TORPILLE,
} from './reglages';
import type { Ennemi, Monde } from './types';
import { enVol } from './vol';

/** Il nage vers `but`, doucement. */
const glisser = (de: number, but: number, v: number, part = 0.08): number =>
  de + borner((but - de) * part, -v, v);

/** Il a tout le corps dans l'écran : le joueur le voit se préparer. */
const enVue = (m: Monde, e: Ennemi): boolean =>
  e.x > m.camera + 24 && e.x < m.camera + m.largeurVue - 24;

/**
 * Requin-concombre : il se met à la hauteur du héros, ouvre la gueule (c'est le signal), puis file
 * tout droit. On nage au-dessus, ou on le laisse passer.
 */
export function avancerRequin(m: Monde, e: Ennemi): void {
  const r = REQUIN;
  const j = m.joueur;
  if (enVol(m) && e.etat !== 'bond') e.x += AVION.defile;
  if (e.etat === 'bond') {
    e.x += e.dir * r.file;
    if (e.t < r.duree && (e.dir > 0 ? e.x < m.camera + m.largeurVue - 30 : e.x > m.camera + 30))
      return;
    return passer(e, 'pose');
  }
  if (e.etat === 'pose') {
    if (e.t < r.repos) return;
    e.dir = j.x > e.x ? 1 : -1;
    return passer(e, 'marche');
  }
  if (e.etat === 'elan') {
    if (e.t >= r.elan) passer(e, 'bond');
    return;
  }
  const ecart = j.x - e.x;
  if (Math.abs(ecart) > 12) e.dir = ecart > 0 ? 1 : -1;
  // Dans le sous-marin, il attend devant.
  const cote = enVol(m) ? 1 : -e.dir;
  const but = borner(j.x + cote * r.distance, m.camera + 44, m.camera + m.largeurVue - 44);
  const haut = borner(j.y - 12, PLAFOND + 34, SOL - 8);
  e.vx = borner((but - e.x) * 0.05, -r.vitesse, r.vitesse);
  e.x += e.vx;
  e.y = glisser(e.y, haut + Math.sin(e.id * 2 + m.t / 16) * 4, 2);
  if (m.fin > 0 || e.t < r.pause || !enVue(m, e)) return;
  if (Math.abs(e.y - haut) < 16 && Math.abs(ecart) > 70) passer(e, 'elan');
}

/** Carotte plongeuse : une ligne montre où ira son harpon, on saute par-dessus. */
export function avancerPlongeur(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, PLONGEUR);
  if (e.t === PLONGEUR.visee && m.fin === 0) {
    const [x, y] = [e.x + e.dir * 24, e.y - PLONGEUR.canon];
    const vx = e.dir * PLONGEUR.harpon;
    ajouterTir(m, { type: 'harpon', ami: false, x, y, vx, vy: 0, g: 0, reste: 200 });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'harpon', x, y });
  }
  if (e.t >= PLONGEUR.visee + 30) passer(e, 'marche');
}

/** Méduse chou-fleur : elle s'approche, s'allume (un rond montre jusqu'où), puis lâche sa décharge. */
export function avancerMeduse(m: Monde, e: Ennemi): void {
  const r = MEDUSE;
  const j = m.joueur;
  const [dx, dy] = [j.x - e.x, j.y - 26 - (e.y - r.coeur)];
  if (e.etat === 'elan') {
    if (e.t >= r.elan) {
      passer(e, 'frappe');
      m.evenements.push({ type: 'tirEnnemi', quoi: 'laser', x: e.x, y: e.y - r.coeur });
    }
    return;
  }
  if (e.etat === 'frappe') {
    if (m.fin === 0 && Math.hypot(dx, dy) < r.rayon + 12) blesser(m, 1, Math.sign(-dx) || 1);
    if (e.t >= r.duree) passer(e, 'attente');
    return;
  }
  if (Math.abs(dx) > 8) e.dir = dx > 0 ? 1 : -1;
  const lent = e.etat === 'attente' ? 0.3 : 1;
  e.vx = borner(dx * 0.03, -r.vitesse, r.vitesse) * lent;
  e.x += e.vx;
  const haut = borner(j.y - 6, PLAFOND + 54, SOL - 6);
  e.y = glisser(e.y, haut + Math.sin(e.id + m.t / 20) * 10, 1.1 * lent);
  if (e.etat === 'attente') {
    if (e.t >= r.repos) passer(e, 'marche');
    return;
  }
  if (m.fin === 0 && e.t >= r.pause && enVue(m, e) && Math.hypot(dx, dy) < r.rayon + 16)
    passer(e, 'elan');
}

/** Radis-ballon : il gonfle, puis lâche six piquants, dont un droit sur le héros. */
export function avancerBallon(m: Monde, e: Ennemi): void {
  const r = BALLON;
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat === 'gonfle') {
    if (e.t < r.gonfle) return;
    const [x, y] = [e.x, e.y - 18];
    const vers = Math.atan2(j.y - 26 - y, j.x - x);
    if (m.fin === 0) {
      for (let i = 0; i < r.piquants; i++) {
        const a = vers + (i * 2 * Math.PI) / r.piquants;
        const [vx, vy] = [Math.cos(a) * PIQUANT.vitesse, Math.sin(a) * PIQUANT.vitesse];
        ajouterTir(m, { type: 'piquant', ami: false, x, y, vx, vy, g: 0, reste: PIQUANT.duree });
      }
      m.evenements.push({ type: 'tirEnnemi', quoi: 'piquant', x, y });
    }
    return passer(e, 'marche');
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  const but = borner(j.x - e.dir * r.distance, m.camera + 40, m.camera + m.largeurVue - 40);
  e.vx = borner((but - e.x) * 0.05, -r.vitesse, r.vitesse);
  e.x += e.vx;
  const haut = borner(j.y - 40, PLAFOND + 40, SOL - 30);
  e.y = glisser(e.y, haut + Math.sin(e.id * 3 + m.t / 22) * 8, 1.2);
  if (m.fin === 0 && e.t >= r.pause && enVue(m, e) && Math.abs(ecart) < r.portee)
    passer(e, 'gonfle');
}

/** Chou de Bruxelles-mine : il dort, ouvre l'œil, rougit, puis fait boum. Un tir le fait sauter. */
export function avancerMine(m: Monde, e: Ennemi): void {
  const r = MINE;
  const j = m.joueur;
  // Lâché du haut, il coule jusqu'à sa place.
  if (e.y < r.place) e.y += 1.6;
  e.y += Math.sin(e.id * 2 + m.t / 24) * 0.25;
  const d = Math.hypot(j.x - e.x, j.y - 26 - (e.y - r.coeur));
  if (e.etat !== 'gonfle') {
    passer(e, d < r.reveil ? 'attente' : 'dort');
    if (d > r.portee || m.fin > 0) return;
    passer(e, 'gonfle');
    m.evenements.push({ type: 'meche', x: e.x, y: e.y });
    return;
  }
  if (e.t < r.meche) return;
  // Elle éclate toute seule : ni points, ni rage.
  e.vie = 0;
  sauterMine(m, e);
  if (m.fin === 0 && d < r.rayon + 8) blesser(m, 1, Math.sign(e.x - j.x) || 1);
}
/** Son souffle emporte les légumes d'à côté. */
export function sauterMine(m: Monde, e: Ennemi): void {
  const y = e.y - MINE.coeur;
  m.evenements.push({ type: 'explosion', x: e.x, y, rayon: MINE.rayon });
  souffler(m, e.x, y, MINE.rayon, MINE.degats, e);
}

// --- Les boss -----------------------------------------------------------------------------------

/**
 * Le Roi Crabe-Betterave : il tape du poing (des ondes à sauter), bondit sur le héros, et lance ses
 * perles sur des repères.
 */
export function avancerPince(m: Monde, e: Ennemi): void {
  const r = PINCE;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 84;
  if (e.etat === 'bond' || e.etat === 'saute') {
    const part = e.t / r.vol;
    e.x += e.vx;
    e.y = SOL - 4 * r.hauteur * part * (1 - part);
    if (part < 1) return;
    e.y = SOL;
    if (e.etat === 'saute') {
      m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
      return passer(e, 'attente');
    }
    frapperSol(m, e.x - 60, -1);
    frapperSol(m, e.x + 60, 1);
    return passer(e, 'pose');
  }
  if (e.etat === 'pose') {
    if (e.t < r.pose || m.fin > 0) return;
    e.vx = (place - e.x) / r.vol;
    return passer(e, 'saute');
  }
  if (entrer(m, e, place, r.recul)) return;
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, ['frappe', 'lance', 'elan'])) return;
    if (colere && e.tour % 3 === 0 && m.ennemis.length < 3)
      ajouterEnnemi(m, 'crabe', m.camera + m.largeurVue * 0.2, -20);
    return;
  }
  if (e.etat === 'elan') {
    if (e.t < r.accroupi) return;
    const but = borner(m.joueur.x, m.camera + 90, place - 60);
    e.vx = (but - e.x) / r.vol;
    return passer(e, 'bond');
  }
  const pas = e.t - r.visee;
  if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas >= 0 && pas % r.ecartOndes === 0 && pas < r.ecartOndes * coups)
      frapperSol(m, e.x - 66, -1);
    if (pas >= r.ecartOndes * (coups - 1) + 34) passer(e, 'attente');
    return;
  }
  const coups = colere ? 7 : 5;
  if (pas >= 0 && pas % r.ecartPerles === 0) {
    const cible = m.joueur.x + AUTOUR[(pas / r.ecartPerles) % 5]! + (hasard(m) - 0.5) * 16;
    lancer(m, 'perle', e.x - 46, e.y - 100, Math.min(e.x - 70, cible), 5, r.gravite);
  }
  if (pas >= r.ecartPerles * (coups - 1)) passer(e, 'attente');
}

/** Une grenade qui coule droit sur son repère. */
function larguer(m: Monde, e: Ennemi): void {
  if (e.x < m.camera + 20 || e.x > m.camera + m.largeurVue - 130) return;
  lancer(m, 'grenade', e.x, e.y + 4, e.x, 0, COMMANDANT.gravite);
}

/**
 * Le Commandant Courgette, sous-marin et capitaine à la fois : il tire des torpilles qui cherchent
 * le héros (un tir les casse), passe au-dessus en lâchant ses grenades, ou s'aligne et fonce.
 */
export function avancerCommandant(m: Monde, e: Ennemi): void {
  const r = COMMANDANT;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 92;
  const pas = e.t - r.visee;
  if (e.etat === 'recule') {
    // Il revient par le haut ; furieux, il lâche encore quelques grenades.
    e.y = glisser(e.y, SOL - r.haut, 5, 0.14);
    if (e.t < r.demiTour) return;
    e.x = Math.min(place, e.x + r.retour);
    if (colere && e.t % (r.ecartGrenades * 2) === 0) larguer(m, e);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'lance') {
    if (m.fin > 0) return;
    e.y = glisser(e.y, SOL - r.haut, 5, 0.14);
    if (pas < 0) return;
    e.x -= r.passage;
    if (pas % r.ecartGrenades === 0) larguer(m, e);
    if (e.x < m.camera + 70) passer(e, 'recule');
    return;
  }
  if (e.etat === 'charge') {
    if (m.fin > 0) return;
    // Il se met à la hauteur du héros, puis ne bouge plus : la ligne montre son chemin.
    if (e.t < r.suit) {
      e.ancre = borner(m.joueur.y - 6, PLAFOND + 60, SOL - 8);
      e.y = glisser(e.y, e.ancre, 4, 0.2);
    }
    if (e.t < r.suit + r.signal) return;
    e.x -= r.charge;
    if (e.x < m.camera + 70) passer(e, 'recule');
    return;
  }
  if (e.etat === 'arrive') e.y = SOL - r.repose;
  if (entrer(m, e, place, r.recul)) return;
  e.y = glisser(e.y, SOL - r.repose + Math.sin(m.t / 24) * 6, 4, 0.12);
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, ['canon', 'charge', 'lance', 'charge']))
      return;
    if (colere && e.tour % 4 === 3 && m.ennemis.length < 2)
      ajouterEnnemi(m, 'plongeur', m.camera + m.largeurVue * 0.15, -20);
    return;
  }
  const coups = colere ? 4 : 3;
  if (pas >= 0 && pas % r.ecartTorpilles === 0) {
    const [x, y] = [e.x - 70, e.y - 16];
    const a = Math.PI + (((pas / r.ecartTorpilles) % 3) - 1) * 0.5;
    const { vitesse: v, duree: reste, vie } = TORPILLE;
    const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v];
    ajouterTir(m, { type: 'torpille', ami: false, x, y, vx, vy, g: 0, reste, vie });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'torpille', x, y });
  }
  if (pas >= r.ecartTorpilles * (coups - 1) + 20) passer(e, 'attente');
}

/**
 * Le Kraken-Fenouil, dernier boss de la mer : ses tentacules percent le sable là où ça bouillonne,
 * il tape du poing, crache son encre sur des repères, et avale toute l'eau (on nage dans l'autre
 * sens, et c'est là qu'il a le plus mal).
 */
export function avancerKraken(m: Monde, e: Ennemi): void {
  const r = KRAKEN;
  const colere = e.vie < e.vieMax / 2;
  if (entrer(m, e, m.camera + m.largeurVue - 78, r.recul)) return;
  if (e.etat === 'attente') {
    const attaques = ['rugit', 'frappe', 'lance', 'aspire', 'rugit', 'lance'] as const;
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, attaques)) return;
    if (attaques[(e.tour - 1) % attaques.length] === 'aspire')
      m.evenements.push({ type: 'rafale' });
    if (colere && e.tour % 3 === 0 && m.ennemis.length < 2)
      ajouterEnnemi(m, e.tour % 2 ? 'requin' : 'meduse', m.camera + 30, SOL - 120);
    return;
  }
  const pas = e.t - r.visee;
  if (pas < 0) return;
  if (e.etat === 'rugit') {
    const coups = colere ? 7 : 5;
    if (pas % r.ecartTentacules === 0) {
      const x = Math.min(e.x - 84, m.joueur.x + AUTOUR[(pas / r.ecartTentacules) % 5]!);
      const reste = TENTACULE.alerte + TENTACULE.duree;
      const pose = { x, y: SOL - 10, vx: 0, vy: 0, g: 0, reste, cible: x };
      ajouterTir(m, { type: 'tentacule', ami: false, ...pose });
    }
    if (pas >= r.ecartTentacules * (coups - 1) + 30) passer(e, 'attente');
  } else if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas % r.ecartOndes === 0 && pas < r.ecartOndes * coups) frapperSol(m, e.x - 60, -1);
    if (pas >= r.ecartOndes * (coups - 1) + 34) passer(e, 'attente');
  } else if (e.etat === 'lance') {
    const coups = colere ? 8 : 6;
    if (pas % r.ecartEncre === 0) {
      const cible = m.joueur.x + AUTOUR[(pas / r.ecartEncre) % 5]! + (hasard(m) - 0.5) * 16;
      lancer(m, 'encre', e.x - 40, SOL - 74, Math.min(e.x - 70, cible), 5.5, r.gravite);
    }
    if (pas >= r.ecartEncre * (coups - 1)) passer(e, 'attente');
  } else {
    if (pas >= r.aspire) return passer(e, 'attente');
    m.vent = Math.min(1, pas / 20) * r.souffle * (colere ? 1.2 : 1);
    if (toucheHeros(m, e.x - 50, SOL - 60, 26, 60)) blesser(m, 1, 1);
  }
}
