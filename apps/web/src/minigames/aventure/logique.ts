/**
 * Règles pures de l'aventure du Mont Givre : les pistes, l'approche de sapin en sapin et le bon
 * moment. Aucun écran, aucune heure système, aucun Math.random : le temps avance par pas (dt en
 * secondes), le hasard vient de la graine. Chiffres : AVENTURE_NEIGE (@foliii/content). La
 * confiance gagnée est comptée par game-core (`momentNeige`).
 *
 * Repère : Popcorn part de (0, 0) et avance vers −z ; le Givre l'attend en (0, −longueur). Un
 * angle de regard de 0 pointe vers Popcorn (+z), positif vers +x (la droite de l'écran).
 */
import { AVENTURE_NEIGE, auNiveau, type GenrePiste, type HumeurGivreId } from '@foliii/content';
import { creerHasard } from '@foliii/game-core';

const A = AVENTURE_NEIGE;
type Hasard = () => number;

/** L'élément d'une liste par niveau (le dernier vaut pour la suite). */
const parNiveau = (liste: readonly number[], niveau: number) =>
  liste[Math.max(0, Math.min(liste.length - 1, Math.floor(niveau)))]!;

/** Le niveau de l'aventure : les Givre déjà adoptés, jusqu'à `niveauMax`. */
export const niveauAventure = (givreAdoptes: number) =>
  Math.max(0, Math.min(A.niveauMax, Math.floor(givreAdoptes)));

function melanger<T>(liste: readonly T[], h: Hasard): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [l[i], l[j]] = [l[j]!, l[i]!];
  }
  return l;
}

/* ------------------------------------------------------------------ 1. Les pistes */

/** Combien d'embranchements à la suite pour ce niveau (un seul quand le Givre vient de filer). */
export const nombreEmbranchements = (niveau: number, refait = false) =>
  refait ? 1 : parNiveau(A.pistes.embranchements, niveau);

/** Les trois pistes d'un embranchement, de gauche à droite : une seule est `fraiche`. */
export function tirerPistes(graine: number, niveau: number): GenrePiste[] {
  const h = creerHasard(graine);
  const possibles = A.pistes.fausses.filter((f) => niveau >= f.des).map((f) => f.genre);
  const fausses = melanger(possibles, h).slice(0, A.pistes.nombre - 1);
  return melanger<GenrePiste>(['fraiche', ...fausses], h);
}

/* ------------------------------------------------------------------ 2. L'approche */

export interface Cachette {
  x: number;
  z: number;
  /** 0 : le départ de Popcorn ; puis les rangées, de plus en plus près du Givre. */
  rangee: number;
  genre: 'sapin' | 'butte';
}

/** Un moment du regard : il fixe `angle` à partir de `debut` (s), après avoir tourné la tête. */
export interface Regard {
  /** Début du mouvement de la tête (s). */
  debut: number;
  /** Durée du mouvement (s) : 0 pour le premier regard. */
  tourne: number;
  angle: number;
}

export interface ReglageApproche {
  portee: number;
  demiAngle: number;
  tolerance: number;
}

export interface EtatApproche {
  t: number;
  /** Cachettes ; la n° 0 est le départ. Le Givre est la cible `GIVRE`. */
  cachettes: readonly Cachette[];
  regards: readonly Regard[];
  reglage: ReglageApproche;
  /** Où est Popcorn (index de cachette), ou d'où il vient s'il court. */
  ici: number;
  /** Course en cours vers cette cible, `null` s'il est caché. */
  vers: number | null;
  x: number;
  z: number;
  /** Temps passé dans le regard du Givre pendant cette course (s). */
  vu: number;
  fin: 'arrive' | 'repere' | null;
}

/** La cible « Givre » (au bout de la clairière). */
export const GIVRE = -1;
export const POSITION_GIVRE = { x: 0, z: -A.approche.longueur } as const;

/** Temps couvert par les regards tirés d'avance (s) ; au-delà, ils recommencent. */
const HORIZON = 240;

/** La clairière de la graine : les cachettes et tout ce que le Givre va regarder. */
export function demarrerApproche(
  graine: number,
  niveau: number,
  humeur: HumeurGivreId,
): EtatApproche {
  const h = creerHasard(graine ^ 0x3c6ef372);
  const r = A.approche;
  const n = parNiveau(r.rangees, niveau);
  const pas = r.longueur / (n + 1);
  const cachettes: Cachette[] = [{ x: 0, z: 0, rangee: 0, genre: 'sapin' }];
  for (let k = 1; k <= n; k++) {
    // Deux cachettes par rangée, dans deux colonnes différentes.
    for (const x of melanger(r.colonnes, h).slice(0, 2)) {
      cachettes.push({
        x: x + (h() - 0.5) * 2 * r.decalage,
        z: -pas * k + (h() - 0.5) * 2 * r.decalage,
        rangee: k,
        genre: h() < r.buttes ? 'butte' : 'sapin',
      });
    }
  }
  const caractere = A.humeurs[humeur];
  const pause = auNiveau(r.pause, niveau) * caractere.pause;
  const tourne = auNiveau(r.tourne, niveau);
  const regards: Regard[] = [];
  // Au début il regarde ailleurs : le temps de lire la scène.
  let angle: number = h() < 0.5 ? r.directions[0]! : r.directions.at(-1)!;
  regards.push({ debut: 0, tourne: 0, angle });
  let t = r.repit + pause;
  const [varieMin, varieMax] = r.variationPause;
  while (t < HORIZON) {
    const autres = r.directions.filter((a) => a !== angle);
    angle = autres[Math.floor(h() * autres.length)]!;
    regards.push({ debut: t, tourne, angle });
    t += tourne + pause * (varieMin + h() * (varieMax - varieMin));
  }
  return {
    t: 0,
    cachettes,
    regards,
    reglage: {
      portee: auNiveau(r.portee, niveau),
      demiAngle: auNiveau(r.demiAngle, niveau) * caractere.demiAngle,
      tolerance: auNiveau(r.tolerance, niveau),
    },
    ici: 0,
    vers: null,
    x: 0,
    z: 0,
    vu: 0,
    fin: null,
  };
}

/** Le regard du Givre au temps `t` : son angle, et `alerte` quand il va bientôt tourner la tête. */
export function regardA(
  regards: readonly Regard[],
  temps: number,
): { angle: number; alerte: boolean } {
  const t = temps % HORIZON;
  let k = 0;
  while (k + 1 < regards.length && regards[k + 1]!.debut <= t) k++;
  const r = regards[k]!;
  const suivant = regards[k + 1];
  const alerte = suivant !== undefined && suivant.debut - t < A.approche.alerte;
  const avant = regards[k - 1]?.angle ?? r.angle;
  const p = r.tourne > 0 ? Math.min(1, (t - r.debut) / r.tourne) : 1;
  const doux = p * p * (3 - 2 * p);
  return { angle: avant + (r.angle - avant) * doux, alerte };
}

/** Le point (x, z) est dans l'éventail que voit le Givre. */
export function dansLeRegard(x: number, z: number, angle: number, r: ReglageApproche): boolean {
  const dx = x - POSITION_GIVRE.x;
  const dz = z - POSITION_GIVRE.z;
  if (Math.hypot(dx, dz) > r.portee) return false;
  const ecart = Math.atan2(dx, dz) - angle;
  return Math.abs(Math.atan2(Math.sin(ecart), Math.cos(ecart))) <= r.demiAngle;
}

const position = (e: EtatApproche, cible: number) =>
  cible === GIVRE ? POSITION_GIVRE : e.cachettes[cible]!;

/**
 * Où Popcorn peut courir depuis sa cachette : la même rangée, celle d'avant ou celle d'après ; et
 * le Givre depuis la dernière rangée.
 */
export function ciblesPossibles(
  e: Pick<EtatApproche, 'cachettes' | 'ici' | 'vers' | 'fin'>,
): number[] {
  if (e.vers !== null || e.fin) return [];
  const { rangee } = e.cachettes[e.ici]!;
  const cibles = e.cachettes.flatMap((c, k) =>
    k !== e.ici && k !== 0 && Math.abs(c.rangee - rangee) <= 1 ? [k] : [],
  );
  if (rangee === Math.max(...e.cachettes.map((c) => c.rangee))) cibles.push(GIVRE);
  return cibles;
}

/** Popcorn s'élance vers `cible` (rien si elle est hors d'atteinte ou s'il court déjà). */
export function courirVers(e: EtatApproche, cible: number): EtatApproche {
  return ciblesPossibles(e).includes(cible) ? { ...e, vers: cible, vu: 0 } : e;
}

const PAS = 1 / 30;

/** Avance l'approche de `dt` secondes (découpées en petits pas : même jeu sur un appareil lent). */
export function avancerApproche(etat: EtatApproche, dt: number): EtatApproche {
  let e = etat;
  let reste = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.4)) : 0;
  while (reste > 1e-9 && !e.fin) {
    e = pasApproche(e, Math.min(reste, PAS));
    reste -= PAS;
  }
  return e;
}

function pasApproche(e: EtatApproche, dt: number): EtatApproche {
  const t = e.t + dt;
  if (e.vers === null) return { ...e, t };
  const r = A.approche;
  const but = position(e, e.vers);
  const dx = but.x - e.x;
  const dz = but.z - e.z;
  const d = Math.hypot(dx, dz);
  const arret = e.vers === GIVRE ? r.arrivee : 0;
  const avance = Math.min(Math.max(0, d - arret), r.vitesse * dt);
  const x = d > 0 ? e.x + (dx / d) * avance : e.x;
  const z = d > 0 ? e.z + (dz / d) * avance : e.z;
  if (d - avance <= arret + 1e-6) {
    if (e.vers === GIVRE) return { ...e, t, x, z, fin: 'arrive' };
    return { ...e, t, x, z, ici: e.vers, vers: null, vu: 0 };
  }
  const depart = position(e, e.ici);
  const abrite =
    Math.hypot(x - depart.x, z - depart.z) < r.abri ||
    (e.vers !== GIVRE && Math.hypot(x - but.x, z - but.z) < r.abri);
  const visible = !abrite && dansLeRegard(x, z, regardA(e.regards, t).angle, e.reglage);
  const vu = visible ? e.vu + dt : e.vu;
  return { ...e, t, x, z, vu, fin: vu > e.reglage.tolerance ? 'repere' : null };
}

/** La cachette devant Popcorn (ou le Givre) qu'il atteint sans être vu s'il part maintenant. */
export function voieLibre(e: EtatApproche): number | undefined {
  const { rangee } = e.cachettes[e.ici]!;
  return ciblesPossibles(e).find((c) => {
    if (c !== GIVRE && e.cachettes[c]!.rangee <= rangee) return false;
    let essai = courirVers(e, c);
    // Pas un regard, même bref : le vrai trajet n'avance pas exactement aux mêmes instants.
    while (essai.vers !== null && !essai.fin && essai.vu === 0) essai = avancerApproche(essai, PAS);
    return essai.vu === 0;
  });
}

/** Façon de jouer d'un robot (tests) : `attentif` regarde avant de courir, `presse` non. */
export type GenreRobot = 'attentif' | 'presse';

/** Joue une approche entière ; rend l'état final (`fin` à `null` : pas arrivé en `max` secondes). */
export function jouerApproche(depart: EtatApproche, genre: GenreRobot, max = 90): EtatApproche {
  let e = depart;
  let pause = 0.6;
  while (!e.fin && e.t < max) {
    pause -= PAS;
    if (e.vers === null && pause <= 0) {
      const rangee = e.cachettes[e.ici]!.rangee;
      const choix =
        genre === 'attentif'
          ? voieLibre(e)
          : ciblesPossibles(e).find((c) => c === GIVRE || e.cachettes[c]!.rangee > rangee);
      if (choix !== undefined) {
        e = courirVers(e, choix);
        pause = 0.4; // un petit temps de réflexion à chaque cachette
      }
    }
    e = avancerApproche(e, PAS);
  }
  return e;
}

/* ------------------------------------------------------------------ 3. Le bon moment */

const TOUR = Math.PI * 2;
const angleRond = (a: number) => ((a % TOUR) + TOUR) % TOUR;

export interface EtatMoment {
  graine: number;
  niveau: number;
  humeur: HumeurGivreId;
  /** Angle de la boule de neige (0 à 2π) et sens de rotation. */
  boule: number;
  sens: 1 | -1;
  /** Milieu et largeur du vert. */
  vert: { angle: number; largeur: number };
  /** Réussites et erreurs de cette rencontre. */
  reussites: number;
  erreurs: number;
  /** Pause restante après un appui (s) : la boule s'arrête. */
  pause: number;
  dernier: 'reussi' | 'rate' | null;
}

function largeurVert(niveau: number, humeur: HumeurGivreId, reussites: number): number {
  const m = A.moment;
  return auNiveau(m.arc, niveau) * A.humeurs[humeur].arc * m.retrecit ** reussites;
}

/** Vitesse actuelle de la boule (rad/s). */
export const vitesseBoule = (e: Pick<EtatMoment, 'niveau' | 'reussites'>) =>
  auNiveau(A.moment.vitesse, e.niveau) * A.moment.accelere ** e.reussites;

/** Un nouveau vert, un peu devant la boule. */
function placerVert(e: Pick<EtatMoment, 'graine' | 'boule' | 'sens' | 'reussites' | 'erreurs'>) {
  const h = creerHasard((e.graine ^ 0x1b873593) + (e.reussites * 31 + e.erreurs) * 7919);
  const { avanceMin, avanceMax } = A.moment;
  return angleRond(e.boule + e.sens * (avanceMin + h() * (avanceMax - avanceMin)));
}

export function demarrerMoment(graine: number, niveau: number, humeur: HumeurGivreId): EtatMoment {
  const debut = { graine, boule: Math.PI / 2, sens: 1 as const, reussites: 0, erreurs: 0 };
  return {
    ...debut,
    niveau,
    humeur,
    vert: { angle: placerVert(debut), largeur: largeurVert(niveau, humeur, 0) },
    pause: A.moment.depart,
    dernier: null,
  };
}

export function avancerMoment(e: EtatMoment, dtBrut: number): EtatMoment {
  const dt = Number.isFinite(dtBrut) ? Math.max(0, Math.min(dtBrut, 0.4)) : 0;
  if (e.pause > dt) return { ...e, pause: e.pause - dt };
  const roule = dt - e.pause;
  return { ...e, pause: 0, boule: angleRond(e.boule + e.sens * vitesseBoule(e) * roule) };
}

/** La boule est dans le vert. */
export function dansLeVert(e: Pick<EtatMoment, 'boule' | 'vert'>): boolean {
  const ecart = angleRond(e.boule - e.vert.angle + Math.PI) - Math.PI;
  return Math.abs(ecart) <= e.vert.largeur / 2;
}

/** Offrir maintenant : réussi dans le vert, sinon une erreur. Pendant la pause : rien. */
export function offrir(e: EtatMoment): EtatMoment {
  if (e.pause > 0 || momentPerdu(e)) return e;
  const { pause, inverseDes } = A.moment;
  if (!dansLeVert(e)) return { ...e, erreurs: e.erreurs + 1, pause, dernier: 'rate' };
  const reussites = e.reussites + 1;
  const sens = e.niveau >= inverseDes ? (-e.sens as 1 | -1) : e.sens;
  const suite = { ...e, reussites, sens };
  return {
    ...suite,
    vert: { angle: placerVert(suite), largeur: largeurVert(e.niveau, e.humeur, reussites) },
    pause,
    dernier: 'reussi',
  };
}

/** Trop d'erreurs : le Givre file. */
export const momentPerdu = (e: Pick<EtatMoment, 'erreurs'>) => e.erreurs >= A.moment.erreurs;

/**
 * Joue le bon moment jusqu'à `flocons` réussites ou trop d'erreurs, avec un doigt qui tombe à
 * côté du milieu du vert d'un temps tiré entre −`ecart` et +`ecart` secondes (tests).
 */
export function jouerMoment(depart: EtatMoment, flocons: number, ecart: number): EtatMoment {
  const h = creerHasard(depart.graine ^ 0x7f4a7c15);
  let e = depart;
  let retard = (h() * 2 - 1) * ecart;
  let essais = -1;
  for (let k = 0; k < 120 * 120 && e.reussites < flocons && !momentPerdu(e); k++) {
    e = avancerMoment(e, 1 / 120);
    if (essais !== e.reussites + e.erreurs) {
      essais = e.reussites + e.erreurs;
      retard = (h() * 2 - 1) * ecart;
    }
    if (e.pause > 0) continue;
    const vise = e.vert.angle + e.sens * vitesseBoule(e) * retard;
    const reste = angleRond(e.sens * (vise - e.boule));
    if (reste < vitesseBoule(e) / 120) e = offrir(e);
  }
  return e;
}
