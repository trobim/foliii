import { Volume } from '@foliii/navigateur';
import { stockage } from '@foliii/navigateur/stockage';

/**
 * Les petits bruits sont fabriqués par le navigateur ; la musique et trois bruits de cochon
 * d'Inde sont ceux de la ferme (apps/web/public/sons, même site).
 */
const VOLUME_MUSIQUE = 0.16;
/** Gamme pentatonique : une série de clients monte toujours juste. */
const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Sons {
  readonly volumes = {
    son: new Volume(stockage, 'popcorn-tricycle.sans-son', 'popcorn-tricycle.volume-son'),
    musique: new Volume(
      stockage,
      'popcorn-tricycle.sans-musique',
      'popcorn-tricycle.volume-musique',
    ),
  };
  private ctx: AudioContext | null = null;
  private sortie!: GainNode;
  private sortieMusique!: GainNode;
  private readonly air = new Audio();
  private readonly bruits = new Map<string, { audio: HTMLAudioElement; gain: GainNode }>();

  constructor() {
    this.air.src = '/sons/musique-playdate.mp3';
    this.air.preload = 'none';
    this.air.loop = true;
    document.addEventListener('visibilitychange', () => {
      // Au retour d'un appel ou d'un écran verrouillé, le navigateur a pu tout suspendre.
      if (this.ctx && !document.hidden) this.reveiller();
      else this.suivre();
    });
  }

  /** À appeler sur un geste : les navigateurs n'autorisent le son qu'après. */
  reveiller(): void {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.sortie = ctx.createGain();
      this.sortieMusique = ctx.createGain();
      this.sortie.connect(ctx.destination);
      this.sortieMusique.connect(ctx.destination);
      // Par ici et pas par `audio.volume`, que l'iPhone ignore.
      ctx.createMediaElementSource(this.air).connect(this.sortieMusique);
    }
    void this.ctx.resume();
    this.suivre();
  }
  /** Applique les réglages ; à appeler quand ils changent. */
  suivre(): void {
    if (this.ctx) {
      this.sortie.gain.value = this.volumes.son.force;
      this.sortieMusique.gain.value = VOLUME_MUSIQUE * this.volumes.musique.force;
    }
    if (this.ctx && this.volumes.musique.allume && !document.hidden) {
      if (this.air.paused) this.air.play().catch(() => undefined);
    } else this.air.pause();
  }

  private note(hz: number, duree: number, volume: number, vers = hz, retard = 0): void {
    if (!this.volumes.son.allume || !this.ctx) return;
    const t = this.ctx.currentTime + retard;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(vers, t + duree);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain).connect(this.sortie);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }
  private bruit(nom: 'couic' | 'crunch' | 'bravo', volume: number): void {
    if (!this.volumes.son.allume || !this.ctx) return;
    let b = this.bruits.get(nom);
    if (!b) {
      b = { audio: new Audio(`/sons/${nom}.mp3`), gain: this.ctx.createGain() };
      this.ctx.createMediaElementSource(b.audio).connect(b.gain).connect(this.sortie);
      this.bruits.set(nom, b);
    }
    b.gain.gain.value = volume;
    b.audio.currentTime = 0;
    b.audio.play().catch(() => undefined);
  }

  /** `suite` : combien de clients servis sans en manquer un. */
  servi(suite: number): void {
    const hz = 330 * 2 ** (GAMME[Math.min(suite, GAMME.length - 1)]! / 12);
    this.note(hz, 0.16, 0.22, hz * 1.5);
    this.note(hz * 2, 0.1, 0.08, hz * 2.4, 0.05);
    this.bruit('crunch', 0.35);
  }
  /** Popcorn ramassé : les notes montent et redescendent. */
  grain(n: number): void {
    const hz = 520 * 2 ** (GAMME[n % 5]! / 12);
    this.note(hz, 0.07, 0.08, hz * 1.3);
  }
  lance(): void {
    this.note(300, 0.22, 0.14, 720);
  }
  /** Plus de popcorn : rien ne part. */
  vide(): void {
    this.note(200, 0.1, 0.12, 150);
  }
  buche(): void {
    this.note(170, 0.16, 0.24, 80);
    this.note(110, 0.2, 0.18, 60, 0.05);
  }
  turbo(): void {
    [0, 4, 7, 12, 16, 19].forEach((n, k) =>
      this.note(392 * 2 ** (n / 12), 0.16, 0.14, undefined, k * 0.05),
    );
    this.bruit('couic', 0.5);
  }
  plouf(): void {
    this.note(420, 0.22, 0.2, 120);
    this.note(700, 0.1, 0.07, 1100, 0.14);
  }
  pigeon(): void {
    [0, 0.09, 0.18].forEach((r) => this.note(340, 0.08, 0.13, 250, r));
  }
  sac(): void {
    [0, 4, 7, 12].forEach((n, k) => this.note(520 * 2 ** (n / 12), 0.14, 0.1, undefined, k * 0.05));
  }
  /** Une roue se lève : attention. */
  alerte(): void {
    this.note(720, 0.09, 0.1, 940);
    this.note(720, 0.09, 0.1, 940, 0.12);
  }
  tombe(): void {
    this.note(300, 0.3, 0.2, 90);
    for (let k = 0; k < 7; k++)
      this.note(300 + ((k * 137) % 400), 0.07, 0.12, 900 + ((k * 211) % 500), 0.12 + k * 0.05);
    this.bruit('couic', 0.5);
  }
  arrive(): void {
    [0, 4, 7, 12, 16].forEach((n, k) =>
      this.note(392 * 2 ** (n / 12), 0.3, 0.14, undefined, k * 0.1),
    );
  }
  gagne(): void {
    this.bruit('bravo', 0.6);
  }
  perdu(): void {
    [4, 2, 0].forEach((n, k) => this.note(262 * 2 ** (n / 12), 0.3, 0.12, undefined, k * 0.16));
  }
}
