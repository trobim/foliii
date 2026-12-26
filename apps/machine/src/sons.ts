import { Volume } from '@foliii/navigateur';

const VOLUME_MUSIQUE = 0.12;

/** Bruits de bois, de glace et de popcorn fabriqués par le navigateur ; la musique est celle de la ferme. */
export class Sons {
  readonly volumes = {
    son: new Volume(localStorage, 'popcorn-machine.sans-son', 'popcorn-machine.volume-son'),
    musique: new Volume(
      localStorage,
      'popcorn-machine.sans-musique',
      'popcorn-machine.volume-musique',
    ),
  };
  private ctx: AudioContext | null = null;
  private sortie!: GainNode;
  private sortieMusique!: GainNode;
  private readonly air = new Audio();

  constructor() {
    this.air.src = '/sons/musique-playdate.mp3';
    this.air.preload = 'none';
    this.air.loop = true;
    document.addEventListener('visibilitychange', () => {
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
      ctx.createMediaElementSource(this.air).connect(this.sortieMusique);
    }
    void this.ctx.resume();
    this.suivre();
  }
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
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain).connect(this.sortie);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }
  prend = (): void => this.note(420, 0.07, 0.12, 560);
  pose = (): void => this.note(210, 0.09, 0.22, 120);
  tourne = (): void => this.note(700, 0.05, 0.1, 500);
  lance = (): void =>
    [0, 0.07, 0.14].forEach((r, i) => this.note(330 + i * 110, 0.12, 0.14, 330 + i * 110, r));
  rate = (): void => this.note(260, 0.35, 0.14, 130);
  fond = (): void => this.note(1200, 0.5, 0.05, 1900);
  tombe = (): void => this.note(620, 0.28, 0.1, 240);
  balance = (): void => this.note(300, 0.7, 0.09, 190);
  leve = (): void =>
    [0, 0.2, 0.4, 0.6].forEach((r, i) => this.note(180 + i * 25, 0.12, 0.12, 150 + i * 25, r));
  coupe = (): void => [0, 0.09].forEach((r) => this.note(1900, 0.05, 0.12, 900, r));
  saute = (): void => this.note(340 + Math.random() * 200, 0.08, 0.22, 900);
  pop(): void {
    for (let i = 0; i < 16; i++) this.note(300 + ((i * 97) % 260), 0.06, 0.2, 700, i * 0.05);
    [523, 659, 784, 1047].forEach((f, i) => this.note(f, 0.4, 0.12, f, 0.35 + i * 0.1));
  }
}
