/**
 * Règles pures de « La course » : aucun écran, aucune heure système, aucun Math.random.
 * Le temps avance par pas (dt en secondes, plafonné), le hasard vient de la graine.
 * Les chiffres viennent de COURSE (@foliii/content). Le mini-jeu rend seulement la place (1 à 4) :
 * le prix est calculé par game-core (`finirCourse`).
 *
 * Repère : `z` avance le long de la piste (0 = départ, COURSE.longueur = arrivée), `x` est le
 * couloir en continu (0 à couloirs − 1 ; le joueur glisse d'un couloir à l'autre).
 */
import { COURSE, type ObstacleCourseId, type ReglageCourse } from '@foliii/content';
import { creerHasard } from './hasard';

/** Plus grand pas de temps accepté (s). */
const PAS_MAX = 0.1;
const plafonnerDt = (dt: number): number =>
  Number.isFinite(dt) && dt > 0 ? Math.min(dt, PAS_MAX) : 0;

export interface Obstacle {
  id: number;
  genre: ObstacleCourseId;
  couloir: number;
  z: number;
}

export interface Coureur {
  z: number;
  /** Couloir en continu (pour le dessin). */
  x: number;
  /** Couloir visé (entier). Les rivaux changent de couloir pour ne jamais se marcher dessus. */
  couloir: number;
  /** Arrivé à ce moment de la course (s), sinon `null`. */
  arrive: number | null;
}

export interface Joueur extends Coureur {
  /** Couloir visé (entier) : `x` le rejoint en COURSE.changementCouloir s. */
  couloir: number;
  /** Temps passé en l'air depuis le début du saut (s), `null` au sol. */
  saut: number | null;
  /** Élan en cours : vitesse en plus et temps restant. */
  elan: { vitesse: number; reste: number };
  /** Temps restant de culbute après une botte de foin heurtée (s). */
  trebuche: number;
}

export interface EtatCourse {
  /** Temps de course (s), démonstration non comprise. */
  t: number;
  joueur: Joueur;
  rivaux: Coureur[];
  obstacles: readonly Obstacle[];
  /** Ids des obstacles déjà croisés par le joueur (sautés, traversés, ramassés ou heurtés). */
  passes: ReadonlySet<number>;
  /** Pissenlits ramassés (ils disparaissent). */
  ramasses: ReadonlySet<number>;
  /** Bottes de foin heurtées, avec l'instant du choc (elles s'envolent). */
  heurtes: ReadonlyMap<number, number>;
  /** Dernier contact (pour le son et l'animation) : genre et instant. */
  dernier: { genre: ObstacleCourseId | 'heurt'; t: number } | null;
  /** Place à l'arrivée du joueur (1 à 4), `null` tant qu'il court. */
  place: number | null;
  /** Phases des variations de vitesse des rivaux (tirées avec la graine). */
  phases: readonly number[];
}

/** Ce que le doigt a demandé depuis le dernier pas. */
export interface Commandes {
  /** −1 : un couloir à gauche, +1 : à droite, 0 : rien. */
  couloir?: -1 | 0 | 1;
  sauter?: boolean;
  /** Le toucher était le début d'un glissé : le saut à peine parti est annulé. */
  annulerSaut?: boolean;
}

/**
 * La piste de la graine : des rangées d'obstacles espacées de ecartMin à ecartMax, de plus en plus
 * serrées vers l'arrivée. Chaque rangée a un tunnel ou une à trois bottes de foin (trois : toute la
 * piste est barrée, il faut sauter), et souvent un pissenlit un peu plus loin, dans un couloir
 * libre (ou n'importe lequel derrière un barrage : la récompense du saut).
 */
export function genererPiste(graine: number, r: ReglageCourse = COURSE): Obstacle[] {
  const h = creerHasard(graine);
  const tirerCouloir = () => Math.min(r.couloirs - 1, Math.floor(h() * r.couloirs));
  const obstacles: Obstacle[] = [];
  let id = 0;
  let z = r.margeDepart;
  while (z < r.longueur - r.margeArrivee) {
    // Glaçons qui pendent (glissade de Poupi) : ils ferment un ou deux couloirs, jamais les trois.
    if (r.chanceGlacon > 0 && h() < r.chanceGlacon) {
      const libre = tirerCouloir();
      const seul = h() < r.chanceGlaconSeul ? (libre + 1) % r.couloirs : null;
      for (let c = 0; c < r.couloirs; c++) {
        if (c !== libre && c !== seul) obstacles.push({ id: id++, genre: 'glacon', couloir: c, z });
      }
      z += r.ecartMin + h() * (r.ecartMax - r.ecartMin);
      continue;
    }
    const premier = tirerCouloir();
    const tunnel = h() < r.chanceTunnel;
    obstacles.push({ id: id++, genre: tunnel ? 'tunnel' : 'foin', couloir: premier, z });
    const pris = new Set([premier]);
    if (!tunnel && h() < r.chanceDeuxiemeFoin) {
      const second = (premier + 1 + Math.floor(h() * (r.couloirs - 1))) % r.couloirs;
      obstacles.push({ id: id++, genre: 'foin', couloir: second, z });
      pris.add(second);
      if (h() < r.chanceBarrage) {
        for (let c = 0; c < r.couloirs; c++) {
          if (!pris.has(c)) obstacles.push({ id: id++, genre: 'foin', couloir: c, z });
        }
        pris.clear();
      }
    }
    if (h() < r.chancePissenlit) {
      const libres = [...Array(r.couloirs).keys()].filter((c) => !pris.has(c));
      const c = libres[Math.min(libres.length - 1, Math.floor(h() * libres.length))];
      if (c !== undefined)
        obstacles.push({ id: id++, genre: 'pissenlit', couloir: c, z: z + r.ecartPissenlit });
    }
    const serre = 1 - r.resserrement * (z / r.longueur);
    z += (r.ecartMin + h() * (r.ecartMax - r.ecartMin)) * serre;
  }
  return obstacles;
}

/** Départ : le joueur au milieu, les rivaux sur la ligne, la piste tirée de la graine. */
export function demarrerCourse(graine: number, r: ReglageCourse = COURSE): EtatCourse {
  const milieu = Math.floor(r.couloirs / 2);
  const h = creerHasard(graine ^ 0x5bd1e995);
  // Le plus lent part un peu devant Popcorn (il s'écarte quand on le rattrape), les deux autres
  // à sa gauche et à sa droite (les rivaux ne gênent jamais Popcorn).
  const rivaux = r.vitessesRivaux.map((_, k) => {
    const x = k === 0 ? milieu : k === 1 ? 0 : r.couloirs - 1;
    return { z: k === 0 ? r.avanceRivalLent : 0, x, couloir: x, arrive: null };
  });
  return {
    t: 0,
    joueur: {
      z: 0,
      x: milieu,
      couloir: milieu,
      arrive: null,
      saut: null,
      elan: { vitesse: 0, reste: 0 },
      trebuche: 0,
    },
    rivaux,
    obstacles: genererPiste(graine, r),
    passes: new Set(),
    ramasses: new Set(),
    heurtes: new Map(),
    dernier: null,
    place: null,
    phases: r.vitessesRivaux.map(() => h() * Math.PI * 2),
  };
}

/** Tout le monde accélère au fil de la piste (1 au départ, 1 + acceleration à l'arrivée). */
export function allure(z: number, r: ReglageCourse = COURSE): number {
  return 1 + r.acceleration * Math.max(0, Math.min(1, z / r.longueur));
}

/** Vitesse d'un rival au temps t (petite variation douce, la course reste disputée). */
export function vitesseRival(
  k: number,
  t: number,
  phase: number,
  r: ReglageCourse = COURSE,
): number {
  const base = r.vitessesRivaux[k] ?? r.vitessesRivaux[0] ?? r.vitesseJoueur;
  return base * (1 + r.variationRivaux * Math.sin(t * r.frequenceVariation + phase));
}

/** Vitesse actuelle du joueur (élan compris, presque nulle pendant une culbute). */
export function vitesseJoueur(j: Joueur, r: ReglageCourse = COURSE): number {
  const elan = j.elan.reste > 0 ? j.elan.vitesse : 0;
  const v = (r.vitesseJoueur + elan) * allure(j.z, r);
  return j.trebuche > 0 ? v * r.trebuche.vitesse : v;
}

/** Hauteur du saut (cases) : une arche douce, 0 au sol. */
export function hauteurSaut(j: Joueur, r: ReglageCourse = COURSE): number {
  if (j.saut === null) return 0;
  const p = Math.min(1, j.saut / r.saut.duree);
  return Math.sin(p * Math.PI) * r.saut.hauteur;
}

/**
 * Fait avancer la course de `dt` secondes avec les commandes du doigt. Rend un nouvel état (celui
 * d'avant n'est pas modifié). Une fois le joueur arrivé, la course ne bouge plus.
 */
export function avancerCourse(
  etat: EtatCourse,
  dtBrut: number,
  commandes: Commandes = {},
  r: ReglageCourse = COURSE,
): EtatCourse {
  if (etat.place !== null) return etat;
  const dt = plafonnerDt(dtBrut);
  const t = etat.t + dt;
  const j0 = etat.joueur;

  // Couloir : un pas à gauche ou à droite, dans la piste.
  const couloir = Math.max(0, Math.min(r.couloirs - 1, j0.couloir + (commandes.couloir ?? 0)));
  // Saut : seulement depuis le sol, et debout. Un glissé annule le saut parti avec le toucher.
  let saut = j0.saut;
  if (commandes.annulerSaut && saut !== null && saut <= r.sautAnnulable) saut = null;
  if (saut !== null) saut += dt;
  else if (commandes.sauter && !commandes.annulerSaut && j0.trebuche <= 0) saut = dt;
  if (saut !== null && saut >= r.saut.duree) saut = null;

  // x glisse vers le couloir visé.
  const pasX = dt / r.changementCouloir;
  const dx = couloir - j0.x;
  const x = Math.abs(dx) <= pasX ? couloir : j0.x + Math.sign(dx) * pasX;

  const elan = { vitesse: j0.elan.vitesse, reste: Math.max(0, j0.elan.reste - dt) };
  const trebuche = Math.max(0, j0.trebuche - dt);
  let joueur: Joueur = { ...j0, couloir, saut, x, elan, trebuche };
  const z = Math.min(r.longueur, j0.z + vitesseJoueur(joueur, r) * dt);
  joueur = { ...joueur, z };

  // Contacts : chaque obstacle une seule fois, quand le joueur passe dessus, dans son couloir.
  let passes = etat.passes;
  let ramasses = etat.ramasses;
  let heurtes = etat.heurtes;
  let dernier = etat.dernier;
  const portee = Math.max(r.contact, r.contactFoin);
  const enLAir = saut !== null;
  const ici = Math.round(x);
  for (const o of etat.obstacles) {
    if (passes.has(o.id)) continue;
    if (o.z - portee > z) break; // obstacles rangés le long de la piste
    const contact = o.genre === 'foin' ? r.contactFoin : r.contact;
    if (o.z - contact > z) continue;
    if (o.z + contact < j0.z) {
      passes = avec(passes, o.id);
      continue;
    }
    if (o.couloir !== ici) continue;
    if (o.genre === 'foin' || o.genre === 'glacon') {
      // Un glaçon ne se saute pas. Une botte : il faut être assez haut tout le long,
      // sauter trop tôt ou trop tard la heurte.
      if (o.genre === 'glacon' || hauteurSaut(joueur, r) < r.hauteurFoin) {
        // Un seul choc par rangée : glisser vers la botte d'à côté pendant la culbute ne coûte rien.
        for (const q of etat.obstacles) {
          if (q.genre === o.genre && q.z === o.z) passes = avec(passes, q.id);
        }
        heurtes = new Map(heurtes).set(o.id, t);
        joueur = {
          ...joueur,
          saut: null,
          elan: { vitesse: 0, reste: 0 },
          trebuche: r.trebuche.duree,
        };
        dernier = { genre: 'heurt', t };
      } else if (o.z + contact <= z) {
        passes = avec(passes, o.id);
        dernier = { genre: 'foin', t };
      }
    } else if (o.genre === 'tunnel') {
      if (enLAir) continue; // on retombe dedans un peu plus loin, peut-être
      passes = avec(passes, o.id);
      joueur = { ...joueur, elan: { vitesse: r.elanTunnel.vitesse, reste: r.elanTunnel.duree } };
      dernier = { genre: 'tunnel', t };
    } else {
      passes = avec(passes, o.id);
      ramasses = avec(ramasses, o.id);
      joueur = {
        ...joueur,
        elan: { vitesse: r.elanPissenlit.vitesse, reste: r.elanPissenlit.duree },
      };
      dernier = { genre: 'pissenlit', t };
    }
  }

  // Rivaux : ils évitent tout seuls les obstacles, leur vitesse varie doucement, et ils changent
  // de couloir quand un autre coureur est trop près dans le leur (jamais l'un dans l'autre).
  const rivaux: Coureur[] = [];
  etat.rivaux.forEach((c, k) => {
    if (c.arrive !== null) {
      rivaux.push(c);
      return;
    }
    const v = vitesseRival(k, t, etat.phases[k] ?? 0, r) * allure(c.z, r);
    const zr = c.z + v * dt;
    const autres = [joueur, ...rivaux, ...etat.rivaux.slice(k + 1)];
    const gene = (couloirVu: number) =>
      autres.some((o) => o.couloir === couloirVu && Math.abs(o.z - zr) < r.ecartCoureurs);
    // Un glaçon ne se saute pas, pour personne : le rival l'évite avant tout.
    const glacon = (couloirVu: number) =>
      r.chanceGlacon > 0 &&
      etat.obstacles.some(
        (o) =>
          o.genre === 'glacon' &&
          o.couloir === couloirVu &&
          o.z > zr - r.contact &&
          o.z < zr + r.regardRival,
      );
    let vise = c.couloir;
    if (glacon(vise) || gene(vise)) {
      const libres = [...Array(r.couloirs).keys()]
        .filter((q) => !glacon(q))
        .sort(
          (a, b) =>
            Number(gene(a)) - Number(gene(b)) || Math.abs(a - c.couloir) - Math.abs(b - c.couloir),
        );
      const choix = libres[0];
      if (choix !== undefined && (glacon(vise) || !gene(choix))) vise = choix;
    }
    const ecart = vise - c.x;
    const xr = Math.abs(ecart) <= pasX ? vise : c.x + Math.sign(ecart) * pasX;
    if (zr >= r.longueur) {
      // Instant exact de l'arrivée dans ce pas (pour départager au plus juste).
      rivaux.push({
        ...c,
        x: xr,
        couloir: vise,
        z: r.longueur,
        arrive: etat.t + (r.longueur - c.z) / v,
      });
      return;
    }
    rivaux.push({ ...c, x: xr, couloir: vise, z: zr });
  });

  let place: number | null = null;
  if (z >= r.longueur) {
    const v = vitesseJoueur(joueur, r);
    const arrive = etat.t + (r.longueur - j0.z) / Math.max(v, 1e-6);
    joueur = { ...joueur, arrive };
    place = 1 + rivaux.filter((c) => c.arrive !== null && c.arrive < arrive).length;
  }
  return { ...etat, t, joueur, rivaux, passes, ramasses, heurtes, dernier, place };
}

function avec(s: ReadonlySet<number>, id: number): ReadonlySet<number> {
  const n = new Set(s);
  n.add(id);
  return n;
}

/** Les obstacles à venir dans un couloir, du plus proche au plus loin (pour le robot et l'aide). */
export function devant(etat: EtatCourse, couloir: number, distance: number): Obstacle[] {
  const { z } = etat.joueur;
  return etat.obstacles.filter(
    (o) => o.couloir === couloir && !etat.passes.has(o.id) && o.z >= z - 0.2 && o.z <= z + distance,
  );
}

/** Position (1 à 4) en cours de course : combien de coureurs devant, plus un. */
export function positionActuelle(etat: EtatCourse): number {
  if (etat.place !== null) return etat.place;
  return 1 + etat.rivaux.filter((c) => c.z > etat.joueur.z).length;
}

/** Façon de jouer d'un robot. */
export type GenreRobot = 'parfait' | 'distrait' | 'inactif';

/**
 * Commandes d'un robot (tests, démonstration) : `parfait` vise pissenlits et tunnels et saute
 * le foin au bon moment ; `distrait` joue pareil mais rate une botte sur trois ; `inactif` ne
 * fait rien.
 */
export function commandesRobot(
  etat: EtatCourse,
  genre: GenreRobot,
  r: ReglageCourse = COURSE,
): Commandes {
  if (genre === 'inactif') return {};
  const j = etat.joueur;
  // Saute le foin juste devant, dans le couloir où il est vraiment : au plus haut sur la botte.
  const ici = Math.round(j.x);
  const elan = (vitesseJoueur(j, r) * r.saut.duree) / 2;
  const foin = devant(etat, ici, elan).find((o) => o.genre === 'foin');
  if (foin && j.saut === null) {
    return genre === 'distrait' && foin.id % 3 === 0 ? {} : { sauter: true };
  }
  if (Math.abs(j.x - j.couloir) > 0.01) return {};
  // Choisit le couloir le plus intéressant dans les prochaines cases.
  let meilleur = j.couloir;
  let note = -Infinity;
  for (let c = 0; c < r.couloirs; c++) {
    const vus = devant(etat, c, 6);
    // Jamais de changement de couloir au dernier moment, juste devant une botte.
    if (c !== j.couloir && vus.some((o) => o.genre === 'foin' && o.z - j.z < elan * 1.8)) continue;
    // Pas à travers un glaçon tout proche du couloir d'à côté.
    const pas = Math.sign(c - j.couloir);
    if (pas !== 0 && devant(etat, j.couloir + pas, 1.6).some((o) => o.genre === 'glacon')) continue;
    const n =
      vus.filter((o) => o.genre === 'glacon').length * -12 +
      vus.filter((o) => o.genre === 'tunnel' || o.genre === 'pissenlit').length * 2 -
      vus.filter((o) => o.genre === 'foin').length * 0.5 -
      Math.abs(c - j.couloir) * 0.1;
    if (n > note) {
      note = n;
      meilleur = c;
    }
  }
  if (meilleur > j.couloir) return { couloir: 1 };
  if (meilleur < j.couloir) return { couloir: -1 };
  return {};
}

/**
 * Plus long retard (s) rattrapé en une image : sur un appareil lent (quelques images par
 * seconde), la course avance au vrai rythme au lieu de passer au ralenti. Au-delà (onglet en
 * pause), le reste est oublié : la partie ne saute pas.
 */
export const RATTRAPAGE_MAX = 0.4;

/** Petit pas (s) : assez fin pour juger la hauteur du saut au-dessus d'une botte. */
export const PAS_FIN = 1 / 30;

/**
 * Avance la course d'une image : un long pas de temps est découpé en petits pas (au plus
 * PAS_FIN chacun, pour que le saut soit jugé pareil sur un appareil lent), les commandes ne
 * comptent qu'au premier.
 */
export function avancerImage(
  etat: EtatCourse,
  dtBrut: number,
  commandes: Commandes = {},
  r: ReglageCourse = COURSE,
): EtatCourse {
  let reste = Number.isFinite(dtBrut) && dtBrut > 0 ? Math.min(dtBrut, RATTRAPAGE_MAX) : 0;
  let e = avancerCourse(etat, Math.min(reste, PAS_FIN), commandes, r);
  reste -= PAS_FIN;
  while (reste > 1e-9 && e.place === null) {
    e = avancerCourse(e, Math.min(reste, PAS_FIN), {}, r);
    reste -= PAS_FIN;
  }
  return e;
}

/** Joue une course entière avec un robot, par pas de `dt` (tests). */
export function jouerCourse(
  graine: number,
  genre: GenreRobot,
  dt = 1 / 60,
  r: ReglageCourse = COURSE,
): EtatCourse {
  let e = demarrerCourse(graine, r);
  for (let i = 0; i < 60 * 120 && e.place === null; i++) {
    e = avancerCourse(e, dt, commandesRobot(e, genre, r), r);
  }
  return e;
}

/* ---------- Le défi entre amis : la même piste, sans rivaux, puis rejouée geste par geste ---------- */

/** Pas fixe d'un défi (s) : les mêmes gestes aux mêmes pas donnent la même course, partout. */
export const PAS_DEFI = 1 / 60;
/** Personne ne met deux minutes, même en heurtant tout. */
const PAS_DEFI_MAX = 120 * 60;
/** Personne d'autre sur la piste : seul l'ami court à côté. */
export const REGLAGE_DEFI: ReglageCourse = { ...COURSE, vitessesRivaux: [] };

/** Un geste : à quel pas, et lequel (voir `coderGeste`). */
export type Geste = readonly [pas: number, geste: number];
export const coderGeste = ({ couloir = 0, sauter, annulerSaut }: Commandes): number =>
  couloir + 1 + (sauter ? 4 : 0) + (annulerSaut ? 8 : 0);
export const lireGeste = (g: number): Commandes => ({
  couloir: ((g & 3) - 1) as -1 | 0 | 1,
  sauter: (g & 4) !== 0,
  annulerSaut: (g & 8) !== 0,
});
/** Ce que vaut « aucun geste » : inutile à garder. */
export const SANS_GESTE = coderGeste({});

export const departDefi = (niveau: number): EtatCourse =>
  demarrerCourse(niveau * 7919 + 17, REGLAGE_DEFI);
export const avancerDefi = (e: EtatCourse, commandes: Commandes): EtatCourse =>
  avancerCourse(e, PAS_DEFI, commandes, REGLAGE_DEFI);

/** Le temps d'une course finie, en centièmes de seconde : le score d'un défi, le plus petit gagne. */
export const tempsDefi = (e: EtatCourse): number => Math.round((e.joueur.arrive ?? 0) * 100);

/** Une course qui se rejoue pas à pas, d'après ses gestes. */
export class CourseRejouee {
  etat: EtatCourse;
  private pas = 0;
  private suivant = 0;
  constructor(
    niveau: number,
    private readonly gestes: readonly Geste[],
  ) {
    this.etat = departDefi(niveau);
  }
  avancer(): void {
    const g = this.gestes[this.suivant];
    const ici = g?.[0] === this.pas;
    if (ici) this.suivant++;
    this.etat = avancerDefi(this.etat, ici ? lireGeste(g![1]) : {});
    this.pas++;
  }
  /** Tous les gestes ont servi : aucun n'est en désordre, ni après l'arrivée. */
  get finie(): boolean {
    return this.etat.place !== null && this.suivant === this.gestes.length;
  }
}

/** Rejoue toute la course ; null : ces gestes ne mènent pas à l'arrivée. */
export function rejouerDefi(niveau: number, gestes: readonly Geste[]): number | null {
  const c = new CourseRejouee(niveau, gestes);
  for (let i = 0; i < PAS_DEFI_MAX && c.etat.place === null; i++) c.avancer();
  return c.finie ? tempsDefi(c.etat) : null;
}

const entre = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Un coureur entre deux pas : l'image glisse, même quand l'écran ne bat pas à 60 par seconde. */
const joueurEntre = (a: Joueur, b: Joueur, k: number): Joueur => ({
  ...b,
  z: entre(a.z, b.z, k),
  x: entre(a.x, b.x, k),
  saut: a.saut !== null && b.saut !== null ? entre(a.saut, b.saut, k) : b.saut,
});

/** La course d'un défi, image par image : moi au doigt, et l'ami qui refait la sienne à côté. */
export class CourseDefi {
  /** Mes gestes, à envoyer une fois arrivé. */
  readonly gestes: Geste[] = [];
  /** Ce qui se dessine : moi, et l'ami en seul rival. */
  vue: EtatCourse;
  private moi: EtatCourse;
  private avant: Joueur;
  private readonly ami: CourseRejouee | null;
  private amiAvant: Joueur | null;
  private pas = 0;
  private reste = 0;
  private attente: Commandes = {};

  constructor(niveau: number, gestesAmi: readonly Geste[] | null) {
    this.moi = departDefi(niveau);
    this.avant = this.moi.joueur;
    this.ami = gestesAmi && new CourseRejouee(niveau, gestesAmi);
    this.amiAvant = this.ami?.etat.joueur ?? null;
    this.vue = this.dessiner();
  }

  avancer(dt: number, commandes: Commandes): void {
    // Un écran rapide peut n'avoir aucun pas à faire : le geste attend le prochain.
    this.attente = { ...this.attente, ...commandes };
    this.reste += Number.isFinite(dt) && dt > 0 ? Math.min(dt, RATTRAPAGE_MAX) : 0;
    while (this.reste >= PAS_DEFI && this.moi.place === null) {
      this.reste -= PAS_DEFI;
      const geste = coderGeste(this.attente);
      if (geste !== SANS_GESTE) this.gestes.push([this.pas, geste]);
      this.avant = this.moi.joueur;
      this.moi = avancerDefi(this.moi, this.attente);
      this.attente = {};
      if (this.ami) {
        this.amiAvant = this.ami.etat.joueur;
        this.ami.avancer();
      }
      this.pas++;
    }
    this.vue = this.dessiner();
  }

  private dessiner(): EtatCourse {
    const k = this.moi.place === null ? this.reste / PAS_DEFI : 1;
    return {
      ...this.moi,
      joueur: joueurEntre(this.avant, this.moi.joueur, k),
      rivaux:
        this.ami && this.amiAvant ? [joueurEntre(this.amiAvant, this.ami.etat.joueur, k)] : [],
    };
  }
}
