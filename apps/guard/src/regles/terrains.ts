import { blesser, dansRang, enLair, semer, tirer } from './base';
import { Hasard, graine } from './hasard';
import { COLONNES, GEYSER, GLACE, NUIT, PIQUANTS, PORTAIL, RANGS, RIVIERE } from './reglages';
import type { Defenseur, Garde, Genre, Intrus, Monde, Niveau, Partie, Terrain } from './types';

/** Le terrain de chaque monde : la rivière, le noir, la glace, les geysers, les portails. */

const PIEGES: Readonly<Partial<Record<Monde, Terrain['quoi']>>> = {
  foret: 'riviere',
  minuit: 'nuit',
  neige: 'glace',
  volcan: 'geysers',
  espace: 'portails',
};
const cle = (rang: number, col: number): number => rang * COLONNES + col;

/** Il change de forme à chaque niveau. Les épreuves qui se jouent sans gardes n'en ont pas. */
export function terrainDe(
  numero: number,
  monde: Monde,
  genre: Genre,
  boss: boolean,
): Terrain | null {
  const quoi = PIEGES[monde];
  if (!quoi || (genre !== 'garde' && genre !== 'train')) return null;
  const h = new Hasard(graine(numero, 41));
  const rangs = h.melanger([0, 1, 2, 3, 4]);
  switch (quoi) {
    case 'riviere': {
      const ponts: readonly number[] = boss ? RIVIERE.pontsBoss : h.choisir(RIVIERE.ponts);
      const eau = rangs.filter((r) => !ponts.includes(r));
      return {
        quoi,
        rangs: ponts,
        cases: eau.slice(0, RIVIERE.nenuphars).map((r) => cle(r, RIVIERE.col)),
      };
    }
    case 'nuit':
      return {
        quoi,
        rangs: [],
        cases: NUIT.rangs.map((r) => cle(r, h.choisir(NUIT.cols))),
      };
    case 'glace': {
      const glaces: readonly number[] = h.choisir(GLACE.rangs);
      return { quoi, rangs: glaces, cases: glaces.map((r) => cle(r, GLACE.col)) };
    }
    case 'geysers':
      return {
        quoi,
        rangs: [],
        cases: rangs.slice(0, GEYSER.nombre).map((r) => cle(r, h.choisir(GEYSER.cols))),
      };
    case 'portails':
      return { quoi, rangs: rangs.slice(0, 2), cases: [] };
  }
}

export function preparerTerrain(p: Partie): void {
  const { terrain } = p.niveau;
  if (!terrain) return;
  if (terrain.quoi === 'portails') {
    p.portails = [terrain.rangs[0]!, terrain.rangs[1]!];
    p.bouge = PORTAIL.bouge;
  }
  if (terrain.quoi === 'riviere' || terrain.quoi === 'portails') return;
  p.objets = terrain.cases.map((c, i) => ({
    rang: Math.floor(c / COLONNES),
    col: c % COLONNES,
    // Les geysers fument chacun leur tour.
    attente: terrain.quoi === 'geysers' ? GEYSER.debut + i * GEYSER.decalage : 0,
    actif: 0,
  }));
}

/** Un rocher ne tombe ni sur un objet du terrain, ni dans l'eau, ni devant un portail. */
export function reserve(terrain: Terrain | null, i: number): boolean {
  if (!terrain) return false;
  const col = i % COLONNES;
  return (
    terrain.cases.includes(i) ||
    (terrain.quoi === 'riviere' && col === RIVIERE.col) ||
    (terrain.quoi === 'portails' && col === PORTAIL.col)
  );
}

/** Peut-on poser un garde sur cette case ? */
export function sol(n: Niveau, rang: number, col: number, qui?: Defenseur): boolean {
  const { terrain } = n;
  if (!terrain) return true;
  const la = terrain.cases.includes(cle(rang, col));
  if (terrain.quoi === 'riviere') return col !== RIVIERE.col || la || terrain.rangs.includes(rang);
  if (terrain.quoi === 'portails') return col !== PORTAIL.col;
  // Un cactus n'a pas peur d'un geyser.
  return !la || (terrain.quoi === 'geysers' && qui === 'piquou');
}

// --- Les portails ---------------------------------------------------------------------------------

const SEUIL = PORTAIL.col + 0.5;
const autre = (p: Partie, rang: number): number =>
  p.portails?.[0] === rang ? p.portails[1] : p.portails?.[1] === rang ? p.portails[0] : rang;
/** Le rang où l'on se retrouve en partant de `de` jusqu'à `x` : un portail en fait changer. */
export const rangVers = (p: Partie, rang: number, de: number, x: number): number =>
  p.portails && de > SEUIL !== x > SEUIL ? autre(p, rang) : rang;
/** Ce qui vient de bouger passe le portail, dans un sens ou dans l'autre. */
export function traverser(p: Partie, qui: { rang: number; x: number }, avant: number): boolean {
  const la = rangVers(p, qui.rang, avant, qui.x);
  if (la === qui.rang) return false;
  qui.rang = la;
  p.evenements.push({ quoi: 'portail', x: SEUIL, rang: la });
  return true;
}
function bougerPortails(p: Partie, dt: number): void {
  if (!p.portails) return;
  p.bouge -= dt;
  if (p.bouge > 0) return;
  p.bouge = PORTAIL.bouge;
  const [a] = p.portails;
  const b = (a + 1 + Math.floor(tirer(p) * (RANGS - 1))) % RANGS;
  const c = [0, 1, 2, 3, 4].filter((r) => r !== b && !p.portails!.includes(r));
  p.portails = [b, c[Math.floor(tirer(p) * c.length)]!];
  p.evenements.push({ quoi: 'bouge' });
}

// --- La rivière -----------------------------------------------------------------------------------

const RIVE = RIVIERE.col + 1;
/** Le rondin le plus proche. À égale distance, chacun a sa préférence. */
export function rondinDe(p: Partie, e: Intrus): number {
  const ponts = p.niveau.terrain!.rangs;
  const loin = (r: number) => Math.abs(r - e.rang) + ((r + e.id) % 2) * 0.1;
  return [...ponts].sort((a, b) => loin(a) - loin(b))[0]!;
}
/** Il n'a pas encore passé l'eau. Le Méga-Aspi, lui, la traverse n'importe où. */
const avantLeau = (p: Partie, e: Intrus): boolean =>
  p.niveau.terrain?.quoi === 'riviere' && e.qui !== 'boss' && e.x > RIVIERE.col;
/** Les rangs où un petit du Méga-Aspi peut sortir : déjà de l'autre côté, il a pris un rondin. */
export const rangsDe = (p: Partie, x: number): readonly number[] =>
  x > RIVIERE.col ? [0, 1, 2, 3, 4] : rangsUtiles(p.niveau);
/** Un bond ne suffit pas à passer l'eau : sans rondin, on retombe dedans. */
export function retenir(p: Partie, e: Intrus, avant: number): void {
  if (!avantLeau(p, { ...e, x: avant }) || e.x > RIVIERE.col) return;
  if (!p.niveau.terrain!.rangs.includes(e.rang)) e.x = avant;
}
/** Au bord de l'eau, ou tombé dedans, il longe la rive jusqu'au rondin. `true` : il est occupé à ça. */
export function longer(p: Partie, e: Intrus, dt: number): boolean {
  if (e.y !== 0) {
    e.y = Math.sign(e.y) * Math.max(0, Math.abs(e.y) - RIVIERE.vitesse * dt);
    if (e.y !== 0) return true;
  }
  if (!avantLeau(p, e) || e.x > RIVE + RIVIERE.bord) return false;
  const pas = Math.sign(rondinDe(p, e) - e.rang);
  if (!pas) return false;
  e.rang += pas;
  e.y = -pas;
  return true;
}

/** Le rang par où cet ennemi arrivera à la grange : c'est celui-là qu'il faut garder. */
export function rangFutur(p: Partie, e: Intrus): number {
  if (e.qui === 'boss') return e.rang;
  if (avantLeau(p, e)) return rondinDe(p, e);
  return rangVers(p, e.rang, e.x, 0);
}
/** Les rangs par où l'on peut arriver. */
export const rangsUtiles = (n: Niveau): readonly number[] =>
  n.terrain?.quoi === 'riviere' ? n.terrain.rangs : [0, 1, 2, 3, 4];

// --- Le noir, la glace ----------------------------------------------------------------------------

/** Un garde ne vise que ce qu'on voit. Le Méga-Aspi a ses phares. */
export const visible = (p: Partie, e: Pick<Intrus, 'qui' | 'x' | 'rang'>): boolean =>
  p.niveau.terrain?.quoi !== 'nuit' ||
  e.qui === 'boss' ||
  e.x < NUIT.debut ||
  p.objets.some((o) => o.actif > 0 && eclaire(o, e)) ||
  // Les jumeaux éclairent leur rang, devant et derrière.
  p.gardes.some((g) => g.qui === 'jumeaux' && g.rang === e.rang);
const eclaire = (o: { rang: number; col: number }, e: { x: number; rang: number }): boolean =>
  Math.hypot(o.col + 0.5 - e.x, o.rang - e.rang) <= NUIT.rayon;
export const surGlace = (n: Niveau, e: Pick<Intrus, 'qui' | 'rang'>): boolean =>
  n.terrain?.quoi === 'glace' && e.qui !== 'boss' && n.terrain.rangs.includes(e.rang);

// --- Ce qu'on touche ------------------------------------------------------------------------------

/** Un champignon éteint, une boule de neige entière, un geyser qui fume : il attend le doigt. */
export const pret = (p: Partie, o: Partie['objets'][number]): boolean =>
  p.niveau.terrain?.quoi === 'geysers' ? o.actif > 0 : o.attente <= 0 && o.actif <= 0;

export function toucherObjet(p: Partie, i: number): boolean {
  const o = p.objets[i];
  if (!o || p.fin || !pret(p, o)) return false;
  switch (p.niveau.terrain!.quoi) {
    case 'nuit':
      o.actif = NUIT.allume;
      for (const e of p.intrus)
        if (e.qui !== 'boss' && eclaire(o, e)) e.ebloui = Math.max(e.ebloui, NUIT.ebloui);
      p.evenements.push({ quoi: 'allume', rang: o.rang, col: o.col });
      return true;
    case 'glace': {
      o.attente = GLACE.recharge;
      const id = p.id++;
      p.boules.push({ id, qui: 'neige', x: o.col + 0.5, y: o.rang + 0.5, vy: 0, touches: [] });
      p.evenements.push({ quoi: 'lance', boule: id });
      return true;
    }
    case 'geysers':
      jaillir(p, o);
      return true;
    default:
      return false;
  }
}
/** Ceux qui sont dessus s'envolent et retombent plus loin ; un popcorn retombe aussi. */
function jaillir(p: Partie, o: Partie['objets'][number]): void {
  o.actif = 0;
  o.attente = GEYSER.recharge;
  const x = o.col + 0.5;
  p.evenements.push({ quoi: 'geyser', rang: o.rang, col: o.col });
  for (const e of [...p.intrus]) {
    if (e.pv <= 0 || !dansRang(e, o.rang) || Math.abs(e.x - x) > GEYSER.rayon) continue;
    if (e.qui !== 'boss') e.vole = GEYSER.vol;
    blesser(p, e, GEYSER.degats);
  }
  const bouchon = p.gardes.find((g) => g.rang === o.rang && g.col === o.col && g.qui === 'piquou');
  if (bouchon) {
    p.evenements.push({ quoi: 'agit', garde: bouchon.id });
    for (const e of [...p.intrus])
      if (dansRang(e, o.rang) && !enLair(e) && Math.abs(e.x - x) <= PIQUANTS.portee)
        blesser(p, e, PIQUANTS.degats);
  }
  if (p.niveau.genre === 'garde') semer(p, x + GEYSER.popcorn.x, o.rang + GEYSER.popcorn.y, null);
}

export function passerTerrain(p: Partie, dt: number): void {
  bougerPortails(p, dt);
  const quoi = p.niveau.terrain?.quoi;
  for (const o of p.objets) {
    if (o.actif > 0) {
      o.actif = Math.max(0, o.actif - dt);
      if (o.actif > 0) continue;
      if (quoi === 'geysers') jaillir(p, o);
      else o.attente = NUIT.recharge;
    } else if (o.attente > 0) {
      o.attente = Math.max(0, o.attente - dt);
      if (o.attente <= 0 && quoi === 'geysers') o.actif = GEYSER.fume;
    }
  }
}

/** Vaut-il la peine de le toucher maintenant ? Pour le robot. */
export function utile(p: Partie, o: Partie['objets'][number]): boolean {
  if (!pret(p, o)) return false;
  switch (p.niveau.terrain!.quoi) {
    case 'nuit':
      return p.intrus.some((e) => !visible(p, e) && eclaire(o, e));
    case 'glace':
      return p.intrus.some((e) => e.rang === o.rang && e.x > o.col + 0.5 && e.x < COLONNES - 1.5);
    default:
      return p.intrus.some(
        (e) => dansRang(e, o.rang) && Math.abs(e.x - o.col - 0.5) < GEYSER.rayon * 0.7,
      );
  }
}
/** Un garde voit-il cet ennemi dans son rang, même à travers un portail ? */
export const enLigne = (p: Partie, g: Garde, e: Intrus): boolean =>
  dansRang(e, rangVers(p, g.rang, g.col + 0.5, e.x)) && visible(p, e);
