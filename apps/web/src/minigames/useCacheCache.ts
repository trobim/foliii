import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  avancerCacheCache,
  demarrerCacheCache,
  toucherCachette,
  utiliserCarotte,
  type EtatCacheCache,
  type OptionsCacheCache,
  type PartieMinimale,
} from './cacheCache';
import { plafonnerDt } from './logique';
import { useBoucle } from './useBoucle';

export interface CacheCacheEnCours {
  etat: EtatCacheCache;
  /** Toucher la cachette `index` (ignoré pendant la démo et sur une cachette fouillée). */
  toucher: (index: number) => void;
  /** Toucher une carotte. */
  utiliserIndice: () => void;
}

/**
 * Une partie de cache-cache qui tourne (boucle requestAnimationFrame, pas de temps plafonné à
 * DT_MAX). Une nouvelle `graine` (ou une autre partie) relance une partie neuve, démo comprise :
 * c'est ainsi que « Rejouer » marche (l'interface tire une nouvelle partie avec game-core).
 * `onFini(trouvee)` est appelé une seule fois par partie, dès la fin (trouvée ou temps écoulé) :
 * l'interface envoie alors l'action game-core `{ type: 'cacheCache', trouvee }`.
 * `options.premiere` : première partie guidée (doigt, carotte guidée). Lue au lancement de
 * chaque partie : la passer à `false` en cours de partie (carte « Nouveau ! » marquée vue) ne
 * change pas la partie en cours.
 */
export function useCacheCache(
  partie: PartieMinimale,
  graine: number,
  onFini?: (trouvee: boolean) => void,
  options: OptionsCacheCache = {},
): CacheCacheEnCours {
  const cle = `${graine}|${partie.bonne}|${partie.cachettes.length}`;
  const depart = useMemo(
    () => demarrerCacheCache(partie, graine, undefined, options),
    // La partie est identifiée par sa clé (graine, bonne, nombre de cachettes).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cle],
  );
  const [suivi, setSuivi] = useState({ cle, etat: depart });
  const etat = suivi.cle === cle ? suivi.etat : depart;

  const changer = useCallback(
    (f: (e: EtatCacheCache) => EtatCacheCache) =>
      setSuivi((p) => {
        const avant = p.cle === cle ? p.etat : depart;
        const apres = f(avant);
        return apres === avant && p.cle === cle ? p : { cle, etat: apres };
      }),
    [cle, depart],
  );

  const enCours = etat.phase === 'demo' || etat.phase === 'recherche';
  useBoucle(enCours, (dt) => {
    const dtMs = plafonnerDt(dt) * 1000;
    if (dtMs > 0) changer((e) => avancerCacheCache(e, dtMs));
  });

  const rappel = useRef(onFini);
  useEffect(() => {
    rappel.current = onFini;
  });
  const signalee = useRef<string | null>(null);
  useEffect(() => {
    if (enCours || signalee.current === cle) return;
    signalee.current = cle;
    rappel.current?.(etat.phase === 'trouvee');
  }, [enCours, cle, etat.phase]);

  const toucher = useCallback(
    (index: number) => changer((e) => toucherCachette(e, index)),
    [changer],
  );
  const utiliserIndice = useCallback(() => changer((e) => utiliserCarotte(e)), [changer]);

  return { etat, toucher, utiliserIndice };
}
