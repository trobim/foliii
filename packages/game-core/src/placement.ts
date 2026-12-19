import {
  ARBRES_POTS,
  ACCES_FIXES_PAR_TAILLE,
  CABANE_DEPART_PAR_TAILLE,
  CABANE_NIVEAUX,
  CABANE_PAR_NIVEAU,
  CASES_INTERDITES_PAR_TAILLE,
  FERME_GRILLE,
  OBJETS_DEPLACABLES,
  NIDS,
  TAILLES_FERME,
  bornesGrille,
  estArbrePot,
  estParcelle,
  PARCELLES,
  type AchatId,
  type CoteAcces,
  type ObjetDeplacable,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
import { tailleGrille } from './achats';
import {
  bandesFerme,
  bandesParCote,
  estExtension,
  rectangleAvec,
  repereArbre,
  repereParcelle,
  type BandesParCote,
} from './extensions';
import { caseTournee, casesSolModules, maisonTournee, modulesDe } from './maisonCases';
import { nidDe } from './nids';
import type { CaseFerme, Disposition, Ferme, Message, Pose } from './types';

/*
 * Placement libre des objets de la ferme (v6), avec rotation et « physique » (Fabio,
 * 12 décembre 2026). Règle pour un enfant : « Appuie longtemps sur un objet, glisse-le sur une
 * case verte, lâche : il reste là. Touche Tourner pour le faire pivoter. Tu ne peux pas le poser
 * là où il boucherait le passage des cochons. »
 *
 * Données : packages/content (placement.ts). Une pose = le coin de l'objet aux plus petits i et j,
 * et sa rotation (quarts de tour horaires vus de dessus) ; aux rotations 1 et 3, largeur et
 * profondeur s'échangent, et les côtés d'accès tournent avec l'objet.
 *
 * La ferme grandit d'un anneau de cases à chaque évolution de la cabane (`tailleGrille` : 8, 10,
 * 12, 14). Le repère des poses ne bouge pas : la ferme de côté T va de −d à 7 + d en i et en j
 * (d = (T − 8) / 2, `bornesGrille` de content), et le décor de chaque taille est dans
 * CASES_INTERDITES_PAR_TAILLE et ACCES_FIXES_PAR_TAILLE. Toutes les règles lisent la taille de la
 * ferme (`plateauDe`).
 *
 * Extensions (13 décembre 2026) : la ferme est un RECTANGLE, la ferme de la cabane plus les
 * bandes achetées (`rectangleFerme`, extensions.ts). Le placement vaut partout dedans. Un point
 * fixe sur un bord de la ferme de la cabane (le portillon, sur le bord avant) suit ce bord quand
 * une bande s'y ajoute (`portillonDe`). Les bacs du potager (`PARCELLES`) et les grands pots du
 * verger (`ARBRES_POTS`) sont des objets déplaçables (19 décembre 2026), posés dans leur bande à
 * l'achat.
 *
 * « Atteignable » (docs/game-design.md 9.1) : remplissage 4 directions depuis le portillon ;
 * murs = les cases des objets présents (la cabane comprise). Une disposition est valide si chaque
 * emprise est dans la grille, sans case interdite (le portillon) ni chevauchement, si chaque objet
 * présent a une case d'accès atteignable (un objet sans côté d'accès, comme Piquou ou la boîte
 * aux lettres, n'en exige aucune mais reste un mur), si le portillon est atteignable, et si la case
 * devant la porte de la cabane est dans la grille, libre, pas sur le portillon, et atteignable.
 *
 * La cabane se déplace (étape B, 12 décembre 2026) : c'est un objet toujours présent, en tête de
 * OBJETS_DEPLACABLES, dont l'emprise et la porte suivent le niveau (CABANE_PAR_NIVEAU, lu selon la
 * taille de la ferme). La case devant sa porte tourne avec elle (`porteCabane`) ; on ne pose rien
 * dessus. Le chemin n'est plus du décor : `cheminCabane` le calcule (plus court chemin de la porte
 * au portillon) ; on peut poser un objet sur ses cases, il passe alors ailleurs, et une pose qui ne
 * laisse plus aucun chemin est refusée ('bloque').
 *
 * « Tout se déplace » (Fabio, 12 décembre 2026) : le nid, Piquou et la boîte aux lettres sont des
 * objets comme les autres, toujours présents. Seule règle en plus : on ne déplace pas le nid
 * pendant la sieste (naissance en cours), raison 'nidOccupe'.
 *
 * Maison en modules (19 décembre 2026, maison.ts) : la cabane est une base 2 × 2 qui ne grandit
 * plus. Les modules de l'étage 1 et les tunnels sont des murs comme les objets posés (on n'y pose
 * rien, les chemins les contournent) ; ceux des étages 2 et 3 n'occupent pas la grille. Déplacer
 * ou la tourner déplace et tourne toute la maison d'un bloc, autour du centre de la cabane
 * (Fabio, 19 décembre 2026 : `maisonTournee`). Quand le terrain grandit, une cabane avec des
 * modules garde sa pose.
 */

/**
 * Pourquoi une pose ne va pas : hors de la grille, sur une case prise, accès coupé, ou nid en
 * pleine sieste (on ne le déplace pas, même sur place).
 */
export type RaisonPose = 'hors' | 'occupe' | 'bloque' | 'nidOccupe';
export type VerdictPose = { ok: true } | { ok: false; raison: RaisonPose };

const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3];

/**
 * Petites plantes du décor (« tout se déplace », Fabio, 19 décembre 2026 ; PlanteId de content) :
 * des objets légers. Une plante n'est jamais un mur (elle ne bouche ni accès ni chemin, les cochons
 * d'Inde passent à côté), et ne compte pas comme case prise pour poser un autre objet : posé dessus,
 * cet objet la pousse sur la case valide la plus proche (`reparerDisposition`, les plantes sont en
 * fin de OBJETS_DEPLACABLES). Une plante, elle, ne se pose ni sur un objet ni sur une autre plante,
 * ni devant la porte de la cabane, ni sur le portillon. Le chemin de la cabane les contourne quand
 * il le peut (`cheminCabane`).
 */
const estLeger = (id: ObjetId): boolean => objetDe(id).plante !== undefined;

function objetDe(id: ObjetId): ObjetDeplacable {
  const o = OBJETS_DEPLACABLES.find((x) => x.id === id);
  if (!o) throw new Error(`Objet inconnu : ${id}`);
  return o;
}

export const estRotation = (r: unknown): r is Rotation => r === 0 || r === 1 || r === 2 || r === 3;

/**
 * Tout ce qu'il faut savoir de la grille d'une ferme (côté `taille` de la ferme de la cabane, et
 * ses bandes), calculé une fois par forme à partir de packages/content : bornes du rectangle,
 * cases interdites, points fixes, portillon, murs du décor. Les cases sont numérotées de 0 à
 * colonnes × rangées − 1 (`indice`), rangée par rangée.
 */
interface Plateau {
  taille: number;
  /** Niveau de la cabane qui va avec cette taille (1 à 4) : son emprise et sa porte. */
  niveau: number;
  iMin: number;
  iMax: number;
  jMin: number;
  jMax: number;
  colonnes: number;
  rangees: number;
  interdites: ReadonlySet<number>;
  fixes: readonly number[];
  portillon: number;
  /** Murs du décor : cases interdites où l'on ne marche pas (la cabane). */
  mursDecor: readonly boolean[];
}

const PLATEAUX = new Map<string, Plateau>();
const SANS_BANDE: BandesParCote = { gauche: 0, arriere: 0, droite: 0, avant: 0 };

/**
 * Une case du décor de la ferme de la cabane, dans le rectangle avec ses bandes : si elle est sur
 * un bord (i ou j = min ou max), elle suit ce bord (le portillon, au bord avant, passe au nouveau
 * bord avant quand une bande s'ajoute devant).
 */
function suitLeBord(
  taille: number,
  bandes: BandesParCote,
  [i, j]: readonly [number, number],
): CaseFerme {
  const { min, max } = bornesGrille(taille);
  const r = rectangleAvec(taille, bandes);
  return {
    i: i === min ? r.iMin : i === max ? r.iMax : i,
    j: j === min ? r.jMin : j === max ? r.jMax : j,
  };
}

function construirePlateau(
  taille: number,
  bandes: BandesParCote,
  cultures: readonly CaseFerme[],
): Plateau {
  const interditesContenu = CASES_INTERDITES_PAR_TAILLE[taille];
  const accesContenu = ACCES_FIXES_PAR_TAILLE[taille];
  if (!interditesContenu || !accesContenu) throw new Error(`Taille de ferme inconnue : ${taille}`);
  const r = rectangleAvec(taille, bandes);
  const colonnes = r.iMax - r.iMin + 1;
  const rangees = r.jMax - r.jMin + 1;
  const indiceDe = (c: CaseFerme) => (c.j - r.jMin) * colonnes + (c.i - r.iMin);
  const place = (c: readonly [number, number]) => indiceDe(suitLeBord(taille, bandes, c));
  const interdites = new Set(interditesContenu.map(place));
  // Les cultures (parcelles du potager, arbres du verger) : des murs du décor dans leur bande.
  for (const c of cultures) {
    if (c.i >= r.iMin && c.i <= r.iMax && c.j >= r.jMin && c.j <= r.jMax) {
      interdites.add(indiceDe(c));
    }
  }
  const fixes = accesContenu.map((a) => place(a.case));
  const p = accesContenu.find((a) => a.id === 'portillon');
  if (!p) throw new Error('Points fixes sans portillon');
  const niveau = TAILLES_FERME.indexOf(taille) + 1;
  if (niveau < 1 || !CABANE_PAR_NIVEAU[niveau - 1]) {
    throw new Error(`Pas de cabane pour la taille ${taille}`);
  }
  return {
    taille,
    niveau,
    ...r,
    colonnes,
    rangees,
    interdites,
    fixes,
    portillon: place(p.case),
    mursDecor: Array.from(
      { length: colonnes * rangees },
      (_, k) => interdites.has(k) && !fixes.includes(k),
    ),
  };
}

/**
 * Le plateau d'une ferme de la cabane de côté `taille` (8 par défaut : la ferme de départ), avec
 * ces bandes (aucune par défaut) et ces cases de cultures (murs du décor, aucune par défaut).
 */
function plateauDeTaille(
  taille: number = FERME_GRILLE.tailleDepart,
  bandes: BandesParCote = SANS_BANDE,
  cultures: readonly CaseFerme[] = [],
): Plateau {
  const cle =
    `${taille}|${bandes.gauche},${bandes.arriere},${bandes.droite},${bandes.avant}|` +
    cultures.map((c) => `${c.i},${c.j}`).join(';');
  let p = PLATEAUX.get(cle);
  if (!p) {
    p = construirePlateau(taille, bandes, cultures);
    PLATEAUX.set(cle, p);
  }
  return p;
}

/**
 * Le plateau de cette ferme : sa taille suit le niveau de la cabane (`tailleGrille`), ses bords
 * les extensions achetées (`bandesParCote`).
 */
const plateauDe = (ferme: Ferme): Plateau =>
  plateauDeTaille(tailleGrille(ferme), bandesParCote(ferme));

const indice = (pl: Plateau, c: CaseFerme) => (c.j - pl.jMin) * pl.colonnes + (c.i - pl.iMin);

const caseDe = (pl: Plateau, k: number): CaseFerme => ({
  i: pl.iMin + (k % pl.colonnes),
  j: pl.jMin + Math.floor(k / pl.colonnes),
});

const dansLaGrille = (pl: Plateau, c: CaseFerme) =>
  Number.isInteger(c.i) &&
  Number.isInteger(c.j) &&
  c.i >= pl.iMin &&
  c.j >= pl.jMin &&
  c.i <= pl.iMax &&
  c.j <= pl.jMax;

/**
 * Le portillon de cette ferme : celui du décor de sa taille (DECOR_PAR_TAILLE), qui suit le bord
 * avant quand une extension s'ajoute devant. C'est toujours le dernier pavé de `cheminCabane`.
 */
export function portillonDe(ferme: Ferme): CaseFerme {
  const pl = plateauDe(ferme);
  return caseDe(pl, pl.portillon);
}

/** Quart de tour horaire : avant → gauche → arrière → droite → avant. */
const ORDRE_COTES: readonly CoteAcces[] = ['avant', 'gauche', 'arriere', 'droite'];
const DIRECTION: Record<CoteAcces, { di: number; dj: number }> = {
  avant: { di: 0, dj: 1 },
  gauche: { di: -1, dj: 0 },
  arriere: { di: 0, dj: -1 },
  droite: { di: 1, dj: 0 },
};
const coteTourne = (cote: CoteAcces, r: Rotation): CoteAcces =>
  ORDRE_COTES[(ORDRE_COTES.indexOf(cote) + r) % 4]!;

/** Taille d'un objet à la rotation 0 dans le plateau : celle de la cabane suit son niveau. */
function tailleSur(pl: Plateau, o: ObjetDeplacable): { largeur: number; profondeur: number } {
  if (o.id !== 'cabane') return o.taille;
  const c = CABANE_PAR_NIVEAU[pl.niveau - 1]!;
  return { largeur: c.largeur, profondeur: c.profondeur };
}

/** Taille de l'objet tourné : largeur selon i, profondeur selon j. */
function tailleTournee(
  pl: Plateau,
  o: ObjetDeplacable,
  r: Rotation,
): { largeur: number; profondeur: number } {
  const { largeur, profondeur } = tailleSur(pl, o);
  return r % 2 === 0 ? { largeur, profondeur } : { largeur: profondeur, profondeur: largeur };
}

/**
 * Pose de départ d'un objet (case et rotation du contenu) dans une ferme de côté `taille` : la
 * cabane part au coin du fond à gauche de chaque ferme (CABANE_DEPART_PAR_TAILLE).
 */
function poseDepart(o: ObjetDeplacable, taille: number = FERME_GRILLE.tailleDepart): Pose {
  const cabane = o.id === 'cabane' ? CABANE_DEPART_PAR_TAILLE[taille] : undefined;
  if (cabane) return { ...cabane };
  if (o.plante) {
    // Une plante de la lisière (colonnes et rangées 0, 1, 6, 7 de la ferme de départ) suit son
    // bord quand la ferme gagne un anneau (comme le décor d'avant, `versLeBord` de la scène).
    const d = (taille - FERME_GRILLE.tailleDepart) / 2;
    const suit = (v: number) => (v <= 1 ? v - d : v >= 6 ? v + d : v);
    return { i: suit(o.caseDepart.i), j: suit(o.caseDepart.j), rotation: o.rotationDepart };
  }
  return { i: o.caseDepart.i, j: o.caseDepart.j, rotation: o.rotationDepart };
}

/**
 * Chaque objet sur sa pose de départ dans une ferme de côté `taille` (8 par défaut ;
 * `tailleGrille(ferme)` pour une ferme) : nouvelle ferme, migration v5 → v6, cabane absente d'une
 * v6. Seule la pose de la cabane dépend de la taille.
 */
export function dispositionDepart(taille: number = FERME_GRILLE.tailleDepart): Disposition {
  return Object.fromEntries(
    OBJETS_DEPLACABLES.map((o) => [o.id, poseDepart(o, taille)]),
  ) as Disposition;
}

/** L'objet est-il dans la scène maintenant ? (acheté s'il s'achète, pas remplacé par un achat). */
function estPresent(achats: readonly AchatId[], o: ObjetDeplacable): boolean {
  // Hors de l'enclos (la course) : jamais sur la grille de la ferme.
  if (o.horsFerme) return false;
  if (o.achat !== undefined && !achats.includes(o.achat)) return false;
  return !OBJETS_DEPLACABLES.some(
    (r) => r.achat !== undefined && achats.includes(r.achat) && (r.remplace ?? []).includes(o.id),
  );
}

/**
 * Les objets visibles maintenant, dans l'ordre de OBJETS_DEPLACABLES : foin et gamelle tant que la
 * mangeoire n'est pas achetée, puis la mangeoire ; le biberon, puis l'abreuvoir ; toujours le nid,
 * Piquou et la boîte aux lettres (ni achat ni remplacement).
 */
export function objetsPresents(ferme: Ferme): ObjetId[] {
  const reserve = ferme.reserve ?? [];
  const installes = achatsInstalles(ferme);
  return OBJETS_DEPLACABLES.filter((o) => !reserve.includes(o.id) && estPresent(installes, o)).map(
    (o) => o.id,
  );
}

/**
 * Les achats faits dont l'objet n'est pas rangé dans la réserve (`ferme.reserve`) : ceux qui
 * comptent dans la ferme (objet posé, confort, mangeoire et abreuvoir automatiques, objets
 * remplacés). Un objet revendable a le même id que son achat (GESTES_OBJETS, packages/content).
 */
export function achatsInstalles(ferme: Ferme): AchatId[] {
  const reserve: readonly string[] = ferme.reserve ?? [];
  return reserve.length === 0 ? ferme.achats : ferme.achats.filter((a) => !reserve.includes(a));
}

/**
 * Les cases couvertes par cet objet, coin sur `coin`, tourné de `rotation` (selon i, puis selon j),
 * dans une ferme de côté `taille` (8 par défaut ; `tailleGrille(ferme)` pour une ferme : seule la
 * cabane en dépend, son emprise suit son niveau). Aux rotations 1 et 3, largeur et profondeur
 * s'échangent (la mangeoire 2 × 1 devient 1 × 2, le manoir 7 × 6 devient 6 × 7).
 */
export function casesDe(
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
  taille: number = FERME_GRILLE.tailleDepart,
): CaseFerme[] {
  return casesSur(plateauDeTaille(taille), objet, coin, rotation);
}

function casesSur(pl: Plateau, objet: ObjetId, coin: CaseFerme, rotation: Rotation): CaseFerme[] {
  const { largeur, profondeur } = tailleTournee(pl, objetDe(objet), rotation);
  const cases: CaseFerme[] = [];
  for (let dj = 0; dj < profondeur; dj++) {
    for (let di = 0; di < largeur; di++) cases.push({ i: coin.i + di, j: coin.j + dj });
  }
  return cases;
}

/**
 * La porte de la cabane posée avec son coin sur `coin`, tournée de `rotation`, dans une ferme de
 * côté `taille` (8 par défaut ; `tailleGrille(ferme)` pour une ferme) : `porte`, la case de
 * l'emprise où est la porte, et `devant`, la case voisine par où l'on entre (qui doit rester libre
 * et atteignable). À la rotation 0, la porte est sur la façade avant (+j) ; elle tourne avec la
 * cabane (avant → gauche → arrière → droite). `devant` peut sortir de la grille (pose refusée).
 */
export function porteCabane(
  coin: CaseFerme,
  rotation: Rotation,
  taille: number = FERME_GRILLE.tailleDepart,
): { porte: CaseFerme; devant: CaseFerme } {
  return porteSur(plateauDeTaille(taille), coin, rotation);
}

function porteSur(
  pl: Plateau,
  coin: CaseFerme,
  rotation: Rotation,
): { porte: CaseFerme; devant: CaseFerme } {
  const c = CABANE_PAR_NIVEAU[pl.niveau - 1]!;
  // Un quart de tour horaire envoie la case (a, b) d'un rectangle l × p sur (p − 1 − b, a) dans
  // le rectangle tourné p × l ; la case devant la porte (b = p) suit la même règle.
  let [l, p] = [c.largeur, c.profondeur];
  let porte = { a: c.porte.di, b: c.porte.dj };
  let devant = { a: c.porte.di, b: c.porte.dj + 1 };
  for (let k = 0; k < rotation; k++) {
    porte = { a: p - 1 - porte.b, b: porte.a };
    devant = { a: p - 1 - devant.b, b: devant.a };
    [l, p] = [p, l];
  }
  return {
    porte: { i: coin.i + porte.a, j: coin.j + porte.b },
    devant: { i: coin.i + devant.a, j: coin.j + devant.b },
  };
}

/**
 * Les cases d'accès de l'objet ainsi posé : les voisines de l'emprise, du côté de chaque côté
 * d'accès tourné (dans l'ordre de `acces`, puis de `casesDe`), sans doublon et dans la grille
 * d'une ferme de côté `taille` (8 par défaut ; `tailleGrille(ferme)` pour une ferme).
 * Ne dit pas si elles sont libres ni atteignables.
 */
export function casesAcces(
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
  taille: number = FERME_GRILLE.tailleDepart,
): CaseFerme[] {
  return casesAccesSur(plateauDeTaille(taille), objet, coin, rotation);
}

/**
 * Comme `casesAcces`, mais dans la vraie ferme (rectangle avec ses extensions) : un objet posé
 * dans une bande garde tous ses côtés d'accès.
 */
export function casesAccesFerme(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): CaseFerme[] {
  return casesAccesSur(plateauDe(ferme), objet, coin, rotation);
}

function casesAccesSur(
  pl: Plateau,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): CaseFerme[] {
  const o = objetDe(objet);
  const emprise = casesSur(pl, objet, coin, rotation);
  const dedans = new Set(emprise.map((c) => `${c.i},${c.j}`));
  const vues = new Set<string>();
  const cases: CaseFerme[] = [];
  for (const cote of o.acces) {
    const { di, dj } = DIRECTION[coteTourne(cote, rotation)];
    for (const c of emprise) {
      const n = { i: c.i + di, j: c.j + dj };
      const k = `${n.i},${n.j}`;
      if (dedans.has(k) || vues.has(k) || !dansLaGrille(pl, n)) continue;
      vues.add(k);
      cases.push(n);
    }
  }
  return cases;
}

/**
 * Ce qui est posé (pour vérifier une disposition, réelle ou envisagée) : un objet et sa pose, ou
 * les cases au sol de la maison (modules de l'étage 1 et tunnels : des murs sans accès exigé).
 */
type Posee = { id: ObjetId; pose: Pose } | { id: 'maison'; cases: readonly CaseFerme[] };

/** Les cases couvertes par ce qui est posé. */
const casesPosee = (pl: Plateau, p: Posee): readonly CaseFerme[] =>
  p.id === 'maison' ? p.cases : casesSur(pl, p.id, p.pose, p.pose.rotation);

/**
 * Les modules au sol emportés par la cabane qu'on déplace ou qu'on tourne : leurs cases quand la
 * cabane est à la pose `depuis` (ils suivent son coin et tournent avec elle, `caseTournee`).
 */
interface MaisonPortee {
  depuis: Pose;
  cases: readonly CaseFerme[];
}

/** La maison au sol que porte la cabane de cette ferme, ou `undefined` sans module. */
function maisonPortee(ferme: Ferme): MaisonPortee | undefined {
  if (modulesDe(ferme).length === 0) return undefined;
  return { depuis: poseCabane(ferme), cases: casesSolModules(ferme) };
}

/** La pose de la cabane, rotation illisible lue comme 0 (sauvegarde bricolée). */
function poseCabane(ferme: Ferme): Pose {
  const c = ferme.disposition.cabane;
  return estRotation(c.rotation) ? c : { ...c, rotation: 0 };
}

/** Les cases de la maison portée quand la cabane est posée en `coin`, tournée de `rotation`. */
function casesPortees(
  pl: Plateau,
  m: MaisonPortee | undefined,
  coin: CaseFerme,
  rotation: Rotation,
): CaseFerme[] {
  if (!m) return [];
  const vers = { i: coin.i, j: coin.j, rotation };
  const cabane = tailleSur(pl, objetDe('cabane'));
  return m.cases.map((c) => caseTournee(c, m.depuis, vers, cabane));
}

/** La ferme dont la maison suit la cabane posée en `vers` (déplacée et tournée d'un bloc). */
function maisonSuit(pl: Plateau, ferme: Ferme, vers: Pose): Ferme {
  if (modulesDe(ferme).length === 0) return ferme;
  return maisonTournee(ferme, poseCabane(ferme), vers, tailleSur(pl, objetDe('cabane')));
}

/**
 * Les objets présents, sauf `sauf`, avec leur pose, puis les cases au sol de la maison (sauf si
 * l'on déplace la cabane : elle les emporte, voir `maisonPortee`).
 */
function autresPresents(ferme: Ferme, sauf: ObjetId | null): Posee[] {
  const objets: Posee[] = objetsPresents(ferme)
    .filter((id) => id !== sauf)
    .map((id) => ({ id, pose: ferme.disposition[id] }));
  const sol = sauf === 'cabane' ? [] : casesSolModules(ferme);
  return sol.length > 0 ? [...objets, { id: 'maison', cases: sol }] : objets;
}

/** Une petite plante posée (jamais un mur) ; la maison n'en est pas une. */
const estLegere = (p: Posee): boolean => p.id !== 'maison' && estLeger(p.id);

/** Les objets dont la rotation est lisible, et la maison. */
const rotationsLisibles = (posees: readonly Posee[]) =>
  posees.filter((p) => p.id === 'maison' || estRotation(p.pose.rotation));

/** Cases atteignables (indices) depuis le portillon, avec ces murs. */
function atteignables(pl: Plateau, murs: readonly boolean[]): boolean[] {
  const vu = new Array<boolean>(murs.length).fill(false);
  if (murs[pl.portillon]) return vu;
  const pile = [pl.portillon];
  vu[pl.portillon] = true;
  const n = pl.colonnes;
  while (pile.length > 0) {
    const k = pile.pop()!;
    const i = k % n;
    const j = (k - i) / n;
    const voisins: number[] = [];
    if (i > 0) voisins.push(k - 1);
    if (i < n - 1) voisins.push(k + 1);
    if (j > 0) voisins.push(k - n);
    if (j < pl.rangees - 1) voisins.push(k + n);
    for (const n of voisins) {
      if (vu[n] || murs[n]) continue;
      vu[n] = true;
      pile.push(n);
    }
  }
  return vu;
}

/**

 * Murs d'une disposition : le décor (les cultures), les cases des objets posés et celles de la
 * maison au sol (une case hors de la grille est ignorée), sans les plantes (jamais des murs), sauf
 * `avecPlantes` (le chemin de la cabane les contourne s'il le peut).
 */
function mursDe(pl: Plateau, posees: readonly Posee[], avecPlantes = false): boolean[] {
  const murs = pl.mursDecor.slice();
  for (const p of posees) {
    if (!avecPlantes && estLegere(p)) continue;
    for (const c of casesPosee(pl, p)) if (dansLaGrille(pl, c)) murs[indice(pl, c)] = true;
  }
  return murs;
}

/** La cabane parmi ces poses, si elle y est. */
const cabaneDe = (posees: readonly Posee[]) =>
  posees.find((p): p is { id: ObjetId; pose: Pose } => p.id === 'cabane');

/** La case devant la porte de la cabane, si la cabane est parmi ces objets. */
function devantCabane(pl: Plateau, posees: readonly Posee[]): CaseFerme | null {
  const cabane = cabaneDe(posees);
  return cabane ? porteSur(pl, cabane.pose, cabane.pose.rotation).devant : null;
}

/**
 * La « physique » d'une disposition dont les emprises sont déjà bonnes (grille, cases interdites,
 * chevauchements) : vrai si chaque objet a une case d'accès atteignable, si chaque point fixe est
 * atteignable, et si la case devant la porte de la cabane (si elle est posée) est dans la grille,
 * pas sur le portillon, libre et atteignable (donc un chemin existe jusqu'au portillon).
 */
function accesOuverts(pl: Plateau, posees: readonly Posee[]): boolean {
  const vu = atteignables(pl, mursDe(pl, posees));
  if (!pl.fixes.every((k) => vu[k])) return false;
  const devant = devantCabane(pl, posees);
  if (devant) {
    if (!dansLaGrille(pl, devant)) return false;
    const k = indice(pl, devant);
    if (k === pl.portillon || !vu[k]) return false;
  }
  return accesDesObjets(pl, posees, vu);
}

/** Chaque objet présent qui exige un accès en a un atteignable (`vu`) ; la maison n'en exige pas. */
const accesDesObjets = (pl: Plateau, posees: readonly Posee[], vu: readonly boolean[]) =>
  posees.every(
    (p) =>
      p.id === 'maison' ||
      objetDe(p.id).acces.length === 0 ||
      casesAccesSur(pl, p.id, p.pose, p.pose.rotation).some((c) => vu[indice(pl, c)]),
  );

/**
 * Vérifie la pose de `objet` parmi `autres` (déjà bien posés) : la disposition complète obtenue.
 * `maison` : les modules au sol qu'emporte la cabane (mêmes règles que son emprise).
 */
function verifierParmi(
  pl: Plateau,
  autres: readonly Posee[],
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
  maison?: MaisonPortee,
): VerdictPose {
  if (!estRotation(rotation)) return { ok: false, raison: 'hors' };
  const emportees = objet === 'cabane' ? casesPortees(pl, maison, coin, rotation) : [];
  const cases = [...casesSur(pl, objet, coin, rotation), ...emportees];
  if (!cases.every((c) => dansLaGrille(pl, c))) return { ok: false, raison: 'hors' };
  // La cabane dont la porte donnerait sur la clôture : hors de la grille.
  if (objet === 'cabane' && !dansLaGrille(pl, porteSur(pl, coin, rotation).devant)) {
    return { ok: false, raison: 'hors' };
  }
  const prises = new Set<number>();
  // Un objet se pose sur une plante (elle s'écartera) ; une plante ne se pose sur rien.
  const leger = estLeger(objet);
  for (const p of autres) {
    if (!leger && estLegere(p)) continue;
    for (const c of casesPosee(pl, p)) if (dansLaGrille(pl, c)) prises.add(indice(pl, c));
  }
  // Devant la porte de la cabane (déjà posée), on ne pose rien : « accès strict ».
  const devant = devantCabane(pl, autres);
  if (devant && dansLaGrille(pl, devant)) prises.add(indice(pl, devant));
  if (cases.some((c) => pl.interdites.has(indice(pl, c)) || prises.has(indice(pl, c)))) {
    return { ok: false, raison: 'occupe' };
  }
  const nouvelles: Posee[] = [...autres, { id: objet, pose: { i: coin.i, j: coin.j, rotation } }];
  if (emportees.length > 0) nouvelles.push({ id: 'maison', cases: emportees });
  if (!accesOuverts(pl, nouvelles)) return { ok: false, raison: 'bloque' };
  return { ok: true };
}

/**
 * Maison : cette case est-elle une case de sol de la ferme où l'on peut construire (dans le
 * rectangle de la ferme, ni portillon ni culture) ? Ne regarde pas les objets.
 */
export function caseConstructible(ferme: Ferme, c: CaseFerme): boolean {
  const pl = plateauDe(ferme);
  return dansLaGrille(pl, c) && !pl.interdites.has(indice(pl, c));
}

/** Pourquoi des cases de module au sol ne vont pas (`verifierCasesMaison`). */
export type RaisonCasesMaison = 'hors' | 'occupe' | 'porte' | 'bloque';

/**
 * Maison : peut-on ajouter ces cases au sol (un module de l'étage 1 ou un tunnel) ? 'hors' : une
 * case sort de la ferme (rectangle avec ses bandes) ; 'occupe' : une case interdite (portillon,
 * cultures), un objet présent, la cabane ou un module déjà là ; 'porte' : la case devant la porte
 * de la cabane ; 'bloque' : avec ces murs en plus, un objet perd tout accès, le portillon ou la
 * porte de la cabane est coupé (mêmes règles que `verifierPose`).
 */
export function verifierCasesMaison(
  ferme: Ferme,
  cases: readonly CaseFerme[],
): { ok: true } | { ok: false; raison: RaisonCasesMaison } {
  const pl = plateauDe(ferme);
  if (!cases.every((c) => dansLaGrille(pl, c))) return { ok: false, raison: 'hors' };
  const posees = autresPresents(ferme, null);
  const prises = new Set<number>();
  // Comme un objet, un module se pose sur une petite plante : elle s'écarte (`ecarterPlantes`).
  for (const p of posees) {
    if (estLegere(p)) continue;
    for (const c of casesPosee(pl, p)) if (dansLaGrille(pl, c)) prises.add(indice(pl, c));
  }
  if (cases.some((c) => pl.interdites.has(indice(pl, c)) || prises.has(indice(pl, c)))) {
    return { ok: false, raison: 'occupe' };
  }
  const devant = devantCabane(pl, posees);
  if (devant && cases.some((c) => c.i === devant.i && c.j === devant.j)) {
    return { ok: false, raison: 'porte' };
  }
  if (!accesOuverts(pl, [...posees, { id: 'maison', cases }])) {
    return { ok: false, raison: 'bloque' };
  }
  return { ok: true };
}

/**
 * Peut-on poser `objet` avec son coin sur `coin`, tourné de `rotation` ? Teste la disposition
 * complète obtenue (les AUTRES objets présents restent où ils sont) :
 * - 'hors' : une case sort de la grille de cette ferme (`tailleGrille`), ou case, rotation pas
 *   entières, ou (cabane) la case devant sa porte sort de la grille ;
 * - 'occupe' : une case interdite (le portillon), déjà prise par un autre objet, ou la case devant
 *   la porte de la cabane ;
 * - 'bloque' : un objet (celui-ci ou un autre) n'a plus d'accès atteignable, le portillon est
 *   coupé, ou la case devant la porte de la cabane est prise, sur le portillon ou sans chemin
 *   jusqu'au portillon (`cheminCabane` vide) ;
 * - 'nidOccupe' : c'est un nid (NIDS) et il est en pleine sieste (`nidDe(ferme, objet)`).
 * La cabane emporte toute sa maison : les modules au sol suivent son coin et tournent avec elle
 * autour de son centre (`maisonTournee`), et passent les mêmes règles que son emprise. Un autre objet ne va jamais sur un module au sol ('occupe').
 * Ne regarde pas si l'objet lui-même est présent (voir `deplacerObjet`).
 */
export function verifierPose(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): VerdictPose {
  if (nidEnSieste(ferme, objet)) return { ok: false, raison: 'nidOccupe' };
  return verifierParmi(
    plateauDe(ferme),
    autresPresents(ferme, objet),
    objet,
    coin,
    rotation,
    objet === 'cabane' ? maisonPortee(ferme) : undefined,
  );
}

/** Un nid ne bouge pas pendant sa sieste : les parents y sont, les bébés arrivent. */
const nidEnSieste = (ferme: Ferme, objet: ObjetId) =>
  (NIDS as readonly ObjetId[]).includes(objet) &&
  nidDe(ferme, objet as (typeof NIDS)[number]).etat === 'occupe';

/** `verifierPose(...).ok`. */
export function peutPoser(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): boolean {
  return verifierPose(ferme, objet, coin, rotation).ok;
}

/**
 * La disposition des objets présents est-elle valide (emprises, accès, points fixes, porte et
 * chemin de la cabane) ? Les modules au sol de la maison comptent comme des emprises.
 */
export function dispositionValide(ferme: Ferme): boolean {
  const pl = plateauDe(ferme);
  const posees = autresPresents(ferme, null);
  const prises = new Set<number>();
  for (const p of posees) {
    if (p.id !== 'maison' && !estRotation(p.pose.rotation)) return false;
    for (const c of casesPosee(pl, p)) {
      if (!dansLaGrille(pl, c)) return false;
      const k = indice(pl, c);
      if (pl.interdites.has(k) || prises.has(k)) return false;
      prises.add(k);
    }
  }
  // Une plante devant la porte de la cabane : on n'y pose rien, pas même une fleur.
  const devant = devantCabane(pl, posees);
  if (
    devant &&
    dansLaGrille(pl, devant) &&
    posees.some(
      (p) => estLegere(p) && casesPosee(pl, p).some((c) => c.i === devant.i && c.j === devant.j),
    )
  ) {
    return false;
  }
  return accesOuverts(pl, posees);
}

/**
 * Les cases libres (ni objet présent, ni case interdite, ni `mursEnPlus`) atteignables depuis le
 * portillon (4 directions), rangée par rangée (j, puis i). `null` si ces murs en plus (des cases
 * de la ferme, ex. les bottes de paille du cache-cache, qui n'entrent jamais dans la ferme)
 * coupent un accès : un objet présent sans case d'accès atteignable, un point fixe, ou la case
 * devant la porte de la cabane. Un mur en plus hors de la ferme est ignoré.
 */
export function casesAtteignablesAvec(
  ferme: Ferme,
  mursEnPlus: readonly CaseFerme[] = [],
): CaseFerme[] | null {
  const pl = plateauDe(ferme);
  const posees = rotationsLisibles(autresPresents(ferme, null));
  const murs = mursDe(pl, posees);
  for (const c of mursEnPlus) if (dansLaGrille(pl, c)) murs[indice(pl, c)] = true;
  const vu = atteignables(pl, murs);
  if (!pl.fixes.every((k) => vu[k])) return null;
  const devant = devantCabane(pl, posees);
  if (devant && (!dansLaGrille(pl, devant) || !vu[indice(pl, devant)])) return null;
  if (!accesDesObjets(pl, posees, vu)) return null;
  // Les cases des plantes ne sont pas des murs, mais elles ne sont pas libres pour autant.
  const plantes = mursDe(pl, posees.filter(estLegere), true);
  const cases: CaseFerme[] = [];
  for (let k = 0; k < vu.length; k++) {
    if (vu[k] && !pl.interdites.has(k) && !plantes[k]) cases.push(caseDe(pl, k));
  }
  return cases;
}

/** Distance (en pas) de chaque case au portillon, 4 directions, murs exclus ; −1 : pas de chemin. */
function distancesAuPortillon(pl: Plateau, murs: readonly boolean[]): number[] {
  const dist = new Array<number>(murs.length).fill(-1);
  if (murs[pl.portillon]) return dist;
  dist[pl.portillon] = 0;
  const file = [pl.portillon];
  const n = pl.colonnes;
  for (let t = 0; t < file.length; t++) {
    const k = file[t]!;
    const i = k % n;
    const j = (k - i) / n;
    const voisins: number[] = [];
    if (i > 0) voisins.push(k - 1);
    if (i < n - 1) voisins.push(k + 1);
    if (j > 0) voisins.push(k - n);
    if (j < pl.rangees - 1) voisins.push(k + n);
    for (const v of voisins) {
      if (dist[v]! >= 0 || murs[v]) continue;
      dist[v] = dist[k]! + 1;
      file.push(v);
    }
  }
  return dist;
}

/**
 * Le chemin de la cabane : un plus court chemin (4 directions) sur les cases sans objet, de la case
 * devant la porte de la cabane (premier pavé) jusqu'au portillon (dernier pavé), bouts compris.
 * Départage déterministe, pour un chemin avec peu de virages : à chaque pas, on continue tout
 * droit si c'est encore un plus court chemin (au départ : dans le sens où regarde la porte), sinon
 * on prend la première direction qui l'est dans l'ordre avant (+j), gauche (−i), arrière (−j),
 * droite (+i). Dans la ferme de départ : (1, 3) à (1, 7), puis (2, 7) à (4, 7), comme l'ancien
 * chemin fixe. Vide si la porte est bouchée ou si aucun chemin n'existe (une disposition valide en
 * a toujours un).
 */
export function cheminCabane(ferme: Ferme): CaseFerme[] {
  const pl = plateauDe(ferme);
  const posees = autresPresents(ferme, null);
  const cabane = cabaneDe(posees);
  if (!cabane || !estRotation(cabane.pose.rotation)) return [];
  const devant = porteSur(pl, cabane.pose, cabane.pose.rotation).devant;
  if (!dansLaGrille(pl, devant)) return [];
  const bienPosees = rotationsLisibles(posees);
  // Le chemin contourne les plantes s'il le peut ; sinon ses pavés passent sous elles.
  let dist = distancesAuPortillon(pl, mursDe(pl, bienPosees, true));
  if (dist[indice(pl, devant)]! < 0) dist = distancesAuPortillon(pl, mursDe(pl, bienPosees));
  if (dist[indice(pl, devant)]! < 0) return [];
  const chemin: CaseFerme[] = [devant];
  let ici = devant;
  let sens = coteTourne('avant', cabane.pose.rotation);
  while (dist[indice(pl, ici)]! > 0) {
    const reste = dist[indice(pl, ici)]!;
    for (const cote of [sens, ...ORDRE_COTES]) {
      const { di, dj } = DIRECTION[cote];
      const n = { i: ici.i + di, j: ici.j + dj };
      if (dansLaGrille(pl, n) && dist[indice(pl, n)] === reste - 1) {
        ici = n;
        sens = cote;
        break;
      }
    }
    chemin.push(ici);
  }
  return chemin;
}

/**
 * Toutes les cases de coin où l'objet peut aller avec cette rotation (surbrillance verte), rangée
 * par rangée (j, puis i), sur tout le rectangle de la ferme (`rectangleFerme`). Au plus 324
 * remplissages de 324 cases (ferme de 14 et une bande de 4). Aucune pour un nid en sieste. Pour
 * la cabane avec des modules : là où toute la maison, tournée de même, tient.
 */
export function casesPossibles(ferme: Ferme, objet: ObjetId, rotation: Rotation): CaseFerme[] {
  if (nidEnSieste(ferme, objet)) return [];
  const pl = plateauDe(ferme);
  const autres = autresPresents(ferme, objet);
  const maison = objet === 'cabane' ? maisonPortee(ferme) : undefined;
  const cases: CaseFerme[] = [];
  for (let j = pl.jMin; j <= pl.jMax; j++) {
    for (let i = pl.iMin; i <= pl.iMax; i++) {
      if (verifierParmi(pl, autres, objet, { i, j }, rotation, maison).ok) cases.push({ i, j });
    }
  }
  return cases;
}

const message = (cle: 'pose' | 'refuse' | 'bloque' | 'nidOccupe'): Message => ({
  groupe: 'placement',
  cle,
  valeurs: {},
});

/**
 * Pose (ou tourne) un objet présent. Refuse, ferme inchangée, si l'objet n'est pas dans la scène
 * ou si la pose ne va pas : TEXTES_PLACEMENT.bloque si un accès serait coupé,
 * TEXTES_PLACEMENT.nidOccupe pour le nid en pleine sieste, sinon TEXTES_PLACEMENT.refuse.
 * La cabane avec des modules emporte toute la maison (déplacée et tournée d'un bloc,
 * `maisonTournee`) ; refus doux TEXTES_MAISON.refus.deplacer si la maison ne tient pas.
 */
export function deplacerObjet(
  ferme: Ferme,
  objet: ObjetId,
  vers: CaseFerme,
  rotation: Rotation,
): { ok: boolean; ferme: Ferme; message: Message } {
  if (!objetsPresents(ferme).includes(objet)) {
    return { ok: false, ferme, message: message('refuse') };
  }
  const avecMaison = objet === 'cabane' && modulesDe(ferme).length > 0;
  const v = verifierPose(ferme, objet, vers, rotation);
  if (!v.ok) {
    if (avecMaison) {
      return {
        ok: false,
        ferme,
        message: { groupe: 'maison', cle: 'refus.deplacer', valeurs: {} },
      };
    }
    const cle = v.raison === 'bloque' || v.raison === 'nidOccupe' ? v.raison : 'refuse';
    return { ok: false, ferme, message: message(cle) };
  }
  const pose: Pose = { i: vers.i, j: vers.j, rotation };
  const portee = avecMaison ? maisonSuit(plateauDe(ferme), ferme, pose) : ferme;
  const posee = {
    ...portee,
    disposition: { ...portee.disposition, [objet]: pose },
  };
  // Posé sur une plante : la plante s'écarte sur la case libre la plus proche. Si elle ne trouve
  // aucune place (ferme pleine), la pose est refusée : jamais d'autre objet déplacé.
  const g = ecarterPlantes(posee);
  if (!g) {
    const refus: Message = avecMaison
      ? { groupe: 'maison', cle: 'refus.deplacer', valeurs: {} }
      : message('refuse');
    return { ok: false, ferme, message: refus };
  }
  return { ok: true, ferme: g, message: message('pose') };
}

/**
 * Les petites plantes recouvertes (par un objet, la cabane ou un module au sol) s'écartent sur la
 * case libre la plus proche (`reparerDisposition`). `null` si cela déplacerait un autre objet ou
 * si la disposition ne va toujours pas (ferme pleine) : la pose est alors refusée.
 */
export function ecarterPlantes(ferme: Ferme): Ferme | null {
  const g = reparerDisposition(ferme);
  const intacte = objetsPresents(ferme).every(
    (id) => estLeger(id) || memePose(g.disposition[id], ferme.disposition[id]),
  );
  return intacte && g.maison === ferme.maison && dispositionValide(g) ? g : null;
}

const memePose = (a: Pose, b: Pose) => a.i === b.i && a.j === b.j && a.rotation === b.rotation;

/** La rotation `premiere`, puis les autres dans l'ordre 0 à 3. */
const rotationsDepuis = (premiere: Rotation): Rotation[] => [
  premiere,
  ...ROTATIONS.filter((r) => r !== premiere),
];

/**
 * La pose d'un objet qui vient d'apparaître (achat fait, `ferme.achats` à jour). Si les objets
 * qu'il remplace n'ont pas bougé, sa pose de départ (si elle va). Sinon, avec la rotation du
 * premier objet remplacé puis les autres : la case de chaque objet qu'il remplace, dans l'ordre
 * de `remplace`, avec les décalages vers les petits i puis les petits j qui gardent cette case
 * sous l'objet (mangeoire 2 × 1 : la case, puis i − 1) ; sinon la pose valide la plus proche de
 * la première (`plusProche`) ; sinon, plus une seule place : sa pose de départ quand même
 * (l'achat n'est jamais bloqué). L'objet d'une extension (son nid) se pose au milieu de la
 * partie de la bande achetée en face de la ferme de la cabane (`bandesFerme`, rotation de
 * départ), ou à la pose valide la plus proche dans la bande, sinon dans toute la ferme. Un arbre
 * du verger (grand pot) se pose de même, mais à son repère (`repereArbre`). Les objets de
 * `ignorer` (pas encore posés) ne comptent pas.
 */
export function caseApparition(
  ferme: Ferme,
  objet: ObjetId,
  ignorer: ReadonlySet<ObjetId> = new Set(),
): Pose {
  const pl = plateauDe(ferme);
  const o = objetDe(objet);
  // Les objets pas encore posés (`ignorer` : ceux du même achat qui viennent après lui) ne comptent pas.
  const autres = autresPresents(ferme, objet).filter(
    (p) => p.id === 'maison' || !ignorer.has(p.id),
  );
  // L'objet d'une extension (le 2e nid) se pose au milieu de sa bande, ou au plus près.
  const bande =
    o.achat !== undefined && estExtension(o.achat)
      ? bandesFerme(ferme).find((b) => b.id === o.achat)
      : undefined;
  // Un arbre du verger (grand pot) se pose à son repère dans la bande (EMPLACEMENTS_VERGER), ou au
  // plus près dans la bande, sinon dans toute la ferme.
  const repere = estArbrePot(objet)
    ? repereArbre(ferme, ARBRES_POTS.indexOf(objet))
    : estParcelle(objet)
      ? repereParcelle(ferme, PARCELLES.indexOf(objet))
      : null;
  if (bande && repere) {
    const rotations = rotationsDepuis(o.rotationDepart);
    return (
      plusProche(pl, autres, objet, repere, rotations, bande) ??
      plusProche(pl, autres, objet, repere, rotations) ??
      poseDepart(o, pl.taille)
    );
  }
  if (bande) {
    const { largeur, profondeur } = tailleTournee(pl, o, o.rotationDepart);
    // Le milieu de la partie de la bande en face de la ferme de la cabane (sans les coins pris
    // sur les bandes voisines) : les cultures sont au début de la bande, le nid au milieu.
    const { min, max } = bornesGrille(pl.taille);
    const long = bande.cote === 'gauche' || bande.cote === 'droite' ? 'j' : 'i';
    const face = {
      ...bande,
      ...(long === 'i' ? { iMin: min, iMax: max } : { jMin: min, jMax: max }),
    };
    const milieu = {
      i: Math.floor((face.iMin + face.iMax + 1 - largeur) / 2),
      j: Math.floor((face.jMin + face.jMax + 1 - profondeur) / 2),
    };
    const rotations = rotationsDepuis(o.rotationDepart);
    return (
      plusProche(pl, autres, objet, milieu, rotations, bande) ??
      plusProche(pl, autres, objet, milieu, rotations) ??
      poseDepart(o, pl.taille)
    );
  }
  const remplaces = (o.remplace ?? []).map(objetDe);
  const reperes = remplaces.map((r) => ferme.disposition[r.id]);
  const rotations = rotationsDepuis(reperes[0]?.rotation ?? o.rotationDepart);
  const rienBouge = remplaces.every((r) =>
    memePose(ferme.disposition[r.id], poseDepart(r, pl.taille)),
  );
  const candidats: Pose[] = rienBouge ? [poseDepart(o, pl.taille)] : [];
  for (const rotation of rotations) {
    const { largeur, profondeur } = tailleTournee(pl, o, rotation);
    for (const r of reperes) {
      for (let dj = 0; dj < profondeur; dj++) {
        for (let di = 0; di < largeur; di++) candidats.push({ i: r.i - di, j: r.j - dj, rotation });
      }
    }
  }
  const reprise = candidats.find((c) => verifierParmi(pl, autres, objet, c, c.rotation).ok);
  if (reprise) return reprise;
  return (
    plusProche(pl, autres, objet, reperes[0] ?? o.caseDepart, rotations) ?? poseDepart(o, pl.taille)
  );
}

/**
 * La cabane quand le terrain vient de grandir (`ferme.achats` à jour : la ferme a gagné un
 * anneau ; depuis la maison en modules, la cabane reste 2 × 2). Avec des modules, elle garde sa
 * pose. Sinon :
 * - encore à sa pose de départ de la taille d'avant : la pose de départ de la nouvelle taille
 *   (elle suit le coin du fond à gauche) ;
 * - sinon, elle garde son coin et sa rotation si la nouvelle emprise tient seule (dans la grille,
 *   hors du portillon, porte dans la grille et pas sur le portillon) ;
 * - sinon, la pose valide (seule) la plus proche avec la même rotation (la porte regarde toujours
 *   du même côté), puis avec n'importe quelle rotation (`plusProche`) ;
 * - sinon (impossible avec le contenu actuel), la pose de départ.
 * Les objets que la nouvelle emprise recouvre ou gêne sont relogés ensuite (`reparerDisposition`) :
 * l'achat n'est jamais bloqué.
 */
function evoluerCabane(ferme: Ferme): Ferme {
  const pl = plateauDe(ferme);
  const cabane = objetDe('cabane');
  const depart = poseDepart(cabane, pl.taille);
  const avant = TAILLES_FERME[TAILLES_FERME.indexOf(pl.taille) - 1];
  const ici = ferme.disposition.cabane;
  let pose: Pose;
  // Une cabane avec des modules garde sa pose (toute la maison reste où elle est).
  if (modulesDe(ferme).length > 0) pose = ici;
  else if (avant !== undefined && memePose(ici, poseDepart(cabane, avant))) pose = depart;
  else if (verifierParmi(pl, [], 'cabane', ici, ici.rotation).ok) pose = ici;
  else {
    const rotation = estRotation(ici.rotation) ? ici.rotation : 0;
    pose =
      plusProche(pl, [], 'cabane', ici, [rotation]) ??
      plusProche(pl, [], 'cabane', ici, rotationsDepuis(rotation)) ??
      depart;
  }
  const disposition: Disposition = { ...ferme.disposition, cabane: pose };
  // Les plantes que le joueur n'a pas déplacées suivent leur bord (pose de départ de la taille),
  // et les grands pots du verger et les bacs du potager restés à leur repère suivent leur bande.
  if (avant !== undefined) {
    for (const o of OBJETS_DEPLACABLES) {
      if (o.plante && memePose(disposition[o.id], poseDepart(o, avant))) {
        disposition[o.id] = poseDepart(o, pl.taille);
      }
    }
    const suivre = (id: ObjetId, repere: (taille?: number) => CaseFerme | null) => {
      const p = disposition[id];
      const avantIci = repere(avant);
      const apres = repere();
      if (p && avantIci && apres && p.i === avantIci.i && p.j === avantIci.j) {
        disposition[id] = { ...apres, rotation: p.rotation };
      }
    };
    ARBRES_POTS.forEach((id, n) => suivre(id, (t) => repereArbre(ferme, n, t)));
    PARCELLES.forEach((id, n) => suivre(id, (t) => repereParcelle(ferme, n, t)));
  }
  return { ...ferme, disposition };
}

/**
 * J6 : y a-t-il une place pour ce que cet achat fait apparaître ? Vrai si, une fois l'achat fait
 * et ses objets posés (`caseApparition`), la disposition va (dans la grille, sans chevauchement,
 * accès atteignables), sans déplacer aucun autre objet (une petite plante recouverte s'écarte).
 * Vrai pour un achat sans objet.
 */
export function aDeLaPlacePour(ferme: Ferme, achat: AchatId): boolean {
  const objets = OBJETS_DEPLACABLES.filter((o) => o.achat === achat);
  if (objets.length === 0) return true;
  let f: Ferme = { ...ferme, achats: [...ferme.achats, achat] };
  const restent = new Set(objets.map((o) => o.id));
  for (const o of objets) {
    restent.delete(o.id);
    f = { ...f, disposition: { ...f.disposition, [o.id]: caseApparition(f, o.id, restent) } };
  }
  // Les petites plantes recouvertes s'écartent : elles ne comptent pas comme « déplacées ».
  const g = reparerDisposition(f);
  return (
    dispositionValide(g) &&
    objetsPresents(f).every((id) => estLeger(id) || memePose(g.disposition[id], f.disposition[id]))
  );
}

/**
 * Après un achat : une évolution de cabane pose d'abord la cabane agrandie (`evoluerCabane`) ;
 * puis chaque objet que cet achat fait apparaître est posé (`caseApparition`) ; enfin les objets
 * que l'achat gêne sont relogés (`reparerDisposition`) : la cabane agrandie peut recouvrir un
 * objet (le nid compris), boucher un accès ou couper le chemin.
 */
export function poserAchat(ferme: Ferme, achat: AchatId): Ferme {
  let f = CABANE_NIVEAUX.includes(achat) ? evoluerCabane(ferme) : ferme;
  const restent = new Set(OBJETS_DEPLACABLES.filter((o) => o.achat === achat).map((o) => o.id));
  for (const o of OBJETS_DEPLACABLES) {
    if (o.achat !== achat) continue;
    restent.delete(o.id);
    f = { ...f, disposition: { ...f.disposition, [o.id]: caseApparition(f, o.id, restent) } };
  }
  return reparerDisposition(f);
}

/**
 * Remet en ordre une disposition qui ne va pas pour la ferme (cabane qui vient de grandir,
 * sauvegarde d'avant la rotation ou d'une ferme plus grande, contenu changé, bricolée). Règle de
 * relogement, déterministe :
 * 1. dans l'ordre de OBJETS_DEPLACABLES, chaque objet présent garde sa pose si elle va avec ceux
 *    déjà gardés (les petites plantes passent après tous les autres objets, relogés compris : un
 *    objet posé sur une plante la pousse) ;
 * 2. puis, dans le même ordre, chaque objet qui n'a pas été gardé prend la pose valide la plus
 *    proche de la sienne (`plusProche` : distance du coin, sa rotation d'abord à égalité, puis
 *    les autres rotations, puis le plus petit j, puis le plus petit i) ;
 * 3. si un objet ne trouve aucune pose, ou si le résultat ne va toujours pas : la disposition de
 *    départ pour tous (`dispositionDepart(tailleGrille(ferme))`), réparée de la même façon si
 *    elle-même ne va pas.
 * La cabane, en tête de OBJETS_DEPLACABLES, garde sa pose d'abord : ce sont les autres objets qui
 * s'écartent.
 * Une disposition déjà valide est rendue telle quelle.
 */
export function reparerDisposition(ferme: Ferme): Ferme {
  if (dispositionValide(ferme)) return ferme;
  const repare = reloger(ferme);
  if (repare) return repare;
  const disposition = dispositionDepart(plateauDe(ferme).taille);
  // Avec des modules, la cabane garde sa rotation et la maison la suit à sa pose de départ.
  const ici = ferme.disposition.cabane;
  const avecMaison = modulesDe(ferme).length > 0;
  if (avecMaison && estRotation(ici.rotation)) {
    disposition.cabane = { ...disposition.cabane, rotation: ici.rotation };
  }
  const depart = {
    ...(avecMaison && Number.isFinite(ici.i) && Number.isFinite(ici.j)
      ? maisonSuit(plateauDe(ferme), ferme, disposition.cabane)
      : ferme),
    disposition,
  };
  if (dispositionValide(depart)) return depart;
  return reloger(depart) ?? depart;
}

/**
 * Les étapes 1 et 2 de `reparerDisposition` ; `null` si un objet ne trouve aucune place. La
 * cabane emporte sa maison (déplacée et tournée d'un bloc, sa rotation d'abord à égalité).
 */
function reloger(ferme: Ferme): Ferme | null {
  const pl = plateauDe(ferme);
  const disposition: Disposition = { ...ferme.disposition };
  const posees: Posee[] = [];
  const maison = maisonPortee(ferme);
  const suivie: { cabane?: Pose } = {};
  const poser = (id: ObjetId, pose: Pose) => {
    posees.push({ id, pose });
    if (id !== 'cabane' || !maison) return;
    posees.push({ id: 'maison', cases: casesPortees(pl, maison, pose, pose.rotation) });
    suivie.cabane = pose;
  };
  // Les objets d'abord (la cabane et sa maison en tête), puis les petites plantes : un objet
  // relogé sur une plante la pousse, et une plante ne reste jamais sur un module au sol.
  const presents = objetsPresents(ferme);
  for (const groupe of [
    presents.filter((id) => !estLeger(id)),
    presents.filter((id) => estLeger(id)),
  ]) {
    const aReloger: ObjetId[] = [];
    for (const id of groupe) {
      const ici = disposition[id];
      const porte = id === 'cabane' ? maison : undefined;
      if (verifierParmi(pl, posees, id, ici, ici.rotation, porte).ok) poser(id, ici);
      else aReloger.push(id);
    }
    for (const id of aReloger) {
      const ici = disposition[id];
      const repere = {
        i: Number.isFinite(ici.i) ? ici.i : 0,
        j: Number.isFinite(ici.j) ? ici.j : 0,
      };
      const premiere = estRotation(ici.rotation) ? ici.rotation : 0;
      const porte = id === 'cabane' ? maison : undefined;
      const pose = plusProche(pl, posees, id, repere, rotationsDepuis(premiere), undefined, porte);
      if (!pose) return null;
      disposition[id] = pose;
      poser(id, pose);
    }
  }
  const g = { ...(suivie.cabane ? maisonSuit(pl, ferme, suivie.cabane) : ferme), disposition };
  return dispositionValide(g) ? g : null;
}

/**
 * Pose valide la plus proche de `repere` parmi `autres` (distance de Manhattan du coin ; à
 * égalité, la première rotation de `rotations`, puis le plus petit j, puis le plus petit i), ou
 * `null` s'il n'y en a aucune. Avec `dedans`, seulement les poses dont toutes les cases sont
 * dans ce rectangle (la bande d'une extension). Avec `maison`, la cabane emporte ses modules. Au plus 4 × 576 remplissages (ferme de 14 et
 * quatre bandes).
 */
function plusProche(
  pl: Plateau,
  autres: readonly Posee[],
  objet: ObjetId,
  repere: CaseFerme,
  rotations: readonly Rotation[],
  dedans?: { iMin: number; iMax: number; jMin: number; jMax: number },
  maison?: MaisonPortee,
): Pose | null {
  let meilleure: Pose | null = null;
  let meilleureDistance = Infinity;
  for (const rotation of rotations) {
    for (let j = pl.jMin; j <= pl.jMax; j++) {
      for (let i = pl.iMin; i <= pl.iMax; i++) {
        const d = Math.abs(i - repere.i) + Math.abs(j - repere.j);
        if (d >= meilleureDistance) continue;
        if (
          dedans &&
          !casesSur(pl, objet, { i, j }, rotation).every(
            (c) =>
              c.i >= dedans.iMin && c.i <= dedans.iMax && c.j >= dedans.jMin && c.j <= dedans.jMax,
          )
        ) {
          continue;
        }
        if (!verifierParmi(pl, autres, objet, { i, j }, rotation, maison).ok) continue;
        meilleure = { i, j, rotation };
        meilleureDistance = d;
      }
    }
  }
  return meilleure;
}

/**
 * Réserve et revente : les objets présents dans `apres` qui ne l'étaient pas dans `avant` (le foin
 * et la gamelle quand la mangeoire part, le biberon quand l'abreuvoir part) reprennent leur pose
 * si elle va encore, sinon la pose valide la plus proche ; une petite plante recouverte s'écarte.
 * Aucun autre objet ne bouge. `null` s'il n'y a plus de place.
 */
export function poserObjetsRevenus(avant: Ferme, apres: Ferme): Ferme | null {
  const deja = new Set(objetsPresents(avant));
  const revenus = objetsPresents(apres).filter((id) => !deja.has(id));
  if (revenus.length === 0) return apres;
  let f = apres;
  const restent = new Set(revenus);
  for (const id of revenus) {
    restent.delete(id);
    const pl = plateauDe(f);
    const autres = autresPresents(f, id).filter((p) => p.id === 'maison' || !restent.has(p.id));
    const ici = f.disposition[id];
    const rotation = estRotation(ici.rotation) ? ici.rotation : objetDe(id).rotationDepart;
    const pose = verifierParmi(pl, autres, id, ici, rotation).ok
      ? { i: ici.i, j: ici.j, rotation }
      : plusProche(pl, autres, id, ici, rotationsDepuis(rotation));
    if (!pose) return null;
    f = { ...f, disposition: { ...f.disposition, [id]: pose } };
  }
  return ecarterPlantes(f);
}
