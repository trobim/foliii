import { ajouterTir, blesser, frapper, toucheHeros } from './avancer';
import { ENNEMIS, FLAMME, RAFALE, SOL, STALACTITE, VERRE } from './reglages';
import type { Monde, Plateforme } from './types';

/** Une vitre tombée ne porte plus personne jusqu'à son retour. */
export const porte = (p: Plateforme): boolean => p.casse <= VERRE.tient;

/** Pas restants avant que la flamme s'allume ; 0 quand elle brûle. */
export function avantFlamme(m: Monde, f: { decalage: number }): number {
  return Math.max(0, FLAMME.periode - FLAMME.duree - ((m.t + f.decalage) % FLAMME.periode));
}

/** La force du blizzard là où est le héros : il se lève, souffle, retombe. */
function rafale(m: Monde): number {
  const zone = m.niveau.rafales?.find((r) => m.joueur.x > r.x && m.joueur.x < r.x + r.l);
  const t = m.t % RAFALE.periode;
  if (!zone || t > RAFALE.duree) return 0;
  if (t === 1) m.evenements.push({ type: 'rafale' });
  return zone.force * Math.min(1, t / RAFALE.montee, (RAFALE.duree - t) / RAFALE.montee);
}

export function avancerPieges(m: Monde): void {
  const j = m.joueur;
  m.vent = rafale(m);
  for (const p of m.plateformes) {
    if (p.wagon) {
      const { de, a, periode } = p.wagon;
      const x = de + ((a - de) * (1 - Math.cos((2 * Math.PI * m.t) / periode))) / 2;
      // Il emmène le héros avec lui.
      const dedans = j.auSol && j.y === p.y && j.x > p.x - 8 && j.x < p.x + p.l + 8;
      if (dedans)
        j.x = Math.max(m.camera + 22, Math.min(m.camera + m.largeurVue - 22, j.x + x - p.x));
      p.x = x;
      continue;
    }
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
  for (const s of m.stalactites) {
    if (s.t === 0) {
      if (Math.abs(j.x - s.x) > STALACTITE.portee) continue;
      m.evenements.push({ type: 'fissure', x: s.x, y: STALACTITE.pointe - 30 });
    }
    if (s.t > STALACTITE.tremble) continue;
    if (++s.t > STALACTITE.tremble) tomberStalactite(m, s.x, STALACTITE.pointe);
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

/** `cible` : marquée au sol quand rien d'autre ne prévient. */
export function tomberStalactite(m: Monde, x: number, y: number, cible?: number): void {
  ajouterTir(m, {
    type: 'stalactite',
    ami: false,
    x,
    y,
    vx: 0,
    vy: 0,
    g: cible === undefined ? STALACTITE.gravite : 0.11,
    reste: 400,
    touches: [],
    ...(cible !== undefined && { cible }),
  });
}
