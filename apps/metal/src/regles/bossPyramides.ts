import { ajouterEnnemi, ajouterTir, blesser, POT_TOMBE } from './avancer';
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
import { lancer, passer } from './ennemis';
import { borner, hasard } from './monde';
import {
  ATTAQUES,
  BANDE,
  BOULE_OR,
  CUILLERE,
  DARD,
  LARME,
  MACHOIRE,
  POT,
  ROULANT,
  RUNE,
  SCARABEE,
  SEMIS,
  SOL,
  VAUTOUR,
  VENIN,
  type TypeEnnemi,
} from './reglages';
import type { Ennemi, Monde, TypeTir } from './types';

/** Les huit boss du désert, chacun avec une attaque qu'on ne voit nulle part ailleurs. */

/** Annonce un tir : le son et l'éclair. */
const annoncer = (m: Monde, quoi: TypeTir, x: number, y: number): void => {
  m.evenements.push({ type: 'tirEnnemi', quoi, x, y });
};
/** Ce qui frappe là où était le héros, jamais dans les pattes du boss. */
const ici = (m: Monde, e: Ennemi, marge: number): number =>
  Math.max(m.camera + 30, Math.min(e.x - marge, m.joueur.x));
/** Un coup sur son repère, qui sort du sol ou tombe droit. */
function marquerIci(
  m: Monde,
  type: 'dard' | 'machoire' | 'rune',
  x: number,
  reste: number,
  plus: { large?: number; gros?: boolean } = {},
): void {
  const pose = { x, y: SOL - 10, vx: 0, vy: 0, g: 0 };
  ajouterTir(m, { type, ami: false, ...pose, reste, cible: x, ...plus });
}

// --- Leurs attaques à eux -----------------------------------------------------------------------

/** La queue du scorpion passe par-dessus sa tête et plante son dard, coup après coup. */
const piquer: Attaque = (m, e, pas, colere) => {
  const { alerte, duree, ecart } = DARD;
  const n = colere ? 5 : 3;
  if (pas % ecart === 0 && pas < ecart * n) marquerIci(m, 'dard', ici(m, e, 84), alerte + duree);
  return pas >= ecart * n + 16;
};

/** Le crocodile plonge dans le sable, et sa gueule en sort sous les pattes du héros. */
const plonger: Attaque = (m, e) => {
  const { alerte, duree, ecart } = MACHOIRE;
  const colere = e.vie < e.vieMax / 2;
  const pas = e.t - 36;
  const n = colere ? 4 : 3;
  if (e.t === 6) m.evenements.push({ type: 'impact', x: e.x, y: SOL });
  if (pas >= 0 && pas % ecart === 0 && pas < ecart * n)
    marquerIci(m, 'machoire', ici(m, e, 0), alerte + duree);
  return pas >= ecart * n + 24;
};

/** Des larmes de crocodile : elles rebondissent, une petite à sauter, une grande à laisser passer. */
const pleurer: Attaque = (m, e, pas, colere) => {
  const { vitesse, ecart, petit, grand } = LARME;
  const n = colere ? 6 : 4;
  if (pas % ecart === 0 && pas < ecart * n) {
    const haut = (pas / ecart) % 2 === 1;
    const pose = { x: e.x - 84, y: SOL - ROULANT.r - 1, vx: -vitesse, vy: -(haut ? grand : petit) };
    const vie = { g: ROULANT.gravite, reste: 400, roule: true };
    ajouterTir(m, { type: 'larme', ami: false, ...pose, ...vie, ...(haut && { gros: haut }) });
    annoncer(m, 'larme', pose.x, pose.y);
  }
  return pas >= ecart * (n - 1) + 30;
};

/** Le génie fait flotter des pots au-dessus de tout le monde, puis les lâche en file. */
const jongler: Attaque = (m, e, pas) => {
  const debut = m.camera + 36;
  const n = Math.floor((e.x - 70 - debut) / POT.pas) + 1;
  if (pas === 0) {
    // Une fois de gauche à droite, une fois de droite à gauche.
    const retour = e.tour % 2 === 0;
    for (let i = 0; i < n; i++) {
      const x = debut + i * POT.pas;
      const reste = POT_TOMBE + POT.attend + (retour ? n - 1 - i : i) * POT.suite;
      ajouterTir(m, { type: 'pot', ami: false, x, y: POT.y, vx: 0, vy: 0, g: 0, reste, cible: x });
    }
    annoncer(m, 'pot', e.x, e.y - 90);
  }
  return pas >= POT.attend + n * POT.suite + 30;
};

/** Il souffle, et des petits cailloux volent avec le vent. */
const tempete =
  (type: 'caillou', duree = 150): Attaque =>
  (m, e, pas, colere) => {
    if (pas % 36 === 8) volee(type, 1)(m, e, 0, false);
    return souffler(-ATTAQUES.souffle * 0.8, duree)(m, e, pas, colere);
  };

/** L'énigme du sphinx : les dalles s'allument, une sur trois est la bonne. On y court. */
const enigme: Attaque = (m, e, pas, colere) => {
  const { alerte, duree, l, tour } = RUNE;
  const n = colere ? 3 : 2;
  if (pas % tour === 0 && pas < tour * n) {
    const debut = m.camera + 4;
    const dalles = Math.ceil((e.x - 20 - debut) / l - 0.5);
    const chez = borner(Math.floor((m.joueur.x - debut) / l), 0, dalles - 1);
    // Jamais celle où l'on est déjà, toujours une voisine : même Chocolat a le temps d'y courir.
    const voisines = [chez - 1, chez + 1].filter((i) => i >= 0 && i < dalles);
    const bonne = voisines[Math.floor(hasard(m) * voisines.length)]! % 3;
    for (let i = 0; i < dalles; i++)
      marquerIci(m, 'rune', debut + (i + 0.5) * l, alerte + duree, {
        large: l,
        gros: i % 3 === bonne,
      });
    annoncer(m, 'pot', e.x, e.y - 60);
  }
  return pas >= tour * n;
};

/** Où en est la bandelette géante : jusqu'où elle est déroulée, et dans combien de pas elle claque. */
export function bande(m: Monde, e: Ennemi): { bout: number; avant: number } | null {
  if (e.type !== 'momiarque' || e.etat !== 'canon') return null;
  const pas = e.t - ATTAQUES.visee;
  if (pas < 0) return null;
  const { deroule, temps, claque, tour } = BANDE;
  const t = pas % tour;
  const avant = deroule + temps * 3 - t;
  if (avant < -claque) return null;
  const long = (e.x - 40 - m.camera + 10) * Math.min(1, t / deroule);
  return { bout: e.x - 40 - long, avant };
}
/** Elle se déroule par terre, tremble trois fois, et claque d'un coup : il faut être en l'air. */
const claquer: Attaque = (m, e, pas, colere) => {
  const b = bande(m, e);
  const j = m.joueur;
  if (b) {
    const { temps } = BANDE;
    if (b.avant > 0 && b.avant <= temps * 3 && b.avant % temps === 0)
      m.evenements.push({ type: 'fissure', x: e.x - 60, y: SOL });
    if (b.avant === 0) m.evenements.push({ type: 'frappe', x: e.x - 60, y: SOL });
    if (b.avant <= 0 && !j.ko && j.y > SOL - 12 && j.x < e.x) blesser(m, 1, 1);
  }
  return pas >= BANDE.tour * (colere ? 3 : 2) - 10;
};

/** Le cobra crache en éventail. Tout tombe en même temps : on se glisse entre deux gouttes. */
const eventail: Attaque = (m, e, pas, colere) => {
  const { elan, gravite: g, ecart, tour, h } = VENIN;
  const n = colere ? 4 : 3;
  if (pas % tour === 0 && pas < tour * n) {
    const [x, y] = [e.x - 34, SOL - h];
    // La première goutte vise le héros ; la salve d'après tombe là où il s'est mis à l'abri.
    const debut = m.joueur.x - Math.ceil((m.joueur.x - m.camera) / ecart) * ecart;
    for (let but = debut; but < e.x - 60; but += ecart)
      if (but > m.camera - 10) lancer(m, 'venin', x, y, but, elan, g);
  }
  return pas >= tour * n;
};

/** La boule d'or du scarabée roule jusqu'au bord et revient dans ses pattes : deux sauts. */
const bouler: Attaque = (m, e, pas, colere) => {
  const n = colere ? 2 : 1;
  if (pas % 84 === 0 && pas < 84 * n) {
    const { r, vitesse } = BOULE_OR;
    const pose = { x: e.x - 62, y: SOL - r, vx: -vitesse, vy: 0, g: 0.3, reste: 900 };
    ajouterTir(m, { type: 'boule-or', ami: false, ...pose, roule: true });
    annoncer(m, 'boule-or', pose.x, pose.y);
  }
  return pas > 84 * (n - 1) && !m.tirs.some((t) => t.type === 'boule-or');
};

/** Il s'envole en semant ce qu'il porte, sort par la gauche, et revient par la droite. */
export const semer =
  (type: Parameters<typeof lancer>[1], { haut, passage, ecart, gravite }: typeof SEMIS): Attaque =>
  (m, e, pas) => {
    e.y += borner(SOL - haut - e.y, -5, 5);
    if (pas < 0) return false;
    e.x -= passage;
    const large = e.x > m.camera + 20 && e.x < m.camera + m.largeurVue - 130;
    if (large && pas % ecart === 0) lancer(m, type, e.x, e.y + 4, e.x, 0, gravite);
    if (e.x > m.camera - 80) return false;
    [e.x, e.y] = [m.camera + m.largeurVue + 40, SOL];
    passer(e, 'arrive');
    return false;
  };

/** La cuillère du pharaon passe au-dessus des têtes, puis revient au ras du sol. */
const cuillere: Attaque = (m, e, pas, colere) => {
  const [n, ecart] = [colere ? 3 : 2, 80];
  if (pas % ecart === 0 && pas < ecart * n) {
    const { rappel, bord, haut } = CUILLERE;
    const x = e.x - 50;
    const vx = -Math.sqrt(2 * rappel * Math.max(60, x - m.camera - bord));
    const pose = { x, y: SOL - haut, vx, vy: 0, g: 0, reste: 600, rappel };
    ajouterTir(m, { type: 'cuillere', ami: false, ...pose });
    annoncer(m, 'cuillere', x, pose.y);
  }
  return pas > ecart * (n - 1) && !m.tirs.some((t) => t.type === 'cuillere');
};

/** Il lève les bras, et deux momies tombent du plafond, une à la fois. */
const reveiller: Attaque = (m, _, pas) => {
  if (pas % 50 === 0 && pas < 100 && m.ennemis.length < 3)
    ajouterEnnemi(m, 'momie', m.camera + m.largeurVue * (pas ? 0.55 : 0.18), -20);
  return pas >= 110;
};

// --- Leurs fiches -------------------------------------------------------------------------------

export const FICHES_PYRAMIDES: Partial<Record<TypeEnnemi, Fiche>> = {
  /** Scorpion-Céleri : son dard cherche nos pattes. Planté dans le sable, il ne se défend plus. */
  scorpion: {
    place: 80,
    suite: ['canon', 'charge', 'lance', 'canon', 'frappe'],
    enRoute: { charge: foncer(7) },
    surPlace: { canon: piquer, lance: pluie('caillou', 6, [40, 70]), frappe: ondes(2) },
    renfort: { appeler: parLaGauche('scarabee', SCARABEE.altitude), max: 1 },
  },
  /** Crocodile-Courgette : il plonge, il fonce, et il pleure pour de faux. */
  croco: {
    place: 100,
    suite: ['lance', 'disparait', 'charge', 'disparait'],
    enRoute: { charge: foncer(7.6, 0.6), disparait: plonger },
    surPlace: { lance: pleurer },
    renfort: { appeler: parLaGauche('jarre'), max: 1 },
  },
  /** Génie-Fenouil : ses pots flottent, son souffle repousse, sa magie nous suit. */
  genie: {
    place: 66,
    repose: 16,
    suite: ['rugit', 'lance', 'souffle', 'rugit', 'frappe'],
    surPlace: {
      rugit: jongler,
      lance: volee('or', 3),
      souffle: tempete('caillou'),
      frappe: jaillir('geyser', 5),
    },
    renfort: { appeler: parLaGauche('vautour', VAUTOUR.altitude), max: 1 },
  },
  /** Sphinx-Patate : il pose ses énigmes. Pendant qu'on cherche, il ne se méfie pas. */
  sphinx: {
    place: 78,
    suite: ['canon', 'frappe', 'souffle', 'canon', 'lance'],
    surPlace: {
      canon: enigme,
      frappe: ondes(3, 70, 56),
      souffle: tempete('caillou'),
      lance: pluie('caillou', 7, [30, 70], { elan: 6, ecart: 16 }),
    },
    renfort: { appeler: duCiel('okra'), max: 1 },
  },
  /** Momie-Navet géante : sa bandelette claque comme une corde à sauter. */
  momiarque: {
    place: 76,
    suite: ['canon', 'lance', 'charge', 'canon', 'rugit'],
    enRoute: { charge: foncer(7.2) },
    surPlace: {
      canon: claquer,
      lance: (m, e, pas, colere) => {
        const n = colere ? 4 : 3;
        if (pas % 50 === 0 && pas < 50 * n) rouleau(m, e);
        return pas >= 50 * (n - 1) + 24;
      },
      rugit: jaillir('geyser', 5),
    },
    renfort: { appeler: parLaGauche('momie'), max: 2 },
  },
  /** Cobra-Haricot : son venin tombe en éventail, et il mord d'un coup. */
  cobra: {
    place: 68,
    suite: ['canon', 'charge', 'rugit', 'canon', 'lance'],
    enRoute: { charge: foncer(8.2) },
    surPlace: {
      canon: eventail,
      rugit: jaillir('geyser', 5, 20),
      lance: volee('venin', 4),
    },
    renfort: { appeler: parLaGauche('vautour', VAUTOUR.altitude), max: 1 },
  },
  /** Scarabée-Aubergine d'or : sa boule roule et revient, et il pleut de l'or. */
  scarabor: {
    place: 74,
    suite: ['lance', 'rugit', 'charge', 'lance', 'frappe'],
    enRoute: { rugit: semer('or', SEMIS), charge: foncer(7.6) },
    surPlace: { lance: bouler, frappe: ondes(3, 62, 54) },
    renfort: { appeler: parLaGauche('scarabee', SCARABEE.altitude), max: 2 },
  },
  /** Pharaon-Butternut : sa cuillère revient toujours, et sa pyramide s'en mêle. */
  pharaon: {
    place: 78,
    suite: ['lance', 'frappe', 'rugit', 'lance', 'souffle', 'canon'],
    surPlace: {
      lance: cuillere,
      frappe: ondes(3, 66, 54),
      rugit: jaillir('geyser', 6, 20),
      souffle: tempete('caillou', 130),
      canon: reveiller,
    },
    renfort: { appeler: duCiel('gardien'), max: 1 },
  },
};

/** Un gros rouleau de bandelettes, à sauter. */
function rouleau(m: Monde, e: Ennemi): void {
  const pose = { x: e.x - 56, y: SOL - 30, vx: -ROULANT.vitesse, vy: 0, g: ROULANT.gravite };
  ajouterTir(m, { type: 'bandelette', ami: false, ...pose, reste: 400, roule: true });
  annoncer(m, 'bandelette', pose.x, pose.y);
}
