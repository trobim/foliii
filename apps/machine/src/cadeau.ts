import { cadeauNumero, CLE_CADEAU_JOUR, INDICES_MAX } from '@foliii/content/cadeauJour';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Machine dans le cadeau du jour : des indices, qui se gardent d'un jour à
 * l'autre. Un indice pose un objet à sa place.
 */
export class Indices {
  nombre: number;

  constructor(
    private readonly stockage: Stockage,
    private readonly joueurId: string | null,
  ) {
    const lu = Number(joueurId && stockage.getItem(this.cle('indices')));
    this.nombre = Number.isSafeInteger(lu) && lu > 0 ? lu : 0;
  }

  /**
   * Prend le cadeau que la page des jeux a noté, une seule fois ; rend ce qu'il ajoute. S'il y en a
   * eu plusieurs, c'est le dernier qui compte.
   */
  recevoir(): number {
    const { stockage: s, joueurId } = this;
    if (joueurId === null) return 0;
    try {
      const ouvert = JSON.parse(s.getItem(CLE_CADEAU_JOUR) ?? 'null') as {
        joueurId?: unknown;
        numero?: unknown;
      } | null;
      const numero = Number(ouvert?.numero);
      if (ouvert?.joueurId !== joueurId || !Number.isSafeInteger(numero)) return 0;
      if (numero < 1 || numero <= Number(s.getItem(this.cle('cadeau')) ?? 0)) return 0;
      // Noté d'abord : sans place pour le retenir, le cadeau reviendrait à chaque niveau.
      s.setItem(this.cle('cadeau'), String(numero));
      const avant = this.nombre;
      this.garder(Math.min(INDICES_MAX, avant + cadeauNumero(numero).machine.indices));
      return this.nombre - avant;
    } catch {
      return 0;
    }
  }
  utiliser(): void {
    this.garder(Math.max(0, this.nombre - 1));
  }

  private cle(quoi: 'indices' | 'cadeau'): string {
    return `popcorn-machine.${quoi}.${this.joueurId}`;
  }
  private garder(nombre: number): void {
    this.nombre = nombre;
    try {
      this.stockage.setItem(this.cle('indices'), String(nombre));
    } catch {
      // Plus de place : ils valent pour cette visite.
    }
  }
}
