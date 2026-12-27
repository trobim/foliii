import { Volume } from '@foliii/navigateur';
import { stockage } from '@foliii/navigateur/stockage';

/**
 * Les petits bruits sont fabriqués par le navigateur ; la musique et trois bruits de cochon
 * d'Inde sont ceux de la ferme (apps/web/public/sons, même site).
 */
const VOLUME_MUSIQUE = 0.16;
/** Gamme pentatonique : une série de rouages monte toujours juste. */
const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Sons {
  readonly volumes = {
    son: new Volume(stockage, 'popcorn-steam.sans-son', 'popcorn-steam.volume-son'),
    musique: new Volume(stockage, 'popcorn-steam.sans-musique', 'popcorn-steam.volume-musique'),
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

  /** Le dernier « pop » : un tir par image suffit, sinon ça grésille. */
  private dernier = 0;
  private espacer(secondes: number): boolean {
    const t = this.ctx?.currentTime ?? 0;
    if (t - this.dernier < secondes) return false;
    this.dernier = t;
    return true;
  }
  tir(): void {
    if (this.espacer(0.09)) this.note(420 + ((this.dernier * 977) % 160), 0.05, 0.05, 760);
  }
  eclate(): void {
    this.note(260, 0.12, 0.13, 90);
    this.note(900, 0.05, 0.04, 1500, 0.03);
  }
  /** Les rouages ramassés de suite montent la gamme. */
  rouage(n: number): void {
    const hz = 660 * 2 ** (GAMME[n % 6]! / 12);
    this.note(hz, 0.09, 0.09, hz * 1.02);
    this.note(hz * 2, 0.06, 0.04, hz * 2, 0.04);
  }
  verse(n: number): void {
    this.note(300 + n * 14, 0.05, 0.09, 380 + n * 14);
  }
  /** Plus la machine est grande, plus la fanfare monte. */
  construit(taille: number): void {
    this.note(90, 0.3, 0.3, 50);
    [0, 4, 7, 12, 16, 19, 24]
      .slice(0, 3 + taille * 1.4)
      .forEach((n, k) => this.note(392 * 2 ** (n / 12), 0.22, 0.15, undefined, k * 0.07));
    if (taille === 3) this.bruit('bravo', 0.35);
  }
  vise(): void {
    this.note(560, 0.05, 0.05, 700);
  }
  eclair(): void {
    this.note(1400, 0.16, 0.08, 180);
    this.note(2100, 0.1, 0.04, 300, 0.03);
  }
  lance(): void {
    this.note(170, 0.18, 0.12, 420);
  }
  boum(): void {
    this.note(150, 0.22, 0.2, 60);
    this.note(620, 0.08, 0.06, 1100, 0.02);
  }
  caramel(): void {
    this.note(300, 0.2, 0.08, 140);
  }
  vent(): void {
    this.note(240, 0.4, 0.06, 620);
    this.note(180, 0.45, 0.05, 420, 0.05);
  }
  gele(): void {
    [24, 19, 16, 12].forEach((n, k) =>
      this.note(520 * 2 ** (n / 12), 0.16, 0.07, undefined, k * 0.06),
    );
  }
  /** Le radis doré arrive : vite ! */
  tresor(): void {
    [0, 7, 12, 7, 12].forEach((n, k) =>
      this.note(660 * 2 ** (n / 12), 0.1, 0.1, undefined, k * 0.08),
    );
  }
  bonus(): void {
    [0, 4, 7, 12].forEach((n, k) => this.note(523 * 2 ** (n / 12), 0.2, 0.12, undefined, k * 0.09));
  }
  sifflet(): void {
    this.note(1150, 0.35, 0.09, 1500);
    this.note(1160, 0.4, 0.07, 1490, 0.05);
  }
  patron(): void {
    [0, 0.25, 0.5].forEach((r) => this.note(95, 0.2, 0.3, 60, r));
  }
  mange(): void {
    this.bruit('crunch', 0.5);
    this.note(200, 0.25, 0.16, 110);
  }
  etourdi(): void {
    this.bruit('couic', 0.6);
  }
  gagne(): void {
    this.bruit('bravo', 0.6);
  }
  perdu(): void {
    [4, 2, 0].forEach((n, k) => this.note(262 * 2 ** (n / 12), 0.3, 0.12, undefined, k * 0.16));
  }
}
