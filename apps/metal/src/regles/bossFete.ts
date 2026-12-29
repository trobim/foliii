import { ajouterTir, blesser, toucheHeros } from './avancer';
import {
  foncer,
  glisser,
  jaillir,
  ondes,
  parLaGauche,
  pluie,
  volee,
  type Attaque,
  type Fiche,
} from './attaques';
import { lancer, passer } from './ennemis';
import { borner, hasard } from './monde';
import {
  AUTO,
  BALLES,
  CERCEAU,
  CHOUFLEUR,
  DOUBLE,
  FLAMME_BLEUE,
  HALTERE,
  HOMME,
  NACELLE,
  PIQUE,
  SOL,
  type TypeEnnemi,
} from './reglages';
import type { Monde, Tir, TypeTir } from './types';

/** Les huit boss de la fête foraine, chacun avec son numéro à lui. */

const annoncer = (m: Monde, quoi: TypeTir, x: number, y: number): void => {
  m.evenements.push({ type: 'tirEnnemi', quoi, x, y });
};
const encore = (m: Monde, type: TypeTir): boolean => m.tirs.some((t) => t.type === type);

// --- Leurs numéros ------------------------------------------------------------------------------

/** Des autos vides roulent jusqu'au bord, rebondissent, et reviennent : deux sauts par auto. */
const tamponner: Attaque = (m, e, pas, colere) => {
  const { vitesse, ecart } = AUTO;
  const n = colere ? 4 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    const pose = { x: e.x - 60, y: SOL - 12, vx: -vitesse, vy: 0, g: 0, reste: 900 };
    ajouterTir(m, { type: 'auto', ami: false, ...pose });
    annoncer(m, 'auto', pose.x, pose.y);
  }
  return pas > ecart * (n - 1) && !encore(m, 'auto');
};

/** Le costaud jette son haltère sur nous : on file, puis on saute la secousse. */
const soulever: Attaque = (m, e, pas, colere) => {
  const { ecart, elan, gravite } = HALTERE;
  const n = colere ? 3 : 2;
  if (pas % ecart === 0 && pas < ecart * n)
    lancer(m, 'haltere', e.x - 24, e.y - 112, Math.min(m.joueur.x, e.x - 130), elan, gravite);
  return pas >= ecart * (n - 1) + 90;
};

/** Des flammes bleues nous suivent partout. Un tir, et elles s'éteignent. */
const hanter: Attaque = (m, e, pas, colere) => {
  const { ecart, vitesse, duree, vie } = FLAMME_BLEUE;
  const n = colere ? 6 : 4;
  if (pas % ecart === 0 && pas < ecart * n) {
    const pose = { x: e.x - 40, y: SOL - 40 - ((pas / ecart) % 3) * 44, vx: -vitesse, vy: 0, g: 0 };
    ajouterTir(m, { type: 'flamme-bleue', ami: false, ...pose, reste: duree, vie });
    annoncer(m, 'flamme-bleue', pose.x, pose.y);
  }
  return pas >= ecart * (n - 1) + 50;
};

/** Le comte se change en chauve-souris, plonge en creux là où était le héros, et sort à gauche. */
const piquer: Attaque = (m, e, pas) => {
  const { haut, large, vitesse } = PIQUE;
  // Il choisit tôt, et son repère se voit : on a le temps de filer.
  if (pas === -30) e.ancre = borner(m.joueur.x, m.camera + 60, e.x - large);
  if (pas < 0) {
    e.y = glisser(e.y, SOL - haut, 5, 0.16);
    return false;
  }
  e.x -= vitesse;
  e.y = SOL - 8 - (haut - 8) * Math.min(1, ((e.x - e.ancre!) / large) ** 2);
  if (toucheHeros(m, e.x, e.y - 26, 30, 20)) blesser(m, 1, 1);
  if (e.x > m.camera - 90) return false;
  delete e.ancre;
  [e.x, e.y] = [m.camera + m.largeurVue + 40, SOL];
  passer(e, 'arrive');
  return false;
};

/** Les nacelles partent en rond, de plus en plus loin. L'orange vient droit sur nous. */
const tourner: Attaque = (m, e, pas, colere) => {
  const { nombre, ecart, tour, v } = NACELLE;
  const n = colere ? 3 : 2;
  if (pas % ecart === 0 && pas < ecart * n) {
    const [cx, cy] = [e.x, SOL - NACELLE.centre];
    const j = m.joueur;
    const loin = Math.hypot(j.x - cx, j.y - 25 - cy);
    const sens = (pas / ecart) % 2 ? -1 : 1;
    // Elle aura tourné d'autant quand elle passera là où est le héros.
    const visee = Math.atan2(j.y - 25 - cy, j.x - cx) - (sens * tour * loin) / v;
    for (let k = 0; k < nombre; k++) {
      const phase = visee + (k * Math.PI * 2) / nombre;
      const pose = { x: cx, y: cy, vx: 0, vy: 0, g: 0, reste: 900, phase, large: 20, pivot: cx };
      ajouterTir(m, { type: 'nacelle', ami: false, ...pose, sens, ...(k === 0 && { gros: true }) });
    }
    annoncer(m, 'nacelle', cx, cy);
  }
  return pas > ecart * (n - 1) + 60;
};

/** Le clown jongle : des pétards rebondissent, un haut (on passe dessous), un bas (on saute). */
const jongler: Attaque = (m, e, pas, colere) => {
  const { ecart, vitesse, gravite } = BALLES;
  const n = colere ? 4 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    const haut = (pas / ecart) % 2 === 0;
    const pose = { x: e.x - 46, y: e.y - 90, vx: -vitesse, vy: -4.2, g: gravite, reste: 900 };
    ajouterTir(m, {
      type: 'jongle',
      ami: false,
      ...pose,
      roule: true,
      ...(haut && { gros: true }),
    });
    annoncer(m, 'jongle', pose.x, pose.y);
  }
  return pas >= ecart * (n - 1) + 80;
};

/** L'homme-canon part en cloche, rebondit sur chaque endroit où l'on est, puis rentre. */
const tirerHomme: Attaque = (m, e, pas, colere) => {
  if (pas === 0) {
    const pose = { x: e.x - 60, y: e.y - 78, vx: 0, vy: 0, g: 0, reste: 1200 };
    const attend = colere ? HOMME.bonds + 1 : HOMME.bonds;
    ajouterTir(m, { type: 'homme', ami: false, ...pose, attend });
    viserBond(m.tirs.at(-1)!, Math.min(m.joueur.x, e.x - 100));
    annoncer(m, 'homme', pose.x, pose.y);
  }
  return pas > 0 && !encore(m, 'homme');
};
/** Le prochain bond de l'homme-canon : il finit exactement sur `cible`. */
export function viserBond(t: Tir, cible: number): void {
  const { duree, gravite, r } = HOMME;
  t.cible = cible;
  t.g = gravite;
  t.vx = (cible - t.x) / duree;
  t.vy = (SOL - r - t.y) / duree - (gravite * duree) / 2;
}

/** La voyante a tout prévu : notre double refait ce qu'on vient de faire. On ne revient pas sur ses pas. */
const predire: Attaque = (m, _, pas, colere) => {
  if (pas === 0) {
    const { x, y } = m.joueur;
    const reste = DOUBLE.retard + DOUBLE.duree * (colere ? 1.4 : 1);
    const pose = { x, y, vx: 0, vy: 0, g: 0, reste, attend: DOUBLE.retard, trace: [] };
    ajouterTir(m, { type: 'double', ami: false, ...pose });
    annoncer(m, 'double', x, y - 24);
  }
  return pas > 0 && !encore(m, 'double');
};

/** Des cerceaux en feu : en bas on saute dedans, en haut on passe dessous. */
const cercler: Attaque = (m, e, pas, colere) => {
  const { vitesse, ecart, bas, haut } = CERCEAU;
  const n = colere ? 5 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    // Jamais trois fois le même : on regarde avant de sauter.
    const saute = Math.abs(e.coups) >= 2 ? e.coups < 0 : hasard(m) < 0.5;
    e.coups = saute ? Math.max(1, e.coups + 1) : Math.min(-1, e.coups - 1);
    const pose = { x: e.x - 60, y: SOL - (saute ? bas : haut), vx: -vitesse, vy: 0, g: 0 };
    ajouterTir(m, {
      type: 'cerceau',
      ami: false,
      ...pose,
      reste: 900,
      ...(saute && { gros: true }),
    });
    annoncer(m, 'cerceau', pose.x, pose.y);
  }
  if (pas < ecart * (n - 1) + 90) return false;
  e.coups = 0;
  return true;
};

// --- Leurs fiches -------------------------------------------------------------------------------

export const FICHES_FETE: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Roi Avocat : ses autos rebondissent sur les bords, et lui aussi. */
  avocat: {
    place: 74,
    suite: ['canon', 'charge', 'lance', 'canon', 'charge'],
    enRoute: { charge: foncer(7.6) },
    surPlace: { canon: tamponner, lance: pluie('noyau', 5, [20, 90]) },
    renfort: { appeler: parLaGauche('autotampon'), max: 1 },
  },
  /** Maïs costaud : ses haltères tombent du ciel et la terre tremble. */
  costaud: {
    place: 74,
    suite: ['canon', 'frappe', 'charge', 'canon', 'frappe'],
    enRoute: { charge: foncer(6.8) },
    surPlace: { canon: soulever, frappe: ondes(3, 66, 56) },
    renfort: { appeler: parLaGauche('echassier'), max: 1 },
  },
  /** Comte Aubergine : il plonge en chauve-souris, et ses flammes bleues nous suivent. */
  comte: {
    place: 70,
    suite: ['canon', 'charge', 'lance', 'canon', 'charge'],
    enRoute: { charge: piquer },
    surPlace: { canon: hanter, lance: volee('nuee', 5, 4.8, 50) },
    renfort: { appeler: parLaGauche('esprit', 40), max: 1 },
  },
  /** Grande Roue Pâtisson : ses nacelles s'envolent en rond, puis il roule. */
  patisson: {
    place: 80,
    suite: ['canon', 'charge', 'lance', 'canon', 'frappe'],
    enRoute: { charge: foncer(7.4) },
    surPlace: { canon: tourner, lance: pluie('petard', 6, [10, 100]), frappe: ondes(3, 70, 54) },
    renfort: { appeler: parLaGauche('choufleur', CHOUFLEUR.altitude), max: 1 },
  },
  /** Clown Radis : il jongle avec des pétards, et il vise bien les tartes. */
  clown: {
    place: 70,
    suite: ['canon', 'lance', 'charge', 'canon', 'frappe'],
    enRoute: { charge: foncer(7.2) },
    surPlace: {
      canon: jongler,
      lance: pluie('tarte', 7, [44, 78], { ecart: 14 }),
      frappe: jaillir('geyser', 5),
    },
    renfort: { appeler: parLaGauche('echassier'), max: 1 },
  },
  /** Petit Pois canon : il se tire lui-même, et il rebondit. */
  hommecanon: {
    place: 84,
    suite: ['canon', 'lance', 'frappe', 'canon', 'lance'],
    surPlace: {
      canon: tirerHomme,
      lance: pluie('petard', 6, [60, 84], { elan: 6.4, ecart: 16 }),
      frappe: ondes(3, 78, 54),
    },
    renfort: { appeler: parLaGauche('autotampon'), max: 1 },
  },
  /** Voyante Endive : elle connaît nos gestes, puisqu'on vient de les faire. */
  voyante: {
    place: 72,
    suite: ['canon', 'lance', 'frappe', 'canon', 'lance'],
    surPlace: {
      canon: predire,
      lance: volee('carte', 5, 4.8, 50),
      frappe: jaillir('geyser', 5, 20),
    },
    renfort: { appeler: parLaGauche('esprit', 40), max: 1 },
  },
  /** Monsieur Loyal : des cerceaux en feu, un cheval, des colombes, et surtout lui. */
  loyal: {
    place: 78,
    suite: ['canon', 'frappe', 'charge', 'canon', 'lance', 'rugit'],
    enRoute: { charge: foncer(8) },
    surPlace: {
      canon: cercler,
      frappe: ondes(3, 66, 54),
      lance: volee('colombe', 6, 4.8, 50),
      rugit: pluie('petard', 7, [40, 90], { elan: 6, ecart: 16 }),
    },
    renfort: { appeler: parLaGauche('echassier'), max: 1 },
  },
};
