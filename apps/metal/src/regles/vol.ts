import { borner } from './monde';
import { AVION, SOL } from './reglages';
import type { Commande, Monde } from './types';

/** Le héros est-il aux commandes de l'avion ? On n'y monte qu'au départ : une fois quitté, il s'en va. */
export function enVol(m: Monde): boolean {
  const { vol } = m.niveau;
  const { x, avion } = m.joueur;
  return vol !== undefined && x > vol.de && x < (avion === 1 ? vol.a : (vol.de + vol.a) / 2);
}

/** Aux commandes : le stick mène l'avion, le saut le fait monter, et l'écran avance tout seul. */
export function piloter(m: Monde, c: Commande): void {
  const j = m.joueur;
  if (j.avion !== 1) {
    j.avion = 1;
    m.evenements.push({ type: 'decolle', engin: m.niveau.vol!.engin ?? 'avion', x: j.x, y: j.y });
  }
  const [dx, dy] =
    c.angle === null
      ? [Number(c.droite) - Number(c.gauche), Number(c.bas) - Number(c.haut || c.saut)]
      : [Math.cos(c.angle), c.saut ? -1 : Math.sin(c.angle)];
  j.vx += (dx * AVION.vitesse - j.vx) * AVION.reprise;
  j.vy += (dy * AVION.vitesse - j.vy) * AVION.reprise;
  j.x = borner(
    j.x + j.vx + AVION.defile,
    Math.max(m.niveau.vol!.de + 1, m.camera + AVION.marge),
    m.camera + m.largeurVue - AVION.marge,
  );
  j.y = borner(j.y + j.vy, AVION.haut, SOL - AVION.bas);
  j.dir = 1;
  // Il tire droit devant : c'est l'avion qui vise.
  j.visee = 0;
  j.auSol = false;
  // En sautant de l'avion, Popcorn garde son deuxième saut.
  j.sautsFaits = 1;
  j.elan = 0;
  j.elanFait = false;
  j.boue = 0;
}
