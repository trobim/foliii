/** Hasard à graine (mulberry32) : même graine, même suite. */
export class Hasard {
  constructor(public etat: number) {}
  /** Entre 0 inclus et 1 exclu. */
  tirer(): number {
    this.etat = (this.etat + 0x6d2b79f5) | 0;
    let t = this.etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  parmi<T>(choix: readonly T[]): T {
    return choix[Math.floor(this.tirer() * choix.length)]!;
  }
}
