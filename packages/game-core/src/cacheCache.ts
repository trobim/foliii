/**
 * Cache-cache avec Chocolat (direction A, « dans ta ferme ») : les règles pures.
 * Règle pour un enfant : « Chocolat file se cacher dans ta ferme. Touche les cachettes pour la
 * trouver avant la fin du temps. » Trouvée : des pièces (CACHE_CACHE.pieces), quelques parties
 * par jour (jour de Zurich) ; au-delà, on joue pour le plaisir. Ratée : rien ne change.
 *
 * Chiffres et textes : CACHE_CACHE, OBJETS_CACHETTES, TEXTES_CACHE_CACHE (packages/content).
 * L'heure et la graine sont toujours passées en paramètre.
 */
import { CACHE_CACHE, OBJETS_CACHETTES, type ObjetId, type Rotation } from '@foliii/content';
import { tailleGrille } from './achats';
import { creerHasard } from './hasard';
import { jourDansFuseau } from './jours';
import { niveauDe } from './niveaux';
import {
  casesAccesFerme,
  casesAtteignablesAvec,
  casesDe,
  cheminCabane,
  objetsPresents,
  portillonDe,
} from './placement';
import type { CaseFerme, Ferme, Message } from './types';

/** Le joueur a-t-il le niveau du cache-cache (bouton « Jouer » chez Chocolat) ? */
export function cacheCacheDebloque(ferme: Ferme): boolean {
  return niveauDe(ferme.xp).niveau >= CACHE_CACHE.niveauDeblocage;
}

/** Parties déjà payées le jour de `maintenant` (0 si le compteur est d'un autre jour). */
function partiesPayees(ferme: Ferme, maintenant: number): number {
  const c = ferme.cacheCache;
  if (!c || c.jour !== jourDansFuseau(maintenant, CACHE_CACHE.fuseau)) return 0;
  return c.parties;
}

/**
 * Parties gagnées qui rapportent encore des pièces aujourd'hui (jour de Zurich de `maintenant`),
 * entre 0 et CACHE_CACHE.partiesRecompenseesParJour. 0 si le cache-cache n'est pas débloqué.
 */
export function partiesCacheCacheRestantes(ferme: Ferme, maintenant: number): number {
  if (!cacheCacheDebloque(ferme)) return 0;
  return Math.max(0, CACHE_CACHE.partiesRecompenseesParJour - partiesPayees(ferme, maintenant));
}

const messageCacheCache = (
  cle: Extract<Message, { groupe: 'cacheCache' }>['cle'],
  n?: number,
): Message => ({ groupe: 'cacheCache', cle, valeurs: n === undefined ? {} : { n } });

/**
 * Fin d'une partie (action `cacheCache`), sur une ferme déjà avancée jusqu'à `maintenant`.
 * - Pas débloqué : refus gentil (`pasEncore`, {n} = niveau), rien ne change.
 * - Ratée : rien ne change (`fin.rate`), `ok` faux.
 * - Trouvée, sous la limite du jour : +CACHE_CACHE.pieces (et CACHE_CACHE.xp), compteur du jour
 *   +1 (`fin.gagne`, {n} = pièces).
 * - Trouvée, limite atteinte : rien ne change sauf le message (`fin.gagneSansPieces`), `ok` vrai.
 */
export function jouerCacheCache(
  f: Ferme,
  trouvee: boolean,
  maintenant: number,
): { ok: boolean; ferme: Ferme; message: Message } {
  if (!cacheCacheDebloque(f)) {
    return {
      ok: false,
      ferme: f,
      message: messageCacheCache('pasEncore', CACHE_CACHE.niveauDeblocage),
    };
  }
  if (trouvee !== true) return { ok: false, ferme: f, message: messageCacheCache('fin.rate') };
  if (partiesCacheCacheRestantes(f, maintenant) <= 0) {
    return { ok: true, ferme: f, message: messageCacheCache('fin.gagneSansPieces') };
  }
  return {
    ok: true,
    ferme: {
      ...f,
      pieces: f.pieces + CACHE_CACHE.pieces,
      xp: f.xp + CACHE_CACHE.xp,
      cacheCache: {
        jour: jourDansFuseau(maintenant, CACHE_CACHE.fuseau),
        parties: partiesPayees(f, maintenant) + 1,
      },
    },
    message: messageCacheCache('fin.gagne', CACHE_CACHE.pieces),
  };
}

/** Un objet de la ferme où Chocolat peut se cacher (OBJETS_CACHETTES). */
export type ObjetCachette = (typeof OBJETS_CACHETTES)[number];

/**
 * Une cachette de la partie. `case` et `rotation` : la pose (coin aux plus petits i et j, comme
 * `ferme.disposition`) ; `cases` : l'emprise (`casesDe`) ; `acces` : les cases voisines par où
 * l'on arrive (`casesAccesFerme` pour un objet ; pour une botte, ses voisines libres et atteignables).
 */
export type CachetteCacheCache =
  | {
      sorte: 'objet';
      id: ObjetCachette;
      case: CaseFerme;
      rotation: Rotation;
      cases: CaseFerme[];
      acces: CaseFerme[];
    }
  | {
      /** Botte de paille temporaire (1 case), seulement pour la partie : jamais dans la ferme. */
      sorte: 'botte';
      /** `botte-1`, `botte-2`… */
      id: `botte-${number}`;
      case: CaseFerme;
      rotation: 0;
      cases: [CaseFerme];
      acces: CaseFerme[];
    };

/** Les cachettes d'une partie et l'indice (dans `cachettes`) de celle de Chocolat. */
export interface PartieCacheCache {
  cachettes: CachetteCacheCache[];
  bonne: number;
}

const cle = (c: CaseFerme) => `${c.i},${c.j}`;
const VOISINS = [
  { di: 0, dj: 1 },
  { di: -1, dj: 0 },
  { di: 0, dj: -1 },
  { di: 1, dj: 0 },
] as const;

/** Mélange de Fisher-Yates avec ce hasard (copie). */
function melanger<T>(liste: readonly T[], hasard: () => number): T[] {
  const m = liste.slice();
  for (let k = m.length - 1; k > 0; k--) {
    const x = Math.floor(hasard() * (k + 1));
    [m[k], m[x]] = [m[x]!, m[k]!];
  }
  return m;
}

/**
 * Les cachettes d'une partie, tirées avec `graine` (même ferme et même graine : même partie).
 * 1. Les objets de OBJETS_CACHETTES présents à la ferme (`objetsPresents`), dans l'ordre de
 *    OBJETS_CACHETTES ; s'il y en a plus que CACHE_CACHE.cachettes.max, la graine en garde `max`.
 * 2. Le total est tiré entre `min` et `max` (jamais moins que les objets gardés) ; des bottes de
 *    paille complètent, sur des cases libres et atteignables de la ferme, jamais sur le chemin de
 *    la cabane au portillon (celui des villageois) ni sur le portillon, et sans couper aucun accès
 *    (objets, points fixes, porte de la cabane, chaque botte garde une voisine atteignable).
 *    Moins de bottes s'il n'y a pas de place. Elles viennent après les objets, `botte-1`, `botte-2`…
 * 3. `bonne` : l'indice de la cachette de Chocolat, tiré parmi toutes.
 * Il y a toujours au moins une cachette (la cabane est toujours là). Ne modifie pas la ferme.
 */
export function cachettesCacheCache(ferme: Ferme, graine: number): PartieCacheCache {
  const hasard = creerHasard(Math.trunc(Number.isFinite(graine) ? graine : 0) | 0);
  const { min, max } = CACHE_CACHE.cachettes;
  const taille = tailleGrille(ferme);

  const presents = new Set<ObjetId>(objetsPresents(ferme));
  let objets: ObjetCachette[] = OBJETS_CACHETTES.filter((id) => presents.has(id));
  if (objets.length > max) {
    const gardes = new Set(melanger(objets, hasard).slice(0, max));
    objets = objets.filter((id) => gardes.has(id));
  }
  const cachettes: CachetteCacheCache[] = objets.map((id) => {
    const pose = ferme.disposition[id];
    return {
      sorte: 'objet',
      id,
      case: { i: pose.i, j: pose.j },
      rotation: pose.rotation,
      cases: casesDe(id, pose, pose.rotation, taille),
      acces: casesAccesFerme(ferme, id, pose, pose.rotation),
    };
  });

  const total = Math.max(objets.length, min + Math.floor(hasard() * (max - min + 1)));
  const libres = casesAtteignablesAvec(ferme) ?? [];
  const interdites = new Set([...cheminCabane(ferme).map(cle), cle(portillonDe(ferme))]);
  const candidates = melanger(
    libres.filter((c) => !interdites.has(cle(c))),
    hasard,
  );
  const bottes: CaseFerme[] = [];
  for (const c of candidates) {
    if (cachettes.length + bottes.length >= total) break;
    const essai = [...bottes, c];
    const atteintes = casesAtteignablesAvec(ferme, essai);
    if (!atteintes) continue;
    const vues = new Set(atteintes.map(cle));
    const chacuneAtteinte = essai.every((b) =>
      VOISINS.some(({ di, dj }) => vues.has(cle({ i: b.i + di, j: b.j + dj }))),
    );
    if (chacuneAtteinte) bottes.push(c);
  }
  // Les voisines atteignables de chaque botte, une fois toutes les bottes posées.
  const finales = new Set((casesAtteignablesAvec(ferme, bottes) ?? []).map(cle));
  bottes.forEach((b, k) => {
    cachettes.push({
      sorte: 'botte',
      id: `botte-${k + 1}`,
      case: b,
      rotation: 0,
      cases: [b],
      acces: VOISINS.map(({ di, dj }) => ({ i: b.i + di, j: b.j + dj })).filter((v) =>
        finales.has(cle(v)),
      ),
    });
  });

  return { cachettes, bonne: Math.floor(hasard() * cachettes.length) };
}
