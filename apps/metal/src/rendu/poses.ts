import type { Ennemi, TypeEnnemi } from '../regles';
import { CANONNIER } from '../regles';
import type { OptionsSprite } from './sprites';

/** Ce qui change dans le dessin d'un légume : sa pose, et un tremblement avant d'attaquer. */
export interface Pose {
  pose: string;
  dx?: number;
}
const tremble = (e: Ennemi, force = 1): number => (e.t % 4 < 2 ? force : -force);
const pas = (e: Ennemi, rythme = 7): string => (Math.floor(e.t / rythme) % 2 ? 'b' : 'a');

/**
 * Les légumes du monde 2. Ils se tassent en marchant et avant de bondir (`o`), et montrent
 * toujours un signal avant d'attaquer.
 */
export const POSES: Partial<Record<TypeEnnemi, (e: Ennemi, o: OptionsSprite) => Pose>> = {
  flibustier(e, o) {
    if (e.etat === 'charge') return { pose: 'attaque' };
    if (e.etat === 'elan') {
      o.echelleY = 0.88;
      return { pose: 'attaque', dx: tremble(e) };
    }
    if (e.etat === 'attente') return { pose: 'a' };
    if (e.t % 14 < 7) o.echelleY = 0.94;
    return { pose: pas(e) };
  },
  matelot(e, o) {
    if (e.etat === 'balance') return { pose: e.vx * e.dir > 1.5 ? 'balance-b' : 'balance' };
    if (e.etat === 'elan') {
      o.echelleY = 0.86;
      return { pose: 'a', dx: tremble(e) };
    }
    if (e.etat === 'marche' && e.t % 16 < 8) o.echelleY = 0.93;
    return { pose: 'a' };
  },
  canonnier(e, o) {
    if (e.etat === 'lance') {
      if (e.t >= CANONNIER.visee) return { pose: 'attaque', dx: -e.dir * 3 };
      return { pose: 'b', dx: tremble(e) };
    }
    if (e.vx !== 0 && e.t % 18 < 9) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
};

/** La pose de chaque boss du monde 2 ; `furieux` à moins de la moitié de sa vie. */
export const POSES_BOSS: Partial<Record<TypeEnnemi, (e: Ennemi, visee: boolean) => string>> = {
  capitaine(e, visee) {
    if (e.etat === 'lance') return visee ? 'arme' : 'lance';
    if (e.etat === 'rugit') return 'ordre';
    if (e.etat === 'canon') return visee ? 'arme' : 'lance';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
};
