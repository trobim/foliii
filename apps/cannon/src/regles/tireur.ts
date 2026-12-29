import { longueur } from './exact';
import type { Hasard } from './hasard';
import { canonActif } from './partie';
import { BLOC, FORCE_MIN, LARGEUR, SORTES, VENTILATEUR_COMPRIS } from './reglages';
import { courseDe, surRoues } from './socle';
import type { Camp, Obus, Partie, Sorte, Visee } from './types';
import { creerObus, voler, type Air } from './vol';

interface Essai {
  v: Visee;
  /** À quelle distance du but il tombe. */
  loin: number;
}

/** Le champ de bataille comme il le comprend : pas de bouclier, et le ventilateur peu à peu. */
function ceQuIlSait(p: Partie, camp: Camp): Air {
  const lui = camp === 0 ? 1 : 0;
  const { ventilateur } = p.atouts[lui];
  if (!ventilateur) return { ...p, boucliers: [0, 0] };
  const compris = Math.min(1, p.tours[camp] / VENTILATEUR_COMPRIS);
  const atouts: Air['atouts'] = [...p.atouts];
  atouts[lui] = { ...atouts[lui], ventilateur: ventilateur * compris };
  return { ...p, boucliers: [0, 0], atouts };
}
/** Où tomberait cet obus. Les trous de la foreuse ne sont pas creusés pour de vrai. */
function essayer(p: Partie, camp: Camp, v: Visee, but: { x: number; y: number }): number {
  const air = ceQuIlSait(p, camp);
  const o: Obus = creerObus(air, camp, canonActif(p, camp), v);
  let ouvert = false;
  for (let i = 0; i < 700; i++) {
    const c = voler(air, o);
    if (!c || ['rebond', 'champignon', 'perce', 'porte'].includes(c.quoi)) continue;
    if (c.quoi === 'ouvre') {
      ouvert = true;
      o.sorte = 'pois';
      continue;
    }
    if (c.quoi === 'eau' || c.quoi === 'dehors') return 900;
    const d = longueur(o.x - but.x, o.y - but.y);
    // Une explosion contre l'autre base vaut mieux qu'un trou tout près dans la terre.
    return d + (c.quoi === 'roche' ? 25 : 0) + (ouvert ? 6 : 0);
  }
  return 900;
}

function meilleur(p: Partie, camp: Camp, sorte: Sorte, but: { x: number; y: number }): Essai {
  let m: Essai = { v: { sorte, angle: 0.8, force: 0.8 }, loin: Infinity };
  const voir = (angle: number, force: number): void => {
    const v = { sorte, angle, force: Math.min(1, force) };
    const loin = essayer(p, camp, v, but);
    if (loin < m.loin) m = { v, loin };
  };
  for (let a = 0.05; a <= 1.45; a += 0.1) for (let f = 0.45; f <= 1.001; f += 0.055) voir(a, f);
  for (const pas of [0.03, 0.01]) {
    const { angle, force } = m.v;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) voir(angle + i * pas, force + j * pas * 0.5);
  }
  return m;
}

/** Choisit un obus et une visée. `erreur` 0 : parfait. */
export function viser(p: Partie, camp: Camp, erreur: number, h: Hasard, auHasard = 0): Visee {
  const cible = p.blocs.filter((b) => b.camp !== camp);
  const cloche = cible.find((b) => b.matiere === 'cloche');
  const b = (h.tirer() < auHasard ? h.parmi(cible) : cloche) ?? cible[0];
  const but = b
    ? { x: b.x + BLOC / 2, y: b.y + BLOC / 2 }
    : { x: camp === 0 ? LARGEUR - 60 : 60, y: 190 };
  const choix = SORTES.filter(
    (s) => s !== 'guide' && (s === 'boulet' || (p.munitions[camp][s] ?? 0) > 0),
  );
  // Un obus au hasard, et le boulet : le plus sûr des deux.
  const essais = [...new Set<Sorte>([h.parmi(choix), 'boulet'])].map((s) =>
    meilleur(p, camp, s, but),
  );
  // Tout est bouché : on perce.
  if (Math.min(...essais.map((e) => e.loin)) > 60 && choix.includes('foreuse'))
    essais.push(meilleur(p, camp, 'foreuse', but));
  const premier = essais[0]!;
  const m = essais.reduce((x, y) => (y.loin < x.loin - 14 ? y : x), premier).v;
  const bruit = (): number => h.tirer() + h.tirer() - 1;
  return {
    sorte: m.sorte,
    angle: m.angle + bruit() * erreur * 0.16,
    force: Math.max(FORCE_MIN * 2, Math.min(1, m.force + bruit() * erreur * 0.13)),
  };
}

/** Où ce camp roulerait avant de tirer : un tour sur deux, il change de place. */
export function choisirPlace(p: Partie, camp: Camp, h: Hasard): number {
  if (!surRoues(p.niveau) || h.tirer() < 0.5) return p.roule[camp];
  const [min, max] = courseDe(p.niveau, camp);
  return Math.round(min + h.tirer() * (max - min));
}

/** Les renards s'approchent à chaque tir manqué. */
export const erreurDesRenards = (p: Partie): number =>
  p.niveau.erreur * Math.max(0.45, 1 - p.tours[1] * 0.07);
