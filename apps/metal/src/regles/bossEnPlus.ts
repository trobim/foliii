import { ajouterEnnemi, ajouterTir, blesser, toucheHeros } from './avancer';
import {
  bondir,
  conduire,
  duCiel,
  filer,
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
import { frapperSol } from './boss';
import { FICHES_CHATEAU } from './bossChateau';
import { FICHES_DETOURS } from './bossDetours';
import { FICHES_FETE } from './bossFete';
import { FICHES_NEON } from './bossNeon';
import { FICHES_PYRAMIDES } from './bossPyramides';
import { roulerRocher } from './legumesDinos';
import { tomberStalactite } from './pieges';
import { ANCRE, ATTAQUES, COU, MURENE, PTERO, SOL, TORTUE, type TypeEnnemi } from './reglages';
import type { Ennemi, Monde } from './types';

/**
 * Les boss arrivés après coup dans la mer et chez les dinosaures : chaque niveau finit par le sien
 * (demande de Fabio, 25 décembre 2026).
 */

// --- Leurs attaques à eux -----------------------------------------------------------------------

/** La tortue rentre dans sa carapace et roule jusqu'au bord, puis revient : on la saute deux fois. */
const toupie: Attaque = (m, e, pas, colere) => {
  if (pas < 0) return false;
  if (pas === 0) e.vx = -(colere ? TORTUE.roule * 1.15 : TORTUE.roule);
  e.x += e.vx;
  if (e.vx < 0 && e.x < m.camera + 50) {
    e.vx = -e.vx;
    m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
  }
  return e.vx > 0 && e.x >= m.camera + m.largeurVue - TORTUE.place;
};

/** Où en est la morsure de la murène : sa ligne, et jusqu'où va sa tête (null : elle vise encore). */
export function morsure(m: Monde, e: Ennemi): { y: number; bout: number | null } | null {
  if (e.type !== 'murene' || e.etat !== 'canon' || e.ancre === undefined) return null;
  const { signal, allonge, tient } = MURENE;
  const loin = e.x - m.camera - 20;
  const part = e.t - signal;
  if (part < 0) return { y: e.ancre, bout: null };
  const aller = Math.ceil(loin / allonge);
  const reste = part < aller + tient ? part : 2 * aller + tient - part;
  return { y: e.ancre, bout: e.x - Math.max(0, Math.min(loin, reste * allonge)) };
}
/** Elle vise en bas (on passe dessus) puis en haut (on reste au fond), et s'étire d'un coup. */
const mordre: Attaque = (m, e) => {
  if (e.t === 1) e.ancre = SOL - (e.tour % 3 === 0 ? MURENE.haut : MURENE.bas);
  const etat = morsure(m, e);
  if (!etat || etat.bout === null) return false;
  const l = e.x - etat.bout;
  if (toucheHeros(m, etat.bout + l / 2, etat.y, l / 2, MURENE.demi)) blesser(m, 1, 1);
  return e.t > MURENE.signal + 4 && l <= 0;
};

/** L'ancre glisse au ras du sol au bout de sa chaîne, ralentit, et revient : deux sauts. */
const jeterAncre: Attaque = (m, e, pas) => {
  if (pas === 0) {
    const { vitesse, rappel, h } = ANCRE;
    const pose = { x: e.x - 60, y: SOL - h, vx: -vitesse, vy: 0, g: 0, reste: 600, rappel };
    ajouterTir(m, { type: 'ancre', ami: false, ...pose });
    m.evenements.push({ type: 'tirEnnemi', quoi: 'ancre', x: pose.x, y: pose.y });
  }
  return pas > 0 && !m.tirs.some((t) => t.type === 'ancre');
};

/** Il tape du pied : le plafond de l'épave lâche ses pointes, une à la fois, sur des repères. */
const plafond: Attaque = (m, e, pas, colere) => {
  const coups = colere ? 7 : 5;
  if (pas === 0) m.evenements.push({ type: 'frappe', x: e.x - 40, y: SOL });
  if (pas % 20 === 0) {
    const x = Math.min(e.x - 72, m.joueur.x + [0, -95, 95, -190, 190][(pas / 20) % 5]!);
    tomberStalactite(m, x, -30, x);
  }
  return pas >= 20 * (coups - 1) + 20;
};

/** Le long cou s'abat devant lui, et la secousse continue toute seule. La tête au sol, il a mal. */
const abattre: Attaque = (m, e, pas, colere) => {
  const { loin, pres, dure, ecart } = COU;
  const n = colere ? 3 : 2;
  const coup = pas % ecart;
  // La secousse part de sous le cou : juste hors de portée, on a encore le temps de sauter.
  if (pas < ecart * n && coup === 0) frapperSol(m, e.x - pres - 20, -1);
  const milieu = e.x - (loin + pres) / 2;
  if (pas < ecart * n && coup < dure && toucheHeros(m, milieu, SOL - 20, (loin - pres) / 2, 20))
    blesser(m, 1, 1);
  return pas >= ecart * (n - 1) + dure + 20;
};

/** Elle lance ses œufs : le dernier éclot. */
const couvee: Attaque = (m, e, pas, colere) => {
  const fini = pluie('coquille', 4, [30, 118], { elan: 5, g: 0.12 })(m, e, pas, colere);
  if (fini && m.ennemis.length < 3) ajouterEnnemi(m, 'oeuf', m.camera + m.largeurVue * 0.35, -20);
  return fini;
};

/** Sa trompe souffle, et des pierres roulent avec le vent. */
const trompe: Attaque = (m, e, pas, colere) => {
  if (pas % 62 === 0 && pas < 130) roulerRocher(m, e.x - 60, SOL - 60);
  return souffler(-ATTAQUES.souffle, 150)(m, e, pas, colere);
};

// --- Leurs fiches -------------------------------------------------------------------------------

export const FICHES: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Tortue-Artichaut : sa carapace arrête tout, sauf quand elle l'ouvre pour jeter ses feuilles. */
  tortue: {
    place: TORTUE.place,
    suite: ['charge', 'lance', 'frappe', 'charge', 'lance'],
    enRoute: { charge: toupie },
    surPlace: { lance: pluie('feuille', 6, [6, 70], { elan: 6 }), frappe: ondes(2) },
    renfort: { appeler: duCiel('crabe'), max: 2 },
  },
  /** Murène-Daikon : elle s'étire hors de son trou pour mordre, en bas puis en haut. */
  murene: {
    place: 44,
    suite: ['canon', 'lance', 'canon', 'rugit'],
    enRoute: { canon: mordre },
    surPlace: {
      lance: pluie('perle', 5, [50, 96]),
      rugit: jaillir('tentacule', 4),
    },
    renfort: { appeler: parLaGauche('meduse', 120), max: 1 },
  },
  /** Capitaine Rutabaga : son ancre part et revient, et l'épave tremble à chaque coup. */
  rutabaga: {
    place: 82,
    suite: ['canon', 'rugit', 'frappe', 'canon', 'lance'],
    surPlace: {
      canon: jeterAncre,
      rugit: plafond,
      frappe: ondes(2),
      lance: pluie('grenade', 5, [30, 110]),
    },
    renfort: { appeler: duCiel('matelot'), max: 2 },
  },
  /** Baleine-Aubergine : elle avale l'eau, souffle des jets, et fait des plats sur le héros. */
  baleine: {
    place: 96,
    suite: ['aspire', 'rugit', 'elan', 'lance'],
    surPlace: {
      aspire: souffler(ATTAQUES.souffle, 130),
      rugit: jaillir('geyser', 5),
      lance: pluie('perle', 6, [60, 60]),
    },
    enRoute: bondir(1, 130, 96, 70),
    renfort: { appeler: parLaGauche('requin', 110), max: 1 },
  },
  /** Baudroie-Céleri : elle éteint sa lampe et fonce dans le noir ; allumée, elle attire des orbes. */
  baudroie: {
    place: 90,
    repose: 20,
    suite: ['charge', 'lance', 'charge', 'rugit'],
    enRoute: { charge: filer(6.8) },
    surPlace: {
      lance: (m, e, pas, colere) => {
        const n = colere ? 4 : 3;
        if (pas % 34 === 0 && pas < 34 * n) lueur(m, e);
        return pas >= 34 * (n - 1) + 20;
      },
      rugit: pluie('perle', 6, [40, 110]),
    },
    renfort: { appeler: parLaGauche('meduse', 120), max: 1 },
  },
  /** Chef Rhubarbe : il bondit deux fois de suite, et sa crête lance des feuilles. */
  rhubarbe: {
    place: 78,
    suite: ['elan', 'lance', 'charge', 'rugit'],
    enRoute: { charge: foncer(7), ...bondir(2, 120, 78) },
    surPlace: { lance: volee('feuille', 3), rugit: pluie('feuille', 6, [10, 110], { elan: 6 }) },
    renfort: { appeler: parLaGauche('raptor'), max: 2 },
  },
  /** Maman Patate-Douce : on a dérangé ses œufs. Le dernier lancé éclot. */
  maman: {
    place: 80,
    suite: ['lance', 'charge', 'frappe', 'lance', 'frappe'],
    enRoute: { charge: foncer(6) },
    surPlace: { lance: couvee, frappe: ondes(3, 60, 52) },
  },
  /** Diplo-Poireau : son cou s'abat, et ses pas réveillent les geysers. */
  diplo: {
    place: 84,
    suite: ['frappe', 'rugit', 'lance', 'frappe', 'rugit'],
    surPlace: {
      frappe: abattre,
      rugit: jaillir('geyser', 5),
      lance: (m, e, pas, colere) => {
        const n = colere ? 4 : 3;
        if (pas % 54 === 0) roulerRocher(m, e.x - 60, SOL - 60);
        return pas >= 54 * (n - 1);
      },
    },
    renfort: { appeler: parLaGauche('ptero', PTERO.altitude), max: 1 },
  },
  /** Spino-Blette : sa voile s'allume, et ses feuilles partent en rafale. */
  spino: {
    place: 86,
    suite: ['rugit', 'charge', 'lance', 'charge'],
    enRoute: { charge: foncer(7.2) },
    surPlace: {
      rugit: volee('feuille', 5),
      lance: pluie('feuille', 7, [0, 110], { elan: 6.5, ecart: 16 }),
    },
    renfort: { appeler: parLaGauche('ptero', PTERO.altitude), max: 1 },
  },
  /** Mammouth-Radis : il crache du goudron qui colle, souffle des pierres, et fonce. */
  mammouth: {
    place: 92,
    suite: ['lance', 'frappe', 'souffle', 'charge'],
    enRoute: { charge: foncer(6.4) },
    surPlace: {
      lance: pluie('goudron', 4, [70, 60], { ecart: 24 }),
      frappe: ondes(3),
      souffle: trompe,
    },
    renfort: { appeler: parLaGauche('raptor'), max: 2 },
  },
};

/** Une lueur qui suit le héros ; un tir l'éteint. */
function lueur(m: Monde, e: Ennemi): void {
  const [x, y] = [e.x - 60, e.y - 80];
  const v = 2.1;
  const a = Math.atan2(m.joueur.y - 24 - y, m.joueur.x - x);
  const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v];
  ajouterTir(m, { type: 'orbe', ami: false, x, y, vx, vy, g: 0, reste: 250, vie: 1 });
  m.evenements.push({ type: 'tirEnnemi', quoi: 'orbe', x, y });
}

const TOUTES: Partial<Record<TypeEnnemi, Fiche>> = {
  ...FICHES,
  ...FICHES_NEON,
  ...FICHES_PYRAMIDES,
  ...FICHES_CHATEAU,
  ...FICHES_FETE,
  ...FICHES_DETOURS,
};
export const avancerFiche = (m: Monde, e: Ennemi): void => conduire(m, e, TOUTES[e.type]!);

/** Quand il a plus mal : la carapace ouverte, la gueule grande ouverte ou la tête au sol. */
export function grandOuvert(e: Ennemi): boolean {
  if (e.type === 'tortue') return e.etat === 'lance';
  if (['baleine', 'essoreuse'].includes(e.type)) return e.etat === 'aspire';
  // Porte ouverte, à bout de fil ou les bras en l'air : la ville néon a ses points faibles aussi.
  if (e.type === 'metro') return e.etat === 'lance';
  if (e.type === 'araignee') return e.etat === 'pose';
  // Le dard planté dans le sol, le sphinx qui attend la réponse, la marmite renversée, le canon vide : on en profite.
  if (['scorpion', 'sphinx', 'cuistot', 'hommecanon'].includes(e.type)) return e.etat === 'canon';
  if (e.type === 'diplo')
    return (
      e.etat === 'frappe' && e.t > ATTAQUES.visee && (e.t - ATTAQUES.visee) % COU.ecart <= COU.dure
    );
  return false;
}
