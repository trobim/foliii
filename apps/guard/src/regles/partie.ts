import {
  arriver,
  blesser,
  CAROTTES,
  dansRang,
  enLair,
  milieu,
  perdreBotte,
  semer,
  tirer,
} from './base';
import { croquer, fournir, fournirAvecLeTemps, jouerCache, roulerBoules, sortir } from './epreuves';
import { graine } from './hasard';
import { passerImprevus, souffler } from './imprevus';
import {
  ATTAQUE,
  ASPIRE,
  BOND,
  BOSS,
  BOTTE,
  CACHE,
  COLONNES,
  COUP_DE_POUCE,
  DEPART,
  ENNEMIS,
  GARDES,
  GEYSER,
  GLACE,
  GRAIN,
  GRILLE,
  LIANES,
  PASTEQUE,
  PEPIN,
  QUILLES,
  RANGS,
  TRAIN,
  VOL,
} from './reglages';
import {
  agirRenfort,
  devant,
  discret,
  eclabousser,
  empecher,
  entrain,
  estRenfort,
  regard,
} from './renforts';
import {
  enLigne,
  longer,
  passerTerrain,
  preparerTerrain,
  rangsDe,
  retenir,
  sol,
  surGlace,
  traverser,
} from './terrains';
import type { Defenseur, Garde, Geste, Intrus, Niveau, Partie } from './types';

export { milieu, pvMax } from './base';
export { discret, estRenfort, regard, renfortsDe, voisins } from './renforts';
export { pret, rangVers, surGlace, toucherObjet, visible } from './terrains';

export function commencer(niveau: Niveau, enPlus = 0): Partie {
  // Là où le popcorn n'achète rien, l'aide après un échec prend une autre forme.
  const aide = Math.floor(enPlus / COUP_DE_POUCE.parEchec);
  const p: Partie = {
    niveau,
    t: 0,
    pas: 0,
    gestes: [],
    popcorn: DEPART.popcorn + enPlus + (niveau.genre === 'pasteque' ? PASTEQUE.depart : 0),
    recharge: {},
    gardes: [],
    intrus: [],
    pepins: [],
    grains: [],
    bottes: Array.from({ length: RANGS }, (_, rang) => ({ x: null, rang, partie: false })),
    boules: [],
    objets: [],
    portails: null,
    bouge: 0,
    wagons: [],
    prochainWagon: 0,
    attenteWagon: 0,
    aide,
    rates: 0,
    prochainImprevu: 0,
    vent: 0,
    cadeau: null,
    dore: null,
    prochaine: 0,
    prochaineVague: 0,
    prochainGrain: DEPART.premierGrain,
    ramasses: 0,
    battus: 0,
    fin: null,
    rangPerdu: -1,
    id: 1,
    hasard: graine(niveau.numero, 77),
    evenements: [],
  };
  preparerTerrain(p);
  if (niveau.genre === 'quilles') fournir(p, Math.min(QUILLES.file, QUILLES.depart + aide));
  if (niveau.genre === 'train') fournir(p, Math.min(TRAIN.file, TRAIN.depart + aide));
  if (niveau.genre === 'cache') p.rates = -aide * CACHE.rates;
  return p;
}
/** Les niveaux où le popcorn achète les gardes. */
export const aPopcorn = (n: Niveau): boolean => n.genre === 'garde' || n.genre === 'pasteque';

export function peutPoser(p: Partie, qui: Defenseur, rang: number, col: number): boolean {
  return (
    p.fin === null &&
    p.niveau.equipe.includes(qui) &&
    p.popcorn >= GARDES[qui].prix &&
    (p.recharge[qui] ?? 0) <= 0 &&
    libre(p, rang, col, qui)
  );
}
export const libre = (p: Partie, rang: number, col: number, qui?: Defenseur): boolean =>
  rang >= 0 &&
  rang < RANGS &&
  col >= 0 &&
  col < COLONNES &&
  !p.niveau.rochers.includes(rang * COLONNES + col) &&
  sol(p.niveau, rang, col, qui) &&
  !(
    p.niveau.genre === 'pasteque' &&
    col === PASTEQUE.col &&
    (PASTEQUE.rangs as readonly number[]).includes(rang)
  ) &&
  !p.gardes.some((g) => g.rang === rang && g.col === col);

/** Pendant un défi, chaque geste est noté avec son pas : la même partie se rejoue ailleurs. */
function noter(p: Partie, quoi: Geste[1], a: number, b = 0): void {
  if (p.niveau.defi && !p.fin) p.gestes.push([p.pas, quoi, a, b]);
}

export function poser(p: Partie, qui: Defenseur, rang: number, col: number): boolean {
  if (!peutPoser(p, qui, rang, col)) return false;
  p.popcorn -= GARDES[qui].prix;
  p.recharge[qui] = GARDES[qui].recharge;
  noter(p, 1, p.niveau.equipe.indexOf(qui), rang * COLONNES + col);
  installer(p, qui, rang, col);
  return true;
}
function installer(p: Partie, qui: Defenseur, rang: number, col: number): void {
  p.gardes.push({
    id: p.id++,
    qui,
    rang,
    col,
    pv: GARDES[qui].pv,
    attente: GARDES[qui].debut,
    vol: 0,
    cible: 0,
  });
}
/** Un colis du train : un cochon s'installe, une boule part sur ce rang. */
export function poserColis(p: Partie, wagon: number, rang: number, col: number): boolean {
  const w = p.wagons.find((x) => x.id === wagon);
  if (!w || p.fin || rang < 0 || rang >= RANGS) return false;
  if (w.qui === 'botte' || w.qui === 'touffe' || w.qui === 'petard') {
    const id = p.id++;
    p.boules.push({ id, qui: w.qui, x: -0.3, y: rang + 0.5, vy: 0, touches: [] });
    p.evenements.push({ quoi: 'lance', boule: id });
  } else if (libre(p, rang, col, w.qui)) installer(p, w.qui, rang, col);
  else return false;
  p.wagons = p.wagons.filter((x) => x !== w);
  return true;
}

/** Ramasse un popcorn. */
export function ramasser(p: Partie, id: number): boolean {
  const i = p.grains.findIndex((g) => g.id === id);
  if (i < 0) return false;
  p.grains.splice(i, 1);
  noter(p, 0, id);
  p.popcorn++;
  p.ramasses++;
  return true;
}

/** Fait rentrer un défenseur : la moitié de son prix revient. */
export function rappeler(p: Partie, id: number): Garde | null {
  const g = p.gardes.find((x) => x.id === id);
  if (!g || p.fin) return null;
  noter(p, 2, id);
  p.popcorn += Math.floor(GARDES[g.qui].prix / 2);
  p.gardes = p.gardes.filter((x) => x !== g);
  return g;
}

function agir(p: Partie, g: Garde, dt: number): void {
  const f = GARDES[g.qui];
  if (g.vol > 0) {
    g.vol -= dt;
    if (g.vol > 0) return;
    g.vol = 0;
    const cible = p.intrus.find((e) => e.id === g.cible);
    if (cible) {
      p.evenements.push({ quoi: 'choc', garde: g.id, rang: cible.rang, x: cible.x });
      for (const e of [...p.intrus])
        if (
          e.sens !== regard(p.niveau, g.col) &&
          enLigne(p, g, e) &&
          Math.abs(e.x - cible.x) <= VOL.rayon
        )
          blesser(p, e, f.degats);
    }
    return;
  }
  g.attente = Math.max(0, g.attente - dt * entrain(p, g));
  if (g.attente > 0 || g.qui === 'geant') return;
  if (estRenfort(g.qui)) return agirRenfort(p, g);
  if (g.qui === 'mais') {
    semer(p, milieu(g) + tirer(p) * 0.7 - 0.35, g.rang + 0.75, g.id);
    g.attente = f.cadence;
    return;
  }
  const vus = devant(p, g, f.portee);
  if (g.qui === 'bebe' && vus.length > 0) {
    const sens = regard(p.niveau, g.col);
    p.pepins.push({ id: p.id++, qui: 'pepin', rang: g.rang, sens, x: milieu(g) + 0.3 * sens });
    p.evenements.push({ quoi: 'crache', garde: g.id });
  } else if (g.qui === 'mimou' && vus.length > 0) {
    p.evenements.push({ quoi: 'flamme', garde: g.id });
    for (const e of vus) blesser(p, e, f.degats * (CAROTTES.includes(e.qui) ? GRILLE : 1));
  } else if (g.qui === 'chocolat') {
    const e = vus.find((v) => v.tenu <= 0);
    if (!e) return;
    e.tenu = e.qui === 'boss' ? LIANES / 2 : LIANES;
    p.evenements.push({ quoi: 'lianes', garde: g.id, intrus: e.id });
    blesser(p, e, f.degats);
  } else if (g.qui === 'popcorn' && vus.length > 0) {
    g.vol = VOL.duree;
    g.cible = vus[0]!.id;
    p.evenements.push({ quoi: 'saute', garde: g.id, intrus: g.cible });
  } else return;
  g.attente = f.cadence;
}

function marcher(p: Partie, e: Intrus, dt: number): void {
  const avant = e.x;
  avancerIntrus(p, e, dt);
  retenir(p, e, avant);
  if (e.qui !== 'boss') traverser(p, e, avant);
}
function avancerIntrus(p: Partie, e: Intrus, dt: number): void {
  const f = ENNEMIS[e.qui];
  if (e.qui === 'boss') {
    e.attente -= dt;
    if (e.attente <= 0) {
      e.attente = BOSS.attente;
      const petit = BOSS.petits[Math.floor(tirer(p) * BOSS.petits.length)]!;
      const x = Math.max(1.5, e.x - 0.9);
      const rangs = rangsDe(p, x);
      arriver(p, { qui: petit, rang: rangs[Math.floor(tirer(p) * rangs.length)]! }, x);
    }
  }
  e.pousse = false;
  if (e.vole > 0) {
    e.vole -= dt;
    // Toujours vers là d'où il vient.
    const x = e.x - e.sens * (GEYSER.recul / GEYSER.vol) * dt;
    e.x = Math.max(-0.6, Math.min(COLONNES + 0.6, x));
    return;
  }
  if (empecher(p, e, dt)) return;
  if (e.bond > 0) {
    e.bond -= dt;
    e.x += e.sens * (BOND.distance / BOND.duree) * dt;
    return;
  }
  if (e.tenu > 0) {
    e.tenu -= dt;
    return;
  }
  if (e.ebloui > 0) {
    e.ebloui -= dt;
    return;
  }
  if (souffler(p, e, dt) || longer(p, e, dt)) return;
  const avant = e.qui === 'boss' ? 1.2 : 0.55;
  const mur = p.gardes.filter(
    (g) =>
      !discret(g.qui) &&
      dansRang(e, g.rang) &&
      (milieu(g) - e.x) * e.sens < avant + (g.qui === 'geant' ? 0.2 : 0) &&
      (milieu(g) - e.x) * e.sens > -0.35,
  );
  if (mur.length > 0) {
    if (e.saut) {
      e.saut = false;
      e.bond = BOND.duree;
      p.evenements.push({ quoi: 'bond', intrus: e.id });
      return;
    }
    e.pousse = true;
    for (const g of mur) g.pv -= f.pousse * dt;
    return;
  }
  e.x += e.sens * f.vitesse * (surGlace(p.niveau, e) ? GLACE.vitesse : 1) * dt;
}

function aspirer(p: Partie): void {
  for (const e of p.intrus) {
    const rayon = e.qui in ASPIRE ? ASPIRE[e.qui as keyof typeof ASPIRE] : 0;
    if (!rayon || e.x > COLONNES) continue;
    const i = p.grains.findIndex(
      (g) =>
        g.reste < GRAIN.dure - 2.5 &&
        // Sans `Math.hypot` : il arrondit autrement d'un navigateur à l'autre, et un défi se rejoue.
        (g.x - e.x) * (g.x - e.x) + (g.y - e.rang - 0.5) * (g.y - e.rang - 0.5) < rayon * rayon,
    );
    if (i < 0) continue;
    p.evenements.push({ quoi: 'aspire', id: p.grains[i]!.id, par: e.id });
    p.grains.splice(i, 1);
  }
}

function rouler(p: Partie, dt: number): void {
  p.bottes.forEach((b) => {
    if (b.x === null) return;
    const ici = { x: b.x + BOTTE.vitesse * dt, rang: b.rang };
    traverser(p, ici, b.x);
    Object.assign(b, ici);
    const { x, rang } = ici;
    for (const e of [...p.intrus]) {
      if (!dansRang(e, rang) || Math.abs(e.x - x) > 0.6 || e.pv <= 0) continue;
      if (e.qui === 'boss') {
        blesser(p, e, BOSS.botte);
        e.x = Math.min(COLONNES, e.x + BOSS.recul);
        b.x = COLONNES + 2;
      } else {
        e.casque = 0;
        blesser(p, e, e.pv);
      }
    }
    if (b.x > COLONNES + 1) b.x = null;
  });
}

/** Avance la partie de `dt` secondes. `evenements` ne contient que ceux de ce pas. */
export function avancer(p: Partie, dt: number): void {
  p.evenements = [];
  if (p.fin) return;
  p.t += dt;
  p.pas++;
  for (const q of p.niveau.equipe) p.recharge[q] = Math.max(0, (p.recharge[q] ?? 0) - dt);

  const { arrivees, vagues } = p.niveau;
  while (p.prochaine < arrivees.length && arrivees[p.prochaine]!.t <= p.t) {
    const a = arrivees[p.prochaine++]!;
    if (p.niveau.genre === 'cache') sortir(p, a);
    else arriver(p, a, a.gauche ? -0.6 : COLONNES + (a.qui === 'boss' ? 1.4 : 0.6));
  }
  while (p.prochaineVague < vagues.length && vagues[p.prochaineVague]! <= p.t) {
    p.prochaineVague++;
    p.evenements.push({ quoi: 'vague', derniere: p.prochaineVague === vagues.length });
  }

  passerImprevus(p, dt);
  passerTerrain(p, dt);
  if (p.niveau.genre === 'cache') {
    jouerCache(p, dt);
    finir(p);
    return;
  }
  fournirAvecLeTemps(p, dt);

  p.prochainGrain -= dt;
  if (aPopcorn(p.niveau) && p.prochainGrain <= 0) {
    semer(p, 0.8 + tirer(p) * 6.5, 0.5 + tirer(p) * 4, null);
    p.prochainGrain = p.niveau.surprise === 'pluie' ? GRAIN.cielPluie : GRAIN.ciel;
  }
  for (const g of p.grains) g.reste -= dt;
  p.grains = p.grains.filter((g) => g.reste > 0);

  for (const g of p.gardes) agir(p, g, dt);
  for (const pep of p.pepins) {
    const avant = pep.x;
    pep.x += pep.sens * (pep.qui === 'tarte' ? PEPIN.tarte : PEPIN.vitesse) * dt;
    traverser(p, pep, avant);
    const e = p.intrus.find(
      (i) =>
        i.pv > 0 &&
        !enLair(i) &&
        (pep.qui === 'dos' || i.sens === -pep.sens) &&
        dansRang(i, pep.rang) &&
        Math.abs(i.x - pep.x) < (i.qui === 'boss' ? 0.9 : 0.35),
    );
    if (!e) continue;
    if (pep.qui === 'tarte') eclabousser(p, e.x, pep.rang);
    else blesser(p, e, GARDES.bebe.degats);
    if (surGlace(p.niveau, e) && pep.sens > 0) e.x = Math.min(COLONNES, e.x + GLACE.recul);
    pep.x = Infinity;
  }
  p.pepins = p.pepins.filter(
    (s) =>
      s.x < COLONNES + 0.6 &&
      s.x > -0.6 &&
      // La pastèque arrête les pépins perdus.
      (p.niveau.genre !== 'pasteque' ||
        (s.qui === 'dos'
          ? Math.abs(s.x - PASTEQUE.col - 0.5) > 0.4
          : (s.x - PASTEQUE.col - 0.5) * s.sens > 0)),
  );

  for (const e of [...p.intrus]) if (e.pv > 0) marcher(p, e, dt);
  aspirer(p);
  rouler(p, dt);
  roulerBoules(p, dt);
  p.intrus = p.intrus.filter((e) => e.pv > 0);
  for (const g of p.gardes) if (g.pv <= 0) p.evenements.push({ quoi: 'rentre', garde: g });
  p.gardes = p.gardes.filter((g) => g.pv > 0);

  if (p.niveau.genre === 'pasteque') croquer(p);
  else entrer(p);
  finir(p);
}

/** Un ennemi atteint la grange : la botte de son rang le renverse, une seule fois. */
function entrer(p: Partie): void {
  for (const e of [...p.intrus]) {
    if (p.fin || e.x > (e.qui === 'boss' ? 0.6 : 0)) continue;
    // Le boss tient trois rangs : une seule botte à la fois.
    if (e.qui === 'boss' && BOSS.rangs.some((r) => p.bottes[r]!.x !== null)) continue;
    const rang = e.qui === 'boss' ? (BOSS.rangs.find((r) => !p.bottes[r]!.partie) ?? 2) : e.rang;
    const b = p.bottes[rang]!;
    if (!b.partie) {
      b.partie = true;
      b.x = -0.4;
      p.evenements.push({ quoi: 'botte', rang });
      if (p.niveau.defi && p.bottes.every((x) => x.partie)) {
        p.fin = 'perdu';
        p.rangPerdu = rang;
      }
    } else if (b.x === null && e.x < -0.5) {
      if (p.niveau.defi) {
        emporter(p, e);
        continue;
      }
      p.fin = 'perdu';
      p.rangPerdu = rang;
    }
  }
}
/** En défi, celui qui entre repart avec une autre botte : on joue jusqu'à la dernière. */
function emporter(p: Partie, e: Intrus): void {
  p.intrus = p.intrus.filter((x) => x !== e);
  const { rang } = perdreBotte(p);
  p.evenements.push({ quoi: 'file', intrus: e, vole: rang < 0 ? null : rang });
}
function finir(p: Partie): void {
  if (!p.fin && p.prochaine === p.niveau.arrivees.length && p.intrus.length === 0) p.fin = 'gagne';
  // Un jardin plein de murs pourrait tenir des heures.
  if (!p.fin && p.niveau.defi && (p.t >= ATTAQUE.duree || p.gestes.length >= ATTAQUE.gestes))
    p.fin = 'gagne';
  if (p.fin) p.evenements.push({ quoi: 'fin' });
}
