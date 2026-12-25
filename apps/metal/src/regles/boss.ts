import { ajouterEnnemi, ajouterTir, blesser } from './avancer';
import { lancer, passer, roulerNeige } from './ennemis';
import { hasard } from './monde';
import { lancerPoutre, tomberMeteore, tomberStalactite } from './pieges';
import {
  BARON,
  BROCOLOSSE,
  ENNEMIS,
  FRIGO,
  GEYSER,
  LOCO,
  POUTRE,
  ROI,
  SOL,
  TANK,
} from './reglages';
import type { Ennemi, EtatEnnemi, Monde } from './types';

export const trouverBoss = (m: Monde): Ennemi | undefined =>
  m.ennemis.find((e) => ENNEMIS[e.type].boss && e.vie > 0);

/** Un niveau sans boss finit devant une cage : sa place, une fois arrivé dans la dernière arène. */
export function placeCage(m: Monde): number | null {
  const fin = m.niveau.arenes.at(-1);
  if (!fin || fin.vagues.flat().some((r) => ENNEMIS[r.type].boss)) return null;
  return fin.x + m.largeurVue - 70;
}

/**
 * Un boss du monde 2 entre par la droite, puis reste au bord même si l'écran change de taille.
 * Rend vrai tant qu'il n'a rien d'autre à faire.
 */
export function entrer(m: Monde, e: Ennemi, place: number, recul: number): boolean {
  e.dir = -1;
  if (e.etat === 'arrive') {
    e.x = Math.max(place, e.x - recul);
    if (e.x === place) passer(e, 'attente');
    return true;
  }
  if (m.fin > 0) return true;
  e.x += Math.max(-6, Math.min(6, place - e.x));
  return false;
}

/** Après `repos` pas, il passe à l'attaque suivante de sa liste. */
export function choisir(e: Ennemi, repos: number, attaques: readonly EtatEnnemi[]): boolean {
  if (e.t < repos) return false;
  passer(e, attaques[e.tour % attaques.length]!);
  e.tour++;
  return true;
}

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
export const AUTOUR = [0, -95, 95, -190, 190] as const;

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
      frapperSol(m, x, -1);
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

/**
 * Baron Betterave et sa foreuse : il charge, secoue le plafond (des stalactites tombent sur des
 * repères), ou plonge sous terre et perce le sol là où le héros s'est arrêté.
 */
export function avancerBaron(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 88;
  e.dir = -1;
  if (e.etat === 'arrive' || e.etat === 'recule') {
    const sens = e.x > place ? -1 : 1;
    e.x += sens * Math.min(BARON.recul, Math.abs(place - e.x));
    if (Math.abs(place - e.x) < 1) passer(e, 'attente');
    return;
  }
  if (m.fin > 0) return;
  const pas = e.t - BARON.visee;
  if (e.etat === 'attente') {
    e.x += Math.max(-6, Math.min(6, place - e.x));
    if (e.t < (colere ? BARON.repos * 0.65 : BARON.repos)) return;
    const attaques = ['charge', 'rugit', 'creuse', 'rugit'] as const;
    const attaque = attaques[e.tour % attaques.length]!;
    passer(e, attaque);
    e.coups = colere ? 3 : 2;
    e.tour++;
    if (attaque === 'creuse') m.evenements.push({ type: 'frappe', x: e.x - 50, y: SOL });
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3) {
      ajouterEnnemi(m, 'ail', m.camera + m.largeurVue * 0.5, -20);
      ajouterEnnemi(m, 'ail', m.camera + m.largeurVue * 0.2, -60);
    }
  } else if (e.etat === 'charge') {
    if (pas < 0) return;
    e.x -= BARON.charge;
    // Il reste toujours de la place derrière.
    if (e.x < m.camera + m.largeurVue * 0.47) passer(e, 'recule');
  } else if (e.etat === 'rugit') {
    const coups = colere ? 6 : 4;
    if (pas >= 0 && pas % 20 === 0) {
      const x = m.joueur.x + AUTOUR[(pas / 20) % 5]! + (hasard(m) - 0.5) * 16;
      tomberStalactite(m, x, -20, x);
    }
    if (pas >= 20 * (coups - 1)) passer(e, 'attente');
  } else if (e.etat === 'creuse') {
    if (e.t <= BARON.enfonce) {
      e.y = SOL + (BARON.fond * e.t) / BARON.enfonce;
      return;
    }
    const but = m.joueur.x;
    if (e.t < BARON.enfonce + BARON.suit)
      e.x += Math.max(-BARON.suivi, Math.min(BARON.suivi, but - e.x));
    if (e.t < BARON.enfonce + BARON.suit + BARON.signal) return;
    passer(e, 'perce');
    e.y = SOL;
    m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
  } else if (e.etat === 'perce') {
    if (e.t < BARON.perce) return;
    e.y = SOL + BARON.fond;
    const encore = --e.coups > 0;
    passer(e, encore ? 'creuse' : 'remonte');
    // Déjà en dessous : il repart tout de suite à la poursuite du héros.
    if (encore) e.t = BARON.enfonce;
    else e.x = place;
  } else {
    // Il remonte à sa place ; la terre tremble là aussi avant qu'il sorte.
    e.x = place;
    if (e.t < BARON.signal) return;
    e.y = Math.max(SOL, e.y - 6);
    if (e.y > SOL) return;
    m.evenements.push({ type: 'frappe', x: e.x - 50, y: SOL });
    passer(e, 'attente');
  }
}

/** Une onde qui court au ras du sol, à sauter. */
export function frapperSol(m: Monde, x: number, sens: 1 | -1): void {
  const vx = sens * BROCOLOSSE.onde;
  ajouterTir(m, { type: 'onde', ami: false, x, y: SOL - 3, vx, vy: 0, g: 0, reste: 400 });
  m.evenements.push({ type: 'frappe', x, y: SOL });
}

/**
 * Le grand frigo : il crache des glaçons (repères au sol), fait rouler des boules de neige, saute
 * hors de l'écran pour retomber sur le héros (deux ondes à sauter), et aspire tout vers ses dents.
 * Porte ouverte, chaque tir fait plus mal.
 */
export function avancerFrigo(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 80;
  e.dir = -1;
  if (e.etat === 'arrive') {
    e.x = Math.max(place, e.x - FRIGO.recul);
    if (e.x === place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'saute') {
    if (e.t < FRIGO.accroupi) return;
    if (e.y > FRIGO.haut) {
      e.y = Math.max(FRIGO.haut, e.y - FRIGO.monte);
      // On ne compte le temps qu'une fois en haut.
      e.t = FRIGO.accroupi;
      return;
    }
    const temps = e.t - FRIGO.accroupi;
    const but = e.coups > 0 ? m.joueur.x : place;
    if (temps < FRIGO.suit) e.x += Math.max(-FRIGO.suivi, Math.min(FRIGO.suivi, but - e.x));
    if (e.coups === 0) e.x += Math.max(-6, Math.min(6, place - e.x));
    if (temps >= FRIGO.suit + FRIGO.signal) passer(e, 'tombe');
    return;
  }
  if (e.etat === 'tombe') {
    e.y = Math.min(SOL, e.y + FRIGO.chute);
    if (e.y < SOL) return;
    if (e.coups === 0) {
      e.x = place;
      m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
      return passer(e, 'attente');
    }
    frapperSol(m, e.x - 66, -1);
    frapperSol(m, e.x + 66, 1);
    e.coups--;
    return passer(e, 'pose');
  }
  if (m.fin > 0) return;
  if (e.etat === 'pose') {
    if (e.t >= FRIGO.pose) passer(e, 'saute');
    return;
  }
  e.x += Math.max(-6, Math.min(6, place - e.x));
  if (e.etat === 'attente') {
    if (e.t < (colere ? FRIGO.repos * 0.65 : FRIGO.repos)) return;
    const attaques = ['lance', 'saute', 'aspire', 'canon'] as const;
    const attaque = attaques[e.tour % attaques.length]!;
    passer(e, attaque);
    e.coups = colere ? 2 : 1;
    e.tour++;
    if (attaque === 'aspire') m.evenements.push({ type: 'rafale' });
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 2)
      ajouterEnnemi(m, 'celeri', m.camera + m.largeurVue * 0.2, -40);
    return;
  }
  const pas = e.t - FRIGO.visee;
  const [dx, dy] = FRIGO.bouche;
  if (e.etat === 'lance') {
    const coups = colere ? 6 : 4;
    if (pas >= 0 && pas % 17 === 0 && pas < 17 * coups) {
      const cible = m.joueur.x + AUTOUR[(pas / 17) % 5]! + (hasard(m) - 0.5) * 16;
      lancer(m, 'cube', e.x - dx, SOL - dy, cible, 6.5, FRIGO.gravite);
    }
    if (pas >= 17 * coups + 20) passer(e, 'attente');
  } else if (e.etat === 'canon') {
    const coups = colere ? 3 : 2;
    if (pas >= 0 && pas % 50 === 0) roulerNeige(m, e.x - dx, SOL - 30, -1);
    if (pas >= 50 * (coups - 1)) passer(e, 'attente');
  } else {
    if (pas < 0) return;
    if (pas >= FRIGO.aspire) return passer(e, 'attente');
    m.vent = Math.min(1, pas / 20) * FRIGO.souffle * (colere ? 1.2 : 1);
    if (m.joueur.x > e.x - ENNEMIS.frigo.boss!.garde - 8) blesser(m, 2, 1);
  }
}

/**
 * Le Roi Citrouille, dernier boss : il appelle les pierres du volcan (repères au sol), crache des
 * boules de feu qui rebondissent, fait jaillir la lave là où ça bout, et bondit sur le héros (deux
 * ondes à sauter).
 */
export function avancerRoi(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 78;
  e.dir = -1;
  if (e.etat === 'arrive') {
    e.x = Math.max(place, e.x - ROI.recul);
    if (e.x === place) passer(e, 'attente');
    return;
  }
  if (e.etat === 'bond' || e.etat === 'saute') {
    const part = e.t / ROI.vol;
    e.x += e.vx;
    e.y = SOL - 4 * ROI.hauteur * part * (1 - part);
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
  if (m.fin > 0) return;
  if (e.etat === 'pose') {
    if (e.t < ROI.pose) return;
    passer(e, 'saute');
    e.vx = (place - e.x) / ROI.vol;
    return;
  }
  e.x += Math.max(-6, Math.min(6, place - e.x));
  if (colere && e.etat !== 'lance' && m.t % ROI.colere === 0) tomberMeteore(m, m.joueur.x);
  if (e.etat === 'attente') {
    if (e.t < (colere ? ROI.repos * 0.65 : ROI.repos)) return;
    const attaques = ['lance', 'canon', 'elan', 'frappe'] as const;
    passer(e, attaques[e.tour % attaques.length]!);
    e.tour++;
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 3) {
      ajouterEnnemi(m, 'echalote', m.camera + m.largeurVue * 0.15, -20);
      ajouterEnnemi(m, 'epi', m.camera + m.largeurVue * 0.4, -70);
    }
    return;
  }
  if (e.etat === 'elan') {
    if (e.t < ROI.accroupi) return;
    passer(e, 'bond');
    const but = Math.max(m.camera + 90, Math.min(place - 60, m.joueur.x));
    e.vx = (but - e.x) / ROI.vol;
    return;
  }
  const pas = e.t - ROI.visee;
  if (e.etat === 'lance') {
    const coups = colere ? 7 : 5;
    if (pas >= 0 && pas % 18 === 0)
      tomberMeteore(m, m.joueur.x + AUTOUR[(pas / 18) % 5]! + (hasard(m) - 0.5) * 16);
    if (pas >= 18 * (coups - 1)) passer(e, 'attente');
  } else if (e.etat === 'canon') {
    const coups = colere ? 4 : 3;
    if (pas >= 0 && pas % ROI.ecartFeux === 0) {
      const [x, y] = [e.x - ROI.bouche[0], SOL - ROI.bouche[1]];
      ajouterTir(m, {
        type: 'feu',
        ami: false,
        x,
        y,
        vx: -ROI.feu,
        vy: 0,
        g: ROI.gravite,
        reste: 400,
        roule: true,
      });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'feu', x, y });
    }
    if (pas >= ROI.ecartFeux * (coups - 1)) passer(e, 'attente');
  } else {
    const coups = colere ? 6 : 4;
    if (pas >= 0 && pas % 22 === 0) {
      const x = Math.min(e.x - 80, m.joueur.x + AUTOUR[(pas / 22) % 5]!);
      const reste = GEYSER.alerte + GEYSER.duree;
      ajouterTir(m, {
        type: 'geyser',
        ami: false,
        x,
        y: SOL - 10,
        vx: 0,
        vy: 0,
        g: 0,
        reste,
        cible: x,
      });
    }
    if (pas >= 22 * (coups - 1) + 30) passer(e, 'attente');
  }
}

/**
 * La Locomotive-Patate : ses cheminées crachent du charbon qui reste à brûler, elle tape le toit
 * (des ondes à sauter), charge, et siffle une poutre de signal (là, surtout ne pas sauter).
 */
export function avancerLoco(m: Monde, e: Ennemi): void {
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - 78;
  e.dir = -1;
  if (e.etat === 'arrive' || e.etat === 'recule') {
    const sens = e.x > place ? -1 : 1;
    e.x += sens * Math.min(LOCO.recul, Math.abs(place - e.x));
    if (Math.abs(place - e.x) < 1) passer(e, 'attente');
    return;
  }
  if (m.fin > 0) return;
  const pas = e.t - LOCO.visee;
  if (e.etat === 'charge') {
    if (pas < 0) return;
    e.x -= LOCO.charge;
    // Il reste toujours de la place derrière.
    if (e.x < m.camera + m.largeurVue * 0.48) passer(e, 'recule');
    return;
  }
  e.x += Math.max(-6, Math.min(6, place - e.x));
  if (e.etat === 'attente') {
    if (e.t < (colere ? LOCO.repos * 0.65 : LOCO.repos)) return;
    const attaques = ['lance', 'frappe', 'rugit', 'charge'] as const;
    passer(e, attaques[e.tour % attaques.length]!);
    e.tour++;
    if (colere && e.tour % 4 === 0 && m.ennemis.length < 2)
      ajouterEnnemi(m, 'bandit', m.camera + m.largeurVue * 0.15, -20);
  } else if (e.etat === 'lance') {
    const coups = colere ? 6 : 4;
    if (pas >= 0 && pas % 17 === 0) {
      const cible = Math.min(e.x - 80, m.joueur.x + AUTOUR[(pas / 17) % 5]!);
      const [dx, dy] = LOCO.cheminee;
      lancer(m, 'charbon', e.x - dx, SOL - dy, cible, 6, LOCO.gravite);
    }
    if (pas >= 17 * (coups - 1)) passer(e, 'attente');
  } else if (e.etat === 'frappe') {
    const coups = colere ? 3 : 2;
    if (pas >= 0 && pas % LOCO.ecartOndes === 0) frapperSol(m, e.x - 74, -1);
    if (pas >= LOCO.ecartOndes * (coups - 1) + 30) passer(e, 'attente');
  } else {
    const coups = colere ? 2 : 1;
    if (e.t % LOCO.ecartPoutres === 1 && e.t < LOCO.ecartPoutres * coups) lancerPoutre(m);
    // Le toit est dégagé avant l'attaque suivante : on n'a jamais à sauter sous une poutre.
    const fin = LOCO.ecartPoutres * (coups - 1) + POUTRE.alerte;
    if (e.t >= fin + (m.largeurVue + POUTRE.l * 2) / POUTRE.vitesse) passer(e, 'attente');
  }
}
