import { stockage } from './sauvegarde';

/**
 * Les petits bruits sont fabriqués par le navigateur ; la musique et trois bruits de cochon
 * d'Inde sont ceux de la ferme (apps/web/public/sons, même site).
 */
const CLE = { son: 'popcorn-pop.sans-son', musique: 'popcorn-pop.sans-musique' } as const;
const VOLUME_MUSIQUE = 0.16;
/** Gamme pentatonique : une réaction en chaîne monte toujours juste. */
const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Sons {
  son = stockage.getItem(CLE.son) !== '1';
  musique = stockage.getItem(CLE.musique) !== '1';
  private ctx: AudioContext | null = null;
  private readonly air = new Audio();
  private readonly bruits = new Map<string, HTMLAudioElement>();

  constructor() {
    this.air.src = '/sons/musique-playdate.mp3';
    this.air.preload = 'none';
    this.air.loop = true;
    this.air.volume = VOLUME_MUSIQUE;
    document.addEventListener('visibilitychange', () => this.suivre());
  }

  /** À appeler sur un geste : les navigateurs n'autorisent le son qu'après. */
  reveiller(): void {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    this.suivre();
  }
  basculer(quoi: 'son' | 'musique'): void {
    this[quoi] = !this[quoi];
    stockage.setItem(CLE[quoi], this[quoi] ? '0' : '1');
    this.suivre();
  }
  private suivre(): void {
    if (this.ctx && this.musique && !document.hidden) {
      if (this.air.paused) this.air.play().catch(() => undefined);
    } else this.air.pause();
  }

  private note(hz: number, duree: number, volume: number, vers = hz, retard = 0): void {
    if (!this.son || !this.ctx) return;
    const t = this.ctx.currentTime + retard;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(vers, t + duree);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }
  private bruit(nom: 'couic' | 'crunch' | 'bravo', volume: number): void {
    if (!this.son || !this.ctx) return;
    let a = this.bruits.get(nom);
    if (!a) this.bruits.set(nom, (a = new Audio(`/sons/${nom}.mp3`)));
    a.volume = volume;
    a.currentTime = 0;
    a.play().catch(() => undefined);
  }

  /** `suite` : combien d'éclats se sont déjà enchaînés. */
  pop(suite: number): void {
    const hz = 330 * 2 ** (GAMME[Math.min(suite, GAMME.length - 1)]! / 12);
    this.note(hz, 0.16, 0.22, hz * 1.5);
    this.note(hz * 2, 0.1, 0.08, hz * 2.4, 0.05);
  }
  echange(): void {
    this.note(420, 0.08, 0.08, 560);
  }
  refus(): void {
    this.note(240, 0.12, 0.1, 170);
  }
  chute(): void {
    this.note(200, 0.07, 0.05, 140);
  }
  special(): void {
    [0, 4, 7, 12].forEach((n, k) => this.note(520 * 2 ** (n / 12), 0.14, 0.1, undefined, k * 0.05));
  }
  saut(): void {
    this.bruit('couic', 0.5);
    this.note(260, 0.3, 0.12, 900);
  }
  grandPop(): void {
    for (let k = 0; k < 9; k++)
      this.note(300 + ((k * 137) % 400), 0.07, 0.16, 900 + ((k * 211) % 500), k * 0.035);
  }
  gagne(): void {
    this.bruit('bravo', 0.6);
    [0, 4, 7, 12, 16].forEach((n, k) =>
      this.note(392 * 2 ** (n / 12), 0.3, 0.14, undefined, k * 0.1),
    );
  }
  perdu(): void {
    [4, 2, 0].forEach((n, k) => this.note(262 * 2 ** (n / 12), 0.3, 0.12, undefined, k * 0.16));
  }
}
