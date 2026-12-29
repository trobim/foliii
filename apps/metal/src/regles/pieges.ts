import { ajouterTir, blesser, frapper, toucheHeros } from './avancer';
import { lancer } from './ennemis';
import {
  BALANCIER,
  COULEE,
  METEORE,
  POUTRE,
  ENNEMIS,
  FLAMME,
  PRESSE,
  RAFALE,
  SOL,
  RESSORT,
  SOUFFLE,
  VENT_AU_SOL,
  STALACTITE,
  TOLERANCE_BORD,
  TONNEAU,
  VERRE,
} from './reglages';
import type { Niveau } from './niveau';
import type { Joueur, Monde, Plateforme } from './types';

/** Une vitre tombée ne porte plus personne jusqu'à son retour. */
export const porte = (p: Plateforme): boolean => p.casse <= VERRE.tient;

/** Pas restants avant que la flamme s'allume ; 0 quand elle brûle. */
export function avantFlamme(m: Monde, f: { decalage: number }): number {
  return Math.max(0, FLAMME.periode - FLAMME.duree - ((m.t + f.decalage) % FLAMME.periode));
}

/** Ce que le sol emporte à cet endroit, en pixels par pas : 0 hors des tapis roulants. */
export const tapisSous = (m: Monde, x: number): number =>
  m.niveau.tapis?.find((t) => x > t.x && x < t.x + t.l)?.v ?? 0;

/** Pas avant qu'une presse tape le sol ; négatif depuis qu'elle a tapé. */
export const avantPresse = (m: Monde, p: { decalage: number }): number =>
  PRESSE.periode - PRESSE.pose - PRESSE.monte - ((m.t + p.decalage) % PRESSE.periode);

/** Où est la boule à pics d'un balancier au pas `t`. */
export function boule(b: { x: number; decalage: number }, t: number): { x: number; y: number } {
  const { periode, angle, haut, chaine } = BALANCIER;
  const a = angle * Math.cos((2 * Math.PI * (t + b.decalage)) / periode);
  return { x: b.x + Math.sin(a) * chaine, y: haut + Math.cos(a) * chaine };
}

/** La place sous une presse, du sol à son plateau. */
export function sousPresse(avant: number): number {
  const { chute, pose, monte, haut } = PRESSE;
  if (avant >= 0) return haut * Math.min(1, avant / chute) ** 0.7;
  return haut * Math.max(0, Math.min(1, (-avant - pose) / monte));
}

/** La presse en `x` : elle tape une fois, puis barre la route tant qu'elle est posée. */
export function ecraser(m: Monde, x: number, avant: number): void {
  const j = m.joueur;
  const demi = PRESSE.l / 2;
  if (avant === 0) {
    m.evenements.push({ type: 'presse', x, y: SOL });
    if (toucheHeros(m, x, SOL - PRESSE.h / 2, demi - 6, PRESSE.h / 2))
      blesser(m, 2, Math.sign(x - j.x) || 1);
    for (const e of m.ennemis)
      if (!ENNEMIS[e.type].boss && Math.abs(e.x - x) < demi + 6 && e.y > SOL - PRESSE.h)
        frapper(m, e, 99, false);
  }
  if (avant > 0 || avant < -PRESSE.pose || j.ko || j.y <= SOL - PRESSE.h) return;
  const bord = demi + 11;
  if (Math.abs(j.x - x) >= bord) return;
  // Elle le pousse dehors sans jamais le téléporter.
  const gauche = j.x < x && x - bord > m.camera + 22;
  j.x = gauche ? Math.max(x - bord, j.x - 7) : Math.min(x + bord, j.x + 7);
}

/** La force du blizzard là où est le héros : il se lève, souffle, retombe. */
function rafale(m: Monde): number {
  const zone = m.niveau.rafales?.find((r) => m.joueur.x > r.x && m.joueur.x < r.x + r.l);
  const t = m.t % RAFALE.periode;
  if (!zone || t > RAFALE.duree) return 0;
  if (t === 1) m.evenements.push({ type: 'rafale' });
  const prise = m.niveau.ventEnLair && m.joueur.auSol ? VENT_AU_SOL : 1;
  return zone.force * prise * Math.min(1, t / RAFALE.montee, (RAFALE.duree - t) / RAFALE.montee);
}

/** Une pierre en feu tombe du volcan (ou un boulet de la bordée d'en face), de biais, sur `cible`. */
export function tomberMeteore(
  m: Monde,
  cible: number,
  type: NonNullable<Niveau['pluie']> = 'meteore',
): void {
  // Au-delà du bord droit, un tir est oublié : elle naît toujours dans l'écran.
  lancer(
    m,
    type,
    Math.min(cible + 90, m.camera + m.largeurVue + 20),
    -40,
    cible,
    -1.5,
    METEORE.gravite,
  );
}

/** Un tonneau dévale le pont vers la gauche. */
export function roulerTonneau(m: Monde, x: number): void {
  const { vitesse, vie } = TONNEAU;
  ajouterTir(m, {
    type: 'tonneau',
    ami: false,
    x,
    y: SOL - TONNEAU.r - 26,
    vx: -vitesse,
    vy: 0,
    g: 0.3,
    reste: 600,
    roule: true,
    vie,
  });
}

/** Une poutre attend hors de l'écran, le temps d'un coup de sifflet, puis file au-dessus du toit. */
export function lancerPoutre(m: Monde): void {
  ajouterTir(m, {
    type: 'poutre',
    ami: false,
    x: m.camera + m.largeurVue + POUTRE.l / 2 + 10,
    y: SOL - POUTRE.altitude,
    vx: -POUTRE.vitesse,
    vy: 0,
    g: 0,
    reste: POUTRE.alerte,
    touches: [],
  });
  m.evenements.push({ type: 'sifflet' });
}

/** Le mur de lave avance sans courir : il avale tout, et pousse le héros devant lui. */
function avancerCoulee(m: Monde): void {
  const { coulee } = m.niveau;
  const j = m.joueur;
  if (!coulee) return;
  if (m.coulee === null) {
    // Jamais pendant qu'une arène d'avant bloque l'écran : on ne pourrait pas fuir.
    const arene = m.niveau.arenes[m.arenesFaites];
    if (j.x < coulee.de || j.x > coulee.a || (arene && arene.x < coulee.de)) return;
    m.coulee = m.camera - COULEE.retard;
    m.evenements.push({ type: 'coulee', train: m.niveau.trou === 'wagons' });
  }
  const front = Math.max(m.coulee + coulee.vitesse, m.camera - COULEE.retard);
  m.coulee = Math.min(coulee.a, front);
  for (const o of m.obstacles) if (o.x < m.coulee + 40) o.vie = 0;
  for (const e of m.ennemis) if (e.x < m.coulee) frapper(m, e, 99, false);
  if (j.x - 12 > m.coulee) return;
  blesser(m, 1, -1);
  j.x = m.coulee + 12;
}

/** Pris par l'air ou un champignon, Poupi ne glisse plus : sans sol, sa glissade ne finirait pas. */
function finirGlisse(j: Joueur): void {
  if (j.heros === 'poupi') j.elan = 0;
}

export function avancerPieges(m: Monde): void {
  const j = m.joueur;
  m.vent = rafale(m);
  avancerCoulee(m);
  if (m.t % METEORE.periode === 0 && m.niveau.meteores?.some((z) => j.x > z.x && j.x < z.x + z.l))
    tomberMeteore(m, j.x + [0, 95, -80, 50, 170][(m.t / METEORE.periode) % 5]!, m.niveau.pluie);
  // Jamais pendant une arène : l'écran est bloqué, il surgirait sur le héros collé au bord.
  if (
    !m.arene &&
    m.t % TONNEAU.periode === 0 &&
    m.niveau.tonneaux?.some((z) => j.x > z.x && j.x < z.x + z.l)
  )
    roulerTonneau(m, m.camera + m.largeurVue + 20);
  for (const x of m.niveau.souffles ?? []) {
    if (Math.abs(j.x - x) > SOUFFLE.l || j.y < SOL - SOUFFLE.h || j.y > SOL || m.avant.bas)
      continue;
    if (j.auSol) m.evenements.push({ type: 'rafale' });
    finirGlisse(j);
    j.vy = Math.max(-SOUFFLE.max, j.vy - SOUFFLE.pousse);
    j.auSol = false;
    j.enLair = TOLERANCE_BORD + 1;
    j.sautsFaits = 1;
  }
  for (const r of m.ressorts) {
    r.t++;
    const dessus = Math.abs(j.x - r.x) < RESSORT.l && j.y > SOL - RESSORT.h && j.y < SOL + 1;
    if (!dessus || j.auSol || j.vy < 1) continue;
    r.t = 0;
    finirGlisse(j);
    j.y = SOL - RESSORT.h;
    j.vy = -RESSORT.rebond;
    j.sautsFaits = 1;
    j.enLair = TOLERANCE_BORD + 1;
    m.evenements.push({ type: 'ressort', x: r.x, y: SOL - RESSORT.h });
  }
  const sous = m.niveau.poutres?.some((z) => j.x > z.x && j.x < z.x + z.l);
  // Jamais pendant qu'une draisine charge : il faudrait sauter et rester en bas à la fois.
  const charge = m.ennemis.some((e) => e.type === 'draisine' && e.etat === 'charge');
  if (sous && !charge && m.t % POUTRE.periode === 0) lancerPoutre(m);
  // Les croûtons du cuisinier finissent par fondre dans la soupe.
  if (m.plateformes.some((p) => p.reste !== undefined))
    m.plateformes = m.plateformes.filter((p) => p.reste === undefined || --p.reste > 0);
  for (const p of m.plateformes) {
    if (p.wagon) {
      const { de, a, periode } = p.wagon;
      const x = de + ((a - de) * (1 - Math.cos((2 * Math.PI * m.t) / periode))) / 2;
      // Il emmène le héros avec lui.
      const dedans = j.auSol && j.y === p.y && j.x > p.x - 8 && j.x < p.x + p.l + 8;
      if (dedans)
        j.x = Math.max(m.camera + 22, Math.min(m.camera + m.largeurVue - 22, j.x + x - p.x));
      p.x = x;
      continue;
    }
    if (!p.verre) continue;
    const dessus = j.auSol && j.y === p.y && j.x > p.x - 8 && j.x < p.x + p.l + 8;
    if (p.casse === 0) {
      if (!dessus) continue;
      m.evenements.push({ type: 'fissure', x: j.x, y: p.y });
    }
    p.casse++;
    if (p.casse === VERRE.tient + 1)
      m.evenements.push({ type: 'verre', x: p.x + p.l / 2, y: p.y, l: p.l });
    else if (p.casse > VERRE.tient + VERRE.revient) p.casse = 0;
  }
  for (const s of m.stalactites) {
    if (s.t === 0) {
      if (Math.abs(j.x - s.x) > STALACTITE.portee) continue;
      m.evenements.push({ type: 'fissure', x: s.x, y: STALACTITE.pointe - 30 });
    }
    if (s.t > STALACTITE.tremble) continue;
    if (++s.t > STALACTITE.tremble) tomberStalactite(m, s.x, STALACTITE.pointe);
  }
  for (const p of m.niveau.presses ?? [])
    if (p.x > m.camera - 60 && p.x < m.camera + m.largeurVue + 60)
      ecraser(m, p.x, avantPresse(m, p));
  for (const b of m.niveau.balanciers ?? []) {
    const { x, y } = boule(b, m.t);
    const r = BALANCIER.r - 5;
    if (toucheHeros(m, x, y, r, r)) blesser(m, 1, Math.sign(x - j.x) || 1);
  }
  // Les barrières brûlent du sol au plafond, au même rythme que les jets de gaz.
  const jets = (m.niveau.flammes ?? []).map((f) => ({ ...f, h: FLAMME.h }));
  const barrieres = (m.niveau.barrieres ?? []).map((f) => ({ ...f, h: SOL }));
  for (const f of [...jets, ...barrieres]) {
    if (f.x < m.camera - 40 || f.x > m.camera + m.largeurVue + 40 || avantFlamme(m, f) > 0)
      continue;
    if (toucheHeros(m, f.x, SOL - f.h / 2, FLAMME.l / 2 - 4, f.h / 2 - 6))
      blesser(m, 1, Math.sign(f.x - j.x) || 1);
    // Les légumes grillent aussi : les attirer là est une bonne idée.
    if (m.t % 20 > 0) continue;
    for (const e of m.ennemis) {
      const { l, boss } = ENNEMIS[e.type];
      if (!boss && Math.abs(e.x - f.x) < (l + FLAMME.l) / 2 && e.y > SOL - f.h)
        frapper(m, e, 1, false);
    }
  }
}

/** `cible` : marquée au sol quand rien d'autre ne prévient. */
export function tomberStalactite(m: Monde, x: number, y: number, cible?: number): void {
  ajouterTir(m, {
    type: 'stalactite',
    ami: false,
    x,
    y,
    vx: 0,
    vy: 0,
    g: cible === undefined ? STALACTITE.gravite : 0.11,
    reste: 400,
    touches: [],
    ...(cible !== undefined && { cible }),
  });
}
