/**
 * Cache-cache avec Chocolat (direction A, « dans ta ferme ») : la logique pure de la partie.
 * Aucun écran, aucune heure système, aucun Math.random : le temps avance par `dtMs`, le hasard
 * vient de la graine. Chiffres : CACHE_CACHE (@foliii/content). Le choix des cachettes et de la
 * bonne vient de game-core (`cachettesCacheCache(ferme, graine)`) ; la récompense aussi
 * (action `{ type: 'cacheCache', trouvee }`). Ce module ne touche jamais à la ferme.
 *
 * Déroulé : démo (CACHE_CACHE.dureeDemoMs, compte à rebours 3-2-1 sur les
 * CACHE_CACHE.compteAReboursMs dernières ms, puis toutes les cachettes frémissent ensemble) →
 * recherche (CACHE_CACHE.dureeRechercheMs) → trouvée (bonne cachette touchée) | ratée (temps
 * écoulé).
 *
 * Première partie (`{ premiere: true }`, choisi par l'interface) : au début de la recherche un
 * doigt montre une cachette (pas la bonne) pendant CACHE_CACHE.doigtPremierePartieMs ; après
 * CACHE_CACHE.delaiCarotteGuideeMs sans trouver, la première carotte clignote et le bandeau dit
 * « Touche une carotte : indice ! » jusqu'à ce qu'une carotte soit touchée.
 */
import { CACHE_CACHE } from '@foliii/content';
import { creerHasard } from '@foliii/game-core';

export type PhaseCacheCache = 'demo' | 'recherche' | 'trouvee' | 'ratee';

/** Réglages lus dans CACHE_CACHE (remplaçables dans les tests). */
export interface ReglageCacheCache {
  readonly dureeDemoMs: number;
  readonly compteAReboursMs: number;
  readonly delaiCarotteGuideeMs: number;
  readonly doigtPremierePartieMs: number;
  readonly dureeRechercheMs: number;
  readonly indices: number;
  readonly dureeIndiceCarotteMs: number;
  readonly indicesAutoMs: readonly number[];
  readonly dureeIndiceAutoMs: number;
}

/**
 * À la fin de la démo, TOUTES les cachettes frémissent une fois ensemble pendant ce temps (la
 * bonne comprise) : on la voit entrer, mais il faut s'en souvenir (contrat du tutoriel, 19/12).
 */
export const DUREE_FREMISSEMENT_MS = 1000;
/** Une mauvaise cachette tremble « vide » (bulle « Personne ! ») pendant ce temps. */
export const DUREE_VIDE_MS = 900;

/** Ce dont la partie a besoin : `PartieCacheCache` de game-core convient tel quel. */
export interface PartieMinimale {
  readonly cachettes: readonly unknown[];
  readonly bonne: number;
}

export type ForceSecousse = 'forte' | 'legere';

/** Une cachette qui tremble. `jusqua` : en ms, sur l'horloge de la partie (`tempsMs`). */
export interface SecousseCacheCache {
  readonly index: number;
  readonly force: ForceSecousse;
  readonly jusqua: number;
}

/** Bulle près d'une cachette (« Couic ! » près de la bonne, « Personne ! » sur une vide). */
export interface BulleCacheCache {
  readonly index: number;
  readonly jusqua: number;
}

/** Ce qu'il faut à la scène pour la course de Chocolat pendant la démo. */
export interface DemoCacheCache {
  /** Cachettes par où Chocolat passe, dans l'ordre : un détour, puis la bonne (la dernière). */
  readonly parcours: readonly number[];
  /** Avancement de la démo, de 0 à 1 (1 dès la recherche). */
  readonly progression: number;
  /**
   * Compte à rebours affiché dans le bandeau : 3, 2, 1 pendant les
   * CACHE_CACHE.compteAReboursMs dernières ms de la démo, `null` avant (et après la démo).
   */
  readonly compteARebours: number | null;
}

/** Ce qu'on sait d'une cachette pendant la recherche : pastille « ? » ou croix grise. */
export type StatutCachette = 'aFouiller' | 'fouilleeVide';

/** Options d'une partie, choisies par l'interface. */
export interface OptionsCacheCache {
  /**
   * Première partie du joueur (par ex. `!nouveauVu(ferme, 'cacheCache')`) : doigt au début de
   * la recherche et carotte guidée. Lue au lancement de la partie seulement.
   */
  readonly premiere?: boolean | undefined;
}

export interface EtatCacheCache {
  readonly phase: PhaseCacheCache;
  /** Nombre de cachettes de la partie et index de celle de Chocolat. */
  readonly nbCachettes: number;
  readonly bonne: number;
  /** Horloge de la partie (ms depuis le lancement, démo comprise). S'arrête à la fin. */
  readonly tempsMs: number;
  /** Temps de recherche qui reste (ms) : la durée entière pendant la démo, 0 si ratée. */
  readonly restantMs: number;
  readonly dureeRechercheMs: number;
  /** Carottes au début de la partie (CACHE_CACHE.indices) et carottes qui restent. */
  readonly indicesTotal: number;
  readonly indicesRestants: number;
  /** Cachettes déjà fouillées (vides), dans l'ordre des touchers. On ne les retouche pas. */
  readonly fouillees: readonly number[];
  /** Statut de chaque cachette (index de `partie.cachettes`) : « ? » à fouiller ou fouillée vide. */
  readonly statuts: readonly StatutCachette[];
  /** Première partie guidée (doigt, carotte guidée). */
  readonly premiere: boolean;
  /**
   * Première partie : cachette montrée par le doigt (jamais la bonne) pendant les
   * CACHE_CACHE.doigtPremierePartieMs premières ms de la recherche, jusqu'au premier toucher ;
   * `null` sinon.
   */
  readonly doigt: number | null;
  /** Cachette que le doigt montrera (tirée par la graine). Interne. */
  readonly doigtVers: number | null;
  /**
   * Première partie : après CACHE_CACHE.delaiCarotteGuideeMs de recherche sans trouver, la
   * première carotte clignote et le bandeau passe à `carotteGuidee`, jusqu'à la première
   * carotte touchée.
   */
  readonly carotteGuidee: boolean;
  /** Cachettes qui tremblent en ce moment (une entrée par cachette ; « forte » l'emporte). */
  readonly secousses: readonly SecousseCacheCache[];
  /** « Couic ! » près de la bonne (indice automatique), ou null. */
  readonly couic: BulleCacheCache | null;
  /** Dernière mauvaise cachette touchée qui tremble encore « vide », ou null. */
  readonly vide: BulleCacheCache | null;
  /** Une carotte est en cours : la bonne tremble fort et laisse voir un bout de Chocolat. */
  readonly bout: boolean;
  readonly demo: DemoCacheCache;
  /** Fin de la carotte en cours (ms, horloge de la partie), 0 si aucune. Interne. */
  readonly carotteJusqua: number;
}

const finie = (e: EtatCacheCache) => e.phase === 'trouvee' || e.phase === 'ratee';

/** Mélange de Fisher-Yates (copie). */
function melanger<T>(liste: readonly T[], hasard: () => number): T[] {
  const m = liste.slice();
  for (let k = m.length - 1; k > 0; k--) {
    const x = Math.floor(hasard() * (k + 1));
    [m[k], m[x]] = [m[x]!, m[k]!];
  }
  return m;
}

/** Le seul endroit où l'état dérivé (phase, secousses, bulles…) est recalculé. */
function calculer(e: EtatCacheCache, r: ReglageCacheCache): EtatCacheCache {
  const t = e.tempsMs;
  if (finie(e)) {
    return {
      ...e,
      secousses: [],
      couic: null,
      vide: null,
      bout: false,
      doigt: null,
      carotteGuidee: false,
      demo: { ...e.demo, compteARebours: null },
    };
  }
  const finDemo = r.dureeDemoMs;
  const finRecherche = finDemo + r.dureeRechercheMs;
  if (t >= finRecherche) {
    return {
      ...e,
      phase: 'ratee',
      tempsMs: finRecherche,
      restantMs: 0,
      secousses: [],
      couic: null,
      vide: null,
      bout: false,
      doigt: null,
      carotteGuidee: false,
      demo: { ...e.demo, progression: 1, compteARebours: null },
    };
  }

  if (t < finDemo) {
    const debutFremissement = finDemo - Math.min(DUREE_FREMISSEMENT_MS, finDemo);
    const secousses =
      t >= debutFremissement
        ? Array.from({ length: e.nbCachettes }, (_, index) => ({
            index,
            force: 'legere' as const,
            jusqua: finDemo,
          }))
        : [];
    const reste = finDemo - t;
    return {
      ...e,
      phase: 'demo',
      restantMs: r.dureeRechercheMs,
      secousses,
      couic: null,
      vide: null,
      bout: false,
      doigt: null,
      carotteGuidee: false,
      demo: {
        ...e.demo,
        progression: finDemo > 0 ? t / finDemo : 1,
        compteARebours: reste <= r.compteAReboursMs ? Math.max(1, Math.ceil(reste / 1000)) : null,
      },
    };
  }

  // Recherche.
  const tr = t - finDemo;
  const auto = r.indicesAutoMs.find((d) => tr >= d && tr < d + r.dureeIndiceAutoMs);
  const carotte = e.carotteJusqua > t;
  const secousses: SecousseCacheCache[] = [];
  if (carotte) secousses.push({ index: e.bonne, force: 'forte', jusqua: e.carotteJusqua });
  else if (auto !== undefined) {
    secousses.push({
      index: e.bonne,
      force: 'legere',
      jusqua: finDemo + auto + r.dureeIndiceAutoMs,
    });
  }
  const vide = e.vide && e.vide.jusqua > t ? e.vide : null;
  if (vide && vide.index !== e.bonne) {
    secousses.push({ index: vide.index, force: 'legere', jusqua: vide.jusqua });
  }
  return {
    ...e,
    phase: 'recherche',
    restantMs: finRecherche - t,
    secousses,
    couic:
      auto !== undefined ? { index: e.bonne, jusqua: finDemo + auto + r.dureeIndiceAutoMs } : null,
    vide,
    bout: carotte,
    doigt:
      e.premiere && e.fouillees.length === 0 && tr < r.doigtPremierePartieMs ? e.doigtVers : null,
    carotteGuidee:
      e.premiere &&
      tr >= r.delaiCarotteGuideeMs &&
      e.indicesRestants > 0 &&
      e.indicesRestants === e.indicesTotal,
    demo: { ...e.demo, progression: 1, compteARebours: null },
  };
}

/**
 * Nouvelle partie. `graine` choisit le détour de la démo et la cachette du doigt (même partie et
 * même graine : même déroulé). Une partie sans cachette valide (bonne hors liste) est ramenée
 * à 0. `options.premiere` : première partie guidée (voir `OptionsCacheCache`).
 */
export function demarrerCacheCache(
  partie: PartieMinimale,
  graine: number,
  r: ReglageCacheCache = CACHE_CACHE,
  options: OptionsCacheCache = {},
): EtatCacheCache {
  const nb = Math.max(1, partie.cachettes.length);
  const bonne =
    Number.isInteger(partie.bonne) && partie.bonne >= 0 && partie.bonne < nb ? partie.bonne : 0;
  const hasard = creerHasard(Math.trunc(Number.isFinite(graine) ? graine : 0) | 0);
  const autres = Array.from({ length: nb }, (_, i) => i).filter((i) => i !== bonne);
  const melangees = melanger(autres, hasard);
  const detour = melangees[0];
  // Le doigt montre une autre cachette que le détour (on ne revoit pas Chocolat y passer).
  const doigtVers = melangees[1] ?? melangees[0] ?? null;
  const base: EtatCacheCache = {
    phase: 'demo',
    nbCachettes: nb,
    bonne,
    tempsMs: 0,
    restantMs: r.dureeRechercheMs,
    dureeRechercheMs: r.dureeRechercheMs,
    indicesTotal: r.indices,
    indicesRestants: r.indices,
    fouillees: [],
    statuts: Array.from({ length: nb }, () => 'aFouiller' as const),
    premiere: options.premiere === true,
    doigt: null,
    doigtVers,
    carotteGuidee: false,
    secousses: [],
    couic: null,
    vide: null,
    bout: false,
    demo: {
      parcours: detour === undefined ? [bonne] : [detour, bonne],
      progression: 0,
      compteARebours: null,
    },
    carotteJusqua: 0,
  };
  return calculer(base, r);
}

/** Le temps passe de `dtMs` (le plafond par image est posé par la boucle, useCacheCache). */
export function avancerCacheCache(
  e: EtatCacheCache,
  dtMs: number,
  r: ReglageCacheCache = CACHE_CACHE,
): EtatCacheCache {
  if (finie(e) || !Number.isFinite(dtMs) || dtMs <= 0) return e;
  return calculer({ ...e, tempsMs: e.tempsMs + dtMs }, r);
}

/**
 * Le joueur touche la cachette `index`. Ignoré pendant la démo, après la fin, hors liste ou sur
 * une cachette déjà fouillée. La bonne : trouvée (l'horloge s'arrête). Une autre : fouillée.
 */
export function toucherCachette(
  e: EtatCacheCache,
  index: number,
  r: ReglageCacheCache = CACHE_CACHE,
): EtatCacheCache {
  if (e.phase !== 'recherche') return e;
  if (!Number.isInteger(index) || index < 0 || index >= e.nbCachettes) return e;
  if (e.fouillees.includes(index)) return e;
  if (index === e.bonne) return calculer({ ...e, phase: 'trouvee' }, r);
  return calculer(
    {
      ...e,
      fouillees: [...e.fouillees, index],
      statuts: e.statuts.map((s, i) => (i === index ? 'fouilleeVide' : s)),
      vide: { index, jusqua: e.tempsMs + DUREE_VIDE_MS },
    },
    r,
  );
}

/**
 * Le joueur touche une carotte : la bonne cachette tremble fort pendant
 * CACHE_CACHE.dureeIndiceCarotteMs. Ignoré hors recherche, sans carotte, ou si une carotte est
 * déjà en cours (on ne la gaspille pas).
 */
export function utiliserCarotte(
  e: EtatCacheCache,
  r: ReglageCacheCache = CACHE_CACHE,
): EtatCacheCache {
  if (e.phase !== 'recherche' || e.indicesRestants <= 0 || e.bout) return e;
  return calculer(
    {
      ...e,
      indicesRestants: e.indicesRestants - 1,
      carotteJusqua: e.tempsMs + r.dureeIndiceCarotteMs,
    },
    r,
  );
}

/** Force de la secousse de la cachette `index` en ce moment, ou null. */
export function secousseDe(e: EtatCacheCache, index: number): ForceSecousse | null {
  return e.secousses.find((s) => s.index === index)?.force ?? null;
}

/** Statut de la cachette `index` (« ? » à fouiller, ou fouillée vide). */
export function statutDe(e: EtatCacheCache, index: number): StatutCachette {
  return e.statuts[index] ?? 'aFouiller';
}

/** La carotte peut-elle servir maintenant ? (bouton actif) */
export function carottePossible(e: EtatCacheCache): boolean {
  return e.phase === 'recherche' && e.indicesRestants > 0 && !e.bout;
}
