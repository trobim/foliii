/**
 * La maison en modules, côté interface (décisions de Fabio, 19 décembre 2026) : ce que montrent
 * le menu de la cabane, le tiroir « Construire » et le fantôme de pose. Sans écran ni Three.js
 * (testé seul). Les règles (où poser, prix, étages, liaison) restent dans game-core : on ne fait
 * ici que lire ses réponses (`verifierModule`, `posesPossibles`, `etagesDebloques`…).
 *
 * Le geste, pour un enfant : « Touche la maison, Construire, choisis une sorte. Les places
 * possibles brillent : touche-en une, c'est posé. Ou glisse le fantôme, puis Poser. »
 */
import {
  ETAGES_MAISON,
  GRILLE,
  MODULES_MAISON,
  TEXTES_MAISON,
  modeleModule,
  type EtageMaison,
  type ModeleModule,
  type SorteModule,
} from '@foliii/content';
import {
  etagesDebloques,
  modulesMaison,
  modulesOfferts,
  niveauDe,
  posesPossibles,
  texteDe,
  verifierModule,
  type CaseFerme,
  type Ferme,
  type ModuleMaison,
  type PlaceModule,
} from '@foliii/game-core';
import { remplir } from './textes';

/** Les textes de la maison (tous dans @foliii/content). */
export const TM = TEXTES_MAISON;

export const ETAGES: readonly EtageMaison[] = [1, 2, 3];

/** Le nombre d'étages de la maison (1 tant qu'aucun module n'est posé en hauteur). */
export function hauteurMaison(ferme: Ferme): EtageMaison {
  let h: EtageMaison = 1;
  for (const m of modulesMaison(ferme)) if (m.etage > h) h = m.etage;
  return h;
}

/** Libellé d'un bouton d'étage : « Étage 2 ». */
export const nomEtage = (etage: EtageMaison): string => remplir(TM.menu.etage, { etage });

/** Le module posé qui porte cet id (« m3 »), ou `undefined` (la cabane, un module disparu). */
export function moduleDe(ferme: Ferme, id: string): ModuleMaison | undefined {
  return modulesMaison(ferme).find((m) => m.id === id);
}

/** Nom accessible d'un module posé : « Chambre, étage 2 ». */
export function nomModule(m: Pick<ModuleMaison, 'sorte' | 'etage'>): string {
  return remplir(TM.menu.module, { nom: modeleModule(m.sorte).nom, etage: m.etage });
}

/* ------------------------------------------------------------------ le tiroir */

/**
 * Une carte du tiroir : la sorte, son modèle et ce que la carte montre sous le nom :
 * - 'verrou' : cadenas et « Niveau n » (sorte pas encore débloquée) ;
 * - 'offert' : « Offert » (un module offert attend, anciens joueurs) ;
 * - 'prix' : le prix en pièces (`assez` : le joueur peut le payer).
 */
export type CarteTiroir =
  | { sorte: SorteModule; modele: ModeleModule; etat: 'verrou'; niveau: number }
  | { sorte: SorteModule; modele: ModeleModule; etat: 'offert' }
  | { sorte: SorteModule; modele: ModeleModule; etat: 'prix'; assez: boolean };

/** Les cartes du tiroir, dans l'ordre de MODULES_MAISON. */
export function cartesTiroir(ferme: Ferme): CarteTiroir[] {
  const niveau = niveauDe(ferme.xp).niveau;
  const offerts = modulesOfferts(ferme);
  return MODULES_MAISON.map((modele) => {
    const sorte = modele.sorte;
    if (niveau < modele.niveau) return { sorte, modele, etat: 'verrou', niveau: modele.niveau };
    if (offerts > 0) return { sorte, modele, etat: 'offert' };
    return { sorte, modele, etat: 'prix', assez: ferme.pieces >= modele.prix };
  });
}

/** Ce qu'une carte du tiroir dit sous le nom (lu aussi par les lecteurs d'écran). */
export function ligneCarte(c: CarteTiroir): string {
  if (c.etat === 'verrou') return remplir(TM.menu.cadenas, { n: c.niveau });
  if (c.etat === 'offert') return TM.menu.offert;
  return String(c.modele.prix);
}

/** Un bouton d'étage du tiroir : ouvert, ou verrouillé avec le niveau qui l'ouvre. */
export interface EtageTiroir {
  etage: EtageMaison;
  ouvert: boolean;
  niveau: number;
}

/** Les trois étages du tiroir (le 1 toujours ouvert). */
export function etagesTiroir(ferme: Ferme): EtageTiroir[] {
  const ouverts = etagesDebloques(ferme);
  return ETAGES.filter((e) => e <= ETAGES_MAISON.max).map((etage) => ({
    etage,
    ouvert: ouverts.includes(etage),
    niveau: ETAGES_MAISON.niveau[etage],
  }));
}

/** Toucher un étage verrouillé : « L'étage 2 s'ouvre au niveau 6. Encore un effort ! » */
export const texteEtageVerrouille = (e: EtageTiroir): string =>
  remplir(TM.refus.etageVerrouille, { etage: e.etage, n: e.niveau });

/* ------------------------------------------------------------------ le fantôme */

/** Le module que l'enfant s'apprête à poser (coin et étage dans le repère des poses). */
export interface Visee {
  sorte: SorteModule;
  i: number;
  j: number;
  etage: EtageMaison;
}

/** Verdict de game-core pour le fantôme, avec le texte du refus prêt à afficher. */
export function verdictFantome(
  ferme: Ferme,
  v: Visee,
): { ok: true } | { ok: false; texte: string } {
  const r = verifierModule(ferme, v);
  return r.ok ? { ok: true } : { ok: false, texte: texteDe(r.message) };
}

/**
 * Aucune place ne brille pour cette sorte à cet étage : pourquoi, en une phrase de game-core.
 * On demande à `verifierModule` une pose sur la cabane de base (étage 1 : sol plein, tunnels au
 * maximum, sorte verrouillée passent avant les cases ; étages 2 et 3 : étage fermé, tunnel en
 * hauteur, plus de support libre).
 */
export function texteSansPlace(ferme: Ferme, sorte: SorteModule, etage: EtageMaison): string {
  const c = ferme.disposition.cabane;
  const r = verifierModule(ferme, { sorte, i: c.i, j: c.j, etage });
  return r.ok ? TM.refus.casePrise : texteDe(r.message);
}

/** Les places qui brillent (game-core `posesPossibles`). */
export const placesDe = (ferme: Ferme, sorte: SorteModule, etage: EtageMaison): PlaceModule[] =>
  posesPossibles(ferme, sorte, etage);

/** Un point de la scène, en cases (fractionnaires) du repère des poses. */
export function enCases(sol: { x: number; z: number }): { fi: number; fj: number } {
  return { fi: sol.x + GRILLE.colonnes / 2, fj: sol.z + GRILLE.rangees / 2 };
}

/** Le coin d'un module de cette sorte centré au plus près du point (cases fractionnaires). */
export function coinCentre(sorte: SorteModule, fi: number, fj: number): CaseFerme {
  const { largeur, profondeur } = modeleModule(sorte).taille;
  return { i: Math.round(fi - largeur / 2), j: Math.round(fj - profondeur / 2) };
}

/** Le point (cases fractionnaires) est-il sur l'emprise de ce module (avec une petite marge) ? */
export function surEmprise(
  sorte: SorteModule,
  coin: CaseFerme,
  fi: number,
  fj: number,
  marge = 0.25,
): boolean {
  const { largeur, profondeur } = modeleModule(sorte).taille;
  return (
    fi >= coin.i - marge &&
    fi <= coin.i + largeur + marge &&
    fj >= coin.j - marge &&
    fj <= coin.j + profondeur + marge
  );
}

/**
 * La place qui brille sous le doigt : celle dont l'emprise contient le point, la plus proche de
 * son centre s'il y en a plusieurs. `null` : le doigt n'est sur aucune.
 */
export function placeSousDoigt(
  sorte: SorteModule,
  places: readonly PlaceModule[],
  fi: number,
  fj: number,
): PlaceModule | null {
  const { largeur, profondeur } = modeleModule(sorte).taille;
  let meilleure: PlaceModule | null = null;
  let distance = Infinity;
  for (const p of places) {
    if (!surEmprise(sorte, p, fi, fj, 0)) continue;
    const d = (p.i + largeur / 2 - fi) ** 2 + (p.j + profondeur / 2 - fj) ** 2;
    if (d < distance) {
      meilleure = p;
      distance = d;
    }
  }
  return meilleure;
}

/** Centre au sol (x, z de la scène) du fantôme : pour y poser son message et ses boutons. */
export function centreFantome(v: Visee): { x: number; z: number } {
  const { largeur, profondeur } = modeleModule(v.sorte).taille;
  return {
    x: v.i + largeur / 2 - GRILLE.colonnes / 2,
    z: v.j + profondeur / 2 - GRILLE.rangees / 2,
  };
}

/**
 * Le message après « Ranger » : le texte de game-core (`messages.range` avec les pièces rendues,
 * `rangeOffert`, ou un refus doux : `porteUnEtage`, `couperait`).
 */
export { texteDe as texteMaison };
