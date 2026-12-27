import { Volume } from '@foliii/navigateur';
import { stockage } from '@foliii/navigateur/stockage';

/**
 * Les petits bruits sont fabriqués par le navigateur ; la musique et trois bruits de cochon
 * d'Inde sont ceux de la ferme (apps/web/public/sons, même site).
 */
const VOLUME_MUSIQUE = 0.14;

export class Sons {
  readonly volumes = {
    son: new Volume(stockage, 'popcorn-guard.sans-son', 'popcorn-guard.volume-son'),
    musique: new Volume(stockage, 'popcorn-guard.sans-musique', 'popcorn-guard.volume-musique'),
  };
  private ctx: AudioContext | null = null;
  private sortie!: GainNode;
  private sortieMusique!: GainNode;
  private souffle: AudioBuffer | null = null;
  private readonly air = new Audio();
  private readonly bruits = new Map<string, { audio: HTMLAudioElement; gain: GainNode }>();
  /** Le même bruit ne se répète pas à toute vitesse quand le jardin est plein. */
  private readonly dernier = new Map<string, number>();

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
  private tropTot(nom: string, ecart: number): boolean {
    const t = this.ctx?.currentTime ?? 0;
    if (t - (this.dernier.get(nom) ?? -1) < ecart) return true;
    this.dernier.set(nom, t);
    return false;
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
  /** Un souffle : flamme, botte de foin qui roule, aspirateur. */
  private vent(hz: number, duree: number, volume: number, vers = hz): void {
    if (!this.volumes.son.allume || !this.ctx) return;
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
    source.connect(filtre).connect(gain).connect(this.sortie);
    source.start(t);
    source.stop(t + duree);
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
  tambour(): void {
    [0, 0.12, 0.24, 0.42].forEach((r) => this.note(120, 0.16, 0.3, 55, r));
  }
  gel(): void {
    [12, 19, 24].forEach((n, k) => this.note(700 * 2 ** (n / 12), 0.2, 0.05, undefined, k * 0.06));
  }
  bulle(): void {
    this.note(260, 0.3, 0.12, 900);
  }
  plop(): void {
    this.note(900, 0.07, 0.12, 320);
  }
  soin(): void {
    if (!this.tropTot('soin', 0.4)) this.note(620, 0.18, 0.05, 930);
  }
  splach(): void {
    this.note(210, 0.14, 0.2, 80);
    this.vent(1400, 0.16, 0.12, 400);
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
  lance(): void {
    this.vent(220, 0.6, 0.3, 520);
    this.note(130, 0.3, 0.16, 210);
  }
  eclate(): void {
    this.note(170, 0.3, 0.3, 60);
    [0, 5, 9, 14].forEach((n, k) => this.note(520 * 2 ** (n / 12), 0.08, 0.1, undefined, k * 0.05));
  }
  toc(): void {
    this.note(520, 0.09, 0.2, 210);
    this.note(880, 0.08, 0.06, 1200, 0.04);
  }
  rafale(): void {
    this.vent(300, 3.2, 0.24, 900);
  }
  /** Quelque chose d'inattendu arrive. */
  dore(): void {
    [0, 4, 7, 12].forEach((n, k) =>
      this.note(660 * 2 ** (n / 12), 0.12, 0.09, undefined, k * 0.07),
    );
  }
  cadeau(): void {
    this.bruit('bravo', 0.35);
    this.note(420, 0.25, 0.14, 1100);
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
