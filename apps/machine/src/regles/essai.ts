import { tracer } from './lumiere';
import { auCrochet, traitsDe } from './pieces';
import {
  BEC,
  ETAGERE,
  ETOILE,
  FROTTE,
  GLACE,
  GRAIN,
  GRAVITE,
  LARGEUR,
  PAS,
  PATIENCE,
  PEU_D_OBJETS,
  POELE,
  PORTE,
  SEAU,
  SOL,
  TAILLES,
} from './reglages';
import type { Cause, Essai, Evenement, Piece, Trait } from './types';

export function commencer(pieces: readonly Piece[]): Essai {
  return {
    pieces: pieces.map((p) => ({ ...p })),
    t: 0,
    glace: 1,
    chaleur: 0,
    prochaineGoutte: 0,
    gouttes: [],
    eau: 0,
    tire: 0,
    grain: { x: GRAIN.x, y: GRAIN.y, vx: 0, vy: 0, tourne: 0 },
    cuisson: 0,
    etoile: false,
    calme: 0,
    fin: null,
    evenements: [],
  };
}

const MURS: readonly Trait[] = [
  { a: { x: 0, y: SOL }, b: { x: LARGEUR, y: SOL } },
  { a: { x: 22, y: 0 }, b: { x: 22, y: SOL } },
  { a: { x: LARGEUR - 22, y: 0 }, b: { x: LARGEUR - 22, y: SOL } },
  { a: { x: 0, y: 28 }, b: { x: LARGEUR, y: 28 } },
  ETAGERE,
  { a: { x: POELE.gauche, y: POELE.bord }, b: { x: POELE.gauche + 14, y: POELE.fond } },
  { a: { x: POELE.gauche + 14, y: POELE.fond }, b: { x: POELE.droite - 14, y: POELE.fond } },
  { a: { x: POELE.droite - 14, y: POELE.fond }, b: { x: POELE.droite, y: POELE.bord } },
];

/** Écarte le grain d'un trait et lui rend un peu de sa vitesse. Vrai s'il a sauté sur un ressort. */
function rebondir(g: Essai['grain'], { a, b, elan }: Trait): boolean {
  const [ex, ey] = [b.x - a.x, b.y - a.y];
  const k = Math.min(1, Math.max(0, ((g.x - a.x) * ex + (g.y - a.y) * ey) / (ex * ex + ey * ey)));
  const [nx, ny] = [g.x - a.x - k * ex, g.y - a.y - k * ey];
  const d = Math.hypot(nx, ny);
  if (d >= GRAIN.rayon || d === 0) return false;
  const [ux, uy] = [nx / d, ny / d];
  g.x += ux * (GRAIN.rayon - d);
  g.y += uy * (GRAIN.rayon - d);
  const v = g.vx * ux + g.vy * uy;
  if (v >= 0) return false;
  const saute = elan !== undefined && v < -40;
  const rendu = saute ? elan : v < -60 ? -v * 0.25 : 0;
  g.vx += (rendu - v) * ux;
  g.vy += (rendu - v) * uy;
  // Le bois freine un peu : par terre, le grain finit par s'arrêter.
  const [tx, ty] = [-uy, ux];
  const file = g.vx * tx + g.vy * ty;
  const frein = Math.sign(file) * Math.min(Math.abs(file), (Math.abs(file) * 0.35 + FROTTE) * PAS);
  g.vx -= frein * tx;
  g.vy -= frein * ty;
  return saute;
}

function pas(e: Essai): void {
  const dit = (quoi: Evenement, x: number, y: number): void =>
    void e.evenements.push({ quoi, x, y });
  const seau = e.pieces.find((p) => p.objet === 'seau');
  const pendu = seau !== undefined && auCrochet(seau);
  const g = e.grain;
  let bouge = false;
  e.t += PAS;

  // La lumière, puis la glace.
  if (e.glace > 0 && tracer(e.pieces, e.glace, e.tire).chauffe) {
    bouge = true;
    if (e.chaleur === 0) dit('fond', GLACE.x, GLACE.y);
    e.chaleur += PAS;
    if (e.chaleur > GLACE.chauffe) {
      e.glace = Math.max(0, e.glace - PAS / GLACE.fond);
      e.prochaineGoutte -= PAS;
      if (e.prochaineGoutte <= 0) {
        e.prochaineGoutte = GLACE.goutte;
        e.gouttes.push({ ...BEC, v: 0 });
        dit('goutte', BEC.x, BEC.y);
      }
    }
  }

  // Les gouttes, puis le seau et la porte.
  const traits = e.pieces.flatMap((p) => traitsDe(p, e.tire));
  const bas = pendu ? e.tire * SEAU.course : 0;
  e.gouttes = e.gouttes.filter((o) => {
    o.v += GRAVITE * PAS;
    const avant = o.y;
    o.y += o.v * PAS;
    if (seau && Math.abs(o.x - seau.x) < SEAU.demiBord) {
      const bord = seau.y + bas - TAILLES.seau.y + 6;
      if (avant <= bord && o.y > bord) {
        e.eau++;
        dit('plouf', o.x, bord);
        if (e.eau === SEAU.plein && pendu) dit('plein', seau.x, bord);
        return false;
      }
    }
    const arrete =
      o.y >= SOL ||
      traits.some(({ a, b }) => {
        if ((o.x - a.x) * (o.x - b.x) > 0 || a.x === b.x) return false;
        const y = a.y + ((o.x - a.x) / (b.x - a.x)) * (b.y - a.y);
        return avant <= y && o.y > y;
      });
    if (arrete) dit('plouf', o.x, o.y);
    return !arrete;
  });
  if (e.gouttes.length > 0) bouge = true;
  if (pendu && e.eau >= SEAU.plein && e.tire < 1) {
    if (e.tire === 0) dit('porte', PORTE.x, PORTE.bas);
    e.tire = Math.min(1, e.tire + PAS / SEAU.descend);
    bouge = true;
  }

  // Le grain.
  g.vy += GRAVITE * PAS;
  g.x += g.vx * PAS;
  g.y += g.vy * PAS;
  g.tourne += (g.vx * PAS) / GRAIN.rayon;
  const leve = e.tire * SEAU.course;
  const porte = [-PORTE.demi, PORTE.demi].map((dx) => ({
    a: { x: PORTE.x + dx, y: PORTE.haut - leve },
    b: { x: PORTE.x + dx, y: PORTE.bas - leve },
  }));
  for (const trait of [...MURS, ...porte, ...traits])
    if (rebondir(g, trait)) dit('ressort', g.x, g.y);
  const vite = Math.hypot(g.vx, g.vy);
  if (vite > 9) bouge = true;
  if (!e.etoile && Math.hypot(g.x - ETOILE.x, g.y - ETOILE.y) < ETOILE.rayon + GRAIN.rayon) {
    e.etoile = true;
    dit('etoile', ETOILE.x, ETOILE.y);
  }

  // Dans la poêle, il chauffe et il saute.
  if (g.x > POELE.gauche && g.x < POELE.droite && g.y > POELE.bord - 6 && g.y < POELE.fond) {
    if (e.cuisson === 0) dit('poele', g.x, g.y);
    e.cuisson += PAS;
    bouge = true;
    if (e.cuisson >= POELE.cuit) {
      e.fin = 'pop';
      dit('pop', g.x, g.y);
      return;
    }
  }
  e.calme = bouge ? 0 : e.calme + PAS;
  if (e.calme > PATIENCE || e.t > 40) e.fin = pourquoi(e, pendu);
}

function pourquoi(e: Essai, pendu: boolean): Cause {
  if (e.tire > 0) return 'grain';
  if (e.chaleur === 0) return 'glace';
  return e.eau > 0 && !pendu ? 'crochet' : 'eau';
}

/** Fait passer le temps, toujours par petits pas égaux : le même montage donne toujours la même fin. */
export function avancer(e: Essai, pasAFaire: number): void {
  for (let i = 0; i < pasAFaire && !e.fin; i++) pas(e);
}

/** Une étoile pour la réussite, une pour peu d'objets, une pour l'étoile attrapée en route. */
export const etoilesDe = (e: Essai): [boolean, boolean, boolean] => {
  const gagne = e.fin === 'pop';
  return [gagne, gagne && e.pieces.length <= PEU_D_OBJETS, gagne && e.etoile];
};
