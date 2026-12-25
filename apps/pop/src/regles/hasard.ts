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
  entier(n: number): number {
    return Math.floor(this.tirer() * n);
  }
  choisir<T>(liste: readonly T[]): T {
    return liste[this.entier(liste.length)]!;
  }
  melanger<T>(liste: readonly T[]): T[] {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i--) {
      const j = this.entier(i + 1);
      [l[i], l[j]] = [l[j]!, l[i]!];
    }
    return l;
  }
}

/** Mélange deux nombres en une graine. */
export function graine(a: number, b: number): number {
  return (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) | 0;
}
