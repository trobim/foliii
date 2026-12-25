import { ajouterTir } from './avancer';
import {
  bondir,
  duCiel,
  foncer,
  jaillir,
  ondes,
  parLaGauche,
  pluie,
  souffler,
  survoler,
  volee,
  type Attaque,
  type Fiche,
} from './attaques';
import { frapperSol } from './boss';
import { passer } from './ennemis';
import { bruler } from './legumesEspace';
import { borner } from './monde';
import {
  ATTAQUES,
  FAISCEAU,
  FIL,
  HELICHOU,
  HELICO,
  LASER,
  LASERS,
  MISSILE,
  PHARE,
  ROULANT,
  SENSEI,
  SOL,
  VINYLE,
  type TypeEnnemi,
} from './reglages';
import type { Ennemi, Monde } from './types';

/** Les huit boss de la ville néon, chacun avec une attaque qu'on ne voit nulle part ailleurs. */

// --- Leurs attaques à eux -----------------------------------------------------------------------

/**
 * Le maître ninja s'efface dans la fumée, revient de l'autre côté du héros, lève les bras, lance ses
 * étoiles dans son dos, et s'efface encore.
 */
const ombre: Attaque = (m, e) => {
  const { efface, absent, signal, ecart, lances, etoile } = SENSEI;
  if (e.t === 1) m.evenements.push({ type: 'nuage', x: e.x, y: e.y - 50 });
  if (e.t === efface + absent) {
    const gauche = m.joueur.x > m.camera + 150;
    e.x = m.camera + (gauche ? 54 : m.largeurVue * 0.66);
    e.dir = gauche ? 1 : -1;
    m.evenements.push({ type: 'nuage', x: e.x, y: e.y - 50 });
  }
  const pas = e.t - efface - absent - signal;
  if (pas < 0) return false;
  if (pas % ecart === 0 && pas < ecart * lances) {
    // Toujours au ras du sol : on se retourne et on saute.
    const tir = { x: e.x + e.dir * 34, y: SOL - 20, vx: e.dir * etoile, vy: 0, g: 0, reste: 400 };
    ajouterTir(m, { type: 'etoile', ami: false, ...tir });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'etoile', x: tir.x, y: tir.y });
  }
  if (pas === ecart * lances) m.evenements.push({ type: 'nuage', x: e.x, y: e.y - 50 });
  if (pas < ecart * lances + 14) return false;
  // Il revient en marchant, par le bord.
  e.x = m.camera + m.largeurVue + 20;
  passer(e, 'arrive');
  return false;
};

/** Le temps d'un tour de phare. */
const TOUR = PHARE.suit + PHARE.signal + PHARE.balles * PHARE.ecart + 24;
/** Le rond de lumière suit le héros, se fige, puis les balles tombent dedans : on en sort. */
const eclairer: Attaque = (m, e, total, colere) => {
  const r = PHARE;
  const t = total % TOUR;
  if (total === 0 || e.ancre === undefined) e.ancre = m.joueur.x;
  if (t < r.suit) e.ancre += borner(m.joueur.x - e.ancre, -r.vitesse, r.vitesse);
  const pas = t - r.suit - r.signal;
  if (pas >= 0 && pas % r.ecart === 0 && pas < r.ecart * r.balles) {
    const [x, y] = [e.x - 26, e.y - 14];
    const but = e.ancre + (((pas / r.ecart) % 3) - 1) * (r.rond * 0.6);
    const d = Math.hypot(but - x, SOL - y);
    const v = { vx: ((but - x) / d) * r.v, vy: ((SOL - y) / d) * r.v };
    ajouterTir(m, { type: 'balle', ami: false, x, y, ...v, g: 0, reste: 200 });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'balle', x, y });
  }
  return total >= TOUR * (colere ? 3 : 2);
};

/** Le rond de lumière : où il est, et s'il est figé. */
export function phare(e: Ennemi): { x: number; fige: boolean } | null {
  if (e.type !== 'helichou' || e.etat !== 'canon' || e.ancre === undefined) return null;
  const pas = e.t - ATTAQUES.visee;
  return pas < 0 ? null : { x: e.ancre, fige: pas % TOUR >= PHARE.suit };
}

/** Il se met juste au-dessus de nos têtes, puis traverse l'écran : surtout, ne pas sauter. */
const rasemottes: Attaque = (m, e) => {
  const { suit, signal } = ATTAQUES;
  e.y += borner(SOL - HELICHOU.rase - e.y, -4, 4);
  if (e.t < suit + signal) return false;
  e.x -= HELICHOU.charge;
  return e.x < m.camera + 70;
};

const missiles =
  (coups: number, [dx, dy]: readonly [number, number]): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 1 : coups;
    if (pas % 32 === 0 && pas < 32 * n) {
      const [x, y] = [e.x - dx, e.y - dy];
      const a = Math.PI + (((pas / 32) % 3) - 1) * 0.5;
      const { vitesse: v, duree: reste, vie } = MISSILE;
      const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v];
      ajouterTir(m, { type: 'missile', ami: false, x, y, vx, vy, g: 0, reste, vie });
      m.evenements.push({ type: 'tirEnnemi', quoi: 'missile', x, y });
    }
    return pas >= 32 * (n - 1) + 20;
  };

/** Le sumo claque des mains : le souffle nous repousse, et chaque claque fait trembler le sol. */
const claques: Attaque = (m, e, pas, colere) => {
  if (pas === 30 || pas === 92) frapperSol(m, e.x - 60, -1);
  return souffler(-ATTAQUES.souffle, 140)(m, e, pas, colere);
};

/** Des pois ou des pneus qui roulent ; avec `haut`, un sur deux rebondit au-dessus de nos têtes. */
const rouler =
  (type: 'petit-roulant' | 'pneu', coups: number, ecart: number, dx: number): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 1 : coups;
    if (pas % ecart === 0 && pas < ecart * n) {
      const haut = type === 'pneu' && (pas / ecart) % 2 === 1;
      const { vitesse, gravite: g } = ROULANT;
      const pose = { x: e.x - dx, y: SOL - (haut ? 60 : 30), vx: -vitesse, vy: haut ? -6 : 0, g };
      ajouterTir(m, {
        type,
        ami: false,
        ...pose,
        reste: 400,
        roule: true,
        ...(haut && { gros: haut }),
      });
      m.evenements.push({ type: 'tirEnnemi', quoi: type, x: pose.x, y: pose.y });
    }
    return pas >= ecart * (n - 1) + 24;
  };

/** Deux lasers (trois en colère), un en bas puis un en haut. */
const lasers: Attaque = (m, e, _, colere) => {
  bruler(m, e);
  const n = colere ? 3 : 2;
  return e.t >= LASERS.ecart * (n - 1) + LASERS.signal + LASER.duree + 12;
};

/** Elle grimpe au plafond, suit le héros au bout de son fil, se fige, et se laisse tomber. */
/** Elle remonte, rejoint sa place au-dessus de tout le monde, et redescend sans blesser. */
const rentrer = (m: Monde, e: Ennemi): boolean => {
  const place = m.camera + m.largeurVue - FICHES_NEON.araignee!.place;
  const arrivee = e.x >= place;
  if (!arrivee && e.t >= FIL.monte) e.x = Math.min(place, e.x + FIL.retour);
  e.y += borner((arrivee ? SOL : SOL - FIL.haut) - e.y, -5, 5);
  if (!arrivee || e.y < SOL) return false;
  e.coups = 0;
  return true;
};
const auPlafond: Partial<Record<'saute' | 'tombe' | 'pose', Attaque>> = {
  saute(m, e) {
    const r = FIL;
    if (e.coups < 0) return rentrer(m, e);
    e.y += borner(SOL - r.haut - e.y, -5, 5);
    if (e.t > r.monte && e.t < r.monte + r.suit)
      e.x += borner(
        borner(m.joueur.x, m.camera + 70, m.camera + m.largeurVue - 100) - e.x,
        -r.vitesse,
        r.vitesse,
      );
    if (e.t < r.monte + r.suit + r.signal) return false;
    e.vy = 0;
    e.coups++;
    passer(e, 'tombe');
    return false;
  },
  tombe(m, e) {
    e.vy += FIL.chute;
    e.y = Math.min(SOL, e.y + e.vy);
    if (e.y < SOL) return false;
    frapperSol(m, e.x - 44, -1);
    frapperSol(m, e.x + 44, 1);
    passer(e, 'pose');
    return false;
  },
  pose(_, e, __, colere) {
    if (e.t < 66) return false;
    if (e.coups < (colere ? 3 : 2)) {
      passer(e, 'saute');
      return false;
    }
    // Elle repart par le plafond : celui qui l'a esquivée n'est pas bousculé.
    e.coups = -1;
    passer(e, 'saute');
    return false;
  },
};
const grimper: Attaque = (_, e) => {
  if (e.t < 40) return false;
  passer(e, 'saute');
  return false;
};

/** Les vinyles filent au ras du sol, ralentissent, et reviennent sur la platine : deux sauts. */
const vinyles: Attaque = (m, e, pas, colere) => {
  const [n, ecart] = [colere ? 3 : 2, 70];
  // Ils font demi-tour au bord gauche, quelle que soit la largeur de l'écran.
  const vitesse = Math.sqrt(2 * VINYLE.rappel * (e.x - 56 - m.camera - VINYLE.bord));
  if (pas % ecart === 0 && pas < ecart * n) {
    const pose = { x: e.x - 56, y: SOL - VINYLE.h, vx: -vitesse, vy: 0, g: 0, reste: 600 };
    ajouterTir(m, { type: 'vinyle', ami: false, ...pose, rappel: VINYLE.rappel });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'vinyle', x: pose.x, y: pose.y });
  }
  return pas > ecart * (n - 1) && !m.tirs.some((t) => t.type === 'vinyle');
};

/** La piste s'allume : une colonne de lumière sur deux, puis les autres. On danse entre elles. */
const piste: Attaque = (m, e, pas, colere) => {
  const { alerte, duree, pas: large, ecart } = FAISCEAU;
  const n = colere ? 4 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    const debut = m.camera + 24 + ((pas / ecart) % 2) * (large / 2);
    for (let x = debut; x < e.x - 60; x += large) {
      const reste = alerte + duree;
      const pose = { x, y: SOL - 10, vx: 0, vy: 0, g: 0 };
      ajouterTir(m, { type: 'faisceau', ami: false, ...pose, reste, cible: x });
    }
  }
  return pas >= ecart * (n - 1) + 50;
};

// --- Leurs fiches -------------------------------------------------------------------------------

export const FICHES_NEON: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Maître Asperge : sa fumée, son ombre, ses étoiles. */
  sensei: {
    place: 62,
    suite: ['lance', 'disparait', 'charge', 'disparait', 'rugit'],
    enRoute: { disparait: ombre, charge: foncer(7.4) },
    surPlace: { lance: volee('etoile', 3), rugit: pluie('etoile', 6, [0, 100]) },
    renfort: { appeler: parLaGauche('ninja'), max: 1 },
  },
  /** Hélichou : son phare nous cherche, ses grenades tombent, ses missiles nous suivent. */
  helichou: {
    place: 74,
    repose: HELICHOU.repose,
    suite: ['canon', 'lance', 'rugit', 'charge'],
    enRoute: { lance: survoler('pousse', HELICHOU), charge: rasemottes },
    surPlace: { canon: eclairer, rugit: missiles(3, [40, 20]) },
    renfort: { appeler: parLaGauche('helico', HELICO.altitude), max: 1 },
  },
  /** Oignon Sumo : il tape du pied, claque des mains, et retombe de très haut. */
  sumo: {
    place: 78,
    suite: ['frappe', 'elan', 'souffle', 'charge', 'lance'],
    enRoute: { charge: foncer(6.4), ...bondir(1, 150, 78, 60) },
    surPlace: {
      frappe: ondes(3, 60, 54),
      souffle: claques,
      lance: pluie('bulbe', 5, [30, 90]),
    },
    renfort: { appeler: parLaGauche('skateur'), max: 2 },
  },
  /** Le Métro-Cosse : ses phares, ses portes pleines de pois, et des étincelles sur la voie. */
  metro: {
    place: 98,
    suite: ['canon', 'lance', 'rugit', 'charge'],
    enRoute: { charge: foncer(5.6, 0.62) },
    surPlace: {
      canon: lasers,
      lance: rouler('petit-roulant', 4, 46, 60),
      rugit: jaillir('geyser', 5),
    },
    renfort: { appeler: duCiel('robodis'), max: 1 },
  },
  /** Le Dragster-Carotte : deux départs, et des pneus qui rebondissent. */
  dragster: {
    place: 100,
    suite: ['lance', 'charge', 'rugit', 'charge'],
    enRoute: { charge: foncer(8.6, 0.58) },
    surPlace: { lance: rouler('pneu', 4, 52, 80), rugit: jaillir('geyser', 5, 20) },
    renfort: { appeler: parLaGauche('skateur'), max: 2 },
  },
  /** L'Araignée-Radis : elle marche au plafond. Au bout de sa chute, elle est sonnée. */
  araignee: {
    place: 72,
    suite: ['canon', 'elan', 'lance', 'elan', 'rugit'],
    enRoute: { elan: grimper, ...auPlafond },
    surPlace: {
      canon: lasers,
      lance: pluie('boulon', 6, [10, 90]),
      rugit: jaillir('geyser', 5),
    },
    renfort: { appeler: duCiel('robodis'), max: 1 },
  },
  /** DJ Chou-Fleur : sa piste s'allume, ses vinyles reviennent, ses basses font trembler le sol. */
  dj: {
    place: 80,
    suite: ['rugit', 'lance', 'frappe'],
    surPlace: { rugit: piste, lance: vinyles, frappe: ondes(4, 72, 46) },
    renfort: { appeler: parLaGauche('ninja'), max: 1 },
  },
  /** Robo-Chou : tout l'arsenal de la ville, et un chou de Bruxelles aux commandes. */
  robochou: {
    place: 80,
    suite: ['frappe', 'canon', 'elan', 'rugit', 'charge', 'lance'],
    enRoute: { charge: foncer(6.8), ...bondir(2, 130, 80, 62) },
    surPlace: {
      frappe: ondes(2),
      canon: lasers,
      rugit: missiles(3, [30, 110]),
      lance: pluie('pousse', 6, [30, 120], { elan: 6 }),
    },
    renfort: { appeler: parLaGauche('helico', HELICO.altitude), max: 1 },
  },
};
