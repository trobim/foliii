import { ajouterTir } from './avancer';
import {
  foncer,
  jaillir,
  ondes,
  parLaGauche,
  pluie,
  souffler,
  volee,
  type Attaque,
  type Fiche,
} from './attaques';
import { borner, hasard } from './monde';
import { tomberStalactite } from './pieges';
import {
  AVALANCHE,
  BALLE_RONDE,
  DUEL,
  FEUILLE,
  LASSO,
  POUSSES,
  SOL,
  type TypeEnnemi,
} from './reglages';
import type { Monde, TypeTir } from './types';

/** Les boss des niveaux ajoutés aux deux premiers mondes. */

const annoncer = (m: Monde, quoi: TypeTir, x: number, y: number): void => {
  m.evenements.push({ type: 'tirEnnemi', quoi, x, y });
};

/** Quelque chose de rond roule vers le héros : on saute, ou on le casse avant. */
const rouler =
  (
    type: 'balle-ronde' | 'avalanche',
    coups: number,
    r: { vitesse: number; ecart: number; vie: number; r: number },
  ): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 1 : coups;
    if (pas % r.ecart === 0 && pas < r.ecart * n) {
      const pose = { x: e.x - 66, y: SOL - r.r, vx: -r.vitesse, vy: 0, g: 0.2, reste: 600 };
      ajouterTir(m, { type, ami: false, ...pose, roule: true, vie: r.vie });
      annoncer(m, type, pose.x, pose.y);
    }
    return pas >= r.ecart * (n - 1) + 50;
  };

/** Des germes sortent partout, sauf à un endroit où la terre reste calme : on y court. */
const pousser: Attaque = (m, e, pas, colere) => {
  const { ecart, calme, alerte, duree, vague } = POUSSES;
  const n = colere ? 2 : 1;
  if (pas % vague === 0 && pas < vague * n) {
    const [g, d] = [m.camera + 14, e.x - 70];
    // Pas trop loin du héros, et jamais là où il est déjà.
    const sens = m.joueur.x < g + 120 ? 1 : m.joueur.x > d - 120 ? -1 : hasard(m) < 0.5 ? -1 : 1;
    const abri = borner(m.joueur.x + sens * (50 + hasard(m) * 40), g + 50, d - 50);
    for (let x = g; x < d; x += ecart)
      if (Math.abs(x - abri) > calme)
        ajouterTir(m, {
          type: 'tentacule',
          ami: false,
          ...{ x, y: SOL - 10, vx: 0, vy: 0, g: 0, cible: x },
          reste: alerte + duree,
        });
    annoncer(m, 'tentacule', abri, SOL);
  }
  return pas >= vague * (n - 1) + alerte + duree + 10;
};

/** Il souffle le blizzard, et une boule de neige roule avec le vent (deux quand il est furieux). */
const blizzard: Attaque = (m, e, pas, colere) => {
  rouler('avalanche', 1, AVALANCHE)(m, e, pas, colere);
  return souffler(-0.9, 130)(m, e, pas, colere);
};

/** Il tape du poing : la terre tremble, et des glaçons tombent sur des repères. */
const secouer: Attaque = (m, e, pas, colere) => {
  if (pas % 26 === 0 && pas < 80) {
    const x = Math.min(e.x - 76, m.joueur.x + [0, -90, 90, -170][pas / 26]!);
    tomberStalactite(m, x, -30, x);
  }
  return ondes(1)(m, e, pas, colere) && pas > 80;
};

/** Le duel : une étincelle montre la hauteur du coup, puis il part, très vite. */
const degainer: Attaque = (m, e, pas, colere) => {
  const { ecart, signal, vitesse } = DUEL;
  const n = colere ? 5 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    // Jamais trois fois la même hauteur : on regarde avant de sauter.
    const bas = Math.abs(e.coups) >= 2 ? e.coups < 0 : hasard(m) < 0.6;
    e.coups = bas ? Math.max(1, e.coups + 1) : Math.min(-1, e.coups - 1);
    const y = SOL - (bas ? FEUILLE.bas : FEUILLE.haut);
    const tir = { x: e.x - 54, y, vx: -vitesse, vy: 0, g: 0, reste: 400, attend: signal };
    ajouterTir(m, { type: 'balle', ami: false, ...tir, ...(bas && { gros: true }) });
    m.evenements.push({ type: 'meche', x: tir.x, y });
  }
  if (pas < ecart * (n - 1) + signal + 40) return false;
  e.coups = 0;
  return true;
};

/** Le lasso glisse au ras du sol, puis revient : deux sauts. */
const attraper: Attaque = (m, e, pas) => {
  if (pas === 0) {
    const { vitesse, rappel, h } = LASSO;
    const pose = { x: e.x - 60, y: SOL - h, vx: -vitesse, vy: 0, g: 0, reste: 600, rappel };
    ajouterTir(m, { type: 'lasso', ami: false, ...pose });
    annoncer(m, 'lasso', pose.x, pose.y);
  }
  return pas > 0 && !m.tirs.some((t) => t.type === 'lasso');
};

export const FICHES_DETOURS: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Poivron au volant : des bottes de foin en l'air, des balles rondes au sol, et le tracteur. */
  tracteur: {
    place: 84,
    suite: ['canon', 'charge', 'lance', 'canon', 'charge'],
    enRoute: { charge: foncer(5.4) },
    surPlace: {
      canon: rouler('balle-ronde', 2, BALLE_RONDE),
      lance: pluie('botte-foin', 3, [20, 96], { ecart: 24 }),
    },
    renfort: { appeler: parLaGauche('fourcheur'), max: 1 },
  },
  /** Vieille patate germée : ses germes sortent de terre partout, sauf à un endroit. */
  germe: {
    place: 74,
    suite: ['canon', 'lance', 'frappe', 'canon', 'rugit'],
    surPlace: {
      canon: pousser,
      lance: pluie('moisi', 4, [40, 70], { ecart: 22 }),
      frappe: ondes(2),
      rugit: jaillir('tentacule', 3, 28),
    },
    renfort: { appeler: parLaGauche('sporeux'), max: 1 },
  },
  /** Laitue dans son essoreuse : elle aspire tout, lance ses feuilles, et roule. */
  essoreuse: {
    place: 78,
    suite: ['canon', 'aspire', 'lance', 'charge', 'canon'],
    enRoute: { charge: foncer(6) },
    surPlace: {
      canon: volee('salade', 4, 4.2, 48),
      aspire: souffler(1, 110),
      lance: pluie('goutte', 5, [10, 100], { ecart: 20 }),
    },
    renfort: { appeler: parLaGauche('fourchette'), max: 1 },
  },
  /** Yéti chou-fleur : des boules de neige qui grossissent, le blizzard, et ses gros poings. */
  yeti: {
    place: 78,
    suite: ['canon', 'frappe', 'lance', 'souffle', 'charge'],
    enRoute: { charge: foncer(6.6) },
    surPlace: {
      canon: rouler('avalanche', 3, AVALANCHE),
      frappe: secouer,
      lance: pluie('boule-neige', 6, [40, 110]),
      souffle: blizzard,
    },
    renfort: { appeler: parLaGauche('skieur'), max: 1 },
  },
  /** Jalapeño bandit : le duel, le lasso, et une pluie de sauce piquante. */
  jalapeno: {
    place: 70,
    suite: ['canon', 'lance', 'rugit', 'canon', 'charge'],
    enRoute: { charge: foncer(7) },
    surPlace: {
      canon: degainer,
      lance: pluie('sauce', 6, [10, 116], { elan: 6.2, ecart: 16 }),
      rugit: attraper,
    },
    renfort: { appeler: parLaGauche('cavalier'), max: 1 },
  },
};
