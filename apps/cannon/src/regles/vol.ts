import {
  COLONNE_CHAUDE,
  BLOC,
  EAU,
  FORAGE,
  GRAVITE,
  LARGEUR,
  MARGE,
  MONDES,
  BORD,
  BOUCLIER,
  EFFET_DES,
  MORTIER_FREIN,
  OBUS,
  PAS,
  REBONDS,
  SOL,
  VENTILATEUR,
  VITESSE,
  FALAISE,
  ROUES,
} from './reglages';
import { cosinus, longueur, sinus } from './exact';
import { audessus, enFalaise, milieuDe, murDe, surRoues } from './socle';
import { dansLaPorte } from './portes';
import type { Bloc, Camp, Obus, Partie, PlanBase, Porte, Sorte, Visee } from './types';

export type Choc =
  | { quoi: 'bloc'; bloc: Bloc }
  | { quoi: 'bouclier'; camp: Camp }
  | { quoi: 'porte'; porte: Porte }
  | { quoi: 'roche' | 'eau' | 'dehors' | 'ouvre' | 'rebond' | 'champignon' | 'perce' }
  | null;
/** Ce qu'un obus en vol a besoin de connaître : une partie, ou la même vue par un tireur. */
export type Air = Pick<
  Partie,
  | 'niveau'
  | 'relief'
  | 'blocs'
  | 'champignons'
  | 'portes'
  | 'vent'
  | 'atouts'
  | 'boucliers'
  | 'roule'
>;

export const BOUCHE = 17;
/** L'axe du canon, au-dessus de son pied. */
export const AXE = 9;
export const sens = (camp: Camp): 1 | -1 => (camp === 0 ? 1 : -1);
/** Le bord de la base, côté montagne, compté depuis le bord du champ. */
export const largeurBase = (p: PlanBase): number => BORD + p.colonnes * BLOC;
/** Le même bord, où que le chariot ait roulé. */
export const bordDe = (a: Pick<Partie, 'niveau' | 'roule'>, camp: Camp): number =>
  largeurBase(a.niveau.bases[camp]) + a.roule[camp];
export interface Dome {
  x: number;
  y: number;
  /** Du milieu au bord, le long de la base, puis au-dessus d'elle. */
  rx: number;
  ry: number;
  couche: boolean;
}
/** Le dôme du bouclier d'une base, posé sur le sol ou sur la falaise. */
export function dome(a: Pick<Partie, 'niveau' | 'roule'>, camp: Camp): Dome {
  const n = a.niveau;
  const p = n.bases[camp];
  const cave = enFalaise(n) ? Math.min(2, p.cave ?? 0) * BLOC : 0;
  const rx = (p.colonnes * BLOC) / 2 + BOUCLIER.cote;
  const ry = p.hauteur * BLOC + BOUCLIER.haut + cave + (surRoues(n) ? ROUES.haut : 0);
  if (enFalaise(n))
    return { x: murDe(n, camp), y: FALAISE.bas - (p.colonnes * BLOC) / 2, rx, ry, couche: true };
  const x = BORD + (p.colonnes * BLOC) / 2 + a.roule[camp];
  return { x: camp === 0 ? x : LARGEUR - x, y: SOL, rx, ry, couche: false };
}
export const sousLeDome = (d: Dome, camp: Camp, x: number, y: number): boolean =>
  d.couche
    ? (camp === 0 ? x < d.x : x > d.x) && longueur((y - d.y) / d.rx, (x - d.x) / d.ry) < 1
    : y < d.y && longueur((x - d.x) / d.rx, (y - d.y) / d.ry) < 1;
/** L'obus tape dans le chariot : il est solide. */
const dansLeChariot = (a: Air, camp: Camp, x: number, y: number): boolean => {
  const loin = (camp === 0 ? x : LARGEUR - x) - a.roule[camp];
  return (
    y > SOL - ROUES.haut && y <= SOL && loin > BORD && loin < largeurBase(a.niveau.bases[camp])
  );
};
export const vitesseMax = (a: Air): number =>
  VITESSE * Math.sqrt((1 + MONDES[a.niveau.monde].gravite) / 2);

export function creerObus(a: Air, camp: Camp, pied: { x: number; y: number }, v: Visee): Obus {
  const c = cosinus(v.angle) * sens(camp);
  const s = -sinus(v.angle);
  const axe = audessus(a.niveau, camp, pied, AXE);
  const elan = vitesseMax(a) * v.force * OBUS[v.sorte].elan;
  return {
    sorte: v.sorte,
    camp,
    x: axe.x + c * BOUCHE,
    y: axe.y + s * BOUCHE,
    vx: c * elan,
    vy: s * elan,
    age: 0,
    rebonds: v.sorte === 'rebond' ? REBONDS : MONDES[a.niveau.monde].glisse,
    fore: v.sorte === 'foreuse' ? FORAGE * (aSonEffet(a, camp, 'foreuse') ? 2 : 1) : 0,
    guide: v.sorte === 'guide',
    encore: v.sorte === 'guide' && aSonEffet(a, camp, 'guide'),
    sorti: false,
    glace: false,
    feu: false,
    multiple: 0,
    rang: 0,
    attend: 0,
  };
}

/** La pente du relief sous l'obus, pour rebondir du bon côté. */
function normale(a: Air, x: number, y: number): [number, number] {
  let nx = 0;
  let ny = 0;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++)
      if (a.relief.lire(x + dx, y + dy)) {
        nx -= dx;
        ny -= dy;
      }
  const l = longueur(nx, ny) || 1;
  return [nx / l, ny / l];
}

/** L'obus de ce camp a gagné son effet. */
export const aSonEffet = (a: Air, camp: Camp, s: Sorte): boolean =>
  (a.atouts[camp].obus[s] ?? 0) >= EFFET_DES;

/** Contre l'ordinateur, les portes se ferment aux renards ; en duel, elles servent aux deux. */
export const porteOuverte = (a: Pick<Partie, 'niveau'>, camp: Camp, porte: Porte): boolean =>
  !porte.servie[camp] && (camp === 0 || a.niveau.duel === true);

/** Fait voler l'obus un instant. Ne change que lui : les tireurs s'en servent pour essayer. */
export function voler(a: Air, o: Obus, dt = PAS): Choc {
  const r = OBUS[o.sorte];
  const m = MONDES[a.niveau.monde];
  const montait = o.vy < 0;
  const enFace: Camp = o.camp === 0 ? 1 : 0;
  const plein = FORAGE * (aSonEffet(a, o.camp, 'foreuse') ? 2 : 1);
  const dedans = o.fore > 0 && o.fore < plein && a.relief.lire(o.x, o.y) > 0;
  // Dans la roche, la foreuse file droit.
  if (!dedans) {
    if (o.sorte !== 'fusee' || !aSonEffet(a, o.camp, 'fusee')) o.vx += a.vent * r.vent * dt;
    o.vy += GRAVITE * m.gravite * r.poids * dt;
    if (a.niveau.monde === 'volcan') {
      const cx = milieuDe(a.niveau);
      if (Math.abs(o.x - cx) < COLONNE_CHAUDE.demi) o.vy -= COLONNE_CHAUDE.pousse * dt;
    }
  }
  const { ventilateur } = a.atouts[enFace];
  if (ventilateur > 0 && !enFalaise(a.niveau) && o.y < SOL && o.sorte !== 'carotte') {
    const loin = (enFace === 0 ? o.x : LARGEUR - o.x) - bordDe(a, enFace);
    if (loin > 0 && loin < VENTILATEUR.large)
      o.vx += sens(enFace) * ventilateur * VENTILATEUR.force * dt;
  }
  o.age += dt;
  if (montait && o.vy >= 0 && o.sorte === 'mortier') o.vx *= MORTIER_FREIN;
  if (o.sorte === 'grappe' && o.age > 0.35 && o.vy >= 0) return { quoi: 'ouvre' };

  const l = longueur(o.vx, o.vy) * dt * (dedans ? 0.55 : 1);
  const n = Math.max(1, Math.ceil(l / 2));
  const dx = ((o.vx * dt) / n) * (dedans ? 0.55 : 1);
  const dy = ((o.vy * dt) / n) * (dedans ? 0.55 : 1);
  // Passé le bord de sa base, l'obus peut la toucher.
  const bord = enFalaise(a.niveau) ? LARGEUR / 2 : Math.max(124, bordDe(a, o.camp) + 6);
  const d = a.boucliers[enFace] > 0 ? dome(a, enFace) : null;
  for (let i = 0; i < n; i++) {
    o.x += dx;
    o.y += dy;
    if (!o.sorti && (o.camp === 0 ? o.x > bord : o.x < LARGEUR - bord)) o.sorti = true;
    if (d && sousLeDome(d, enFace, o.x, o.y)) return { quoi: 'bouclier', camp: enFace };
    // La pluie tombe à côté des portes : elle compte toujours le même nombre de carottes.
    if (!o.multiple && o.sorte !== 'carotte' && o.vx * sens(o.camp) > 0)
      for (const porte of a.portes)
        if (porteOuverte(a, o.camp, porte) && dansLaPorte(porte, o.x, o.y)) {
          o.multiple = porte.multiple;
          return { quoi: 'porte', porte };
        }
    for (const b of a.blocs)
      if (
        (o.sorti || b.camp !== o.camp) &&
        o.x > b.x - r.rayon * 0.6 &&
        o.x < b.x + BLOC + r.rayon * 0.6 &&
        o.y > b.y - r.rayon * 0.6 &&
        o.y < b.y + BLOC + r.rayon * 0.6
      )
        return { quoi: 'bloc', bloc: b };
    if (surRoues(a.niveau) && dansLeChariot(a, enFace, o.x, o.y)) return { quoi: 'roche' };
    if (o.vy > 0 && o.sorte !== 'carotte')
      for (const c of a.champignons)
        if (Math.abs(o.x - c.x) < c.r && Math.abs(o.y - c.y) < 4) {
          o.vy = -Math.max(120, Math.abs(o.vy) * 0.95);
          o.y = c.y - 5;
          return { quoi: 'champignon' };
        }
    if (a.niveau.monde === 'mer' && o.y > EAU) return { quoi: 'eau' };
    if (o.x < -MARGE - 20 || o.x > LARGEUR + MARGE + 20) return { quoi: 'dehors' };
    // Au-dessus de l'écran, rien ne gêne, sauf le plafond d'une grotte.
    if (o.y < 0 && !m.plafond) continue;
    // La pluie traverse le plafond d'une grotte.
    if (o.sorte === 'carotte' && o.y < 74) continue;
    const dur = a.relief.lire(o.x, o.y);
    if (!dur) continue;
    if (o.fore > 0 && dur === 1) {
      o.fore -= longueur(dx, dy);
      if (o.fore <= 0) return { quoi: 'roche' };
      if (i === n - 1) return { quoi: 'perce' };
      continue;
    }
    if (o.rebonds > 0 && o.sorte !== 'foreuse' && o.sorte !== 'pois') {
      const [nx, ny] = normale(a, o.x, o.y);
      const v = o.vx * nx + o.vy * ny;
      if (v < 0) {
        o.rebonds--;
        o.vx = (o.vx - 2 * v * nx) * 0.86;
        o.vy = (o.vy - 2 * v * ny) * 0.78;
        o.x += nx * 3 - dx;
        o.y += ny * 3 - dy;
        // Trop mou pour repartir : il éclate.
        if (longueur(o.vx, o.vy) > 45) return { quoi: 'rebond' };
      }
    }
    return { quoi: 'roche' };
  }
  return o.age > 14 ? { quoi: 'dehors' } : null;
}

/** Le début de la courbe, montré quand on vise. */
export function debutDeCourbe(
  a: Air,
  camp: Camp,
  pied: { x: number; y: number },
  v: Visee,
  points: number,
): { x: number; y: number }[] {
  const o = creerObus({ ...a, vent: 0 }, camp, pied, v);
  const trace = [];
  for (let i = 0; i < points; i++) {
    let loin = 0;
    while (loin < 9) {
      const { x, y } = o;
      const c = voler(a, o);
      if (c && c.quoi !== 'porte') return trace;
      loin += longueur(o.x - x, o.y - y) || 9;
    }
    trace.push({ x: o.x, y: o.y });
  }
  return trace;
}
