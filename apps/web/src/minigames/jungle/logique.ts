/**
 * Les trois mini-jeux du Val Liane, sans écran ni hasard caché (graine et temps en paramètre) :
 * trouver la Liane dans les feuilles, se balancer de liane en liane, amener l'eau au grand arbre.
 * Chiffres dans packages/content/src/jungle.ts ; des robots vérifient que tout se gagne
 * (logique.test.ts).
 */
import {
  CACHETTES,
  GRAND_ARBRE,
  LIANES,
  type GenreLeurre,
  type GenreSigne,
  type Progression,
} from '@foliii/content';
import { creerHasard } from '@foliii/game-core';
import { auNiveau, enPas } from '../pas';

const auNiveauJungle = (p: Progression, niveau: number): number =>
  auNiveau(p, niveau, CACHETTES.niveauMax);

/** La valeur du palier `niveau` ; le dernier vaut pour la suite. */
const palier = (liste: readonly number[], niveau: number): number =>
  liste[Math.min(niveau, liste.length - 1)]!;

/* ============================================================================
 * 1. Qui se cache ?
 * ========================================================================== */

export const NB_CACHETTES = CACHETTES.colonnes * CACHETTES.rangees;

/** Quelque chose qui se montre dans une cachette, de `debut` à `fin` (temps du tour). */
export interface Apparition {
  place: number;
  genre: GenreSigne | GenreLeurre;
  debut: number;
  fin: number;
}

export interface EtatCachettes {
  graine: number;
  niveau: number;
  /** Où est la Liane. */
  liane: number;
  /** Numéro du tour (la graine de son tirage) et temps passé dedans. */
  tour: number;
  t: number;
  apparitions: readonly Apparition[];
  trouvees: number;
  aTrouver: number;
  erreurs: number;
  /** Ce qu'on vient de toucher, pendant la pause. */
  dernier: { place: number; quoi: 'trouvee' | 'vide' | GenreLeurre } | null;
  pause: number;
  fin: boolean;
}

/** Tire un tour : la Liane change de place, et se trahit une fois au milieu des leurres. */
function tirerTour(
  graine: number,
  tour: number,
  niveau: number,
  avant: number | null,
): Pick<EtatCachettes, 'liane' | 'apparitions'> {
  const h = creerHasard(graine + tour * 7919);
  const libres = Array.from({ length: NB_CACHETTES }, (_, k) => k).filter((k) => k !== avant);
  const piocher = () => libres.splice(Math.floor(h() * libres.length), 1)[0]!;
  const duree = auNiveauJungle(CACHETTES.tour, niveau);
  const montre = auNiveauJungle(CACHETTES.montre, niveau);
  const quand = () => {
    const debut = CACHETTES.avant + h() * (duree - montre - CACHETTES.avant);
    return { debut, fin: debut + montre };
  };
  const liane = piocher();
  const voulu = auNiveauJungle(CACHETTES.leurres, niveau);
  const leurres = Math.floor(voulu) + (h() < voulu % 1 ? 1 : 0);
  return {
    liane,
    apparitions: [
      { place: liane, genre: h() < CACHETTES.yeux ? 'yeux' : 'feuille', ...quand() },
      ...Array.from({ length: leurres }, (): Apparition => ({
        place: piocher(),
        genre: h() < CACHETTES.fruit ? 'fruit' : 'papillon',
        ...quand(),
      })),
    ],
  };
}

export function demarrerCachettes(graine: number, niveau: number, retour = false): EtatCachettes {
  return {
    graine,
    niveau,
    ...tirerTour(graine, 0, niveau, null),
    tour: 0,
    t: 0,
    trouvees: 0,
    aTrouver: retour ? CACHETTES.trouverRetour : palier(CACHETTES.trouver, niveau),
    erreurs: 0,
    dernier: null,
    pause: 0,
    fin: false,
  };
}

/** Ce qui se voit dans cette cachette maintenant. */
export const visibleDans = (e: EtatCachettes, place: number): Apparition | null =>
  e.pause > 0
    ? null
    : (e.apparitions.find((a) => a.place === place && e.t >= a.debut && e.t <= a.fin) ?? null);

/**
 * Toucher une cachette. La Liane compte même si elle vient de se recacher (un doigt n'est pas si
 * rapide) ; ailleurs, elle change de place.
 */
export function chercher(e: EtatCachettes, place: number): EtatCachettes {
  if (e.pause > 0 || e.fin || place < 0 || place >= NB_CACHETTES) return e;
  if (place === e.liane) {
    return {
      ...e,
      trouvees: e.trouvees + 1,
      dernier: { place, quoi: 'trouvee' },
      pause: CACHETTES.file,
    };
  }
  const a = e.apparitions.find(
    (x) => x.place === place && e.t >= x.debut && e.t <= x.fin + CACHETTES.tolerance,
  );
  const quoi = a?.genre === 'fruit' || a?.genre === 'papillon' ? a.genre : 'vide';
  return { ...e, erreurs: e.erreurs + 1, dernier: { place, quoi }, pause: CACHETTES.erreur };
}

export const avancerCachettes = (etat: EtatCachettes, dt: number): EtatCachettes =>
  enPas(etat, dt, (e, pas) => {
    if (e.fin) return e;
    const suivant = (change: Partial<EtatCachettes>): EtatCachettes => ({
      ...e,
      ...change,
      ...tirerTour(e.graine, e.tour + 1, e.niveau, change.dernier === null ? e.liane : null),
      tour: e.tour + 1,
      t: 0,
      pause: 0,
    });
    if (e.pause > 0) {
      const pause = e.pause - pas;
      if (pause > 0) return { ...e, pause };
      if (e.trouvees >= e.aTrouver) return { ...e, pause: 0, fin: true };
      return suivant({ dernier: null });
    }
    const t = e.t + pas;
    if (t < auNiveauJungle(CACHETTES.tour, e.niveau)) return { ...e, t };
    // Personne ne l'a touchée : elle reste au même endroit un tour sur deux.
    const n = suivant({});
    return e.tour % 2 === 0 ? { ...n, ...restee(n, e.liane) } : n;
  });

/** Le même tour, mais la Liane n'a pas bougé (elle échange sa place si un leurre l'a prise). */
function restee(n: EtatCachettes, liane: number): Pick<EtatCachettes, 'liane' | 'apparitions'> {
  return {
    liane,
    apparitions: n.apparitions.map((a) =>
      a.place === n.liane
        ? { ...a, place: liane }
        : a.place === liane
          ? { ...a, place: n.liane }
          : a,
    ),
  };
}

/* ============================================================================
 * 2. De liane en liane
 * ========================================================================== */

export interface Point2 {
  x: number;
  y: number;
}

export interface EtatLianes {
  graine: number;
  niveau: number;
  /** Numéro du parcours (chaque réussite en tire un nouveau). */
  parcours: number;
  /** Points d'attache des lianes ; la dernière mène à la grande feuille. */
  attaches: readonly Point2[];
  feuille: Point2;
  /** Liane tenue (`attaches.length` : sur la grande feuille). */
  liane: number;
  /** Phase du balancement ; −π/2 = tout à gauche. */
  phase: number;
  /** Saut en cours : position et vitesse. */
  vol: (Point2 & { vx: number; vy: number }) | null;
  plouf: number;
  pause: number;
  reussites: number;
  erreurs: number;
  dernier: 'attrapee' | 'plouf' | 'reussi' | null;
}

const L = LIANES;
const PHASE_DEPART = -Math.PI / 2;
/** Petit pas de la physique : la prise ne saute jamais par-dessus une liane. */
const PAS_VOL = 1 / 120;

const angleDe = (phase: number) => L.amplitude * Math.sin(phase);

/** Le bout d'une liane attachée en `a`, à cet angle (0 : elle pend). */
export const boutLiane = (a: Point2, angle: number): Point2 => ({
  x: a.x + Math.sin(angle) * L.longueur,
  y: a.y - Math.cos(angle) * L.longueur,
});

/** Une liane pas encore attrapée attend penchée vers Chocolat : la prise suivante. */
export function priseSuivante(
  e: Pick<EtatLianes, 'attaches' | 'feuille' | 'liane' | 'niveau'>,
): Point2 & { rayon: number } {
  const a = e.attaches[e.liane + 1];
  return a
    ? { ...boutLiane(a, -L.amplitude), rayon: auNiveauJungle(L.prise, e.niveau) }
    : { ...e.feuille, rayon: L.priseFeuille };
}

/** Le saut de Chocolat si elle lâche à cette phase. */
function lacherDe(a: Point2, phase: number, niveau: number): NonNullable<EtatLianes['vol']> {
  const angle = angleDe(phase);
  const w = L.amplitude * Math.cos(phase) * auNiveauJungle(L.rythme, niveau);
  const v = w * L.longueur * L.elan;
  return {
    ...boutLiane(a, angle),
    vx: v * Math.cos(angle),
    vy: v * Math.sin(angle) + (w > 0 ? L.hop : 0),
  };
}

const tomber = (v: NonNullable<EtatLianes['vol']>, dt: number) => ({
  x: v.x + v.vx * dt,
  y: v.y + v.vy * dt - (L.gravite * dt * dt) / 2,
  vx: v.vx,
  vy: v.vy - L.gravite * dt,
});

/**
 * Le chemin du saut si on lâche maintenant (pour le pointillé), et s'il attrape la prise. Les
 * points sont espacés de 1/30 s.
 */
export function trajectoire(
  e: Pick<EtatLianes, 'attaches' | 'feuille' | 'liane' | 'niveau'>,
  phase: number,
): { points: Point2[]; attrape: boolean } {
  const a = e.attaches[e.liane];
  if (!a) return { points: [], attrape: false };
  const but = priseSuivante(e);
  let v = lacherDe(a, phase, e.niveau);
  const points: Point2[] = [];
  for (let k = 0; v.y > L.eau && k < 400; k++) {
    v = tomber(v, PAS_VOL);
    if (k % 4 === 0) points.push({ x: v.x, y: v.y });
    if (Math.hypot(v.x - but.x, v.y - but.y) <= but.rayon) {
      points.push({ x: v.x, y: v.y });
      return { points, attrape: true };
    }
  }
  return { points, attrape: false };
}

/** Temps, à chaque aller, pendant lequel lâcher attrape la prise suivante. */
export function fenetreLacher(
  e: Pick<EtatLianes, 'attaches' | 'feuille' | 'liane' | 'niveau'>,
): number {
  const pas = 0.04;
  let n = 0;
  for (let p = PHASE_DEPART; p < Math.PI / 2; p += pas) if (trajectoire(e, p).attrape) n++;
  return (n * pas) / auNiveauJungle(L.rythme, e.niveau);
}

/**
 * Tire un parcours : chaque écart est tiré, puis rapproché tant que le bon moment pour lâcher est
 * trop court. Il existe toujours un bon moment.
 */
export function tirerParcours(
  graine: number,
  niveau: number,
): Pick<EtatLianes, 'attaches' | 'feuille'> {
  const h = creerHasard(graine);
  const fenetre = auNiveauJungle(L.fenetre, niveau);
  const attaches: Point2[] = [{ x: 0, y: 0 }];
  const loin: Point2 = { x: 1e6, y: 0 };
  const total = palier(L.prises, niveau);
  let feuille = loin;
  for (let k = 0; k < total; k++) {
    const ici = attaches[k]!;
    const derniere = k === total - 1;
    let ecart = L.ecart[0] + h() * (L.ecart[1] - L.ecart[0]);
    const dy = (h() * 2 - 1) * L.hauteur;
    for (; ; ecart -= L.reduire) {
      const a = { x: ici.x + ecart, y: ici.y + dy };
      const essai = derniere
        ? // La grande feuille, un peu plus bas que le bout d'une liane.
          {
            attaches,
            feuille: { x: a.x + L.feuille.x, y: a.y - L.longueur + L.feuille.y },
            liane: k,
            niveau,
          }
        : { attaches: [...attaches, a], feuille: loin, liane: k, niveau };
      if (fenetreLacher(essai) < fenetre && ecart > L.ecartMin) continue;
      if (derniere) feuille = essai.feuille;
      else attaches.push(a);
      break;
    }
  }
  return { attaches, feuille };
}

export function demarrerLianes(graine: number, niveau: number): EtatLianes {
  return {
    graine,
    niveau,
    parcours: 0,
    ...tirerParcours(graine, niveau),
    liane: 0,
    phase: PHASE_DEPART,
    vol: null,
    plouf: 0,
    pause: 0,
    reussites: 0,
    erreurs: 0,
    dernier: null,
  };
}

export const lianesPerdues = (e: EtatLianes): boolean => e.erreurs >= L.erreurs;

/** Lâcher la liane : sans effet pendant un saut, un plouf ou une pause. */
export function lacher(e: EtatLianes): EtatLianes {
  const a = e.attaches[e.liane];
  if (!a || e.vol || e.plouf > 0 || e.pause > 0 || lianesPerdues(e)) return e;
  return { ...e, vol: lacherDe(a, e.phase, e.niveau), dernier: null };
}

/** Où est Chocolat maintenant. */
export function placeChocolat(e: EtatLianes): Point2 {
  if (e.vol) return e.vol;
  const a = e.attaches[e.liane];
  return a ? boutLiane(a, angleDe(e.phase)) : e.feuille;
}

export const angleTenu = (e: EtatLianes): number => angleDe(e.phase);

export const avancerLianes = (etat: EtatLianes, dt: number): EtatLianes =>
  enPas(
    etat,
    dt,
    (e, pas) => {
      if (e.plouf > 0) {
        const plouf = Math.max(0, e.plouf - pas);
        // Le nénuphar la renvoie sur la liane qu'elle venait de lâcher.
        return plouf > 0 ? { ...e, plouf } : { ...e, plouf, phase: PHASE_DEPART };
      }
      if (e.pause > 0) {
        const pause = e.pause - pas;
        if (pause > 0) return { ...e, pause };
        const parcours = e.parcours + 1;
        return {
          ...e,
          pause: 0,
          parcours,
          ...tirerParcours(e.graine + parcours * 7919, e.niveau),
          liane: 0,
          phase: PHASE_DEPART,
          dernier: null,
        };
      }
      if (lianesPerdues(e)) return e;
      if (!e.vol) return { ...e, phase: e.phase + auNiveauJungle(L.rythme, e.niveau) * pas };
      const vol = tomber(e.vol, pas);
      const but = priseSuivante(e);
      if (Math.hypot(vol.x - but.x, vol.y - but.y) <= but.rayon) {
        const liane = e.liane + 1;
        if (liane < e.attaches.length) {
          return { ...e, vol: null, liane, phase: PHASE_DEPART, dernier: 'attrapee' };
        }
        return {
          ...e,
          vol: null,
          liane,
          reussites: e.reussites + 1,
          dernier: 'reussi',
          pause: L.pause,
        };
      }
      if (vol.y > L.eau) return { ...e, vol };
      return { ...e, vol: null, plouf: L.plouf, erreurs: e.erreurs + 1, dernier: 'plouf' };
    },
    PAS_VOL,
  );

/* ============================================================================
 * 3. Le grand arbre
 * ========================================================================== */

/** Les quatre côtés d'une case, dans le sens des aiguilles : haut, droite, bas, gauche. */
const COTES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** Un morceau de liane creuse : `droit` relie haut et bas, `coude` haut et droite, au tour 0. */
export interface Morceau {
  genre: 'droit' | 'coude';
  /** Quarts de tour vers la droite (0 à 3). */
  tour: number;
}

export interface EtatArbre {
  graine: number;
  tableau: number;
  colonnes: number;
  rangees: number;
  /** Case par case, rangée après rangée ; `null` : de la mousse, rien ne passe. */
  cases: readonly (Morceau | null)[];
  /** Colonne de la source (au-dessus) et de la fleur (en dessous). */
  source: number;
  fleur: number;
  /** Cases que l'eau a déjà traversées depuis que tout est relié. */
  coule: number;
  pause: number;
  tournes: number;
  fin: boolean;
}

/** Les deux côtés que ce morceau relie (0 haut, 1 droite, 2 bas, 3 gauche). */
export const ouvertures = (m: Morceau): readonly [number, number] =>
  m.genre === 'droit' ? [m.tour % 4, (m.tour + 2) % 4] : [m.tour % 4, (m.tour + 1) % 4];

/** Le chemin de l'eau depuis la source : les cases traversées, et si elle arrive à la fleur. */
export function cheminEau(
  e: Pick<EtatArbre, 'cases' | 'colonnes' | 'rangees' | 'source' | 'fleur'>,
): { cases: number[]; arrive: boolean } {
  const cases: number[] = [];
  let [x, y, entree] = [e.source, 0, 0];
  // Une case ne se traverse qu'une fois : l'eau ne tourne jamais en rond.
  while (cases.length < e.cases.length) {
    const k = y * e.colonnes + x;
    const m = e.cases[k];
    if (!m || cases.includes(k)) break;
    const [a, b] = ouvertures(m);
    if (a !== entree && b !== entree) break;
    cases.push(k);
    const sortie = a === entree ? b : a;
    x += COTES[sortie]![0];
    y += COTES[sortie]![1];
    if (y >= e.rangees) return { cases, arrive: x === e.fleur };
    if (x < 0 || x >= e.colonnes || y < 0) break;
    entree = (sortie + 2) % 4;
  }
  return { cases, arrive: false };
}

/** Tire un jardin : un chemin de la source à la fleur, des morceaux autour, tout mélangé. */
export function tirerJardin(
  graine: number,
  tableau: number,
): Pick<EtatArbre, 'colonnes' | 'rangees' | 'cases' | 'source' | 'fleur'> {
  const G = GRAND_ARBRE;
  const h = creerHasard(graine + tableau * 7919);
  const { colonnes, rangees } = G.tableaux[Math.min(tableau, G.tableaux.length - 1)]!;
  const source = Math.floor(h() * colonnes);
  const cases: (Morceau | null)[] = Array.from({ length: colonnes * rangees }, () => null);
  /** Pose le morceau qui relie ces deux côtés. */
  const relier = (x: number, y: number, a: number, b: number) => {
    const droit = (a + 2) % 4 === b;
    const tour = droit ? a % 2 : (a + 1) % 4 === b ? a : b;
    cases[y * colonnes + x] = { genre: droit ? 'droit' : 'coude', tour };
  };
  let x = source;
  let entree = 0;
  for (let y = 0; y < rangees; y++) {
    // Dans chaque rangée : on glisse d'abord sur le côté (ou pas), puis on descend.
    let cote = h() < 0.5 ? 1 : 3;
    if (x === 0) cote = 1;
    if (x === colonnes - 1) cote = 3;
    while (h() < G.detour) {
      const nx = x + COTES[cote]![0];
      if (nx < 0 || nx >= colonnes) break;
      relier(x, y, entree, cote);
      x = nx;
      entree = (cote + 2) % 4;
    }
    relier(x, y, entree, 2);
    entree = 0;
  }
  const chemin = cases.map((c) => c !== null);
  const jardin = {
    colonnes,
    rangees,
    source,
    fleur: x,
    cases: cases.map((c, k): Morceau | null => {
      if (!chemin[k]) {
        if (h() < G.mousse) return null;
        return { genre: h() < G.droit ? 'droit' : 'coude', tour: Math.floor(h() * 4) };
      }
      // Mélangé : jamais déjà dans le bon sens.
      const tours = c!.genre === 'droit' ? 1 : 1 + Math.floor(h() * 3);
      return { ...c!, tour: (c!.tour + tours) % 4 };
    }),
  };
  return jardin;
}

export function demarrerArbre(graine: number): EtatArbre {
  return {
    graine,
    tableau: 0,
    ...tirerJardin(graine, 0),
    coule: 0,
    pause: 0,
    tournes: 0,
    fin: false,
  };
}

/** Le tour montré à l'écran : il ne revient jamais à zéro, la case tourne toujours vers la droite. */
export interface TourMontre {
  tour: number;
  total: number;
}
export const tourDepart = (tour: number): TourMontre => ({ tour, total: tour });
export const suivreTour = (vu: TourMontre, tour: number): TourMontre =>
  tour === vu.tour ? vu : { tour, total: vu.total + ((tour - vu.tour + 4) % 4) };

/** L'eau est reliée à la fleur : elle coule, on ne tourne plus rien. */
export const arbreRelie = (e: EtatArbre): boolean => e.coule > 0 || e.pause > 0 || e.fin;

/** Tourne une case d'un quart de tour. Si tout est relié, l'eau commence à couler. */
export function tournerCase(e: EtatArbre, k: number): EtatArbre {
  const m = e.cases[k];
  if (!m || arbreRelie(e)) return e;
  const cases = e.cases.map((c, i) => (i === k ? { ...m, tour: (m.tour + 1) % 4 } : c));
  const n = { ...e, cases, tournes: e.tournes + 1 };
  return cheminEau(n).arrive ? { ...n, coule: 1e-6 } : n;
}

export const avancerArbre = (etat: EtatArbre, dt: number): EtatArbre =>
  enPas(etat, dt, (e, pas) => {
    if (e.fin) return e;
    if (e.pause > 0) {
      const pause = e.pause - pas;
      if (pause > 0) return { ...e, pause };
      const tableau = e.tableau + 1;
      return {
        ...e,
        tableau,
        ...tirerJardin(e.graine, tableau),
        coule: 0,
        pause: 0,
      };
    }
    if (e.coule <= 0) return e;
    const coule = e.coule + pas / GRAND_ARBRE.goutte;
    if (coule < cheminEau(e).cases.length + 1) return { ...e, coule };
    // La fleur a bu : le jardin suivant, ou c'est gagné.
    if (e.tableau >= GRAND_ARBRE.tableaux.length - 1) return { ...e, coule, fin: true };
    return { ...e, coule, pause: GRAND_ARBRE.pause };
  });
