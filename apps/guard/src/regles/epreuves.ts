import { arriver, blesser, dansRang, perdreBotte } from './base';
import {
  AIDE,
  BOULE,
  BOULES,
  CACHE,
  COLONNES,
  EPREUVE_MAX,
  PASTEQUE,
  QUILLES,
  RANGS,
  TRAIN,
} from './reglages';
import { renfortsDe } from './renforts';
import { traverser } from './terrains';
import type { Arrivee, Boule, Colis, Intrus, Partie } from './types';

/** Les règles propres au bowling, au petit train, à la pastèque géante et au cache-cache. */

// --- Le petit train et la file du bowling ---------------------------------------------------------

/** Le colis numéro `k` : toujours la même suite pour un niveau, pour que chacun ait sa chance. */
function colis(p: Partie, k: number): Colis {
  if (p.niveau.genre === 'train') {
    const i = (k + (p.niveau.numero % TRAIN.colis.length)) % TRAIN.colis.length;
    // Les gardes de ce monde prennent la place de certains bébés.
    const place = (TRAIN.renforts as readonly number[]).indexOf(i);
    const la = renfortsDe(p.niveau.numero, p.niveau.monde, 'train');
    return la[place] ?? TRAIN.colis[i]!;
  }
  // La première grosse boule est déjà dans la file de départ.
  if (k % QUILLES.grosse !== 2) return 'botte';
  return Math.floor(k / QUILLES.grosse) % 2 ? 'petard' : 'touffe';
}
export function fournir(p: Partie, combien: number): void {
  for (let i = 0; i < combien; i++) {
    p.wagons.push({ id: p.id++, qui: colis(p, p.prochainWagon++) });
    p.evenements.push({ quoi: 'colis' });
  }
}
export function fournirAvecLeTemps(p: Partie, dt: number): void {
  const { genre } = p.niveau;
  if (genre !== 'quilles' && genre !== 'train') return;
  const { cadence, file } = genre === 'quilles' ? QUILLES : TRAIN;
  // Le train plein attend en gare.
  if (p.wagons.length >= file) return;
  p.attenteWagon += dt;
  if (p.attenteWagon < cadence / (1 + p.aide * AIDE.vite)) return;
  p.attenteWagon = 0;
  fournir(p, 1);
}

function choc(p: Partie, b: Boule, e: Intrus): void {
  b.touches.push(e.id);
  if (b.qui === 'petard') {
    p.evenements.push({ quoi: 'eclate', x: b.x, y: b.y });
    for (const x of [...p.intrus])
      if (Math.abs(x.x - b.x) <= BOULE.eclat && Math.abs(x.rang + 0.5 - b.y) <= BOULE.eclat)
        blesser(p, x, BOULES.petard.degats);
    b.x = Infinity;
    return;
  }
  // Un pot de fleurs prend le premier choc à la place de la carotte, sauf devant une grosse boule.
  const coiffe = e.casque > 0;
  if (coiffe) blesser(p, e, e.casque);
  if (!coiffe || b.qui !== 'botte') blesser(p, e, BOULES[b.qui].degats);
  if (b.qui === 'botte') b.vy = b.vy ? -b.vy : BOULE.biais * (b.id % 2 ? 1 : -1);
}
export function roulerBoules(p: Partie, dt: number): void {
  for (const b of p.boules) {
    const avant = b.x;
    const rang = Math.floor(b.y);
    b.x += BOULES[b.qui].vitesse * dt;
    b.y += b.vy * dt;
    const passe = { rang, x: b.x };
    if (traverser(p, passe, avant)) b.y += passe.rang - rang;
    if (b.y < 0.5 || b.y > RANGS - 0.5) {
      b.vy = -b.vy;
      b.y = Math.max(0.5, Math.min(RANGS - 0.5, b.y));
    }
    const e = p.intrus.find(
      (i) =>
        i.pv > 0 &&
        !b.touches.includes(i.id) &&
        Math.abs(i.x - b.x) < BOULE.rayon &&
        (dansRang(i, Math.floor(b.y)) || Math.abs(i.rang + 0.5 - b.y) < BOULE.rayon),
    );
    if (e) choc(p, b, e);
  }
  p.boules = p.boules.filter((b) => b.x < COLONNES + 1);
}

// --- La pastèque géante ---------------------------------------------------------------------------

/** Chaque ennemi qui l'atteint croque un morceau, puis s'en va, content. */
export function croquer(p: Partie): void {
  for (const e of p.intrus) {
    if (p.fin || Math.abs(e.x - PASTEQUE.col - 0.5) > PASTEQUE.bouche) continue;
    e.pv = 0;
    perdreBotte(p);
    const reste = p.bottes.filter((b) => !b.partie).length;
    p.evenements.push({ quoi: 'croque', intrus: { ...e }, reste });
  }
  p.intrus = p.intrus.filter((e) => e.pv > 0);
}

// --- Le cache-cache -------------------------------------------------------------------------------

/** De 0 au premier niveau sans fin à 1 au plus rapide. */
export const elan = (numero: number): number => Math.min(1, numero / EPREUVE_MAX);
const entre = ({ debut, fin }: { debut: number; fin: number }, k: number): number =>
  debut + (fin - debut) * k;
export const tempsDehors = (numero: number): number => entre(CACHE.dehors, elan(numero));
export const ecartSorties = (numero: number): number => entre(CACHE.ecart, elan(numero));

export function sortir(p: Partie, a: Arrivee): void {
  const e = arriver(p, a, (a.col ?? 0) + 0.5);
  e.attente = tempsDehors(p.niveau.numero) * (a.qui === 'renard' ? CACHE.renard : 1);
}
function rater(p: Partie): number | null {
  if (++p.rates < CACHE.rates) return null;
  p.rates = 0;
  return perdreBotte(p).rang;
}
/** Ceux qu'on laisse rentrer emportent du foin ; la taupe, elle, en rapporte. */
export function jouerCache(p: Partie, dt: number): void {
  for (const e of p.intrus) {
    e.attente -= dt;
    e.sorti += dt;
    if (e.attente > 0 || p.fin) continue;
    e.pv = 0;
    if (e.qui === 'taupe') {
      p.rates = Math.min(p.rates, 0);
      p.evenements.push({ quoi: 'merci', intrus: { ...e } });
    } else p.evenements.push({ quoi: 'file', intrus: { ...e }, vole: rater(p) });
  }
  p.intrus = p.intrus.filter((e) => e.pv > 0);
}
/** Un coup sur la tête de celui qui sort. */
export function taper(p: Partie, id: number): boolean {
  const e = p.intrus.find((i) => i.id === id);
  if (!e || p.fin || p.niveau.genre !== 'cache') return false;
  if (e.casque > 0) {
    e.casque = 0;
    e.attente += CACHE.deuxieme;
    p.evenements.push({ quoi: 'casse', intrus: e.id });
    return true;
  }
  p.intrus = p.intrus.filter((i) => i !== e);
  if (e.qui === 'taupe') {
    p.evenements.push({ quoi: 'oups', intrus: { ...e } });
    rater(p);
  } else {
    p.battus++;
    p.evenements.push({ quoi: 'tape', intrus: { ...e } });
  }
  if (p.fin) p.evenements.push({ quoi: 'fin' });
  return true;
}
