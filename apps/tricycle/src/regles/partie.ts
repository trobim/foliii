import {
  ALLURE,
  BUCHE,
  CLIENT,
  LANCER,
  PARTS,
  POPCORN,
  ROUTE,
  TAILLES,
  TRAVERSE,
  TRICYCLE,
  TURBO,
} from './reglages';
import { milieu } from './route';
import type { Chose, Client, Niveau, Partie } from './types';

/** `cadeau` : des popcorns en plus au départ, tant que la carriole a de la place. */
export function commencer(niveau: Niveau, cadeau = 0): Partie {
  return {
    niveau,
    etat: 'roule',
    s: 0,
    x: 0,
    vx: 0,
    elan: 0.3,
    pousse: 0,
    allure: 1,
    penche: 0,
    cible: 0,
    popcorn: Math.min(POPCORN.plein, niveau.popcorn + cadeau),
    clients: niveau.clients.map(() => 'attend'),
    touchees: niveau.choses.map(() => false),
    pas: niveau.choses.map(() => 0),
    coeurs: TRICYCLE.coeurs,
    suite: 0,
    turbo: 0,
    cornets: [],
    recharge: 0,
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
  const base = debut + (fin - debut) * Math.min(1, p.s / p.niveau.longueur);
  return base * p.elan * p.allure * (p.turbo > 0 ? TURBO.vitesse : 1);
};
export const servis = (p: Partie): number => p.clients.filter((c) => c === 'servi').length;

/** Étoiles : 0 (pas assez de clients), 1, 2, ou 3 quand tout le monde est servi. */
export function etoiles(p: Partie): number {
  const n = servis(p);
  const total = p.niveau.clients.length;
  if (p.etat === 'panne' || n < p.niveau.but) return 0;
  return n === total ? 3 : n >= total * PARTS.deux ? 2 : 1;
}

/** La manette : de -1 (à gauche) à 1 (à droite), et de -1 (il freine) à 1 (il fonce). */
export function piloter(p: Partie, manette: number, pousse = 0): void {
  p.pousse = borner(pousse, 1);
  p.cible = p.x + borner(manette, 1) * (TRICYCLE.cote / TRICYCLE.suivi);
}

/** Le rayon où un client attrape ; en turbo, il l'attrape de plus loin. */
export const portee = (p: Partie): number => CLIENT.rayon + (p.turbo > 0 ? TURBO.rayon : 0);

/** Où passerait, à la hauteur de ce client, un cornet lancé maintenant (0 : en plein dedans). */
export function ecart(p: Partie, c: Client): number {
  const temps = Math.abs(placeClient(p.niveau, c) - p.x) / LANCER.vitesse;
  return p.s + vitesse(p) * LANCER.elan * temps - c.s;
}

/** Le client à qui irait un cornet lancé maintenant : le plus proche ; -1 s'il n'y a personne. */
export function vise(p: Partie): number {
  let mieux = -1;
  p.niveau.clients.forEach((c, i) => {
    if (p.clients[i] !== 'attend' || c.s > p.s + LANCER.vue) return;
    if (mieux < 0 || Math.abs(ecart(p, c)) < Math.abs(ecart(p, p.niveau.clients[mieux]!)))
      mieux = i;
  });
  return mieux;
}

/** Lance un cornet du côté du client le plus proche. */
export function lancer(p: Partie): void {
  if (p.etat !== 'roule' || p.recharge > 0) return;
  p.recharge = LANCER.attente;
  if (p.popcorn < POPCORN.cornet) {
    p.evenements.push({ quoi: 'vide' });
    return;
  }
  const client = p.niveau.clients[vise(p)];
  p.popcorn -= POPCORN.cornet;
  p.cornets.push({
    x: p.x,
    s: p.s,
    cote: client?.cote ?? (p.x < milieu(p.niveau, p.s) ? -1 : 1),
    vs: vitesse(p) * LANCER.elan,
  });
  p.evenements.push({ quoi: 'lance' });
}

/** Fait passer `dt` secondes (au plus 1/30) et note dans `evenements` ce qu'il faut montrer. */
export function avancer(p: Partie, dt: number): void {
  if (p.etat === 'panne') return;
  p.depuis += dt;
  p.abri = Math.max(0, p.abri - dt);
  p.glisse = Math.max(0, p.glisse - dt);
  if (p.turbo > 0) {
    p.turbo = Math.max(0, p.turbo - dt);
    if (p.turbo === 0) {
      // Il ralentit d'un coup : un instant pour se remettre.
      p.abri = Math.max(p.abri, 0.5);
      p.evenements.push({ quoi: 'turbo-fini' });
    }
  }
  p.recharge = Math.max(0, p.recharge - dt);
  voler(p, dt);
  if (p.etat === 'tombe') {
    if (p.depuis < TRICYCLE.parTerre) return;
    if (p.coeurs > 0) relever(p);
    else {
      p.etat = 'panne';
      p.evenements.push({ quoi: 'panne' });
    }
    return;
  }
  const { niveau } = p;
  const dehors = Math.abs(p.x - milieu(niveau, p.s)) > ROUTE.demi - 6;

  p.elan += ((dehors && p.turbo === 0 ? ROUTE.frein : 1) - p.elan) * Math.min(1, dt * 2.2);
  const allure = 1 + p.pousse * (p.pousse > 0 ? ALLURE.vite - 1 : 1 - ALLURE.lente);
  p.allure += (allure - p.allure) * Math.min(1, dt * ALLURE.suivi);
  const v = vitesse(p);
  const avantVirage = milieu(niveau, p.s);
  p.s += v * dt;

  // Il suit la route tout seul : le pouce choisit seulement où rouler sur sa largeur.
  const m = milieu(niveau, p.s);
  p.x += m - avantVirage;
  p.cible += m - avantVirage;

  // Après l'arrivée, il se range tout seul au milieu.
  const cible = p.etat === 'arrive' ? m : m + borner(p.cible - m, ROUTE.demi + ROUTE.herbe);
  const voulu = borner((cible - p.x) * TRICYCLE.suivi, TRICYCLE.cote);
  const reprise = TRICYCLE.reprise * (p.glisse > 0 ? TRICYCLE.obeitGlisse : 1);
  const pousse = (voulu - p.vx) * reprise;
  p.vx += pousse * dt;
  p.x += p.vx * dt;

  // La carriole part à l'extérieur du virage, d'autant plus qu'on roule vite.
  const force = (-pousse / TRICYCLE.aplomb) * (v / 340);
  const avant = Math.abs(p.penche);
  p.penche += (force - p.penche) * Math.min(1, dt * TRICYCLE.ressort);
  if (p.etat === 'arrive') return;

  if (Math.abs(p.penche) >= TRICYCLE.bascule && p.abri === 0 && p.turbo === 0) {
    tomber(p);
    return;
  }
  if (avant < TRICYCLE.alerte && Math.abs(p.penche) >= TRICYCLE.alerte)
    p.evenements.push({ quoi: 'alerte' });

  passer(p);
  toucher(p, dt);
  if (p.etat !== 'roule') return;

  if (p.s >= niveau.longueur) {
    p.etat = 'arrive';
    p.depuis = 0;
    p.evenements.push({ quoi: 'arrive' });
  }
}

/** Les cornets volent ; le client qui en attrape un est servi. */
function voler(p: Partie, dt: number): void {
  p.cornets = p.cornets.filter((v) => {
    v.x += v.cote * LANCER.vitesse * dt;
    v.s += v.vs * dt;
    const i = p.niveau.clients.findIndex(
      (c, k) =>
        p.clients[k] === 'attend' &&
        c.cote === v.cote &&
        Math.abs(c.s - v.s) < portee(p) &&
        (v.x - placeClient(p.niveau, c)) * v.cote >= 0,
    );
    if (i >= 0) {
      servir(p, i);
      return false;
    }
    const bord = milieu(p.niveau, v.s) + v.cote * (ROUTE.demi + CLIENT.bord + LANCER.loin);
    if ((v.x - bord) * v.cote < 0) return true;
    p.evenements.push({ quoi: 'perdu', x: v.x, s: v.s });
    return false;
  });
}

function servir(p: Partie, i: number): void {
  p.clients[i] = 'servi';
  if (p.turbo === 0) p.suite++;
  p.evenements.push({ quoi: 'servi', client: i, suite: p.suite });
  if (p.suite >= TURBO.suite) {
    p.suite = 0;
    p.turbo = TURBO.duree;
    p.evenements.push({ quoi: 'turbo' });
  }
}

/** Un client laissé derrière n'aura rien, et la série repart de zéro. */
function passer(p: Partie): void {
  p.niveau.clients.forEach((c, i) => {
    if (p.clients[i] !== 'attend' || c.s > p.s - portee(p) - TRICYCLE.demiLong) return;
    p.clients[i] = 'rate';
    p.suite = 0;
    p.evenements.push({ quoi: 'rate', client: i });
  });
}

function toucher(p: Partie, dt: number): void {
  p.niveau.choses.forEach((c, i) => {
    if (p.touchees[i]) return;
    const devant = c.s - p.s;
    if (devant > TRAVERSE.vue || devant < -120) return;
    if (c.marche) p.pas[i] = Math.min(2 * Math.abs(c.dx), p.pas[i]! + TRAVERSE.vitesse * dt);
    const rayon = TAILLES[c.genre];
    const large = c.demi ?? rayon * 0.85;
    if (
      Math.abs(devant) >
        (c.genre === 'buche' ? BUCHE.long : rayon * 0.7 + TRICYCLE.demiLong * 0.8) ||
      Math.abs(placeChose(p.niveau, c, p.pas[i]!) - p.x) >
        large + TRICYCLE.demiLarge * (c.genre === 'grain' ? 1.2 : 0.7)
    )
      return;
    if (c.genre === 'sac' || c.genre === 'grain')
      p.popcorn = Math.min(POPCORN.plein, p.popcorn + POPCORN[c.genre]);
    else {
      if (p.turbo === 0) {
        // Juste après une chute, il a une seconde pour repartir ; la bûche, elle, est déjà tombée.
        if (p.abri > 0) return;
        if (c.genre === 'buche') {
          p.touchees[i] = true;
          p.evenements.push({ quoi: 'buche', chose: i });
          tomber(p);
          return;
        }
        p.popcorn = Math.max(0, p.popcorn - POPCORN[c.genre]);
        p.abri = TRICYCLE.abri;
        if (c.genre === 'flaque') {
          p.glisse = TRICYCLE.glisse;
        }
      }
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
  p.coeurs--;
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
  p.allure = 1;
  p.abri = TRICYCLE.abri + 0.6;
  p.evenements.push({ quoi: 'repart' });
}
