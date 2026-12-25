/**
 * Toucher court sur un objet sans menu (jouet, cachette, plante… décision de Fabio, 19 décembre
 * 2026) : l'objet frétille, une petite danse courte (roulis qui s'éteint, léger écrasement).
 * L'interface appelle `fretiller(objet)` ; `ObjetPose` lit `fretillement` à chaque image.
 * Rien en mouvement réduit (l'interface n'appelle pas, et `ObjetPose` ignore).
 */
import { useSyncExternalStore } from 'react';
import type { ObjetId } from '@foliii/content';

/** Durée du frétillement (secondes). */
export const DUREE_FRETILLE = 0.5;

/** Début (performance.now, ms) du frétillement en cours de chaque objet. */
const debuts = new Map<ObjetId, number>();

/** Les objets en train de frétiller (pour ceux dessinés en lot, comme les petites plantes). */
let enCours: readonly ObjetId[] = [];
const abonnes = new Set<() => void>();
const prevenir = () => {
  for (const f of abonnes) f();
};
const fin = new Map<ObjetId, ReturnType<typeof setTimeout>>();

/** Fait frétiller cet objet à partir de maintenant (`maintenant` en ms, performance.now). */
export function fretiller(objet: ObjetId, maintenant: number = performance.now()): void {
  debuts.set(objet, maintenant);
  const avant = fin.get(objet);
  if (avant !== undefined) clearTimeout(avant);
  if (!enCours.includes(objet)) {
    enCours = [...enCours, objet];
    prevenir();
  }
  fin.set(
    objet,
    setTimeout(
      () => {
        fin.delete(objet);
        enCours = enCours.filter((o) => o !== objet);
        prevenir();
      },
      DUREE_FRETILLE * 1000 + 50,
    ),
  );
}

/**
 * Les objets qui frétillent en ce moment : une petite plante dessinée dans un lot figé en sort
 * le temps de frétiller (dans un `ObjetPose`), puis y revient.
 */
export function useObjetsFretillants(): readonly ObjetId[] {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => enCours,
    () => enCours,
  );
}

/**
 * Roulis (rz, rx en radians) et écrasement (échelle y) de l'objet à `t` secondes du début, ou
 * `null` hors frétillement : un balancement rapide qui s'éteint et un petit tassement au début.
 */
export function formeFretille(t: number): { rz: number; rx: number; ecrase: number } | null {
  if (t < 0 || t >= DUREE_FRETILLE) return null;
  const u = t / DUREE_FRETILLE;
  const amorti = (1 - u) * (1 - u);
  const a = Math.sin(t * 34);
  return {
    rz: 0.16 * amorti * a,
    rx: 0.05 * amorti * Math.sin(t * 34 * 1.3 + 1),
    ecrase: 1 - 0.1 * Math.sin(Math.min(1, u * 2.5) * Math.PI) * (1 - u),
  };
}

/** Le frétillement de cet objet à l'instant `maintenant` (ms), ou `null` (et oublié s'il est fini). */
export function fretillement(
  objet: ObjetId,
  maintenant: number = performance.now(),
): { rz: number; rx: number; ecrase: number } | null {
  const debut = debuts.get(objet);
  if (debut === undefined) return null;
  const f = formeFretille((maintenant - debut) / 1000);
  if (!f) debuts.delete(objet);
  return f;
}
