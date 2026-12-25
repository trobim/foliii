/**
 * Les trois mini-jeux de la Baie des Comètes, sans écran ni hasard caché (graine et temps en
 * paramètre) : lancer Popcorn entre les planètes, relier une constellation de mémoire, voler dans
 * les anneaux. Chiffres dans packages/content/src/espace.ts ; des robots vérifient que tout se
 * gagne (logique.test.ts).
 */
import {
  CONSTELLATION,
  CONSTELLATIONS,
  PLANETES,
  VOL,
  type Constellation,
  type Progression,
} from '@foliii/content';
import { creerHasard } from '@foliii/game-core';
import { auNiveau, enPas } from '../pas';

const auNiveauEspace = (p: Progression, niveau: number): number =>
  auNiveau(p, niveau, PLANETES.niveauMax);

const palier = <T>(liste: readonly T[], niveau: number): T =>
  liste[Math.min(niveau, liste.length - 1)]!;

const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export interface Point2 {
  x: number;
  y: number;
}

/* ============================================================================
 * 1. De planète en planète
 * ========================================================================== */

const P = PLANETES;
/** Popcorn décolle toujours d'ici. */
export const DEPART: Point2 = { x: 0, y: 0 };
/** Petit pas de la physique : le même vol pour le pointillé et pour de vrai. */
const PAS_VOL = 1 / 120;

export interface Planete extends Point2 {
  r: number;
}

/** L'élastique : `angle` du tir depuis la verticale (+ : vers la droite), `force` de 0 à 1. */
export interface Tir {
  angle: number;
  force: number;
}

export interface EtatPlanetes {
  graine: number;
  niveau: number;
  /** Numéro du ciel (la graine de son tirage). */
  ciel: number;
  planetes: readonly Planete[];
  lune: Point2;
  tir: Tir;
  vol: (Point2 & { vx: number; vy: number; t: number }) | null;
  /** Où finit le dernier vol raté. */
  chute: Point2 | null;
  rates: number;
  arrivees: number;
  aRejoindre: number;
  dernier: 'planete' | 'perdu' | 'arrivee' | null;
  pause: number;
  fin: boolean;
}

type Vol = NonNullable<EtatPlanetes['vol']>;
type Ciel = Pick<EtatPlanetes, 'planetes' | 'lune'>;

/** Le bout de l'élastique tiré → le tir (à l'opposé), dans les limites. */
export function tirDepuis(dx: number, dy: number): Tir {
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return { angle: 0, force: 0 };
  return {
    angle: borner(Math.atan2(-dx, -dy), -P.angleMax, P.angleMax),
    force: borner(l / P.elastique, 0, 1),
  };
}

const elan = ({ angle, force }: Tir): Vol => {
  const v = P.vitesse[0] + (P.vitesse[1] - P.vitesse[0]) * force;
  return { ...DEPART, vx: Math.sin(angle) * v, vy: Math.cos(angle) * v, t: 0 };
};

function pasDeVol(v: Vol, { planetes, lune }: Ciel, dt: number): Vol {
  let [ax, ay] = [0, 0];
  for (let k = 0; k <= planetes.length; k++) {
    // La lune attire aussi : un tir presque bon tombe dessus.
    const p = planetes[k] ?? lune;
    const r = planetes[k]?.r ?? P.poidsLune;
    const [dx, dy] = [p.x - v.x, p.y - v.y];
    const d = Math.max(0.2, Math.hypot(dx, dy));
    const a = Math.min(P.attractionMax, (P.attraction * r * r) / (d * d));
    ax += (dx / d) * a;
    ay += (dy / d) * a;
  }
  const vx = v.vx + ax * dt;
  const vy = v.vy + ay * dt;
  return { x: v.x + vx * dt, y: v.y + vy * dt, vx, vy, t: v.t + dt };
}

/** Comment finit le vol à cet endroit (`null` : il continue). */
function finDuVol(v: Vol, { planetes, lune }: Ciel): 'arrivee' | 'planete' | 'perdu' | null {
  if (Math.hypot(v.x - lune.x, v.y - lune.y) < P.rayonLune + P.rayonPopcorn) return 'arrivee';
  if (planetes.some((p) => Math.hypot(v.x - p.x, v.y - p.y) < p.r + P.rayonPopcorn))
    return 'planete';
  if (
    v.t > P.volMax ||
    Math.abs(v.x) > P.largeur + P.marge ||
    v.y > P.hauteur + P.marge ||
    v.y < -P.marge
  )
    return 'perdu';
  return null;
}

/** Le vol entier de ce tir : ses points (un sur quatre), et comment il finit. */
export function trajetPlanetes(
  ciel: Ciel,
  tir: Tir,
): { points: Point2[]; fin: 'arrivee' | 'planete' | 'perdu' } {
  const points: Point2[] = [];
  let v = elan(tir);
  for (let k = 1; ; k++) {
    v = pasDeVol(v, ciel, PAS_VOL);
    const fin = finDuVol(v, ciel);
    if (k % 4 === 0 || fin) points.push({ x: v.x, y: v.y });
    if (fin) return { points, fin };
  }
}

/** Part des tirs qui arrivent (une grille d'angles et de forces). */
export function partReussie(ciel: Ciel): number {
  let [bons, n] = [0, 0];
  for (let a = -1; a <= 1.001; a += 0.08)
    for (let force = 0.1; force <= 1; force += 0.15) {
      n++;
      if (trajetPlanetes(ciel, { angle: a * P.angleMax, force }).fin === 'arrivee') bons++;
    }
  return bons / n;
}

/** Viser droit sur la lune suffit-il ? */
const toutDroit = (ciel: Ciel): boolean =>
  [0.4, 0.7, 1].some(
    (force) =>
      trajetPlanetes(ciel, { angle: Math.atan2(ciel.lune.x, ciel.lune.y), force }).fin ===
      'arrivee',
  );

/** Tire un ciel qui se gagne ; dès le niveau `toutDroitDes`, il faut passer autour. */
export function tirerCiel(graine: number, niveau: number): Ciel {
  const h = creerHasard(graine);
  const voulu = auNiveauEspace(P.planetes, niveau);
  const seuil = auNiveauEspace(P.reussite, niveau);
  let secours: Ciel | null = null;
  for (let essai = 0; essai < 60; essai++) {
    const lune = { x: (h() * 2 - 1) * (P.largeur - 0.9), y: P.hauteur - h() * 1.2 };
    const planetes: Planete[] = [];
    const nb = Math.floor(voulu) + (h() < voulu % 1 ? 1 : 0);
    for (let k = 0; k < nb * 8 && planetes.length < nb; k++) {
      const r = P.rayon[0] + h() * (P.rayon[1] - P.rayon[0]);
      // La première est toujours en travers du chemin ; les autres, où il y a de la place.
      const u = 0.35 + h() * 0.3;
      const p =
        planetes.length === 0
          ? { x: lune.x * u + (h() - 0.5) * 0.7, y: lune.y * u, r }
          : { x: (h() * 2 - 1) * P.largeur, y: 2.2 + h() * (P.hauteur - 4.4), r };
      const loin = (q: Point2, rq: number) => Math.hypot(p.x - q.x, p.y - q.y) > r + rq + P.ecart;
      if (loin(DEPART, 0.6) && loin(lune, P.rayonLune) && planetes.every((q) => loin(q, q.r)))
        planetes.push(p);
    }
    const ciel = { planetes, lune };
    const part = partReussie(ciel);
    if (part < seuil) continue;
    if (planetes.length === nb && (niveau < P.toutDroitDes || !toutDroit(ciel))) return ciel;
    secours ??= ciel;
  }
  return secours ?? { planetes: [], lune: { x: 0, y: P.hauteur - 0.6 } };
}

export function demarrerPlanetes(graine: number, niveau: number, retour = false): EtatPlanetes {
  return {
    graine,
    niveau,
    ciel: 0,
    ...tirerCiel(graine, niveau),
    tir: { angle: 0, force: 0 },
    vol: null,
    chute: null,
    rates: 0,
    arrivees: 0,
    aRejoindre: retour ? P.lunesRetour : palier(P.lunes, niveau),
    dernier: null,
    pause: 0,
    fin: false,
  };
}

const pretATirer = (e: EtatPlanetes) => !e.vol && e.pause <= 0 && !e.fin;

/** Règle l'élastique (sans effet pendant un vol). */
export const viser = (e: EtatPlanetes, tir: Tir): EtatPlanetes =>
  pretATirer(e)
    ? {
        ...e,
        tir: {
          angle: borner(tir.angle, -P.angleMax, P.angleMax),
          force: borner(tir.force, 0, 1),
        },
      }
    : e;

/** Lâche l'élastique ; un élastique à peine tiré ne lance rien. */
export const lancer = (e: EtatPlanetes): EtatPlanetes =>
  pretATirer(e) && e.tir.force > P.forceMin ? { ...e, vol: elan(e.tir), dernier: null } : e;

/** Ce tir est-il assez tiré, et arrive-t-il sur la lune ? */
export const tirBon = (e: EtatPlanetes): boolean =>
  pretATirer(e) && e.tir.force > P.forceMin && trajetPlanetes(e, e.tir).fin === 'arrivee';

/** Part du vol montrée par le pointillé (chaque raté aide un peu plus). */
export const partVisee = (e: EtatPlanetes): number =>
  Math.min(1, auNiveauEspace(P.visee, e.niveau) + e.rates * P.viseeAide);

export const avancerPlanetes = (etat: EtatPlanetes, dt: number): EtatPlanetes =>
  enPas(
    etat,
    dt,
    (e, pas) => {
      if (e.fin) return e;
      if (e.pause > 0) {
        const pause = e.pause - pas;
        if (pause > 0) return { ...e, pause };
        if (e.dernier !== 'arrivee') {
          return { ...e, pause: 0, chute: null, tir: { angle: 0, force: 0 } };
        }
        if (e.arrivees >= e.aRejoindre) return { ...e, pause: 0, fin: true };
        const ciel = e.ciel + 1;
        return {
          ...e,
          pause: 0,
          ciel,
          ...tirerCiel(e.graine + ciel * 7919, e.niveau),
          tir: { angle: 0, force: 0 },
          rates: 0,
        };
      }
      if (!e.vol) return e;
      const vol = pasDeVol(e.vol, e, pas);
      const fin = finDuVol(vol, e);
      if (!fin) return { ...e, vol };
      if (fin === 'arrivee') {
        return { ...e, vol: null, dernier: fin, arrivees: e.arrivees + 1, pause: P.arrivee };
      }
      return {
        ...e,
        vol: null,
        chute: { x: vol.x, y: vol.y },
        dernier: fin,
        rates: e.rates + 1,
        pause: P.rate,
      };
    },
    PAS_VOL,
  );

/* ============================================================================
 * 2. La constellation
 * ========================================================================== */

const C = CONSTELLATION;

export interface EtatConstellation {
  graine: number;
  niveau: number;
  /** Numéro du dessin (la graine de son tirage). */
  dessin: number;
  nom: string;
  /** Les étoiles, mélangées : celles du dessin et les autres. */
  etoiles: readonly Point2[];
  /** Le dessin : indices dans `etoiles`, dans l'ordre du trait. */
  ordre: readonly number[];
  ferme: boolean;
  /** `montre` : il brille ; `joue` : à nous ; `pause` : après une erreur ou un dessin fini. */
  phase: 'montre' | 'joue' | 'pause';
  t: number;
  /** Démonstration raccourcie, après une erreur. */
  rappel: boolean;
  trait: readonly number[];
  erreurs: number;
  reussites: number;
  dernier: 'erreur' | 'reussi' | null;
}

/** Durées de la démonstration : une étoile, puis le dessin entier. */
export function dureesMontre(e: Pick<EtatConstellation, 'niveau' | 'rappel'>): {
  trace: number;
  reste: number;
} {
  const k = e.rappel ? C.rappel : 1;
  return { trace: auNiveauEspace(C.trace, e.niveau) * k, reste: auNiveauEspace(C.reste, e.niveau) };
}

/** Le tour du trait, refermé si le dessin l'est. */
export const boucle = (e: Pick<EtatConstellation, 'ordre' | 'ferme'>): readonly number[] =>
  e.ferme ? [...e.ordre, e.ordre[0]!] : e.ordre;

/** Distance d'un point au segment [a, b]. */
export function loinDuTrait(p: Point2, a: Point2, b: Point2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const u = borner(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u);
}

const dessinsDuNiveau = (niveau: number): readonly Constellation[] => {
  const [min, max] = palier(C.etoiles, niveau);
  return CONSTELLATIONS.filter((c) => c.points.length >= min! && c.points.length <= max!);
};

/** Tire un dessin (jamais deux fois de suite le même), parfois en miroir, et ses étoiles en plus. */
function tirerDessin(
  graine: number,
  niveau: number,
  avant: string | null,
): Pick<EtatConstellation, 'nom' | 'etoiles' | 'ordre' | 'ferme'> {
  const h = creerHasard(graine);
  const choix = dessinsDuNiveau(niveau).filter((c) => c.nom !== avant);
  const { nom, points, ferme } = choix[Math.floor(h() * choix.length)]!;
  const miroir = h() < 0.5 ? -1 : 1;
  const etoiles: Point2[] = points.map(([x, y]) => ({ x: x * miroir, y }));
  const traits = etoiles.flatMap((a, k): Array<[Point2, Point2]> => {
    const b = etoiles[k + 1] ?? (ferme ? etoiles[0] : undefined);
    return b ? [[a, b]] : [];
  });
  const voulu = auNiveauEspace(C.leurres, niveau);
  const total = etoiles.length + Math.floor(voulu) + (h() < voulu % 1 ? 1 : 0);
  for (let k = 0; k < 200 && etoiles.length < total; k++) {
    const p = { x: (h() * 2 - 1) * C.bord[0], y: (h() * 2 - 1) * C.bord[1] };
    // Loin des autres, et à côté du trait : le doigt qui le suit ne passe pas dessus.
    const surLeTrait = traits.some(([a, b]) => loinDuTrait(p, a, b) < C.ecartTrait);
    if (!surLeTrait && etoiles.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= C.ecart))
      etoiles.push(p);
  }
  // Mélangées : leur numéro ne dit pas l'ordre du dessin.
  const places = etoiles.map((_, k) => k);
  for (let k = places.length - 1; k > 0; k--) {
    const j = Math.floor(h() * (k + 1));
    [places[k], places[j]] = [places[j]!, places[k]!];
  }
  const melangees: Point2[] = [];
  places.forEach((place, k) => (melangees[place] = etoiles[k]!));
  return { nom, ferme, etoiles: melangees, ordre: points.map((_, k) => places[k]!) };
}

export function demarrerConstellation(graine: number, niveau: number): EtatConstellation {
  return {
    graine,
    niveau,
    dessin: 0,
    ...tirerDessin(graine, niveau, null),
    phase: 'montre',
    t: 0,
    rappel: false,
    trait: [],
    erreurs: 0,
    reussites: 0,
    dernier: null,
  };
}

/** Tous les traits qui font ce dessin : dans les deux sens, et depuis n'importe où s'il est fermé. */
function traitsJustes({ ordre, ferme }: Pick<EtatConstellation, 'ordre' | 'ferme'>): number[][] {
  const sens = [[...ordre], [...ordre].reverse()];
  if (!ferme) return sens;
  return sens.flatMap((s) =>
    s.map((_, k) => {
      const tour = [...s.slice(k), ...s.slice(0, k)];
      return [...tour, tour[0]!];
    }),
  );
}

/** Les étoiles qui peuvent suivre (le trait vide : toutes celles par où commencer). */
export function suivantes(e: EtatConstellation): number[] {
  const n = e.trait.length;
  return [
    ...new Set(
      traitsJustes(e)
        .filter((j) => e.trait.every((k, i) => j[i] === k))
        .map((j) => j[n]!),
    ),
  ];
}

/** Relie cette étoile. Repasser sur la dernière ne fait rien (un doigt qui traîne). */
export function relier(e: EtatConstellation, k: number): EtatConstellation {
  if (e.phase !== 'joue' || k === e.trait.at(-1) || !e.etoiles[k]) return e;
  if (!suivantes(e).includes(k)) {
    return { ...e, phase: 'pause', t: 0, dernier: 'erreur', erreurs: e.erreurs + 1 };
  }
  const trait = [...e.trait, k];
  if (trait.length < boucle(e).length) return { ...e, trait, dernier: null };
  return { ...e, trait, phase: 'pause', t: 0, dernier: 'reussi', reussites: e.reussites + 1 };
}

export const constellationPerdue = (e: EtatConstellation): boolean => e.erreurs >= C.erreurs;

export const avancerConstellation = (etat: EtatConstellation, dt: number): EtatConstellation =>
  enPas(etat, dt, (e, pas) => {
    if (e.phase === 'joue') return e;
    const t = e.t + pas;
    if (e.phase === 'montre') {
      const { trace, reste } = dureesMontre(e);
      return t < trace * boucle(e).length + reste ? { ...e, t } : { ...e, phase: 'joue', t: 0 };
    }
    if (t < (e.dernier === 'reussi' ? C.fini : C.erreur)) return { ...e, t };
    if (e.dernier === 'erreur') return { ...e, phase: 'montre', t: 0, rappel: true, trait: [] };
    const dessin = e.dessin + 1;
    return {
      ...e,
      dessin,
      ...tirerDessin(e.graine + dessin * 7919, e.niveau, e.nom),
      phase: 'montre',
      t: 0,
      rappel: false,
      trait: [],
      dernier: null,
    };
  });

/* ============================================================================
 * 3. Popcorn s'envole
 * ========================================================================== */

export interface Anneau extends Point2 {
  /** Distance le long du chemin. */
  z: number;
  /** `null` : pas encore passé. */
  passe: boolean | null;
}
export interface Caillou extends Point2 {
  z: number;
  touche: boolean;
}

export interface EtatVol {
  graine: number;
  anneaux: readonly Anneau[];
  cailloux: readonly Caillou[];
  /** Où est Popcorn dans le cadre, où il va, et le chemin fait. */
  x: number;
  y: number;
  but: Point2;
  z: number;
  /** Chemin qui reste jusqu'à la comète (0 : rejointe). */
  retard: number;
  tourne: number;
  dernier: 'anneau' | 'rate' | 'cogne' | null;
  fin: 'gagne' | 'perdu' | null;
}

/** Le chemin : des anneaux qui s'écartent de plus en plus, des cailloux entre eux. */
export function tirerChemin(graine: number): Pick<EtatVol, 'anneaux' | 'cailloux'> {
  const h = creerHasard(graine);
  const anneaux: Anneau[] = [];
  const cailloux: Caillou[] = [];
  let ici: Point2 = { x: 0, y: 0 };
  for (let k = 0; k < VOL.anneaux; k++) {
    const u = k / (VOL.anneaux - 1);
    const d = VOL.deport[0] + (VOL.deport[1] - VOL.deport[0]) * u;
    const a = h() * Math.PI * 2;
    const l = d * (0.55 + h() * 0.45);
    const suivant = {
      x: borner(ici.x + Math.cos(a) * l, -VOL.cadre[0], VOL.cadre[0]),
      y: borner(ici.y + Math.sin(a) * l, -VOL.cadre[1], VOL.cadre[1]),
    };
    const z = VOL.premier + k * VOL.ecart;
    if (k >= VOL.premierCaillou && h() < VOL.cailloux) {
      // À mi-chemin, à côté de la ligne droite entre les deux anneaux : jamais dessus.
      const [dx, dy] = [suivant.x - ici.x, suivant.y - ici.y];
      const n = Math.hypot(dx, dy) || 1;
      const cote = (h() < 0.5 ? 1 : -1) * (VOL.rayonCaillou + VOL.margeCaillou);
      cailloux.push({
        x: (ici.x + suivant.x) / 2 + (-dy / n) * cote,
        y: (ici.y + suivant.y) / 2 + (dx / n) * cote,
        z: z - VOL.ecart / 2,
        touche: false,
      });
    }
    anneaux.push({ ...suivant, z, passe: null });
    ici = suivant;
  }
  return { anneaux, cailloux };
}

export function demarrerVol(graine: number): EtatVol {
  return {
    graine,
    ...tirerChemin(graine),
    x: 0,
    y: 0,
    but: { x: 0, y: 0 },
    z: 0,
    retard: VOL.retard,
    tourne: 0,
    dernier: null,
    fin: null,
  };
}

/** Popcorn va vers ce point (gardé dans le cadre). */
export const guider = (e: EtatVol, x: number, y: number): EtatVol => ({
  ...e,
  but: { x: borner(x, -VOL.cadre[0], VOL.cadre[0]), y: borner(y, -VOL.cadre[1], VOL.cadre[1]) },
});

export const vitesseVol = (e: EtatVol): number =>
  VOL.avance[0] +
  (VOL.avance[1] - VOL.avance[0]) * Math.min(1, e.z / (VOL.premier + VOL.anneaux * VOL.ecart));

export const avancerVol = (etat: EtatVol, dt: number): EtatVol =>
  enPas(
    etat,
    dt,
    (e, pas) => {
      if (e.fin) return e;
      // Vers le doigt, en douceur, jamais plus vite que `vitesse`.
      const [dx, dy] = [e.but.x - e.x, e.but.y - e.y];
      const d = Math.hypot(dx, dy);
      const lent = e.tourne > 0 ? VOL.ralenti : 1;
      const v = Math.min(VOL.vitesse, d * VOL.suivi) * lent;
      const x = d > 1e-6 ? e.x + (dx / d) * v * pas : e.x;
      const y = d > 1e-6 ? e.y + (dy / d) * v * pas : e.y;
      const z = e.z + vitesseVol(e) * pas;
      let { retard, tourne, dernier } = e;
      tourne = Math.max(0, tourne - pas);
      let { anneaux, cailloux } = e;
      const a = anneaux.findIndex((q) => q.passe === null);
      if (a >= 0 && z >= anneaux[a]!.z) {
        const passe = Math.hypot(x - anneaux[a]!.x, y - anneaux[a]!.y) <= VOL.rayon;
        anneaux = anneaux.map((q, k) => (k === a ? { ...q, passe } : q));
        retard = passe ? retard - VOL.gagne : Math.min(VOL.retard, retard + VOL.rate);
        dernier = passe ? 'anneau' : 'rate';
      }
      const c = cailloux.findIndex(
        (q) =>
          !q.touche && e.z < q.z && z >= q.z && Math.hypot(x - q.x, y - q.y) < VOL.rayonCaillou,
      );
      if (c >= 0) {
        cailloux = cailloux.map((q, k) => (k === c ? { ...q, touche: true } : q));
        retard = Math.min(VOL.retard, retard + VOL.cogne);
        tourne = VOL.tourne;
        dernier = 'cogne';
      }
      const fini = anneaux.at(-1)!.passe !== null;
      const fin = retard <= 0 ? 'gagne' : fini ? 'perdu' : null;
      return {
        ...e,
        x,
        y,
        z,
        anneaux,
        cailloux,
        retard: Math.max(0, retard),
        tourne,
        dernier,
        fin,
      };
    },
    1 / 60,
  );
