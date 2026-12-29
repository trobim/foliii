import { Volume } from '@foliii/navigateur';
import { stockage } from '@foliii/navigateur/stockage';
import type { Matiere } from './regles';

/**
 * Les bruits du canon sont fabriqués par le navigateur ; la musique et les bravos sont ceux de la
 * ferme (apps/web/public/sons, même site).
 */
const VOLUME_MUSIQUE = 0.15;

export class Sons {
  readonly volumes = {
    son: new Volume(stockage, 'popcorn-cannon.sans-son', 'popcorn-cannon.volume-son'),
    musique: new Volume(stockage, 'popcorn-cannon.sans-musique', 'popcorn-cannon.volume-musique'),
  };
  private ctx: AudioContext | null = null;
  private sortie!: GainNode;
  private sortieMusique!: GainNode;
  private souffle!: AudioBuffer;
  private readonly air = new Audio();
  private readonly bruits = new Map<string, { audio: HTMLAudioElement; gain: GainNode }>();
  private dernier = new Map<string, number>();

  constructor() {
    this.air.src = '/sons/musique-rabbit-run.mp3';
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
      this.souffle = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.souffle.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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

  private pret(nom: string, secondes: number): boolean {
    if (!this.volumes.son.allume || !this.ctx) return false;
    const t = this.ctx.currentTime;
    if (t - (this.dernier.get(nom) ?? -9) < secondes) return false;
    this.dernier.set(nom, t);
    return true;
  }
  private note(
    hz: number,
    duree: number,
    volume: number,
    vers = hz,
    retard = 0,
    type: OscillatorType = 'triangle',
  ): void {
    if (!this.volumes.son.allume || !this.ctx) return;
    const t = this.ctx.currentTime + retard;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(vers, t + duree);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain).connect(this.sortie);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }
  /** Un souffle filtré : explosions, bois cassé, eau. */
  private vent(duree: number, volume: number, de: number, vers: number, retard = 0): void {
    if (!this.volumes.son.allume || !this.ctx) return;
    const t = this.ctx.currentTime + retard;
    const src = this.ctx.createBufferSource();
    const filtre = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = this.souffle;
    filtre.type = 'lowpass';
    filtre.frequency.setValueAtTime(de, t);
    filtre.frequency.exponentialRampToValueAtTime(vers, t + duree);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    src.connect(filtre).connect(gain).connect(this.sortie);
    src.start(t, Math.random() * 0.4, duree);
  }
  private bruit(nom: 'bravo' | 'couic' | 'pose' | 'piece', volume: number): void {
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

  clic(): void {
    this.note(520, 0.05, 0.07, 700);
  }
  tend(force: number): void {
    if (this.pret('tend', 0.04)) this.note(150 + force * 260, 0.05, 0.05, 160 + force * 270);
  }
  tir(): void {
    this.note(150, 0.28, 0.5, 42);
    this.vent(0.4, 0.5, 2600, 180);
  }
  /** Un pan entier s'écroule. */
  croule(): void {
    if (!this.pret('croule', 0.8)) return;
    this.note(62, 1.1, 0.4, 24);
    this.vent(1.3, 0.4, 700, 60);
    this.vent(0.7, 0.25, 420, 80, 0.35);
  }
  boum(r: number): void {
    if (!this.pret('boum', 0.05)) return;
    this.note(105, 0.45, 0.45, 30);
    this.vent(0.4 + r * 0.02, 0.35 + r * 0.02, 1700, 90);
  }
  casse(m: Matiere): void {
    if (!this.pret('casse', 0.05)) return;
    if (m === 'metal' || m === 'pierre') this.note(m === 'metal' ? 740 : 260, 0.2, 0.1, 180);
    this.vent(0.18, 0.3, m === 'foin' ? 1800 : 4200, 500, 0.03);
  }
  fele(): void {
    if (this.pret('fele', 0.06)) this.note(620, 0.12, 0.12, 410, 0, 'square');
  }
  chute(): void {
    if (this.pret('chute', 0.07)) this.note(120, 0.12, 0.22, 60);
  }
  perce(): void {
    if (this.pret('perce', 0.06)) this.note(90, 0.08, 0.13, 130, 0, 'sawtooth');
  }
  rebond(): void {
    this.note(240, 0.18, 0.2, 520);
  }
  ouvre(): void {
    [0, 0.04, 0.08, 0.12].forEach((r) => this.note(600, 0.07, 0.09, 900, r));
  }
  /** Un tir se multiplie : des notes qui montent, plus haut pour une porte plus forte. */
  porte(multiple: number): void {
    const n = multiple === 10 ? 5 : multiple === 5 ? 4 : 2;
    for (let k = 0; k < n; k++)
      this.note(520 * 2 ** ([0, 4, 7, 12, 16][k]! / 12), 0.2, 0.12, undefined, k * 0.055);
  }
  /** Tout le ciel siffle. */
  pluie(): void {
    [0, 0.09, 0.18, 0.27, 0.36, 0.5].forEach((r, k) =>
      this.note(1500 - k * 90, 0.6, 0.05, 320, r, 'sine'),
    );
    this.vent(1.2, 0.25, 600, 2600);
  }
  plouf(): void {
    this.vent(0.5, 0.35, 900, 300);
    this.note(420, 0.25, 0.1, 160, 0.05);
  }
  guide(): void {
    this.note(880, 0.08, 0.12, 1320);
    this.note(1320, 0.1, 0.1, 1760, 0.08);
  }
  gele(): void {
    [24, 19, 16, 12].forEach((n, k) =>
      this.note(520 * 2 ** (n / 12), 0.16, 0.08, undefined, k * 0.06),
    );
  }
  /** Un bouclier arrête un tir : du verre qui tinte. */
  bouclier(): void {
    [12, 19, 24].forEach((n, k) => this.note(520 * 2 ** (n / 12), 0.35, 0.09, undefined, k * 0.03));
  }
  roule(): void {
    if (this.pret('roule', 0.09)) this.note(105, 0.06, 0.1, 75);
  }
  repare(): void {
    this.bruit('pose', 0.5);
  }
  cloche(): void {
    for (const r of [0, 0.5, 1])
      [1, 2.76, 5.4].forEach((k, i) => this.note(660 * k, 1.2, 0.16 / (i + 1), 655 * k, r, 'sine'));
  }
  piece(): void {
    this.bruit('piece', 0.5);
  }
  gagne(): void {
    this.bruit('bravo', 0.6);
  }
  perdu(): void {
    [4, 2, 0].forEach((n, k) => this.note(262 * 2 ** (n / 12), 0.3, 0.12, undefined, k * 0.16));
  }
}
