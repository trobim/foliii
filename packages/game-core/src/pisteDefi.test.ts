import { describe, expect, it } from 'vitest';
import { COURSE } from '@foliii/content';
import {
  coderGeste,
  commandesRobot,
  CourseDefi,
  lireGeste,
  PAS_DEFI,
  rejouerDefi,
  REGLAGE_DEFI,
  tempsDefi,
  type Commandes,
} from './piste';

/** Court jusqu'au bout avec un robot, à `ips` images par seconde. */
function courir(niveau: number, ips = 60, ami: CourseDefi['gestes'] | null = null, robot = true) {
  const c = new CourseDefi(niveau, ami);
  for (let i = 0; i < 20_000 && c.vue.place === null; i++)
    c.avancer(1 / ips, robot ? commandesRobot(c.vue, 'parfait', REGLAGE_DEFI) : {});
  return c;
}

describe('le défi de la course', () => {
  it('un geste se code et se relit', () => {
    for (const couloir of [-1, 0, 1] as const)
      for (const sauter of [false, true])
        for (const annulerSaut of [false, true]) {
          const c: Required<Commandes> = { couloir, sauter, annulerSaut };
          expect(lireGeste(coderGeste(c))).toEqual(c);
        }
  });

  it('mes gestes rejoués donnent exactement mon temps, quel que soit l’écran', () => {
    for (const niveau of [1, 7, 240, 5000])
      for (const ips of [7, 30, 60, 120, 144]) {
        const c = courir(niveau, ips);
        expect(c.vue.place).toBe(1);
        expect(rejouerDefi(niveau, c.gestes)).toBe(tempsDefi(c.vue));
      }
  });

  it('bien courir est plus rapide que ne rien faire', () => {
    for (const niveau of [3, 90, 1200])
      expect(tempsDefi(courir(niveau).vue)).toBeLessThan(
        tempsDefi(courir(niveau, 60, null, false).vue),
      );
  });

  it('l’ami refait sa course à côté de moi : il passe la ligne à son temps', () => {
    const tom = courir(12, 60, null, false);
    const c = new CourseDefi(12, tom.gestes);
    const vite = courir(12);
    const moi = new CourseDefi(12, vite.gestes);
    // Moi sans un geste, contre une course parfaite : l'ami arrive d'abord.
    const lent = new CourseDefi(12, vite.gestes);
    while (lent.vue.place === null) lent.avancer(1 / 60, {});
    expect(Math.round(lent.vue.rivaux[0]!.arrive! * 100)).toBe(tempsDefi(vite.vue));
    // Les mêmes gestes : toujours côte à côte.
    for (let i = 0; i < 600; i++) c.avancer(1 / 60, {});
    expect(c.vue.rivaux[0]!.z).toBeCloseTo(c.vue.joueur.z);
    expect(moi.vue.rivaux).toHaveLength(1);
  });

  it('des gestes en désordre, en double ou après l’arrivée ne valent rien', () => {
    const { gestes } = courir(5);
    const temps = rejouerDefi(5, gestes);
    expect(temps).not.toBeNull();
    expect(rejouerDefi(5, [...gestes].reverse())).toBeNull();
    expect(rejouerDefi(5, [gestes[0]!, ...gestes])).toBeNull();
    expect(rejouerDefi(5, [...gestes, [7000, 5]])).toBeNull();
  });

  it('aucun saut ne se joue à un cheveu : tous les appareils jugent pareil', () => {
    // Math.sin peut différer d'un milliardième entre deux navigateurs.
    let saut = 0;
    while (saut < COURSE.saut.duree) {
      saut += PAS_DEFI;
      const h = Math.sin((saut / COURSE.saut.duree) * Math.PI) * COURSE.saut.hauteur;
      expect(Math.abs(h - COURSE.hauteurFoin)).toBeGreaterThan(1e-6);
    }
  });
});
