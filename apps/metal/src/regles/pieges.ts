import { blesser, frapper, toucheHeros } from './avancer';
import { ENNEMIS, FLAMME, SOL, VERRE } from './reglages';
import type { Monde, Plateforme } from './types';

/** Une vitre tombée ne porte plus personne jusqu'à son retour. */
export const porte = (p: Plateforme): boolean => p.casse <= VERRE.tient;

/** Pas restants avant que la flamme s'allume ; 0 quand elle brûle. */
export function avantFlamme(m: Monde, f: { decalage: number }): number {
  return Math.max(0, FLAMME.periode - FLAMME.duree - ((m.t + f.decalage) % FLAMME.periode));
}

export function avancerPieges(m: Monde): void {
  const j = m.joueur;
  for (const p of m.plateformes) {
    if (!p.verre) continue;
    const dessus = j.auSol && j.y === p.y && j.x > p.x - 8 && j.x < p.x + p.l + 8;
    if (p.casse === 0) {
      if (!dessus) continue;
      m.evenements.push({ type: 'fissure', x: j.x, y: p.y });
    }
    p.casse++;
    if (p.casse === VERRE.tient + 1)
      m.evenements.push({ type: 'verre', x: p.x + p.l / 2, y: p.y, l: p.l });
    else if (p.casse > VERRE.tient + VERRE.revient) p.casse = 0;
  }
  for (const f of m.niveau.flammes ?? []) {
    if (f.x < m.camera - 40 || f.x > m.camera + m.largeurVue + 40 || avantFlamme(m, f) > 0)
      continue;
    if (toucheHeros(m, f.x, SOL - FLAMME.h / 2, FLAMME.l / 2 - 4, FLAMME.h / 2 - 6))
      blesser(m, 1, Math.sign(f.x - j.x) || 1);
    // Les légumes grillent aussi : les attirer là est une bonne idée.
    if (m.t % 20 > 0) continue;
    for (const e of m.ennemis) {
      const { l, boss } = ENNEMIS[e.type];
      if (!boss && Math.abs(e.x - f.x) < (l + FLAMME.l) / 2 && e.y > SOL - FLAMME.h)
        frapper(m, e, 1, false);
    }
  }
}
