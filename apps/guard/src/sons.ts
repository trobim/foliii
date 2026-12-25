import { stockage } from './sauvegarde';

/**
 * Les petits bruits sont fabriqués par le navigateur ; la musique et trois bruits de cochon
 * d'Inde sont ceux de la ferme (apps/web/public/sons, même site).
 */
const CLE = { son: 'popcorn-guard.sans-son', musique: 'popcorn-guard.sans-musique' } as const;
const VOLUME_MUSIQUE = 0.14;

export class Sons {
  son = stockage.getItem(CLE.son) !== '1';
  musique = stockage.getItem(CLE.musique) !== '1';
  private ctx: AudioContext | null = null;
  private souffle: AudioBuffer | null = null;
  private readonly air = new Audio();
  private readonly bruits = new Map<string, HTMLAudioElement>();
  /** Le même bruit ne se répète pas à toute vitesse quand le jardin est plein. */
  private readonly dernier = new Map<string, number>();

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
    try {
      stockage.setItem(CLE[quoi], this[quoi] ? '0' : '1');
    } catch {
      // Plus de place : le réglage vaut pour cette fois.
    }
    this.suivre();
  }
  private suivre(): void {
    if (this.ctx && this.musique && !document.hidden) {
      if (this.air.paused) this.air.play().catch(() => undefined);
    } else this.air.pause();
  }
  private tropTot(nom: string, ecart: number): boolean {
    const t = this.ctx?.currentTime ?? 0;
    if (t - (this.dernier.get(nom) ?? -1) < ecart) return true;
    this.dernier.set(nom, t);
    return false;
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
  /** Un souffle : flamme, botte de foin qui roule, aspirateur. */
  private vent(hz: number, duree: number, volume: number, vers = hz): void {
    if (!this.son || !this.ctx) return;
    if (!this.souffle) {
      this.souffle = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.souffle.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.souffle;
    source.loop = true;
    const filtre = this.ctx.createBiquadFilter();
    filtre.type = 'bandpass';
    filtre.frequency.setValueAtTime(hz, t);
    filtre.frequency.exponentialRampToValueAtTime(vers, t + duree);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    source.connect(filtre).connect(gain).connect(this.ctx.destination);
    source.start(t);
    source.stop(t + duree);
  }
  private bruit(nom: 'couic' | 'crunch' | 'bravo', volume: number): void {
    if (!this.son || !this.ctx) return;
    let a = this.bruits.get(nom);
    if (!a) this.bruits.set(nom, (a = new Audio(`/sons/${nom}.mp3`)));
    a.volume = volume;
    a.currentTime = 0;
    a.play().catch(() => undefined);
  }

  grain(): void {
    const hz = 520 + Math.random() * 160;
    this.note(hz, 0.12, 0.16, hz * 1.7);
  }
  pose(): void {
    this.note(300, 0.12, 0.18, 190);
    this.note(480, 0.1, 0.08, 620, 0.06);
  }
  refus(): void {
    this.note(240, 0.12, 0.1, 170);
  }
  crache(): void {
    if (!this.tropTot('crache', 0.12)) this.note(700, 0.05, 0.035, 420);
  }
  touche(): void {
    if (!this.tropTot('touche', 0.08)) this.note(190, 0.05, 0.06, 120);
  }
  flamme(): void {
    if (!this.tropTot('flamme', 0.3)) this.vent(500, 0.35, 0.1, 1200);
  }
  lianes(): void {
    this.note(260, 0.25, 0.1, 520);
  }
  saute(): void {
    this.bruit('couic', 0.4);
    this.note(260, 0.35, 0.12, 900);
  }
  choc(): void {
    this.note(150, 0.22, 0.3, 60);
    this.vent(900, 0.15, 0.14, 300);
  }
  battu(): void {
    this.note(420, 0.18, 0.1, 190);
  }
  aspire(): void {
    this.vent(500, 0.3, 0.12, 2200);
  }
  miam(): void {
    this.bruit('crunch', 0.4);
  }
  rentre(): void {
    this.note(620, 0.25, 0.12, 300);
  }
  botte(): void {
    this.vent(180, 1.3, 0.5, 420);
    this.note(90, 0.8, 0.2, 140);
  }
  vague(): void {
    [0, 0, 7].forEach((n, k) => this.note(196 * 2 ** (n / 12), 0.32, 0.2, undefined, k * 0.2));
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
