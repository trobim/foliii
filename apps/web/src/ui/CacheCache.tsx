import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { CACHE_CACHE, TEXTES_CACHE_CACHE as TC } from '@foliii/content';
import {
  cacheCacheDebloque,
  texteDe,
  type Action,
  type Ferme,
  type PartieCacheCache,
  type Resultat,
} from '@foliii/game-core';
import { CacheCacheHud, carottePossible, useCacheCache } from '../minigames';
import type { CacheCacheEnScene } from '../scene/Prairie';
import { nomObjet } from './deplacement';
import { jouer } from './sons';
import { remplir } from './textes';

/**
 * Cache-cache avec Chocolat, côté interface (direction A : la partie se joue dans la ferme).
 *
 * La partie tourne à chaque image : pour ne pas redessiner tout `Ecran` 60 fois par seconde,
 * `PartieCacheCache` (hors du Canvas : boucle du mini-jeu et bandeau) publie l'état de la partie
 * dans un petit suivi ; seul `AvecCacheCache` (dans le Canvas, autour de la Prairie) le lit.
 */

/** Chocolat, la seule à jouer à cache-cache. */
export const CHOCOLAT = 'chocolat';

/** « Jouer » dans la fiche de ce cochon d'Inde ? Chocolat seulement, une fois le jeu débloqué. */
export const peutJouerCacheCache = (ferme: Ferme, cochonId: string): boolean =>
  cochonId === CHOCOLAT && cacheCacheDebloque(ferme);

/** Une partie lancée : la graine (tirée par l'interface) et les cachettes de game-core. */
export interface PartieLancee {
  graine: number;
  partie: PartieCacheCache;
  /**
   * Première partie guidée (doigt sur une cachette, carotte guidée) : vrai si la carte « Nouveau ! »
   * du cache-cache n'était pas encore vue au lancement. Calculé AVANT d'envoyer `tutoVu`.
   */
  premiere: boolean;
}

/** Ce que game-core a répondu à « trouvée » (pour le bandeau de fin). */
export interface FinCacheCache {
  graine: number;
  pieces?: number | undefined;
  message?: string | undefined;
}

/** La réponse de game-core à « trouvée », prête pour le bandeau de fin. */
export function finDeLaReponse(graine: number, r: Pick<Resultat, 'ok' | 'message'>): FinCacheCache {
  const m = r.message;
  if (r.ok && m.groupe === 'cacheCache' && m.cle === 'fin.gagne') {
    return { graine, pieces: Number(m.valeurs.n ?? CACHE_CACHE.pieces) };
  }
  if (r.ok && m.groupe === 'cacheCache' && m.cle === 'fin.gagneSansPieces') {
    return { graine, pieces: 0 };
  }
  return { graine, message: texteDe(m) };
}

/**
 * Envoie « trouvée » à game-core une seule fois par partie : `envoyee` retient la graine de la
 * dernière partie envoyée. Rend la fin à afficher, ou `null` si rien n'est parti (ratée, ou fin
 * déjà envoyée pour cette partie).
 */
export function envoyerFin(
  envoyee: { current: number | null },
  graine: number,
  trouvee: boolean,
  faire: (action: Action) => Pick<Resultat, 'ok' | 'message'>,
): FinCacheCache | null {
  if (!trouvee || envoyee.current === graine) return null;
  envoyee.current = graine;
  return finDeLaReponse(graine, faire({ type: 'cacheCache', trouvee: true }));
}

/**
 * Fin d'une partie côté règles. Trouvée : l'action game-core `{ type: 'cacheCache', trouvee: true }`
 * part UNE seule fois par partie (graine), via `faire` (qui sauvegarde comme toute action) ;
 * la réponse (pièces, ou 0 quand la limite du jour est atteinte) va dans `fin`. Ratée : rien
 * n'est envoyé, rien n'est perdu (règle de Fabio).
 */
export function useFinCacheCache(faire: (action: Action) => Pick<Resultat, 'ok' | 'message'>) {
  const [fin, setFin] = useState<FinCacheCache | null>(null);
  const envoyee = useRef<number | null>(null);
  const finir = useCallback(
    (graine: number, trouvee: boolean) => {
      const f = envoyerFin(envoyee, graine, trouvee, faire);
      if (f) setFin(f);
    },
    [faire],
  );
  const effacer = useCallback(() => setFin(null), []);
  return { fin, finir, effacer };
}

export interface SuiviCacheCache {
  lire: () => CacheCacheEnScene | null;
  ecrire: (v: CacheCacheEnScene | null) => void;
  abonner: (f: () => void) => () => void;
}

/** Un suivi vide (aucune partie). */
export function creerSuiviCacheCache(): SuiviCacheCache {
  let valeur: CacheCacheEnScene | null = null;
  const abonnes = new Set<() => void>();
  return {
    lire: () => valeur,
    ecrire: (v) => {
      if (v === valeur) return;
      valeur = v;
      for (const f of abonnes) f();
    },
    abonner: (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
  };
}

/** Dans le Canvas : rend la Prairie avec la partie en cours (ou `null`). */
export function AvecCacheCache({
  suivi,
  children,
}: {
  suivi: SuiviCacheCache;
  children: (cacheCache: CacheCacheEnScene | null) => ReactNode;
}) {
  const cacheCache = useSyncExternalStore(suivi.abonner, suivi.lire, suivi.lire);
  return children(cacheCache);
}

interface Props {
  lancee: PartieLancee;
  suivi: SuiviCacheCache;
  /** Réponse de game-core à la fin (trouvée) ; ignorée si elle est d'une autre partie. */
  fin: FinCacheCache | null;
  /** Appelé une seule fois par partie, dès la fin (trouvée ou temps écoulé). */
  onFini: (trouvee: boolean) => void;
  onRejouer: () => void;
  onFermer: () => void;
  mouvementReduit: boolean;
}

/** La partie en cours : boucle du mini-jeu, bandeau du haut, petits « couic ». */
export function PartieCacheCache({
  lancee,
  suivi,
  fin,
  onFini,
  onRejouer,
  onFermer,
  mouvementReduit,
}: Props) {
  const { etat, toucher, utiliserIndice } = useCacheCache(lancee.partie, lancee.graine, onFini, {
    premiere: lancee.premiere,
  });

  useLayoutEffect(() => {
    suivi.ecrire({ partie: lancee.partie, etat, onToucher: toucher });
  }, [suivi, lancee.partie, etat, toucher]);
  // Fin de la partie (Fermer) : la scène retrouve la ferme normale, Chocolat réapparaît.
  useEffect(() => () => suivi.ecrire(null), [suivi]);

  // Un indice automatique (« Couic ! » près de la bonne cachette) se fait aussi entendre.
  const couic = etat.couic ? `${lancee.graine}|${etat.couic.jusqua}` : undefined;
  const dernierCouic = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (couic === undefined || couic === dernierCouic.current) return;
    dernierCouic.current = couic;
    jouer('couic');
  }, [couic]);

  const finDeCettePartie = fin?.graine === lancee.graine ? fin : null;
  return (
    <>
      {/* Clavier et lecteurs d'écran : les cachettes en boutons (visibles seulement au focus). */}
      {etat.phase === 'recherche' && (
        <div className="cache-focus cc-cachettes" role="group" aria-label={TC.bandeaux.recherche}>
          {lancee.partie.cachettes.map((c, i) => {
            const nom = c.sorte === 'botte' ? TC.libelles.botte : nomObjet(c.id);
            const fouillee = etat.fouillees.includes(i);
            return (
              <button
                key={c.id}
                type="button"
                className="bouton bouton-emplacement"
                data-cachette={i}
                aria-disabled={fouillee}
                onClick={() => toucher(i)}
              >
                {remplir(fouillee ? TC.libelles.fouillee : TC.libelles.cachette, { nom })}
              </button>
            );
          })}
        </div>
      )}
      <CacheCacheHud
        etat={etat}
        onCarotte={() => {
          if (carottePossible(etat)) jouer('couic');
          utiliserIndice();
        }}
        pieces={finDeCettePartie?.pieces}
        message={finDeCettePartie?.message}
        onRejouer={onRejouer}
        onFermer={onFermer}
        mouvementReduit={mouvementReduit}
      />
    </>
  );
}
