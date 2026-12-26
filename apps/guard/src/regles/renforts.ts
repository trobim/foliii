import { blesser, dansRang, enLair, milieu, semer } from './base';
import {
  ARROSAGE,
  BULLE,
  COLONNES,
  DOS,
  ENTRAIN,
  GARDES,
  GEL,
  GEYSER,
  PASTEQUE,
  RENFORTS,
  RENFORTS_DES,
  RIVIERE,
  TARTE,
} from './reglages';
import { enLigne, surGlace } from './terrains';
import type { Defenseur, Garde, Genre, Intrus, Monde, Niveau, Partie, Renfort } from './types';

/** Les gardes propres à chaque monde : ce qu'ils font, et où on les trouve. */

/** Ceux qui vivent dans ce monde, une fois qu'on les a rencontrés. */
export const renfortsDe = (numero: number, monde: Monde, genre: Genre): readonly Renfort[] =>
  genre === 'quilles' || genre === 'cache'
    ? []
    : RENFORTS[monde].filter((q) => RENFORTS_DES[q] <= numero);

/** De quel côté ce garde regarde : ceux de gauche surveillent la gauche de la pastèque. */
export const regard = (n: Niveau, col: number): 1 | -1 =>
  n.genre === 'pasteque' && col < PASTEQUE.col ? -1 : 1;

/** Ceux que personne ne remarque : on leur passe dessus sans les pousser. */
export const discret = (q: Defenseur): boolean => q === 'ninja' || q === 'mineur';

/** Les ennemis devant ce défenseur, du plus proche au plus loin. Un renard en l'air passe. */
export function devant(p: Partie, g: Garde, portee: number): Intrus[] {
  const x = milieu(g);
  const s = regard(p.niveau, g.col);
  return p.intrus
    .filter(
      (e) =>
        e.pv > 0 &&
        !enLair(e) &&
        enLigne(p, g, e) &&
        e.sens === -s &&
        (e.x - x) * s >= -0.4 &&
        (e.x - x) * s <= portee &&
        e.x < COLONNES + 0.2 &&
        e.x > -0.2,
    )
    .sort((a, b) => (a.x - b.x) * s);
}
/** Ceux qui l'ont déjà passé, même dans le noir. */
function derriere(p: Partie, g: Garde, portee: number): Intrus[] {
  const loin = (e: Intrus) => (e.x - milieu(g)) * e.sens;
  return p.intrus
    .filter((e) => e.pv > 0 && !enLair(e) && dansRang(e, g.rang))
    .filter((e) => loin(e) >= DOS && loin(e) <= portee && e.x > -0.2)
    .sort((a, b) => loin(a) - loin(b));
}
export const voisins = (p: Partie, g: Garde): Garde[] =>
  p.gardes.filter(
    (v) => v !== g && Math.abs(v.rang - g.rang) <= 1 && Math.abs(v.col - g.col) <= 1 && v.pv > 0,
  );

/** À côté d'un tambour, tout le monde va plus vite. */
export const entrain = (p: Partie, g: Garde): number =>
  g.qui !== 'tambour' && voisins(p, g).some((v) => v.qui === 'tambour') ? ENTRAIN : 1;

const lancer = (e: Intrus): void => {
  if (e.qui !== 'boss') e.vole = GEYSER.vol;
};
const surRondin = (p: Partie, e: Intrus): boolean =>
  p.niveau.terrain?.quoi === 'riviere' &&
  e.qui !== 'boss' &&
  e.pv > 0 &&
  !enLair(e) &&
  e.x > RIVIERE.col &&
  e.x < RIVIERE.col + 1;

/** `true` : il a agi, il doit reprendre son souffle. */
const ACTIONS: Readonly<Record<Renfort, (p: Partie, g: Garde) => boolean>> = {
  patissier(p, g) {
    if (!devant(p, g, GARDES.patissier.portee).length) return false;
    const sens = regard(p.niveau, g.col);
    p.pepins.push({ id: p.id++, qui: 'tarte', rang: g.rang, sens, x: milieu(g) + 0.3 * sens });
    p.evenements.push({ quoi: 'crache', garde: g.id });
    return true;
  },
  infirmiere(p, g) {
    const la = voisins(p, g);
    const mal = la.filter((v) => v.pv < GARDES[v.qui].pv);
    // L'eau fait aussi du bien au maïs.
    const mais = la.filter((v) => v.qui === 'mais' && v.attente > ARROSAGE.reste);
    if (!mal.length && !mais.length) return false;
    for (const v of mal) {
      v.pv = Math.min(GARDES[v.qui].pv, v.pv + GARDES.infirmiere.degats);
      p.evenements.push({ quoi: 'soin', garde: v.id });
    }
    for (const v of mais) v.attente -= ARROSAGE.gain;
    p.evenements.push({ quoi: 'agit', garde: g.id });
    return true;
  },
  tambour(p, g) {
    const la = p.intrus.filter((e) => surRondin(p, e));
    if (!la.length) return false;
    p.evenements.push({ quoi: 'tambour', garde: g.id });
    // Les rondins roulent : plouf, il faut tout recommencer depuis la rive.
    for (const e of la) {
      lancer(e);
      blesser(p, e, GARDES.tambour.degats);
    }
    return true;
  },
  ninja(p, g) {
    const [e] = derriere(p, g, GARDES.ninja.portee);
    if (!e) return false;
    p.evenements.push({ quoi: 'ninja', garde: g.id, rang: g.rang, x: e.x });
    lancer(e);
    blesser(p, e, GARDES.ninja.degats);
    return true;
  },
  jumeaux(p, g) {
    const s = regard(p.niveau, g.col);
    const tir = (sens: 1 | -1, dos: boolean) =>
      p.pepins.push({
        id: p.id++,
        qui: dos ? 'dos' : 'pepin',
        rang: g.rang,
        sens,
        x: milieu(g) + 0.3 * sens,
      });
    const face = devant(p, g, GARDES.jumeaux.portee).length > 0;
    const dos = derriere(p, g, GARDES.jumeaux.portee).length > 0;
    if (face) tir(s, false);
    if (dos) tir(-s as 1 | -1, true);
    if (face || dos) p.evenements.push({ quoi: 'crache', garde: g.id });
    return face || dos;
  },
  poupi(p, g) {
    const e = devant(p, g, GARDES.poupi.portee).find((v) => v.gele <= 0);
    if (!e) return false;
    e.gele = e.qui === 'boss' ? GEL.boss : GEL.duree;
    // Sur la glace, le glaçon repart en arrière.
    e.glisse = surGlace(p.niveau, e) ? GEL.glisse : 0;
    p.evenements.push({ quoi: 'gel', garde: g.id });
    blesser(p, e, GARDES.poupi.degats);
    return true;
  },
  mineur(p, g) {
    const la = p.intrus.filter(
      (e) =>
        e.pv > 0 &&
        !enLair(e) &&
        dansRang(e, g.rang) &&
        Math.abs(e.x - milieu(g)) <= GARDES.mineur.portee,
    );
    if (!la.length) return false;
    p.evenements.push({ quoi: 'jaillit', garde: g.id });
    for (const e of la) {
      lancer(e);
      blesser(p, e, GARDES.mineur.degats);
    }
    // Il creuse près de la lave : le maïs du sous-sol éclate, comme sur un geyser.
    if (p.niveau.monde === 'volcan' && p.niveau.genre !== 'train')
      semer(p, milieu(g) + GEYSER.popcorn.x, g.rang + GEYSER.popcorn.y, null);
    return true;
  },
  piquou(p, g) {
    const la = p.intrus.filter(
      (e) =>
        e.pv > 0 &&
        e.pousse &&
        dansRang(e, g.rang) &&
        Math.abs(e.x - milieu(g)) <= GARDES.piquou.portee,
    );
    if (!la.length) return false;
    p.evenements.push({ quoi: 'agit', garde: g.id });
    for (const e of la) blesser(p, e, GARDES.piquou.degats);
    return true;
  },
  astronaute(p, g) {
    const e = devant(p, g, GARDES.astronaute.portee).find(
      (v) => v.qui !== 'boss' && (v.sens < 0 ? COLONNES - v.x : v.x) >= BULLE.avance,
    );
    if (!e) return false;
    e.bulle = 1;
    e.gele = e.tenu = 0;
    p.evenements.push({ quoi: 'bulle', garde: g.id, intrus: e.id });
    return true;
  },
};
export const estRenfort = (q: Defenseur): q is Renfort => q in ACTIONS;
export function agirRenfort(p: Partie, g: Garde): void {
  if (estRenfort(g.qui) && ACTIONS[g.qui](p, g)) g.attente = GARDES[g.qui].cadence;
}

/** Une tarte éclabousse tous ceux qui sont serrés autour. */
export function eclabousser(p: Partie, x: number, rang: number): void {
  p.evenements.push({ quoi: 'tarte', x, rang });
  for (const e of [...p.intrus])
    if (
      !enLair(e) &&
      Math.abs(e.x - x) <= TARTE &&
      [rang - 1, rang, rang + 1].some((r) => dansRang(e, r))
    )
      blesser(p, e, GARDES.patissier.degats);
}

/** Dans sa bulle, ou dans son glaçon : il ne marche pas. `true` : c'est réglé pour ce pas. */
export function empecher(p: Partie, e: Intrus, dt: number): boolean {
  if (e.bulle > 0) {
    e.x -= e.sens * BULLE.vitesse * dt;
    // Elle éclate au bord de la haie : il repart de zéro.
    if (e.sens < 0 ? e.x < COLONNES - 0.1 : e.x > 0.1) return true;
    e.bulle = 0;
    p.evenements.push({ quoi: 'plop', intrus: e.id });
    return true;
  }
  if (e.gele <= 0) return false;
  e.gele -= dt;
  if (e.glisse > 0) {
    e.glisse -= dt;
    e.x = Math.min(COLONNES + 0.3, e.x + GEL.vitesse * dt);
    for (const o of [...p.intrus]) {
      if (o === e || o.pv <= 0 || o.gele > 0 || enLair(o) || !dansRang(o, e.rang)) continue;
      if (Math.abs(o.x - e.x) >= GEL.rayon) continue;
      // Le Méga-Aspi ne décolle pas : le glaçon s'arrête contre lui.
      if (o.qui === 'boss') e.glisse = 0;
      lancer(o);
      blesser(p, o, GEL.choc);
    }
  }
  if (e.gele <= 0) p.evenements.push({ quoi: 'fond', intrus: e.id });
  return true;
}
