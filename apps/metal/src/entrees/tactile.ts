import type { Commande } from '../regles';

const MORT = 14;
const COURSE = 46;

/**
 * Pouce gauche : un stick qui naît là où on pose le doigt (huit directions : on vise aussi en haut et en bas).
 * Pouce droit : trois gros boutons ; glisser d'un bouton à l'autre marche aussi,
 * et glisser de TIR vers SAUT saute sans arrêter de tirer.
 */
export class Tactile {
  private stick: { id: number; x0: number; y0: number; dx: number; dy: number } | null = null;
  private readonly boutons = new Map<number, (keyof Commande)[]>();

  constructor(
    private readonly zone: HTMLElement,
    private readonly base: HTMLElement,
    private readonly pouce: HTMLElement,
  ) {
    zone.addEventListener('pointerdown', (e) => this.poser(e));
    zone.addEventListener('pointermove', (e) => this.bouger(e));
    zone.addEventListener('pointerup', (e) => this.lever(e));
    zone.addEventListener('pointercancel', (e) => this.lever(e));
    zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  relacher(): void {
    this.stick = null;
    this.boutons.clear();
    this.montrer();
  }

  private bouton(e: PointerEvent): keyof Commande | undefined {
    const sous = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.action);
    return sous?.dataset.action as keyof Commande | undefined;
  }

  private poser(e: PointerEvent): void {
    e.preventDefault();
    const action = this.bouton(e);
    if (action) this.boutons.set(e.pointerId, [action]);
    else if (!this.stick && e.clientX < window.innerWidth * 0.5)
      this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
    this.montrer();
  }

  private bouger(e: PointerEvent): void {
    const s = this.stick;
    if (s?.id === e.pointerId) {
      // Le stick suit le pouce s'il s'éloigne : changer de sens reste immédiat.
      const [dx, dy] = [e.clientX - s.x0, e.clientY - s.y0];
      const d = Math.hypot(dx, dy);
      const trop = d > COURSE ? 1 - COURSE / d : 0;
      s.x0 += dx * trop;
      s.y0 += dy * trop;
      s.dx = e.clientX - s.x0;
      s.dy = e.clientY - s.y0;
      this.montrer();
    } else if (this.boutons.has(e.pointerId)) {
      const action = this.bouton(e);
      if (!action) return;
      this.boutons.set(e.pointerId, glisser(this.boutons.get(e.pointerId)!, action));
      this.montrer();
    }
  }

  private lever(e: PointerEvent): void {
    if (this.stick?.id === e.pointerId) this.stick = null;
    this.boutons.delete(e.pointerId);
    this.montrer();
  }

  private montrer(): void {
    const s = this.stick;
    this.base.classList.toggle('tenu', s !== null);
    this.base.style.left = s ? `${s.x0}px` : '';
    this.base.style.top = s ? `${s.y0}px` : '';
    this.pouce.style.transform = s ? `translate(${s.dx}px, ${s.dy}px)` : '';
    const tenus = new Set<string>([...this.boutons.values()].flat());
    for (const el of this.zone.querySelectorAll<HTMLElement>('[data-action]'))
      el.classList.toggle('tenu', tenus.has(el.dataset.action!));
  }

  lire(c: Commande): void {
    for (const action of [...this.boutons.values()].flat()) c[action] = true;
    if (this.stick) lireStick(this.stick.dx, this.stick.dy, c);
  }
}

/** Ce que tient un doigt qui arrive sur un autre bouton. */
export function glisser(tenus: (keyof Commande)[], action: keyof Commande): (keyof Commande)[] {
  return action === 'saut' && tenus.includes('tir') ? ['tir', 'saut'] : [action];
}

/** Huit directions, avec une part plus large pour courir tout droit. `dy` descend, comme l'écran. */
export function lireStick(dx: number, dy: number, c: Commande): void {
  if (Math.hypot(dx, dy) < MORT) return;
  const a = Math.atan2(-dy, dx) * (180 / Math.PI);
  if (Math.abs(a) < 67) c.droite = true;
  if (Math.abs(a) > 113) c.gauche = true;
  if (a > 30 && a < 150) c.haut = true;
  if (a < -33 && a > -147) c.bas = true;
}
