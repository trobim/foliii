import { ajouterTir } from './avancer';
import {
  duCiel,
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
import { semer } from './bossPyramides';
import { lancer } from './ennemis';
import { borner, hasard } from './monde';
import {
  ATTAQUES,
  CAGE,
  CHAUVE,
  CHOU,
  COURONNE,
  CROUTON,
  HERSE,
  MALEFICE,
  MAREE,
  MUR,
  POTIONS,
  SOL,
  TRAIT,
  type TypeEnnemi,
} from './reglages';
import type { Monde, TypeTir } from './types';

/** Les huit boss du château, chacun avec une attaque qu'on ne voit nulle part ailleurs. */

const annoncer = (m: Monde, quoi: TypeTir, x: number, y: number): void => {
  m.evenements.push({ type: 'tirEnnemi', quoi, x, y });
};

// --- Leurs attaques à eux -----------------------------------------------------------------------

/** Le chevalier fait tomber les herses, une place sur deux, puis les autres : on change de place. */
const herses: Attaque = (m, e, pas, colere) => {
  const { alerte, duree, l, tour } = HERSE;
  const n = colere ? 4 : 3;
  if (pas % tour === 0 && pas < tour * n) {
    const debut = m.camera + 4;
    const places = Math.floor((e.x - 40 - debut) / l);
    // La première tombe toujours là où est le héros : il a une raison de bouger.
    if (pas === 0) e.coups = borner(Math.floor((m.joueur.x - debut) / l), 0, places - 1) % 2;
    for (let i = (e.coups + pas / tour) % 2; i < places; i += 2) {
      const x = debut + (i + 0.5) * l;
      const pose = { x, y: SOL - 10, vx: 0, vy: 0, g: 0, cible: x };
      ajouterTir(m, { type: 'herse', ami: false, ...pose, reste: alerte + duree });
    }
    annoncer(m, 'herse', e.x, SOL - 100);
  }
  if (pas < tour * n) return false;
  e.coups = 0;
  return true;
};

/** L'archer couvre le ciel de flèches. Il reste une trouée, et elle se promène : on la suit. */
const rideau: Attaque = (m, e, pas, colere) => {
  const { ecart, pasX, demi, v, chute } = TRAIT;
  const [gauche, droite] = [m.camera + 50, e.x - 110];
  if (pas === 0) {
    e.ancre = borner(m.joueur.x, gauche, droite);
    e.dir = -1;
    e.coups = e.ancre - gauche > droite - e.ancre ? -1 : 1;
  }
  const duree = colere ? 330 : 250;
  if (pas >= duree) {
    e.coups = 0;
    delete e.ancre;
    // Les dernières flèches doivent être tombées.
    return true;
  }
  e.ancre! += e.coups * v;
  if (e.ancre! < gauche || e.ancre! > droite) e.coups = e.ancre! < gauche ? 1 : -1;
  if (pas % ecart === 0) {
    for (let x = m.camera + 6 + ((pas / ecart) % 2) * (pasX / 2); x < e.x - 44; x += pasX)
      if (Math.abs(x - e.ancre!) > demi) {
        const pose = { x, y: -20, vx: 0, vy: chute, g: 0, reste: 200, trouee: e.ancre! };
        ajouterTir(m, { type: 'trait', ami: false, ...pose });
      }
    if (pas % (ecart * 2) === 0) annoncer(m, 'trait', e.x, e.y - 100);
  }
  return false;
};

/** Le cuisinier jette ses croûtons géants, puis renverse la soupe : vite, sur un croûton ! */
const servir: Attaque = (m, e, pas) => {
  const { pas: large, elan, gravite } = CROUTON;
  const debut = m.camera + 70;
  const n = Math.max(1, Math.floor((e.x - 90 - debut) / large) + 1);
  if (pas % 12 === 0 && pas < 12 * n)
    lancer(m, 'crouton', e.x - 30, e.y - 100, debut + (pas / 12) * large, elan, gravite);
  if (pas === MAREE.apres) {
    const l = e.x - 40 - m.camera;
    const pose = { x: m.camera + l / 2, y: SOL - 6, vx: 0, vy: 0, g: 0 };
    const reste = MAREE.alerte + MAREE.duree;
    ajouterTir(m, { type: 'maree', ami: false, ...pose, large: l, reste });
  }
  return pas >= MAREE.apres + MAREE.alerte + MAREE.duree + 10;
};

/** L'ombre de la cage suit le héros, s'arrête, puis la cage tombe. */
const encager: Attaque = (m, e, pas, colere) => {
  const { suit, fige, duree, tour } = CAGE;
  const n = colere ? 4 : 3;
  if (pas % tour === 0 && pas < tour * n) {
    const x = Math.min(m.joueur.x, e.x - 70);
    const pose = { x, y: SOL - 10, vx: 0, vy: 0, g: 0, cible: x };
    ajouterTir(m, { type: 'cage', ami: false, ...pose, reste: suit + fige + duree });
    annoncer(m, 'cage', e.x - 40, e.y - 80);
  }
  return pas >= tour * n;
};

/** Le sortilège ondule : on passe dessous quand il monte, dessus quand il descend. */
const maudire: Attaque = (m, e, pas, colere) => {
  const { vitesse, ecart } = MALEFICE;
  const n = colere ? 5 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    const pose = { x: e.x - 50, y: SOL - 60, vx: -vitesse, vy: 0, g: 0, reste: 500 };
    ajouterTir(m, { type: 'malefice', ami: false, ...pose, phase: (pas / ecart) * 2.2 });
    annoncer(m, 'malefice', pose.x, pose.y);
  }
  return pas >= ecart * (n - 1) + 40;
};

/** Un chou énorme roule vers nous. Assez de tirs, et il repart d'où il vient. */
const catapulter: Attaque = (m, e, pas, colere) => {
  const { vitesse, vie, r, ecart } = CHOU;
  const n = colere ? 3 : 2;
  if (pas % ecart === 0 && pas < ecart * n) {
    const pose = { x: e.x - 60, y: SOL - 90, vx: -vitesse, vy: -2, g: 0.2, reste: 900 };
    ajouterTir(m, { type: 'chou-geant', ami: false, ...pose, roule: true, vie, large: r * 2 });
    annoncer(m, 'chou-geant', pose.x, pose.y);
  }
  return pas >= ecart * (n - 1) + 60;
};

/** Le roi lance sa couronne : elle rebondit partout dans la salle, puis revient sur sa tête. */
const lancerCouronne: Attaque = (m, e, pas) => {
  if (pas === 0) {
    const { v, duree } = COURONNE;
    const pose = { x: e.x - 56, y: e.y - 96, vx: -v * 0.86, vy: v * 0.52, g: 0 };
    ajouterTir(m, { type: 'couronne', ami: false, ...pose, reste: duree });
    annoncer(m, 'couronne', pose.x, pose.y);
  }
  return pas > 0 && !m.tirs.some((t) => t.type === 'couronne');
};

/** Un mur de feu avec une seule ouverture : en bas on ne saute pas, en haut on saute à travers. */
const murer: Attaque = (m, e, pas, colere) => {
  const { attend, vitesse, ecart } = MUR;
  const n = colere ? 4 : 3;
  if (pas % ecart === 0 && pas < ecart * n) {
    // Jamais trois fois la même ouverture : on regarde avant de sauter.
    const haut = Math.abs(e.coups) >= 2 ? e.coups < 0 : hasard(m) < 0.5;
    e.coups = haut ? Math.max(1, e.coups + 1) : Math.min(-1, e.coups - 1);
    const pose = { x: e.x - 70, y: SOL - 40, vx: -vitesse, vy: 0, g: 0, reste: 900 };
    ajouterTir(m, { type: 'mur', ami: false, ...pose, attend, ...(haut && { gros: true }) });
    annoncer(m, 'mur', pose.x, pose.y);
  }
  if (pas < ecart * (n - 1) + attend + 60) return false;
  e.coups = 0;
  return true;
};

/** Ses ailes soufflent, et des flammes volent avec le vent. */
const battre: Attaque = (m, e, pas, colere) => {
  if (pas % 40 === 8) volee('flamme-piment', 1)(m, e, 0, false);
  return souffler(-ATTAQUES.souffle * 0.8, 140)(m, e, pas, colere);
};

// --- Leurs fiches -------------------------------------------------------------------------------

export const FICHES_CHATEAU: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Chevalier-Panais : ses herses tombent en cadence, et il charge à cheval de bois. */
  panais: {
    place: 72,
    suite: ['canon', 'charge', 'frappe', 'canon', 'charge'],
    enRoute: { charge: foncer(7.4) },
    surPlace: { canon: herses, frappe: ondes(2) },
    renfort: { appeler: parLaGauche('chevalier'), max: 1 },
  },
  /** Archer-Poireau : une pluie de flèches, avec un seul endroit au sec. */
  archer: {
    place: 66,
    suite: ['canon', 'lance', 'frappe', 'canon', 'lance'],
    surPlace: { canon: rideau, lance: volee('carreau', 4), frappe: jaillir('geyser', 5) },
    renfort: { appeler: parLaGauche('chauve', CHAUVE.altitude), max: 1 },
  },
  /** Chef-Tomate : la soupe déborde, il faut monter sur le pain. */
  cuistot: {
    place: 74,
    suite: ['canon', 'lance', 'frappe', 'canon', 'rugit'],
    surPlace: {
      canon: servir,
      lance: pluie('potion', 6, [40, 100]),
      frappe: ondes(3, 66, 56),
      rugit: jaillir('geyser', 5),
    },
    renfort: { appeler: parLaGauche('mimic'), max: 1 },
  },
  /** Geôlier-Radis noir : ses cages nous cherchent, ses clés pleuvent. */
  geolier: {
    place: 76,
    suite: ['canon', 'lance', 'frappe', 'canon', 'charge'],
    enRoute: { charge: foncer(7.2) },
    surPlace: { canon: encager, lance: pluie('cle', 6, [30, 96]), frappe: ondes(3, 70, 54) },
    renfort: { appeler: parLaGauche('mimic'), max: 1 },
  },
  /** Sorcière-Champignon : ses sortilèges ondulent, ses potions tombent du balai. */
  sorciere: {
    place: 70,
    repose: 14,
    suite: ['lance', 'rugit', 'frappe', 'lance', 'rugit'],
    enRoute: { rugit: semer('potion', POTIONS) },
    surPlace: { lance: maudire, frappe: jaillir('geyser', 5, 20) },
    renfort: { appeler: duCiel('apprenti'), max: 1 },
  },
  /** Catapulte-Chou : on lui renvoie ses gros choux. */
  catapulte: {
    place: 78,
    suite: ['canon', 'lance', 'charge', 'canon', 'frappe'],
    enRoute: { charge: foncer(7) },
    surPlace: {
      canon: catapulter,
      lance: pluie('petit-chou', 6, [44, 84], { elan: 6.4, ecart: 16 }),
      frappe: ondes(3, 70, 54),
    },
    renfort: { appeler: parLaGauche('chevalier'), max: 1 },
  },
  /** Roi Romanesco : sa couronne rebondit, son sceptre fait trembler la salle. */
  romanesco: {
    place: 76,
    suite: ['canon', 'frappe', 'rugit', 'canon', 'lance'],
    surPlace: {
      canon: lancerCouronne,
      frappe: ondes(3, 66, 54),
      rugit: jaillir('geyser', 6, 20),
      lance: volee('sort', 5),
    },
    renfort: { appeler: duCiel('apprenti'), max: 1 },
  },
  /** Dragon-Piment : des murs de feu, et une seule porte dedans. */
  dragon: {
    place: 84,
    suite: ['canon', 'lance', 'souffle', 'canon', 'frappe', 'rugit'],
    enRoute: { rugit: semer('braise', { ...POTIONS, haut: 168 }) },
    surPlace: {
      canon: murer,
      lance: pluie('braise', 7, [60, 90], { elan: 6, ecart: 16 }),
      souffle: battre,
      frappe: ondes(3, 66, 54),
    },
    renfort: { appeler: parLaGauche('chauve', CHAUVE.altitude), max: 1 },
  },
};
