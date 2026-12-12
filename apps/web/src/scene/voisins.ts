import { ecartEntre } from './plan';

/**
 * Voisinage des cochons d'Inde dans l'enclos : chacun garde ses distances (`ecartEntre`).
 * Module pur (sans Three.js) : CochonPromeneur l'utilise à chaque image, les tests le vérifient.
 */

/** Une position partagée : chaque cochon d'Inde garde le même objet et le modifie. */
export interface Position {
  x: number;
  z: number;
  /** Taille affichée (1 = adulte) : un bébé laisse approcher ses copains de plus près. */
  taille?: number;
}

/** Positions de tous les cochons d'Inde, partagées pour ne jamais se chevaucher. */
export type Positions = Map<string, Position>;

const ecart = (a: Position, b: Position, facteur = 1) =>
  ecartEntre(a.taille ?? 1, b.taille ?? 1) * facteur;

/**
 * Vrai si un autre cochon d'Inde (que `moi`) est trop près du point (x, z). `facteur` (< 1)
 * resserre l'écart : les copains du 2e enclos se tiennent plus près (ENCLOS_COPAINS.ecart).
 */
export function tropPres(
  positions: Positions,
  moi: Position,
  x: number,
  z: number,
  facteur = 1,
): boolean {
  for (const p of positions.values()) {
    if (p !== moi && Math.hypot(p.x - x, p.z - z) < ecart(p, moi, facteur)) return true;
  }
  return false;
}

/**
 * Vrai si aller en (nx, nz) rapproche `moi` d'un copain trop près (à moins de l'écart à
 * l'arrivée, et plus près qu'avant). S'éloigner d'un copain déjà trop près reste toujours
 * permis : deux parents serrés au nid (plus près que l'écart) doivent pouvoir se séparer.
 */
export function seRapproche(
  positions: Positions,
  moi: Position,
  nx: number,
  nz: number,
  facteur = 1,
): boolean {
  for (const p of positions.values()) {
    if (p === moi) continue;
    const apres = Math.hypot(p.x - nx, p.z - nz);
    if (apres < ecart(p, moi, facteur) && apres < Math.hypot(p.x - moi.x, p.z - moi.z)) return true;
  }
  return false;
}

/** Un copain exactement au même endroit que `moi` (cas rare) ? */
export function superpose(positions: Positions, moi: Position): boolean {
  for (const p of positions.values()) {
    if (p !== moi && Math.hypot(p.x - moi.x, p.z - moi.z) < 0.01) return true;
  }
  return false;
}

/** Le pas vers (nx, nz) est-il bloqué par un copain sur le chemin ? */
export function pasBloque(
  positions: Positions,
  moi: Position,
  nx: number,
  nz: number,
  facteur = 1,
): boolean {
  return tropPres(positions, moi, nx, nz, facteur) && seRapproche(positions, moi, nx, nz, facteur);
}
