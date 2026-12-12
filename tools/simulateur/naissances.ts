/**
 * Simulateur J2+ : le nid à préparer, les naissances et le carnet.
 * Lance : node tools/simulateur/naissances.ts [parties] [minutes] [capacite]
 * Tous les chiffres viennent de packages/content ; seul le « comportement du joueur »
 * (délais, réussite au mini-défi) est une hypothèse du simulateur, notée ci-dessous.
 * Ce fichier sert de référence lisible pour la règle de tirage décrite dans
 * docs/game-design.md (section 6.5) : la vraie règle vit dans packages/game-core.
 */
import type { RareteId, TypeId } from '../../packages/content/src/index.ts';
import { contenu } from './contenu.ts';
import {
  hasard,
  recette,
  taillePortee,
  typeDe,
  typeDuBebe,
  enFamille,
  type Cochon,
} from './tirage.ts';

const { DUO_DEPART, HEROS, RARETES, REPRODUCTION: R, TYPES } = contenu;

/* Hypothèses sur l'enfant qui joue (pas des chiffres de jeu). */
const JOUEUR = {
  /** Temps avant de préparer le nid quand il est plat (au début, puis après chaque naissance). */
  delaiMinutes: 1,
  /** Chance de réussir le mini-défi à chaque essai. */
  reussiteMiniDefi: 0.7,
  /**
   * Depuis le 12/12 (règle de Fabio) : raté = on rejoue, le nid reste plat tant que le
   * défi n'est pas réussi. Durée d'un essai (défi + écran de fin), en minutes.
   */
  essaiMinutes: 0.25,
  /** Après un raté, chance que l'enfant appuie sur « Passer » au lieu de « Rejouer ». */
  passeApresRate: 0.2,
  /** Chance que les deux parents soient « très contents ». */
  tresContent: 0.5,
};

const [parties = 5000, dureeMinutes = 60, capacite = R.capaciteCabane] = process.argv
  .slice(2)
  .map(Number);

interface Resultat {
  premiereNaissance?: number;
  pleine?: number;
  obtenu: Map<TypeId, number>;
  bebes: number;
  raretes: Record<RareteId, number>;
  naissances: number;
  /** Minutes où le nid préparé attend faute de duo possible hors famille (cabane non pleine). */
  attenteSansCopains: number;
  /** Essais de mini-défi et essais ratés. */
  essais: number;
  rates: number;
}

function partie(graine: number): Resultat {
  const h = hasard(graine);
  const cochons: Cochon[] = DUO_DEPART.map((id, i) => ({
    id: i,
    parents: [],
    type: id,
    sexe: HEROS.find((x) => x.id === id)!.sexe,
    neLe: -1e9,
    pauseJusque: 0,
  }));
  const res: Resultat = {
    obtenu: new Map(DUO_DEPART.map((id) => [id, 0])),
    bebes: 0,
    naissances: 0,
    attenteSansCopains: 0,
    essais: 0,
    rates: 0,
    raretes: { commun: 0, 'peu-commun': 0, rare: 0, epique: 0, legendaire: 0 },
  };
  // Le nid est plat au départ : l'enfant le prépare au bout de `delaiMinutes`.
  let nidPrepareA = JOUEUR.delaiMinutes;
  /** Nid préparé (toujours après une réussite, donc toujours avec le bonus). */
  let nidPrepare = false;
  let enCours: { a: Cochon; b: Cochon; fin: number; bonus: boolean; mult: number } | undefined;
  for (let t = 0; t <= dureeMinutes; t += 0.25) {
    if (enCours && t >= enCours.fin) {
      const { a, b, bonus, mult } = enCours;
      const n = Math.min(taillePortee(bonus, h), capacite - cochons.length);
      for (let i = 0; i < n; i++) {
        const type = typeDuBebe(a.type, b.type, mult, h);
        cochons.push({
          id: cochons.length,
          parents: [a.id, b.id],
          type,
          sexe: h() < 0.5 ? 'male' : 'femelle',
          neLe: t,
          pauseJusque: 0,
        });
        res.bebes++;
        res.raretes[typeDe(type).rarete]++;
        if (!res.obtenu.has(type)) res.obtenu.set(type, t);
      }
      res.naissances++;
      res.premiereNaissance ??= t;
      if (cochons.length >= capacite) res.pleine ??= t;
      a.pauseJusque = b.pauseJusque = t + R.pauseMinutes;
      enCours = undefined;
      // Le nid redevient plat : l'enfant le repréparera.
      nidPrepareA = t + JOUEUR.delaiMinutes;
    }
    if (enCours) continue;
    // L'enfant prépare le nid (mini-défi) dès qu'il le peut. Raté : il rejoue (un essai
    // plus tard) ou passe (le nid reste plat, il revient au bout de `delaiMinutes`).
    if (!nidPrepare) {
      if (t < nidPrepareA) continue;
      res.essais++;
      if (h() < JOUEUR.reussiteMiniDefi) nidPrepare = true;
      else {
        res.rates++;
        nidPrepareA = t + (h() < JOUEUR.passeApresRate ? JOUEUR.delaiMinutes : JOUEUR.essaiMinutes);
        continue;
      }
    }
    if (cochons.length >= capacite) continue;
    const dispo = cochons.filter((c) => t - c.neLe >= R.adulteMinutes && t >= c.pauseJusque);
    const duos: [Cochon, Cochon][] = [];
    for (const m of dispo.filter((c) => c.sexe === 'male'))
      for (const f of dispo.filter((c) => c.sexe === 'femelle'))
        if (!enFamille(m, f)) duos.push([m, f]);
    if (!duos.length) {
      // Bloqué par la famille seulement si, sans cette règle, un duo aurait été possible.
      const males = dispo.filter((c) => c.sexe === 'male').length;
      const femelles = dispo.filter((c) => c.sexe === 'femelle').length;
      if (males && femelles) res.attenteSansCopains += 0.25;
      continue;
    }
    // L'enfant câline un duo qui a une recette encore inconnue (priorité du câlin récent).
    const malin = duos.filter(([m, f]) => {
      const r = recette(m.type, f.type);
      return r && !res.obtenu.has(r.resultat);
    });
    const choix = (malin.length ? malin : duos)[Math.floor(h() * (malin.length || duos.length))]!;
    const bonus = true;
    nidPrepare = false;
    const mult =
      (bonus ? R.miniDefiReussi.multiplicateurSurprise : 1) *
      (h() < JOUEUR.tresContent ? R.tresContent.multiplicateurSurprise : 1);
    enCours = { a: choix[0], b: choix[1], fin: t + R.gestationMinutes, bonus, mult };
  }
  return res;
}

const runs = Array.from({ length: parties }, (_, i) => partie(i + 1));
const mediane = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};
const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
const min = (x: number) => (Number.isNaN(x) ? '-' : `${x.toFixed(1)} min`);

console.log(
  `Simulation J2+ (nid à préparer, jamais en famille) : ${parties} parties de ${dureeMinutes} min, cabane de ${capacite} places`,
);
console.log(
  `Joueur supposé : prépare le nid ${JOUEUR.delaiMinutes} min après qu'il se vide, mini-défi réussi ${pct(JOUEUR.reussiteMiniDefi)} par essai (raté : rejoue, ou passe ${pct(JOUEUR.passeApresRate)}), très content ${pct(JOUEUR.tresContent)}`,
);
console.log(
  `Essais de mini-défi par partie : ${(runs.reduce((a, r) => a + r.essais, 0) / parties).toFixed(2)}, dont ratés : ${(runs.reduce((a, r) => a + r.rates, 0) / parties).toFixed(2)}`,
);
console.log(
  `1re naissance (médiane) : ${min(mediane(runs.map((r) => r.premiereNaissance ?? NaN)))}`,
);
const pleines = runs.filter((r) => r.pleine !== undefined);
console.log(
  `Cabane pleine : ${pct(pleines.length / parties)} des parties, médiane ${min(mediane(pleines.map((r) => r.pleine!)))}`,
);
const totalBebes = runs.reduce((a, r) => a + r.bebes, 0);
console.log(
  `Naissances par partie : ${(runs.reduce((a, r) => a + r.naissances, 0) / parties).toFixed(2)}, bébés : ${(totalBebes / parties).toFixed(2)}`,
);
console.log(
  `Nid prêt mais sans copains possibles (famille) : ${(runs.reduce((a, r) => a + r.attenteSansCopains, 0) / parties).toFixed(1)} min par partie en moyenne`,
);
console.log('\nRaretés des bébés :');
for (const r of RARETES) {
  const n = runs.reduce((a, x) => a + x.raretes[r.id], 0);
  console.log(`  ${r.libelle.padEnd(12)} ${pct(n / totalBebes)}`);
}
console.log('\nTypes (part des parties où il est obtenu, temps médian quand il l’est) :');
for (const t of TYPES.filter((x) => x.obtenable)) {
  const temps = runs.map((r) => r.obtenu.get(t.id)).filter((x): x is number => x !== undefined);
  console.log(
    `  ${t.nom.padEnd(12)} ${pct(temps.length / parties).padStart(8)}   ${min(mediane(temps))}`,
  );
}
const pages = runs.map((r) => r.obtenu.size);
console.log(
  `\nPages du carnet à la fin (médiane) : ${mediane(pages)} / ${TYPES.length} (${Math.floor((mediane(pages) / TYPES.length) * 100)} %)`,
);
