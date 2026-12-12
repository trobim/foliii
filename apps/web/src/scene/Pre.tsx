import { useMemo, type JSX } from 'react';
import type { CaseZone, ZoneId } from '@foliii/content';
import { ModeleInstancie, type Placement } from './Modele';
import { RETRAIT_CLOTURE } from './cabaneScene';
import { MARGE_ENCLOS, type Enclos } from './plan';
import { rectZone, type RectZone } from './zonesPlan';

/**
 * Le pré des copains (2e enclos devenu une zone de terrain, choix de Fabio du 12 décembre 2026) :
 * la même clôture basse que la ferme tout autour de sa zone, sauf le long de la clôture de la
 * ferme (pas de double clôture). Les copains s'y promènent
 * (`promenadePre`).
 */

/** Où se promènent les copains : le pré, moins la clôture. */
export function promenadePre(c: CaseZone, taille: number): Enclos {
  const r = rectZone(c, taille);
  const m = RETRAIT_CLOTURE + 0.35;
  return { xMin: r.xMin + m, xMax: r.xMax - m, zMin: r.zMin + m, zMax: r.zMax - m };
}

/**
 * Sections de clôture (une par case de bord, `pas` 1) autour du rectangle `r`. `sauf` : côtés
 * sans clôture (ceux qui longent la clôture de la ferme).
 */
export function sectionsPre(
  r: RectZone,
  sauf: { gauche?: boolean; droite?: boolean; fond?: boolean; devant?: boolean },
): Placement[] {
  const b = RETRAIT_CLOTURE;
  const liste: Placement[] = [];
  for (let x = r.xMin + 0.5; x < r.xMax; x++) {
    if (!sauf.fond) liste.push({ p: [x, 0, r.zMin + b], r: 0 });
    if (!sauf.devant) liste.push({ p: [x, 0, r.zMax - b], r: 0 });
  }
  for (let z = r.zMin + 0.5; z < r.zMax; z++) {
    if (!sauf.gauche) liste.push({ p: [r.xMin + b, 0, z], r: Math.PI / 2 });
    if (!sauf.droite) liste.push({ p: [r.xMax - b, 0, z], r: Math.PI / 2 });
  }
  return liste;
}

/** La clôture du pré, en un seul maillage instancié (modèle de la clôture de la ferme). */
export function CloturePre({ zone, taille }: { zone: CaseZone; taille: number }): JSX.Element {
  const sections = useMemo(() => {
    const r = rectZone(zone, taille);
    // Côté collé à la ferme : la clôture de la ferme est déjà là (pas de double clôture).
    const sauf = {
      droite: zone.colonne === -1 && zone.rangee === 0,
      gauche: zone.colonne === 1 && zone.rangee === 0,
      devant: zone.rangee === -1 && zone.colonne === 0,
      fond: zone.rangee === 1 && zone.colonne === 0,
    };
    return sectionsPre(r, sauf);
  }, [zone, taille]);
  return (
    <ModeleInstancie nom="cloture" taille={1.16} axe="x" placements={sections} secours={null} />
  );
}

/** Points de départ des copains au pré : de part et d'autre du centre. */
export function departsPre(e: Enclos, n: number): Array<readonly [number, number]> {
  const cx = (e.xMin + e.xMax) / 2;
  const cz = (e.zMin + e.zMax) / 2;
  return Array.from({ length: n }, (_, k) => {
    const d = Math.min(1.2, (e.xMax - e.xMin) / 2 - MARGE_ENCLOS);
    return [cx + (k % 2 === 0 ? -d : d), cz + (k - (n - 1) / 2) * 0.8] as const;
  });
}

/** Ce que la brume montre : où la prochaine zone peut aller, et ce qu'il faut pour l'acheter. */
export interface BrumeEnScene {
  /** La zone à acheter (id de l'achat). */
  id: ZoneId;
  zone: CaseZone;
  emoji: string;
  /** État de l'achat (etatAchat de game-core) : prix, niveau à atteindre, pièces qui manquent. */
  etat: 'disponible' | 'pasAssez' | 'niveau';
  prix: number;
  niveau: number;
}
