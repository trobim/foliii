import { cadeauNumero, CLE_CADEAU_JOUR, INDICES_MAX } from '@foliii/content/cadeauJour';
import { CLE_LETTRES, type IndicesOfferts } from '@foliii/content/lettres';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Machine dans le cadeau du jour : des indices, qui se gardent d'un jour à
 * l'autre. Un indice pose un objet à sa place.
 */
export class Indices {
  nombre: number;
  /** Les niveaux déjà aidés : un seul indice par niveau, même en rechargeant la page. */
  private readonly aides: Set<number>;

  constructor(
    private readonly stockage: Stockage,
    private readonly joueurId: string | null,
  ) {
    const lu = Number(joueurId && stockage.getItem(this.cle('indices')));
    this.nombre = Number.isSafeInteger(lu) && lu > 0 ? lu : 0;
    const aides = joueurId && stockage.getItem(this.cle('aides'));
    this.aides = new Set(aides ? aides.split(',').map(Number) : []);
  }

  aDonne(niveau: number): boolean {
    return this.aides.has(niveau);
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
      this.garder(
        Math.max(avant, Math.min(INDICES_MAX, avant + cadeauNumero(numero).machine.indices)),
      );
      return this.nombre - avant;
    } catch {
      return 0;
    }
  }
  /**
   * Prend les indices offerts par l'admin (lettres notées par la page des jeux), une seule fois
   * chacun ; ils s'ajoutent même au-delà de `INDICES_MAX`. Rend leur nombre.
   */
  recevoirLettres(): number {
    const { stockage: s, joueurId } = this;
    if (joueurId === null) return 0;
    try {
      const lu = JSON.parse(s.getItem(CLE_LETTRES) ?? 'null') as Partial<IndicesOfferts> | null;
      if (lu?.joueurId !== joueurId || !Array.isArray(lu.indices)) return 0;
      const recue = Number(s.getItem(this.cle('lettre')) ?? 0);
      const neufs = lu.indices.filter(([id, n]) => id > recue && Number.isSafeInteger(n) && n > 0);
      if (neufs.length === 0) return 0;
      s.setItem(this.cle('lettre'), String(Math.max(...neufs.map(([id]) => id))));
      const total = neufs.reduce((somme, [, n]) => somme + n, 0);
      this.garder(this.nombre + total);
      return total;
    } catch {
      return 0;
    }
  }
  utiliser(niveau: number): void {
    this.aides.add(niveau);
    this.ecrire('aides', [...this.aides].join());
    this.garder(Math.max(0, this.nombre - 1));
  }

  private cle(quoi: 'indices' | 'cadeau' | 'aides' | 'lettre'): string {
    return `popcorn-machine.${quoi}.${this.joueurId}`;
  }
  private garder(nombre: number): void {
    this.nombre = nombre;
    this.ecrire('indices', String(nombre));
  }
  private ecrire(quoi: 'indices' | 'aides', valeur: string): void {
    try {
      this.stockage.setItem(this.cle(quoi), valeur);
    } catch {
      // Plus de place : ils valent pour cette visite.
    }
  }
}
