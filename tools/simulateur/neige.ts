/**
 * Simulateur J7 : apprivoiser les Givre et Poupi au Mont Givre (NEIGE dans packages/content).
 * Lance : node tools/simulateur/neige.ts [essais]
 *
 * Questions :
 * - Combien de gestes (et de secondes) pour remplir la jauge, selon la façon de jouer ?
 * - Combien de fois le Givre recule-t-il, ou « connaît déjà ce tour » ?
 * - Combien de Givre par jour et par semaine, quand arrive Poupi, combien de pièces si on les
 *   confie aux villageois ?
 * Les chiffres de jeu viennent de packages/content ; seuls les « enfants » ci-dessous (façons de
 * jouer, temps de réflexion) sont des hypothèses. La vraie règle vit dans packages/game-core.
 */
import type {
  GainsGestes,
  GesteId,
  HumeurGivreId,
  NourritureId,
  ResultatGeste,
} from '../../packages/content/src/index.ts';
import { contenu } from './contenu.ts';

const { NEIGE, HUMEURS, GESTES, TYPES, MARCHE, CHAMPIGNONS } = contenu;

const essais = Number(process.argv[2] ?? 20000);

/* Hasard reproductible (mulberry32). */
function hasard(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Cible {
  gains: GainsGestes;
  preferee: NourritureId;
  flocons: number;
}

/** La règle de NEIGE (commentaire au-dessus de NEIGE dans neige.ts). */
function geste(
  cible: Cible,
  g: GesteId,
  nourriture: NourritureId,
  precedent: GesteId | undefined,
): { gain: number; resultat: ResultatGeste } {
  const c = NEIGE.confiance;
  if (g === 'offrir' && nourriture === 'champignons-exotiques')
    return { gain: c.champignon, resultat: 'champignon' };
  if (g === precedent) return { gain: c.repete, resultat: 'dejaFait' };
  let gain = cible.gains[g];
  if (g === 'offrir' && nourriture !== cible.preferee) {
    gain = Math.max(0, gain + c.autreNourriture);
    if (gain === 0) return { gain: 0, resultat: 'pasSonTruc' };
  }
  gain = Math.max(-c.reculeMax, gain);
  const resultat = gain >= 2 ? 'adore' : gain === 1 ? 'aime' : gain === 0 ? 'bof' : 'recule';
  return { gain, resultat };
}

/* Façons de jouer (hypothèses). */
type Enfant = {
  nom: string;
  /** Chance de jouer le meilleur geste possible (sinon un geste au hasard). */
  lit: number;
  /** Chance de choisir la bonne nourriture quand il offre. */
  bonneNourriture: number;
  /** Champignons utilisés au début (pris dans le stock). */
  champignons: number;
};

const ENFANTS: Enfant[] = [
  { nom: 'au hasard (ne lit rien)', lit: 0, bonneNourriture: 1 / 3, champignons: 0 },
  { nom: 'lit un peu (1 fois sur 2)', lit: 0.5, bonneNourriture: 0.6, champignons: 0 },
  { nom: 'lit bien (9 fois sur 10)', lit: 0.9, bonneNourriture: 0.9, champignons: 0 },
  { nom: 'malin (toujours le meilleur)', lit: 1, bonneNourriture: 1, champignons: 0 },
  { nom: 'malin + 1 champignon', lit: 1, bonneNourriture: 1, champignons: 1 },
];

const REFLEXION_S = 2;
const dureeGeste = (g: GesteId) =>
  (g === 'attendre' ? NEIGE.tempo.attendreMs : NEIGE.tempo.gesteMs) / 1000 + REFLEXION_S;

function apprivoiser(cible: Cible, e: Enfant, r: () => number) {
  let confiance = 0;
  let precedent: GesteId | undefined;
  let gestes = 0;
  let secondes = 0;
  let reculs = 0;
  let dejaFaits = 0;
  let champis = e.champignons;
  while (confiance < cible.flocons && gestes < 200) {
    let g: GesteId;
    let n: NourritureId = r() < e.bonneNourriture ? cible.preferee : 'granules';
    if (champis > 0) {
      g = 'offrir';
      n = 'champignons-exotiques';
      champis -= 1;
    } else if (r() < e.lit) {
      // Le meilleur geste différent du précédent.
      g = [...GESTES]
        .filter((x) => x !== precedent)
        .sort((a, b) => cible.gains[b] - cible.gains[a])[0]!;
      n = cible.preferee;
    } else {
      g = GESTES[Math.floor(r() * GESTES.length)]!;
    }
    const { gain, resultat } = geste(cible, g, n, precedent);
    if (resultat === 'recule') reculs += 1;
    if (resultat === 'dejaFait') dejaFaits += 1;
    confiance = Math.min(cible.flocons, Math.max(0, confiance + gain));
    precedent = g;
    gestes += 1;
    secondes += dureeGeste(g);
  }
  return { gestes, secondes, reculs, dejaFaits };
}

const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};

const givre = TYPES.find((t) => t.id === NEIGE.typeSauvage)!;
const poupi = TYPES.find((t) => t.id === NEIGE.poupi.type)!;

function bilan(titre: string, tirerCible: (r: () => number) => Cible) {
  console.log(`\n${titre}`);
  for (const e of ENFANTS) {
    const r = hasard(42);
    const g: number[] = [];
    const s: number[] = [];
    let reculs = 0;
    let dejaFaits = 0;
    for (let i = 0; i < essais; i++) {
      const x = apprivoiser(tirerCible(r), e, r);
      g.push(x.gestes);
      s.push(x.secondes);
      reculs += x.reculs;
      dejaFaits += x.dejaFaits;
    }
    const total = g.reduce((a, b) => a + b, 0);
    console.log(
      `  ${e.nom.padEnd(30)} gestes médiane ${quantile(g, 0.5)}, 90 % ≤ ${quantile(g, 0.9)}, ` +
        `max ${Math.max(...g)} ; temps médian ${Math.round(quantile(s, 0.5))} s ` +
        `(90 % ≤ ${Math.round(quantile(s, 0.9))} s) ; reculs ${((100 * reculs) / total).toFixed(1)} % ` +
        `des gestes, « déjà fait » ${((100 * dejaFaits) / total).toFixed(1)} %`,
    );
  }
}

bilan(`Un Givre (${NEIGE.flocons} flocons, caractère au hasard), ${essais} essais :`, (r) => {
  const h = HUMEURS[Math.floor(r() * HUMEURS.length)]!;
  return { gains: h.gains, preferee: givre.nourriturePreferee, flocons: NEIGE.flocons };
});

for (const id of HUMEURS.map((h) => h.id) as HumeurGivreId[]) {
  const h = HUMEURS.find((x) => x.id === id)!;
  const r = hasard(7);
  const g: number[] = [];
  for (let i = 0; i < essais; i++)
    g.push(
      apprivoiser(
        { gains: h.gains, preferee: givre.nourriturePreferee, flocons: NEIGE.flocons },
        ENFANTS[0]!,
        r,
      ).gestes,
    );
  console.log(`    au hasard, un ${id} : médiane ${quantile(g, 0.5)} gestes`);
}

bilan(`Poupi (${NEIGE.poupi.flocons} flocons, aime le ${poupi.nourriturePreferee}) :`, () => ({
  gains: NEIGE.poupi.gains,
  preferee: poupi.nourriturePreferee,
  flocons: NEIGE.poupi.flocons,
}));

/* Le rythme des adoptions (deux visites par jour, à 8 h et à 17 h, à partir du jour 1). */
const { stockDepart, stockMax, rechargeMs } = NEIGE.adoptions;
const H = 3_600_000;
let stock = stockDepart;
let prochaine = Infinity;
let adoptes = 0;
let poupiJour = 0;
const parJour: number[] = [];
for (let jour = 0; jour < 7; jour++) {
  let ceJour = 0;
  for (const heure of [8, 17]) {
    const t = (jour * 24 + heure) * H;
    while (stock < stockMax && prochaine <= t) {
      stock += 1;
      prochaine = stock < stockMax ? prochaine + rechargeMs : Infinity;
    }
    while (stock > 0) {
      if (stock === stockMax) prochaine = t + rechargeMs;
      stock -= 1;
      adoptes += 1;
      ceJour += 1;
    }
    if (!poupiJour && adoptes >= NEIGE.poupi.givreAvant) poupiJour = jour + 1;
  }
  parJour.push(ceJour);
}
const prix = MARCHE.prix.epique;
console.log(
  `\nRythme (2 visites par jour, 8 h et 17 h) : Givre par jour ${parJour.join(', ')} ` +
    `(${adoptes} en 7 jours) ; Poupi le jour ${poupiJour}.`,
);
console.log(
  `Si tous les Givre sont confiés : ${prix} pièces chacun (jusqu'à ` +
    `${Math.round(prix * (1 + MARCHE.bonusCommandePourcent / 100) * (1 + MARCHE.bonusTresContentPourcent / 100))} ` +
    `avec commande et très content), soit ~${prix * 2} pièces par jour au prix de base.`,
);
console.log(
  `XP : ${NEIGE.recompenses.givre.xp} par Givre, ${NEIGE.recompenses.poupi.xp} pour Poupi ; ` +
    `première visite (2 Givre + Poupi) = ${2 * NEIGE.recompenses.givre.xp + NEIGE.recompenses.poupi.xp} XP, ` +
    `${NEIGE.recompenses.poupi.pieces} pièces. Champignons : stock ${CHAMPIGNONS.stockMax}, ` +
    `+1 toutes les ${CHAMPIGNONS.rechargeHeures} h.`,
);
