import type { Commande } from '../regles';

/** Touches par leur place sur le clavier (marche en QWERTZ, AZERTY et QWERTY). */
const TOUCHES: Record<string, keyof Commande> = {
  ArrowLeft: 'gauche',
  KeyA: 'gauche',
  ArrowRight: 'droite',
  KeyD: 'droite',
  ArrowUp: 'haut',
  KeyW: 'haut',
  ArrowDown: 'bas',
  KeyS: 'bas',
  Space: 'saut',
  KeyF: 'tir',
  KeyJ: 'tir',
  KeyG: 'solo',
  KeyK: 'solo',
};

export class Clavier {
  private readonly tenues = new Set<string>();

  /** `actif` : seulement pendant le jeu, sinon les touches servent aux menus. */
  constructor(actif: () => boolean) {
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !TOUCHES[e.code] || !actif()) return;
      this.tenues.add(e.code);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.tenues.delete(e.code));
    window.addEventListener('blur', () => this.relacher());
  }

  relacher(): void {
    this.tenues.clear();
  }

  lire(c: Commande): void {
    for (const code of this.tenues) c[TOUCHES[code]!] = true;
  }
}
