import { CLIENT, PARTS, POPCORN, ROUTE, TAILLES, TRAVERSE, TRICYCLE } from './reglages';
import { milieu } from './route';
import type { Chose, Client, Niveau, Partie } from './types';

export function commencer(niveau: Niveau): Partie {
  return {
    niveau,
    etat: 'roule',
    s: 0,
    x: 0,
    vx: 0,
    elan: 0.3,
    penche: 0,
    cible: 0,
    popcorn: niveau.popcorn,
    clients: niveau.clients.map(() => 'attend'),
    touchees: niveau.choses.map(() => false),
    pas: niveau.choses.map(() => 0),
    suite: 0,
    abri: 0,
    glisse: 0,
    depuis: 0,
    evenements: [],
  };
}

const borner = (v: number, max: number): number => Math.min(max, Math.max(-max, v));

export const placeClient = (n: Niveau, c: Client): number =>
  milieu(n, c.s) + c.cote * (ROUTE.demi + CLIENT.bord);
export const placeChose = (n: Niveau, c: Chose, pas: number): number =>
  milieu(n, c.s) + c.dx + (c.marche ?? 0) * pas;

export const vitesse = (p: Partie): number => {
  const [debut, fin] = p.niveau.vitesse;
  return (debut + (fin - debut) * Math.min(1, p.s / p.niveau.longueur)) * p.elan;
};
export const servis = (p: Partie): number => p.clients.filter((c) => c === 'servi').length;

/** Étoiles : 0 (pas assez de clients), 1, 2, ou 3 quand tout le monde est servi. */
export function etoiles(p: Partie): number {
  const n = servis(p);
  const total = p.niveau.clients.length;
  if (n < p.niveau.but) return 0;
  return n === total ? 3 : n >= total * PARTS.deux ? 2 : 1;
}

/** Fait passer `dt` secondes (au plus 1/30) et note dans `evenements` ce qu'il faut montrer. */
export function avancer(p: Partie, dt: number): void {
  p.depuis += dt;
  p.abri = Math.max(0, p.abri - dt);
  p.glisse = Math.max(0, p.glisse - dt);
  if (p.etat === 'tombe') {
    if (p.depuis >= TRICYCLE.parTerre) relever(p);
    return;
  }
  const { niveau } = p;
  const m = milieu(niveau, p.s);
  const dehors = Math.abs(p.x - m) > ROUTE.demi - 6;

  p.elan += ((dehors ? ROUTE.frein : 1) - p.elan) * Math.min(1, dt * 2.2);
  const v = vitesse(p);
  p.s += v * dt;

  // Après l'arrivée, il se range tout seul au milieu.
  const cible = p.etat === 'arrive' ? m : m + borner(p.cible - m, ROUTE.demi + ROUTE.herbe);
  const voulu = borner((cible - p.x) * TRICYCLE.suivi, TRICYCLE.cote);
  const reprise = TRICYCLE.reprise * (p.glisse > 0 ? TRICYCLE.obeitGlisse : 1);
  const pousse = (voulu - p.vx) * reprise;
  p.vx += pousse * dt;
  p.x += p.vx * dt;

  // La carriole part à l'extérieur du virage, d'autant plus qu'on roule vite.
  const force = (-pousse / TRICYCLE.aplomb) * (v / 250);
  const avant = Math.abs(p.penche);
  p.penche += (force - p.penche) * Math.min(1, dt * TRICYCLE.ressort);
  if (p.etat === 'arrive') return;

  if (Math.abs(p.penche) >= TRICYCLE.bascule && p.abri === 0) {
    tomber(p);
    return;
  }
  if (avant < TRICYCLE.alerte && Math.abs(p.penche) >= TRICYCLE.alerte)
    p.evenements.push({ quoi: 'alerte' });

  servir(p);
  toucher(p, dt);

  if (p.s >= niveau.longueur) {
    p.etat = 'arrive';
    p.depuis = 0;
    p.evenements.push({ quoi: 'arrive' });
  }
}

function servir(p: Partie): void {
  p.niveau.clients.forEach((c, i) => {
    if (p.clients[i] !== 'attend') return;
    const devant = c.s - p.s;
    if (devant > CLIENT.rayon) return;
    if (devant < -CLIENT.rayon - TRICYCLE.demiLong) {
      p.clients[i] = 'rate';
      p.suite = 0;
      p.evenements.push({ quoi: p.popcorn > 0 ? 'rate' : 'vide', client: i });
      return;
    }
    if (
      p.popcorn > 0 &&
      Math.abs(placeClient(p.niveau, c) - p.x) < CLIENT.rayon + TRICYCLE.demiLarge
    ) {
      p.clients[i] = 'servi';
      p.popcorn--;
      p.suite++;
      p.evenements.push({ quoi: 'servi', client: i, suite: p.suite });
    }
  });
}

function toucher(p: Partie, dt: number): void {
  p.niveau.choses.forEach((c, i) => {
    if (p.touchees[i]) return;
    const devant = c.s - p.s;
    if (devant > TRAVERSE.vue || devant < -120) return;
    if (c.marche) p.pas[i] = Math.min(2 * Math.abs(c.dx), p.pas[i]! + TRAVERSE.vitesse * dt);
    const rayon = TAILLES[c.genre];
    if (
      Math.abs(devant) > rayon * 0.7 + TRICYCLE.demiLong * 0.8 ||
      Math.abs(placeChose(p.niveau, c, p.pas[i]!) - p.x) > rayon * 0.85 + TRICYCLE.demiLarge * 0.7
    )
      return;
    if (c.genre === 'sac') p.popcorn = Math.min(POPCORN.plein, p.popcorn + POPCORN.sac);
    else {
      if (p.abri > 0) return;
      p.popcorn = Math.max(0, p.popcorn - POPCORN[c.genre]);
      p.abri = TRICYCLE.abri;
      if (c.genre === 'flaque') p.glisse = TRICYCLE.glisse;
    }
    p.touchees[i] = true;
    p.evenements.push({ quoi: c.genre, chose: i });
  });
}

function tomber(p: Partie): void {
  p.etat = 'tombe';
  p.depuis = 0;
  p.vx = 0;
  p.suite = 0;
  p.popcorn = Math.max(0, p.popcorn - TRICYCLE.perdus);
  p.evenements.push({ quoi: 'tombe' });
}

/** On repart un peu plus loin en arrière, au milieu de la route, sans rien rejouer. */
function relever(p: Partie): void {
  p.etat = 'roule';
  p.depuis = 0;
  p.s = Math.max(0, p.s - TRICYCLE.recul);
  p.x = p.cible = milieu(p.niveau, p.s);
  p.penche = 0;
  p.glisse = 0;
  p.elan = 0.3;
  p.abri = TRICYCLE.abri + 0.6;
  p.evenements.push({ quoi: 'repart' });
}
