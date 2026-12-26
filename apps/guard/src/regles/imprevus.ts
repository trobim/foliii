import { semer, tirer } from './base';
import { CADEAU, COLONNES, DORE, RANGS, VENT } from './reglages';
import type { Contenu, Intrus, Partie } from './types';

/** Ce qui arrive au milieu d'un niveau : le vent, le cadeau de Piquou, le renard doré. */

export function passerImprevus(p: Partie, dt: number): void {
  const { imprevus } = p.niveau;
  while (p.prochainImprevu < imprevus.length && imprevus[p.prochainImprevu]!.t <= p.t) {
    const { quoi } = imprevus[p.prochainImprevu++]!;
    if (quoi === 'vent') p.vent = VENT.duree;
    else if (quoi === 'cadeau')
      p.cadeau = { x: 2.5 + tirer(p) * 4, y: 1.2 + tirer(p) * 2.6, reste: CADEAU.reste };
    else p.dore = { x: COLONNES + 0.6, rang: Math.floor(tirer(p) * RANGS), coups: DORE.coups };
    p.evenements.push({ quoi });
  }
  p.vent = Math.max(0, p.vent - dt);
  if (p.cadeau && (p.cadeau.reste -= dt) <= 0) p.cadeau = null;
  if (p.dore && (p.dore.x -= DORE.vitesse * dt) < -0.8) p.dore = null;
}

/** Le vent repousse tout le monde vers la haie, sauf le Méga-Aspi. */
export function souffler(p: Partie, e: Intrus, dt: number): boolean {
  if (p.vent <= 0 || e.qui === 'boss') return false;
  e.x = Math.min(COLONNES + 0.6, e.x + VENT.recul * dt);
  return true;
}

/** Quelques popcorns tombent autour d'un point. */
function pluie(p: Partie, x: number, y: number, combien: number): void {
  for (let i = 0; i < combien; i++)
    semer(
      p,
      Math.max(0.3, Math.min(COLONNES - 0.3, x + tirer(p) * 2 - 1)),
      Math.max(0.4, Math.min(RANGS - 0.3, y + tirer(p) * 1.4 - 0.7)),
      null,
    );
}
/** On touche le cadeau : il s'ouvre. Ce qu'il contient dépend du niveau et du moment. */
export function ouvrirCadeau(p: Partie): Contenu | null {
  const c = p.cadeau;
  if (!c || p.fin) return null;
  p.cadeau = null;
  // Dans le train, rien ne s'achète : du popcorn n'y servirait à rien.
  const possibles = CADEAU.contenus.filter((q) => q !== 'popcorn' || p.niveau.genre !== 'train');
  const contenu = possibles[Math.floor(tirer(p) * possibles.length)]!;
  p.evenements.push({ quoi: 'ouvert', contenu, x: c.x, y: c.y });
  if (contenu === 'popcorn') pluie(p, c.x, c.y, CADEAU.popcorn);
  else if (contenu === 'lianes') for (const e of p.intrus) e.tenu = Math.max(e.tenu, CADEAU.lianes);
  // Une botte de Piquou roule sur chaque rang où il y a du monde ; les tiennes ne bougent pas.
  else
    for (let rang = 0; rang < RANGS; rang++)
      if (p.intrus.some((e) => e.rang === rang))
        p.boules.push({
          id: p.id++,
          qui: 'touffe',
          x: -0.5,
          y: rang + 0.5,
          vy: 0,
          touches: [],
        });
  return contenu;
}
/** On touche le renard doré : il lâche du popcorn et file. */
export function toucherDore(p: Partie): boolean {
  const r = p.dore;
  if (!r || p.fin) return false;
  p.evenements.push({ quoi: 'pris', x: r.x, rang: r.rang });
  pluie(p, r.x, r.rang + 0.5, DORE.popcorn);
  if (--r.coups <= 0) p.dore = null;
  return true;
}
