import { ajouterEnnemi, ajouterTir, blesser, toucheHeros } from './avancer';
import { AUTOUR, choisir, entrer, frapperSol } from './boss';
import { lancer, passer } from './ennemis';
import { borner, hasard } from './monde';
import { ATTAQUES, FEUILLE, GEYSER, PLAFOND, SOL, TENTACULE, type TypeEnnemi } from './reglages';
import type { Ennemi, EtatEnnemi, Monde, TypeTir } from './types';

/**
 * De quoi écrire un boss en peu de lignes : ses attaques, prises dans cette boîte à outils ou
 * faites pour lui, et l'ordre où il les joue. Chaque attaque commence par un signal (`visee`).
 */

/** `pas` part de la fin du signal (négatif pendant). Rend vrai quand l'attaque est finie. */
export type Attaque = (m: Monde, e: Ennemi, pas: number, colere: boolean) => boolean;
export interface Fiche {
  /** Sa place, depuis le bord droit de l'écran. */
  place: number;
  suite: readonly EtatEnnemi[];
  /** Il attend à sa place : quand l'attaque est finie, il se repose. */
  surPlace?: Partial<Record<EtatEnnemi, Attaque>>;
  /** Il se déplace : quand l'attaque est finie, il revient à sa place. */
  enRoute?: Partial<Record<EtatEnnemi, Attaque>>;
  /** Il nage ou il vole : la hauteur de son repos au-dessus du sol. */
  repose?: number;
  /** Furieux, il appelle de l'aide, au plus tant de légumes à la fois. */
  renfort?: { appeler: (m: Monde, tour: number) => void; max: number };
}

export const glisser = (de: number, but: number, v: number, part = 0.12): number =>
  de + borner((but - de) * part, -v, v);

export function conduire(m: Monde, e: Ennemi, f: Fiche): void {
  const r = ATTAQUES;
  const colere = e.vie < e.vieMax / 2;
  const place = m.camera + m.largeurVue - f.place;
  const repos = SOL - (f.repose ?? 0);
  if (e.etat === 'recule') {
    e.y = glisser(e.y, repos, 5);
    e.x = Math.min(place, e.x + r.retour);
    if (e.x >= place) passer(e, 'attente');
    return;
  }
  const route = f.enRoute?.[e.etat];
  if (route) {
    // Déjà à sa place, il n'a pas à revenir : ce pas-là blesserait celui qui l'a bien esquivé.
    if (m.fin === 0 && route(m, e, e.t - r.visee, colere))
      passer(e, e.x >= place && e.y === repos ? 'attente' : 'recule');
    return;
  }
  if (e.etat === 'arrive') e.y = repos;
  if (entrer(m, e, place, r.recul)) return;
  if (f.repose) e.y = glisser(e.y, repos + Math.sin(m.t / 24) * 6, 4);
  if (e.etat === 'attente') {
    if (!choisir(e, colere ? r.repos * 0.65 : r.repos, f.suite)) return;
    if (['aspire', 'souffle'].includes(f.suite[(e.tour - 1) % f.suite.length]!))
      m.evenements.push({ type: 'rafale' });
    if (colere && f.renfort && e.tour % 4 === 3 && m.ennemis.length <= f.renfort.max)
      f.renfort.appeler(m, e.tour);
    return;
  }
  const pas = e.t - r.visee;
  if (pas >= 0 && f.surPlace?.[e.etat]?.(m, e, pas, colere)) passer(e, 'attente');
}

// --- Les renforts -------------------------------------------------------------------------------

/** Il arrive en courant du bord gauche, ou à la nage à cette hauteur. */
export const parLaGauche =
  (type: TypeEnnemi, h = 0) =>
  (m: Monde): void => {
    ajouterEnnemi(m, type, m.camera - 24, SOL - h);
  };
export const duCiel =
  (type: TypeEnnemi) =>
  (m: Monde): void => {
    ajouterEnnemi(m, type, m.camera + m.largeurVue * 0.2, -20);
  };

// --- La boîte à outils --------------------------------------------------------------------------

/** Il frappe le sol : des ondes à sauter. */
export const ondes =
  (coups = 2, devant = 66, ecart: number = ATTAQUES.ecartOndes): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 1 : coups;
    if (pas % ecart === 0 && pas < ecart * n) frapperSol(m, e.x - devant, -1);
    return pas >= ecart * (n - 1) + 34;
  };

/** Le n-ième coup autour du héros, jamais dans le boss : il reste toujours un trou. */
const autour = (m: Monde, e: Ennemi, n: number): number =>
  Math.min(e.x - 72, m.joueur.x + AUTOUR[n % 5]! + (hasard(m) - 0.5) * 16);

/** Une pluie de tirs en cloche, chacun sur son repère. */
export const pluie =
  (
    type: Parameters<typeof lancer>[1],
    coups: number,
    [dx, dy]: readonly [number, number],
    { ecart = 18, elan = 5.5, g = 0.13 } = {},
  ): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 2 : coups;
    if (pas % ecart === 0) lancer(m, type, e.x - dx, e.y - dy, autour(m, e, pas / ecart), elan, g);
    return pas >= ecart * (n - 1);
  };

/** Le sol bouillonne autour du héros, puis des jets (ou des tentacules) en sortent. */
export const jaillir =
  (type: 'geyser' | 'tentacule', coups: number, ecart = 22): Attaque =>
  (m, e, pas, colere) => {
    const n = colere ? coups + 2 : coups;
    if (pas % ecart === 0 && pas < ecart * n) {
      const x = autour(m, e, pas / ecart);
      const { alerte, duree } = type === 'geyser' ? GEYSER : TENTACULE;
      const reste = alerte + duree;
      ajouterTir(m, { type, ami: false, x, y: SOL - 10, vx: 0, vy: 0, g: 0, reste, cible: x });
    }
    return pas >= ecart * (n - 1) + 40;
  };

/** Des tirs qui filent tout droit, un en bas (on saute), un en haut (on reste au sol). */
export const volee =
  (
    type: TypeTir,
    coups: number,
    vitesse: number = FEUILLE.vitesse,
    ecart: number = FEUILLE.ecart,
  ): Attaque =>
  (m, e, pas, colere) => {
    const { bas, haut } = FEUILLE;
    const n = colere ? coups + 2 : coups;
    if (pas % ecart === 0 && pas < ecart * n) {
      const y = SOL - ((pas / ecart) % 3 === 2 ? haut : bas);
      const tir = { x: e.x - 50, y, vx: -vitesse, vy: 0, g: 0, reste: 400 };
      ajouterTir(m, { type, ami: false, ...tir });
      m.evenements.push({ type: 'tirEnnemi', quoi: type, x: tir.x, y });
    }
    return pas >= ecart * (n - 1) + 30;
  };

/** Il traverse tout l'écran là-haut et lâche ce qu'il porte, chaque coup sur son repère. */
export const survoler =
  (
    type: Parameters<typeof lancer>[1],
    { haut, passage, ecart, gravite }: Record<'haut' | 'passage' | 'ecart' | 'gravite', number>,
  ): Attaque =>
  (m, e, pas) => {
    e.y = glisser(e.y, SOL - haut, 5, 0.14);
    if (pas < 0) return false;
    e.x -= passage;
    const large = e.x > m.camera + 20 && e.x < m.camera + m.largeurVue - 130;
    if (large && pas % ecart === 0) lancer(m, type, e.x, e.y + 4, e.x, 0, gravite);
    return e.x < m.camera + 70;
  };

/** Il fonce au ras du sol, et s'arrête à temps : il reste toujours de la place derrière. */
export const foncer =
  (vitesse: number, jusque = 0.47): Attaque =>
  (m, e, pas) => {
    if (pas < ATTAQUES.gratte) return false;
    e.x -= vitesse;
    if (e.x > m.camera + m.largeurVue * jusque) return false;
    m.evenements.push({ type: 'frappe', x: e.x - 50, y: SOL });
    return true;
  };

/** Il se met à la hauteur du héros, s'arrête (la ligne montre son chemin), puis traverse l'écran. */
export const filer =
  (vitesse: number): Attaque =>
  (m, e) => {
    const { suit, signal } = ATTAQUES;
    if (e.t < suit) {
      e.ancre = borner(m.joueur.y - 6, PLAFOND + 70, SOL - 8);
      e.y = glisser(e.y, e.ancre, 4, 0.2);
    }
    if (e.t < suit + signal) return false;
    e.x -= vitesse;
    return e.x < m.camera + 70;
  };

/** L'air (ou l'eau) pousse le héros : vers lui si `force` est positive, et sa bouche fait mal. */
export const souffler =
  (force: number, duree: number): Attaque =>
  (m, e, pas, colere) => {
    if (pas >= duree) return true;
    m.vent = Math.min(1, pas / 20) * force * (colere ? 1.2 : 1);
    if (force > 0 && toucheHeros(m, e.x - 56, SOL - 60, 26, 60)) blesser(m, 1, 1);
    return false;
  };

/** Là où il va retomber. */
export const chute = (e: Ennemi): number => e.x + e.vx * (ATTAQUES.vol - e.t);

/**
 * Il se tasse, bondit sur le héros et fait trembler le sol des deux côtés, `coups` fois de suite,
 * puis rentre d'un dernier bond. Donne ses quatre états.
 */
export const bondir = (
  coups: number,
  hauteur: number,
  place: number,
  devant = 56,
): Partial<Record<EtatEnnemi, Attaque>> => {
  const r = ATTAQUES;
  const voler = (e: Ennemi): boolean => {
    const part = e.t / r.vol;
    e.x += e.vx;
    e.y = SOL - 4 * hauteur * part * (1 - part);
    if (part < 1) return false;
    e.y = SOL;
    return true;
  };
  return {
    elan(m, e) {
      if (e.t < r.accroupi) return false;
      const droite = m.camera + m.largeurVue - place - 40;
      // Jamais tout au bord : dans le coin gauche, il ne nous écrase pas.
      e.vx = (borner(m.joueur.x, m.camera + devant + 60, droite) - e.x) / r.vol;
      passer(e, 'bond');
      return false;
    },
    bond(m, e, _, colere) {
      if (!voler(e)) return false;
      // Seul le dernier bond fait deux ondes : entre deux, on a le temps de courir.
      if (e.coups + 1 >= (colere ? coups + 1 : coups)) {
        frapperSol(m, e.x - devant, -1);
        frapperSol(m, e.x + devant, 1);
      } else m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
      passer(e, 'pose');
      return false;
    },
    pose(m, e, _, colere) {
      if (e.t < r.pose) return false;
      if (++e.coups < (colere ? coups + 1 : coups)) {
        passer(e, 'elan');
        return false;
      }
      e.coups = 0;
      e.vx = (m.camera + m.largeurVue - place - e.x) / r.vol;
      passer(e, 'saute');
      return false;
    },
    saute(m, e) {
      if (!voler(e)) return false;
      m.evenements.push({ type: 'frappe', x: e.x, y: SOL });
      return true;
    },
  };
};
