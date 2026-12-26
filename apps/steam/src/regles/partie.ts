import { Hasard } from './hasard';
import {
  CHANTIER,
  COPAIN,
  ECLAIR,
  GEANT,
  LISIERE,
  POPCORN,
  PRIX,
  PRIX_MACHINES,
  ROUAGE,
  SIFFLET,
  THEIERE,
  TIR,
  TOUR,
  USINE,
  ZOMBIES,
} from './reglages';
import { terrainDe } from './terrains';
import type { Machine, Manette, Niveau, Partie, Zombie } from './types';

const ecart = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

export function commencer(niveau: Niveau): Partie {
  const terrain = terrainDe(niveau.numero);
  let quand = 0;
  const file = niveau.vagues.flatMap((v) => {
    quand += v.pause ?? 0;
    return Array.from({ length: v.rangs }, () => {
      quand += v.ecart;
      return Array.from({ length: v.large }, (_, i) => ({
        genre: v.genre,
        geant: v.geant ?? false,
        voie: v.large === 1 ? 0 : (2 * i) / (v.large - 1) - 1,
        quand,
      }));
    }).flat();
  });
  return {
    niveau,
    terrain,
    etat: 'joue',
    temps: 0,
    hasard: new Hasard(niveau.numero * 7919),
    suivant: 1,
    file,
    heros: {
      ...terrain.depart,
      angle: -Math.PI / 2,
      marche: false,
      recharge: 0,
      etourdi: 0,
      tranquille: 0,
      immobile: 0,
      but: null,
    },
    zombies: [],
    tirs: [],
    rouages: [],
    machines: terrain.machines.map((e, i) => ({
      ...e,
      prix: PRIX_MACHINES[e.genre],
      taille: 0,
      verse: 0,
      recharge: 0,
      ouvert: i === 0,
    })),
    copains: [],
    poche: 0,
    popcorn: USINE.popcorn,
    sifflet: SIFFLET.attente / 2,
    evenements: [],
  };
}

/** Les rouages dorés gagnés : 0 si le popcorn est perdu, 3 s'il en reste presque tout. */
export function prix(p: Partie): number {
  if (p.etat !== 'gagne') return 0;
  const part = p.popcorn / USINE.popcorn;
  return part >= PRIX.trois ? 3 : part >= PRIX.deux ? 2 : 1;
}

/** Ce qu'il reste à verser, ou `null` quand la machine est au plus grand. */
export function reste(m: Machine): number | null {
  const prix = m.prix[m.taille];
  return prix === undefined ? null : prix - m.verse;
}
export const dessus = (p: { x: number; y: number }, m: Machine): boolean =>
  Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y)) < CHANTIER.cote / 2 + 12;

export const gros = (z: Zombie): boolean => z.geant || z.genre === 'citrouille';

/** Le reste de rouage (0,4 pour une tomate) tombe au hasard : en moyenne, le compte est bon. */
function laisserTomber(p: Partie, z: Zombie): void {
  const { rouages } = z.fiche;
  let n = Math.floor(rouages);
  if (p.hasard.tirer() < rouages - n) n++;
  for (let i = 0; i < n; i++) {
    const v = p.hasard.tirer();
    const large = 18 + Math.sqrt(n) * 24 * p.hasard.tirer();
    p.rouages.push({
      id: p.suivant++,
      ...aPortee(
        z.x + Math.cos(v * 2 * Math.PI) * large,
        z.y + Math.sin(v * 2 * Math.PI) * large * 0.8,
      ),
      vie: ROUAGE.vie,
      attire: false,
    });
  }
}

function blesser(p: Partie, z: Zombie, degats: number): void {
  if (z.pv <= 0) return;
  z.pv -= degats;
  z.touche = 0;
  if (z.pv > 0) {
    p.evenements.push({ quoi: 'touche', zombie: z });
    return;
  }
  p.evenements.push({ quoi: 'eclate', zombie: z });
  laisserTomber(p, z);
}

function tirer(p: Partie, x: number, y: number, z: Zombie): number {
  // On vise un peu devant lui : il marche.
  const t = Math.hypot(z.x - x, z.y - y) / TIR.vitesse;
  const plusLoin = p.terrain.route.sur(z.d + z.fiche.vitesse * z.frein * t, z.voie);
  const angle = Math.atan2(plusLoin.y - y, plusLoin.x - x);
  p.tirs.push({
    x,
    y,
    vx: Math.cos(angle) * TIR.vitesse,
    vy: Math.sin(angle) * TIR.vitesse,
    vie: TIR.vie,
  });
  p.evenements.push({ quoi: 'tir', x, y, angle });
  return angle;
}

function plusProche<T extends { x: number; y: number }>(
  liste: readonly T[],
  ou: { x: number; y: number },
  portee = Infinity,
): T | undefined {
  let mieux: T | undefined;
  let loin = portee;
  for (const e of liste) {
    const l = ecart(e, ou);
    if (l < loin) [mieux, loin] = [e, l];
  }
  return mieux;
}

/** Où Popcorn peut poser les pieds, au plus près de (x, y). */
export function permis(x: number, y: number): { x: number; y: number } {
  const { zone } = POPCORN;
  const ou = {
    x: Math.max(zone.gauche, Math.min(zone.droite, x)),
    y: Math.max(zone.haut, Math.min(zone.bas, y)),
  };
  // L'usine est un gros rond : on s'arrête au bord.
  const l = ecart(ou, USINE);
  if (l >= USINE.rayon) return ou;
  const [dx, dy] = l ? [(ou.x - USINE.x) / l, (ou.y - USINE.y) / l] : [0, -1];
  return { x: USINE.x + dx * USINE.rayon, y: USINE.y + dy * USINE.rayon };
}

/** Un rouage tombé trop haut roule jusqu'où Popcorn peut l'attraper. */
function aPortee(x: number, y: number): { x: number; y: number } {
  const pied = permis(x, y);
  const l = ecart({ x, y }, pied);
  if (l <= ROUAGE.loin) return { x, y };
  const part = ROUAGE.loin / l;
  return { x: pied.x + (x - pied.x) * part, y: pied.y + (y - pied.y) * part };
}

/** Le doigt a touché (x, y) : Popcorn y court. Sur une machine, il va au milieu pour construire. */
export function allerVers(p: Partie, x: number, y: number, machine?: Machine): void {
  const h = p.heros;
  h.but = machine ? { x: machine.x, y: machine.y } : permis(x, y);
  // Déjà dessus : la toucher encore, c'est demander la taille suivante.
  if (machine && dessus(h, machine)) h.immobile = Math.max(0, h.immobile);
}

/** La direction à prendre pour rejoindre le but, en contournant l'usine. */
function versLeBut(p: Partie, dt: number): Manette | null {
  const h = p.heros;
  if (!h.but) return null;
  const [dx, dy] = [h.but.x - h.x, h.but.y - h.y];
  const l = Math.hypot(dx, dy);
  if (l <= POPCORN.vitesse * dt) {
    if (h.etourdi === 0) {
      h.x = h.but.x;
      h.y = h.but.y;
      h.but = null;
    }
    return null;
  }
  const [ux, uy] = [dx / l, dy / l];
  const [cx, cy] = [USINE.x - h.x, USINE.y - h.y];
  const devant = cx * ux + cy * uy;
  const cote = cx * uy - cy * ux;
  const large = USINE.rayon + 6;
  if (devant <= 0 || devant >= l || Math.abs(cote) >= large) return { x: ux, y: uy };
  // Il longe le rond, du côté le plus court.
  const loin = Math.hypot(cx, cy);
  const sens = cote >= 0 ? 1 : -1;
  const angle = Math.atan2(cy, cx) + sens * Math.asin(Math.min(1, large / loin));
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function avancerHeros(p: Partie, manette: Manette, dt: number): void {
  const h = p.heros;
  h.etourdi = Math.max(0, h.etourdi - dt);
  h.tranquille = Math.max(0, h.tranquille - dt);
  // Le clavier passe avant l'endroit touché.
  if (Math.hypot(manette.x, manette.y) > 0.12) h.but = null;
  else manette = versLeBut(p, dt) ?? manette;
  h.marche = Math.hypot(manette.x, manette.y) > 0.12 && h.etourdi === 0;
  if (h.marche)
    Object.assign(
      h,
      permis(h.x + manette.x * POPCORN.vitesse * dt, h.y + manette.y * POPCORN.vitesse * dt),
    );
  h.immobile = h.marche ? 0 : h.immobile + dt;

  h.recharge -= dt;
  const cible =
    h.etourdi > 0
      ? undefined
      : plusProche(
          p.zombies.filter((z) => z.y > LISIERE),
          h,
          POPCORN.portee,
        );
  if (cible) {
    h.angle = Math.atan2(cible.y - h.y, cible.x - h.x);
    if (h.recharge <= 0) {
      h.recharge = POPCORN.cadence;
      h.angle = tirer(p, h.x, h.y - 30, cible);
    }
  } else if (h.marche) h.angle = Math.atan2(manette.y, manette.x);

  if (h.tranquille === 0 && p.zombies.some((z) => ecart(z, h) < POPCORN.contact)) {
    h.etourdi = POPCORN.etourdi;
    h.tranquille = POPCORN.tranquille;
    p.evenements.push({ quoi: 'etourdi' });
  }
}

function avancerZombies(p: Partie, dt: number): void {
  while (p.file[0] && p.file[0].quand <= p.temps) {
    const { genre, geant, voie } = p.file.shift()!;
    const fiche = geant ? GEANT : ZOMBIES[genre];
    p.zombies.push({
      id: p.suivant++,
      genre,
      geant,
      fiche,
      d: 0,
      voie,
      ...{ x: 0, y: -80, sens: -1, pv: fiche.pv, touche: 9, frein: 1, elan: 0 },
    });
    if (geant || genre === 'citrouille') p.evenements.push({ quoi: 'patron' });
  }
  const patron = p.zombies.find((z) => z.genre === 'citrouille');
  if (patron && patron.y > 60) {
    p.sifflet -= dt;
    if (p.sifflet <= 0) {
      p.sifflet = SIFFLET.attente;
      p.evenements.push({ quoi: 'sifflet' });
      for (const z of p.zombies)
        if (z !== patron && ecart(z, patron) < SIFFLET.rayon) z.elan = SIFFLET.duree;
    }
  }
  const theiere = p.machines.find((m) => m.genre === 'theiere' && m.taille > 0);
  for (const z of p.zombies) {
    z.touche += dt;
    z.elan = Math.max(0, z.elan - dt);
    z.frein = 1;
    if (theiere && ecart(z, theiere) < THEIERE.portee[theiere.taille - 1]!) {
      // Les géants sont lourds : la vapeur les gêne moitié moins.
      const f = THEIERE.frein[theiere.taille - 1]!;
      z.frein = gros(z) ? (1 + f) / 2 : f;
      const avant = z.pv;
      z.pv -= THEIERE.chaleur[theiere.taille - 1]! * dt;
      if (avant > 0 && z.pv <= 0) {
        p.evenements.push({ quoi: 'eclate', zombie: z });
        laisserTomber(p, z);
      }
    }
    z.d += z.fiche.vitesse * z.frein * (z.elan ? SIFFLET.elan : 1) * dt;
    const ou = p.terrain.route.sur(z.d, z.voie);
    z.x = ou.x;
    z.y = ou.y;
    if (Math.abs(ou.dx) > 0.25) z.sens = Math.sign(ou.dx);
    if (z.d >= p.terrain.route.longueur && z.pv > 0) {
      z.pv = 0;
      p.popcorn = Math.max(0, p.popcorn - z.fiche.mange);
      p.evenements.push({ quoi: 'mange', zombie: z });
    }
  }
}

function avancerTirs(p: Partie, dt: number): void {
  for (const t of p.tirs) {
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.vie -= dt;
    // Un géant se touche de plus loin.
    const touche = p.zombies.find(
      (z) => z.pv > 0 && Math.hypot(z.x - t.x, z.y - 30 - t.y) < TIR.contact * (gros(z) ? 2 : 1),
    );
    if (!touche) continue;
    t.vie = 0;
    blesser(p, touche, 1);
    // Le popcorn éclate : le plus proche voisin en prend aussi.
    const voisin = plusProche(
      p.zombies.filter((z) => z !== touche && z.pv > 0),
      touche,
      TIR.eclat,
    );
    if (voisin) blesser(p, voisin, 1);
  }
  p.tirs = p.tirs.filter((t) => t.vie > 0);
}

function avancerRouages(p: Partie, dt: number): void {
  const h = p.heros;
  const atelier = p.machines.find((m) => m.genre === 'atelier')!;
  while (p.copains.length < atelier.taille)
    p.copains.push({ x: atelier.x, y: atelier.y + 80, sens: 1 });
  // Chacun le sien : un copain ne court pas après le rouage d'un autre.
  const libres = p.rouages.filter((r) => !r.attire);
  for (const c of p.copains) {
    const but = plusProche(libres, c);
    if (but) libres.splice(libres.indexOf(but), 1);
    const vers = but ?? { x: atelier.x + 90 * p.copains.indexOf(c) - 60, y: atelier.y + 100 };
    const l = ecart(vers, c);
    if (l > 6) {
      const pas = Math.min(l, COPAIN.vitesse * dt);
      c.x += ((vers.x - c.x) / l) * pas;
      c.y += ((vers.y - c.y) / l) * pas;
      if (Math.abs(vers.x - c.x) > 4) c.sens = Math.sign(vers.x - c.x);
    }
    if (but && ecart(but, c) < COPAIN.contact) prendre(p, but);
  }
  for (const r of p.rouages) {
    r.vie -= dt;
    const l = ecart(r, h);
    if (l < ROUAGE.aimant) r.attire = true;
    if (!r.attire || r.vie <= 0) continue;
    if (l < ROUAGE.contact) prendre(p, r);
    else {
      const pas = Math.min(l, ROUAGE.vitesse * dt);
      r.x += ((h.x - r.x) / l) * pas;
      r.y += ((h.y - r.y) / l) * pas;
    }
  }
  p.rouages = p.rouages.filter((r) => r.vie > 0);
}
function prendre(p: Partie, r: { x: number; y: number; vie: number }): void {
  r.vie = 0;
  p.poche++;
  p.evenements.push({ quoi: 'rouage', x: r.x, y: r.y });
}

/** Popcorn s'arrête sur un emplacement : ses rouages y tombent, et la machine pousse. */
function construire(p: Partie, dt: number): void {
  if (p.heros.immobile < CHANTIER.attente || p.heros.etourdi > 0) return;
  const m = p.machines.find((q) => q.ouvert && dessus(p.heros, q));
  const manque = m && reste(m);
  if (!m || !manque) return;
  // Un compte entier de rouages par tranche de temps, sans rien garder entre deux pas.
  const t = p.heros.immobile * CHANTIER.parSeconde;
  const n = Math.min(manque, p.poche, Math.floor(t) - Math.floor(t - dt * CHANTIER.parSeconde));
  if (n <= 0) return;
  p.poche -= n;
  m.verse += n;
  p.evenements.push({ quoi: 'verse', x: m.x, y: m.y });
  if (m.verse < m.prix[m.taille]!) return;
  m.taille++;
  m.verse = 0;
  m.recharge = 0.3;
  // Il faut s'éloigner et revenir pour l'étape suivante : on ne dépense pas sans le vouloir.
  p.heros.immobile = -Infinity;
  for (const q of p.machines) q.ouvert = true;
  p.evenements.push({ quoi: 'construit', machine: m });
}

function avancerMachines(p: Partie, dt: number): void {
  for (const m of p.machines) {
    if (!m.taille) continue;
    m.recharge -= dt;
    if (m.recharge > 0) continue;
    const k = m.taille - 1;
    if (m.genre === 'tour') {
      // Les plus avancés d'abord ; seul devant elle, un zombie reçoit toute la salve.
      const tous = p.zombies
        .filter((z) => z.y > LISIERE && z.pv > 0 && ecart(z, m) < TOUR.portee[k]!)
        .sort((a, b) => b.d - a.d);
      if (!tous.length) continue;
      m.recharge = TOUR.cadence;
      for (let i = 0; i < TOUR.salve[k]!; i++)
        tirer(p, m.x + (i - k / 2) * 34, m.y - 90 - k * 40, tous[i % tous.length]!);
    } else if (m.genre === 'eclair') {
      const tous = p.zombies
        .filter((z) => z.pv > 0 && z.y > LISIERE && ecart(z, m) < ECLAIR.portee[k]!)
        .sort((a, b) => b.d - a.d)
        .slice(0, ECLAIR.cibles[k]);
      if (!tous.length) continue;
      m.recharge = ECLAIR.cadence[k]!;
      p.evenements.push({
        quoi: 'eclair',
        points: [m, ...tous].map(({ x, y }) => ({ x, y })),
      });
      for (const z of tous) blesser(p, z, ECLAIR.degats[k]!);
    }
  }
}

export function avancer(p: Partie, manette: Manette, dt: number): void {
  if (p.etat !== 'joue') return;
  p.temps += dt;
  avancerZombies(p, dt);
  avancerHeros(p, manette, dt);
  construire(p, dt);
  avancerMachines(p, dt);
  avancerTirs(p, dt);
  avancerRouages(p, dt);
  p.zombies = p.zombies.filter((z) => z.pv > 0);
  if (p.popcorn === 0) p.etat = 'perdu';
  else if (!p.file.length && !p.zombies.length) p.etat = 'gagne';
  if (p.etat !== 'joue') p.evenements.push({ quoi: p.etat });
}
