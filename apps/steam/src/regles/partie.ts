import { Hasard } from './hasard';
import {
  BONUS,
  CARAMEL,
  CATAPULTE,
  CHANTIER,
  COPAIN,
  DES_MACHINES,
  ECLAIR,
  GEANT,
  LISIERE,
  LOURD,
  PETITS_CHOUX,
  POCHE_DEPART,
  POPCORN,
  PRIX,
  PRIX_MACHINES,
  ROUAGE,
  SIEGE,
  SIFFLET,
  THEIERE,
  TIR,
  TOUR,
  USINE,
  VENTILO,
  ZOMBIES,
} from './reglages';
import { terrainDe } from './terrains';
import type {
  GenreBonus,
  GenreMachine,
  GenreZombie,
  Machine,
  Manette,
  Niveau,
  Partie,
  Zombie,
} from './types';

const ecart = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

const PLUS_VITE = Math.max(...Object.values(ZOMBIES).map((f) => f.vitesse));

export function commencer(niveau: Niveau): Partie {
  const terrain = terrainDe(niveau.numero);
  const { routes } = terrain;
  let quand = 0;
  let rang = 0;
  const file = niveau.vagues
    .flatMap((v) => {
      quand += v.pause ?? 0;
      return Array.from({ length: v.rangs }, () => {
        quand += v.ecart;
        // Deux routes : un rang sur l'une, le suivant sur l'autre.
        const route = routes[rang++ % routes.length]!;
        return Array.from({ length: v.large }, (_, i) => ({
          genre: v.genre,
          geant: v.geant ?? false,
          solide: v.solide ?? 1,
          voie: v.large === 1 ? 0 : (2 * i) / (v.large - 1) - 1,
          route,
          quand,
        }));
      }).flat();
    })
    .map((z, i) => ({ ...z, id: i + 1 }));
  return {
    niveau,
    terrain,
    etat: 'joue',
    temps: 0,
    hasard: new Hasard(niveau.numero * 7919),
    suivant: file.length + 1,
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
    obus: [],
    flaques: [],
    rouages: [],
    machines: terrain.places.map((e, i) => ({
      ...e,
      // Le tout premier carré apprend à construire : c'est une tour, sans rien demander.
      genre: niveau.numero === 1 && i === 0 ? 'tour' : null,
      prix: niveau.numero === 1 && i === 0 ? PRIX_MACHINES.tour : [],
      taille: 0,
      verse: 0,
      recharge: 0,
      ouvert: niveau.numero > 1 || i === 0,
    })),
    copains: [],
    poche: niveau.numero > 1 ? POCHE_DEPART : 0,
    popcorn: USINE.popcorn,
    sifflet: SIFFLET.attente / 2,
    pauses: niveau.siege
      ? Array.from(
          { length: Math.ceil(SIEGE.duree / SIEGE.bonus) - 1 },
          (_, i) => (i + 1) * SIEGE.bonus,
        )
      : niveau.numero < BONUS.des
        ? []
        : BONUS.moments.map((part) => quand * part),
    choix: null,
    bonus: new Set(),
    gel: 0,
    retard: 0,
    evenements: [],
  };
}

/** Les machines qu'on peut choisir à ce niveau, la plus nouvelle à la fin. */
export const machinesConnues = (niveau: number): readonly GenreMachine[] =>
  DES_MACHINES.filter(([, des]) => niveau >= des).map(([genre]) => genre);
/** Tant que rien n'est versé, on peut encore changer d'avis. */
export const libre = (m: Machine): boolean => m.taille === 0 && m.verse === 0;
/** Toucher ce carré ouvre le choix. Le tout premier du jeu est déjà choisi. */
export const aChoisir = (p: Partie, m: Machine): boolean =>
  m.ouvert && libre(m) && !(p.niveau.numero === 1 && m === p.machines[0]);
export function choisirMachine(m: Machine, genre: GenreMachine): void {
  if (!libre(m)) return;
  m.genre = genre;
  m.prix = PRIX_MACHINES[genre];
}

const TOUS_BONUS: readonly GenreBonus[] = ['trois', 'gros', 'botte', 'aimant', 'dome', 'gel'];
/** Trois bonus au hasard, parmi ceux qui servent encore à quelque chose. */
function proposer(p: Partie): readonly GenreBonus[] {
  const reste = TOUS_BONUS.filter(
    (b) => !p.bonus.has(b) && (b !== 'dome' || p.popcorn < USINE.popcorn),
  );
  const choix: GenreBonus[] = [];
  while (choix.length < BONUS.choix && reste.length) {
    const b = p.hasard.parmi(reste);
    reste.splice(reste.indexOf(b), 1);
    choix.push(b);
  }
  return choix;
}
export function prendreBonus(p: Partie, b: GenreBonus): void {
  if (!p.choix?.includes(b)) return;
  p.choix = null;
  if (b === 'dome') p.popcorn = Math.min(USINE.popcorn, p.popcorn + BONUS.popcorn);
  else if (b === 'gel') {
    p.gel = BONUS.gel;
    p.evenements.push({ quoi: 'gele' });
  } else p.bonus.add(b);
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

function arriver(
  p: Partie,
  z: Pick<Zombie, 'genre' | 'geant' | 'voie' | 'route'> & {
    readonly solide: number;
    readonly d?: number;
    readonly id?: number;
  },
): void {
  p.zombies.push(naitre({ id: p.suivant++, ...z }));
}
function naitre(
  z: Pick<Zombie, 'id' | 'genre' | 'geant' | 'voie' | 'route'> & {
    readonly solide: number;
    readonly d?: number;
  },
): Zombie {
  const simple = z.geant ? GEANT : ZOMBIES[z.genre];
  const fiche = z.solide === 1 ? simple : { ...simple, pv: simple.pv * z.solide };
  const { id, genre, geant, voie, route, d = 0 } = z;
  return {
    id,
    genre,
    geant,
    voie,
    route,
    fiche,
    d,
    ...z.route.sur(d, z.voie),
    ...{ sens: -1, pv: fiche.pv, touche: 9, frein: 1, elan: 0, recul: 0, resiste: 0 },
  };
}
/** Les prochains zombies, encore à moins de `loin` au-dessus du départ : ils ne font que se montrer. */
export function enChemin(p: Partie, loin: number): readonly Zombie[] {
  const proches: Zombie[] = [];
  for (const z of p.file) {
    const attend = z.quand - (p.temps - p.retard);
    // Le plus rapide des légumes ne serait pas encore là : les suivants non plus.
    if (attend * PLUS_VITE > loin) break;
    const d = -attend * (z.geant ? GEANT : ZOMBIES[z.genre]).vitesse;
    if (d > -loin) proches.push(naitre({ ...z, d }));
  }
  return proches;
}

/** Un zombie n'a plus de vie : sa soupe, ses rouages, et ce qui sort de lui. */
function eclater(p: Partie, z: Zombie): void {
  p.evenements.push({ quoi: 'eclate', zombie: z });
  laisserTomber(p, z);
  if (z.genre !== 'chou' || z.geant) return;
  const petit: GenreZombie = 'bruxelles';
  for (let i = 0; i < PETITS_CHOUX; i++)
    arriver(p, {
      genre: petit,
      geant: false,
      // Aussi solides que le gros dont ils sortent.
      solide: z.fiche.pv / ZOMBIES.chou.pv,
      voie: i - 1,
      route: z.route,
      d: Math.max(0, z.d - 30 * Math.abs(i - 1)),
    });
}

function blesser(p: Partie, z: Zombie, degats: number): void {
  if (z.pv <= 0) return;
  z.pv -= degats;
  z.touche = 0;
  if (z.pv > 0) {
    p.evenements.push({ quoi: 'touche', zombie: z });
    return;
  }
  eclater(p, z);
}
/** Une brûlure continue, sans éclaboussure à chaque pas. */
function chauffer(p: Partie, z: Zombie, degats: number): void {
  if (z.pv <= 0) return;
  z.pv -= degats;
  if (z.pv <= 0) eclater(p, z);
}

/** `ecarts` : un popcorn par angle, autour de la cible. */
function tirer(
  p: Partie,
  x: number,
  y: number,
  z: Zombie,
  { ecarts = [0], degats = 1, eclat = TIR.eclat as number } = {},
): number {
  // On vise un peu devant lui : il marche.
  const t = Math.hypot(z.x - x, z.y - y) / TIR.vitesse;
  const plusLoin = z.route.sur(z.d + z.fiche.vitesse * (p.gel ? 0 : z.frein) * t, z.voie);
  const angle = Math.atan2(plusLoin.y - y, plusLoin.x - x);
  for (const e of ecarts)
    p.tirs.push({
      ...{ x, y, vie: TIR.vie, degats, eclat },
      vx: Math.cos(angle + e) * TIR.vitesse,
      vy: Math.sin(angle + e) * TIR.vitesse,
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

const vitesse = (p: Partie): number =>
  POPCORN.vitesse * (p.bonus.has('botte') ? BONUS.vitesseBotte : 1);
/** La direction à prendre pour rejoindre le but, en contournant l'usine. */
function versLeBut(p: Partie, dt: number): Manette | null {
  const h = p.heros;
  if (!h.but) return null;
  const [dx, dy] = [h.but.x - h.x, h.but.y - h.y];
  const l = Math.hypot(dx, dy);
  if (l <= vitesse(p) * dt) {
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
    Object.assign(h, permis(h.x + manette.x * vitesse(p) * dt, h.y + manette.y * vitesse(p) * dt));
  h.immobile = h.marche ? 0 : h.immobile + dt;

  h.recharge -= dt;
  const cible =
    h.etourdi > 0
      ? undefined
      : plusProche(
          p.zombies.filter((z) => z.y > POPCORN.lisiere),
          h,
          POPCORN.portee,
        );
  if (cible) {
    h.angle = Math.atan2(cible.y - h.y, cible.x - h.x);
    if (h.recharge <= 0) {
      h.recharge = POPCORN.cadence;
      h.angle = tirer(p, h.x, h.y - 30, cible, {
        ...(p.bonus.has('trois') && { ecarts: [-BONUS.ecartTrois, 0, BONUS.ecartTrois] }),
        ...(p.bonus.has('gros') && { degats: BONUS.degatsGros, eclat: BONUS.eclatGros }),
      });
    }
  } else if (h.marche) h.angle = Math.atan2(manette.y, manette.x);

  if (h.tranquille === 0 && p.zombies.some((z) => ecart(z, h) < POPCORN.contact)) {
    h.etourdi = POPCORN.etourdi;
    h.tranquille = POPCORN.tranquille;
    p.evenements.push({ quoi: 'etourdi' });
  }
}

function avancerZombies(p: Partie, dt: number): void {
  if (p.gel) p.retard += dt;
  while (!p.gel && p.file[0] && p.file[0].quand <= p.temps - p.retard) {
    const z = p.file.shift()!;
    arriver(p, z);
    if (z.geant || z.genre === 'citrouille') p.evenements.push({ quoi: 'patron' });
    if (z.genre === 'radis') p.evenements.push({ quoi: 'tresor' });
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
  p.flaques = p.flaques.filter((f) => (f.vie -= dt) > 0);
  p.gel = Math.max(0, p.gel - dt);
  const theieres = p.machines.filter((m) => m.genre === 'theiere' && m.taille > 0);
  // Une copie : un gros chou qui éclate en fait arriver d'autres.
  for (const z of [...p.zombies]) {
    z.touche += dt;
    z.elan = Math.max(0, z.elan - dt);
    z.frein = 1;
    // Le plus fort ralentit ; vapeur et caramel ne s'ajoutent pas.
    const ralentir = (f: number, chaleur: number): void => {
      z.frein = Math.min(z.frein, gros(z) ? f + (1 - f) * LOURD.frein : f);
      chauffer(p, z, chaleur * dt);
    };
    for (const m of theieres)
      if (ecart(z, m) < THEIERE.portee[m.taille - 1]!)
        ralentir(THEIERE.frein[m.taille - 1]!, THEIERE.chaleur[m.taille - 1]!);
    for (const f of p.flaques) if (ecart(z, f) < f.rayon) ralentir(f.frein, f.chaleur);
    z.resiste = Math.max(0, z.resiste - dt);
    if (z.recul > 0) {
      const pas = Math.min(z.recul, VENTILO.vitesse * dt);
      z.recul -= pas;
      z.d = Math.max(0, z.d - pas);
    } else if (!p.gel) z.d += z.fiche.vitesse * z.frein * (z.elan ? SIFFLET.elan : 1) * dt;
    const ou = z.route.sur(z.d, z.voie);
    z.x = ou.x;
    z.y = ou.y;
    if (Math.abs(ou.dx) > 0.25) z.sens = Math.sign(ou.dx);
    if (z.d >= z.route.longueur && z.pv > 0) {
      z.pv = 0;
      p.popcorn = Math.max(0, p.popcorn - z.fiche.mange);
      if (z.fiche.mange) p.evenements.push({ quoi: 'mange', zombie: z });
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
    blesser(p, touche, t.degats);
    // Le popcorn éclate : le plus proche voisin en prend aussi.
    const voisin = plusProche(
      p.zombies.filter((z) => z !== touche && z.pv > 0),
      touche,
      t.eclat,
    );
    if (voisin) blesser(p, voisin, t.degats);
  }
  p.tirs = p.tirs.filter((t) => t.vie > 0);
}

function avancerRouages(p: Partie, dt: number): void {
  const h = p.heros;
  // Chaque copain rentre à son atelier.
  const maisons = p.machines
    .filter((m) => m.genre === 'atelier')
    .flatMap((m) => Array.from({ length: m.taille }, (_, i) => ({ m, i })));
  while (p.copains.length < maisons.length) {
    const { m } = maisons[p.copains.length]!;
    p.copains.push({ x: m.x, y: m.y + 80, sens: 1 });
  }
  // Chacun le sien : un copain ne court pas après le rouage d'un autre.
  const libres = p.rouages.filter((r) => !r.attire);
  for (const [k, c] of p.copains.entries()) {
    const but = plusProche(libres, c);
    if (but) libres.splice(libres.indexOf(but), 1);
    const { m, i } = maisons[k]!;
    const vers = but ?? { x: m.x + 90 * i - 60, y: m.y + 100 };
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
    if (l < (p.bonus.has('aimant') ? BONUS.aimant : ROUAGE.aimant)) r.attire = true;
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
  // Au clavier, s'arrêter sur un carré libre, c'est demander à choisir. Une seule fois.
  if (m && !m.genre && p.heros.immobile - dt < CHANTIER.attente)
    p.evenements.push({ quoi: 'choisir', machine: m });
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
    } else if (m.genre === 'catapulte') {
      // Là où ils sont le plus serrés.
      const tous = p.zombies.filter((z) => z.y > LISIERE && ecart(z, m) < CATAPULTE.portee[k]!);
      const rayon = CATAPULTE.rayon[k]!;
      const vie = (c: Zombie): number =>
        tous.reduce((a, z) => a + (ecart(z, c) < rayon ? Math.min(z.pv, 9) : 0), 0);
      const mieux = tous
        .map((z) => ({ z, n: vie(z) }))
        .sort((a, b) => b.n - a.n || b.z.d - a.z.d)[0]?.z;
      if (!mieux) continue;
      m.recharge = CATAPULTE.cadence[k]!;
      const avance = mieux.fiche.vitesse * (p.gel ? 0 : mieux.frein) * CATAPULTE.vol;
      const { x, y } = mieux.route.sur(mieux.d + avance, mieux.voie);
      p.obus.push({
        ...{ de: { x: m.x + 30, y: m.y - 110 - k * 45 }, x, y, age: 0, duree: CATAPULTE.vol },
        ...{ rayon, degats: CATAPULTE.degats[k]! },
      });
      p.evenements.push({ quoi: 'lance', x: m.x, y: m.y });
    } else if (m.genre === 'caramel') {
      // Sous le plus avancé qui n'est pas déjà collé.
      const cible = p.zombies
        .filter(
          (z) =>
            z.y > LISIERE &&
            ecart(z, m) < CARAMEL.portee[k]! &&
            !p.flaques.some((f) => ecart(z, f) < f.rayon),
        )
        .sort((a, b) => b.d - a.d)[0];
      if (!cible) continue;
      m.recharge = CARAMEL.cadence[k]!;
      // Au milieu de la route, un peu devant lui.
      const { x, y } = cible.route.sur(cible.d + 30, 0);
      p.flaques.push({
        ...{ x, y, rayon: CARAMEL.rayon[k]!, vie: CARAMEL.duree },
        ...{ frein: CARAMEL.frein[k]!, chaleur: CARAMEL.chaleur[k]! },
      });
      p.evenements.push({ quoi: 'caramel', x, y });
    } else if (m.genre === 'ventilo') {
      const tous = p.zombies.filter(
        (z) => z.y > LISIERE && z.resiste === 0 && ecart(z, m) < VENTILO.portee[k]!,
      );
      if (!tous.length) continue;
      m.recharge = VENTILO.cadence[k]!;
      for (const z of tous) {
        z.recul = VENTILO.recul[k]! * (gros(z) ? LOURD.recul : 1);
        z.resiste = VENTILO.resiste;
      }
      p.evenements.push({ quoi: 'souffle', machine: m });
    }
  }
}

function avancerObus(p: Partie, dt: number): void {
  for (const o of p.obus) {
    o.age += dt;
    if (o.age < o.duree) continue;
    p.evenements.push({ quoi: 'boum', x: o.x, y: o.y });
    for (const z of [...p.zombies]) if (ecart(z, o) < o.rayon) blesser(p, z, o.degats);
  }
  p.obus = p.obus.filter((o) => o.age < o.duree);
}

export function avancer(p: Partie, manette: Manette, dt: number): void {
  if (p.etat !== 'joue' || p.choix) return;
  p.temps += dt;
  if (p.pauses[0] !== undefined && p.temps >= p.pauses[0]) {
    p.pauses.shift();
    p.choix = proposer(p);
    p.evenements.push({ quoi: 'bonus' });
    return;
  }
  avancerZombies(p, dt);
  avancerHeros(p, manette, dt);
  construire(p, dt);
  avancerMachines(p, dt);
  avancerTirs(p, dt);
  avancerObus(p, dt);
  avancerRouages(p, dt);
  p.zombies = p.zombies.filter((z) => z.pv > 0);
  if (p.popcorn === 0) p.etat = 'perdu';
  else if (!p.file.length && !p.zombies.length) p.etat = 'gagne';
  if (p.etat !== 'joue') p.evenements.push({ quoi: p.etat });
}
