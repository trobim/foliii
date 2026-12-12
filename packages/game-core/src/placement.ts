import {
  ACCES_FIXES,
  CASES_INTERDITES,
  GRILLE,
  OBJETS_DEPLACABLES,
  type AchatId,
  type CoteAcces,
  type ObjetDeplacable,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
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
 * « Atteignable » (docs/game-design.md 9.1) : remplissage 4 directions depuis le portillon ;
 * murs = cases interdites sauf ACCES_FIXES (chemin, portillon : on y marche), plus les cases des
 * objets présents. Une disposition est valide si chaque emprise est dans la grille, sans case
 * interdite ni chevauchement, si chaque objet présent a une case d'accès atteignable (un objet
 * sans côté d'accès, comme Piquou ou la boîte aux lettres, n'en exige aucune mais reste un mur),
 * et si tous les points de ACCES_FIXES sont atteignables (donc libres).
 *
 * « Tout se déplace » (Fabio, 12 décembre 2026) : le nid, Piquou et la boîte aux lettres sont des
 * objets comme les autres, toujours présents. Seule règle en plus : on ne déplace pas le nid
 * pendant la sieste (naissance en cours), raison 'nidOccupe'.
 */

/**
 * Pourquoi une pose ne va pas : hors de la grille, sur une case prise, accès coupé, ou nid en
 * pleine sieste (on ne le déplace pas, même sur place).
 */
export type RaisonPose = 'hors' | 'occupe' | 'bloque' | 'nidOccupe';
export type VerdictPose = { ok: true } | { ok: false; raison: RaisonPose };

const ROTATIONS: readonly Rotation[] = [0, 1, 2, 3];
const COLONNES = GRILLE.colonnes;
const RANGEES = GRILLE.rangees;

function objetDe(id: ObjetId): ObjetDeplacable {
  const o = OBJETS_DEPLACABLES.find((x) => x.id === id);
  if (!o) throw new Error(`Objet inconnu : ${id}`);
  return o;
}

const indice = (c: CaseFerme) => c.j * COLONNES + c.i;

const dansLaGrille = (c: CaseFerme) =>
  Number.isInteger(c.i) &&
  Number.isInteger(c.j) &&
  c.i >= 0 &&
  c.j >= 0 &&
  c.i < COLONNES &&
  c.j < RANGEES;

export const estRotation = (r: unknown): r is Rotation => r === 0 || r === 1 || r === 2 || r === 3;

const INTERDITES = new Set(CASES_INTERDITES.map(([i, j]) => indice({ i, j })));
const FIXES = ACCES_FIXES.map((a) => indice({ i: a.case[0], j: a.case[1] }));
const PORTILLON = (() => {
  const p = ACCES_FIXES.find((a) => a.id === 'portillon');
  if (!p) throw new Error('ACCES_FIXES sans portillon');
  return indice({ i: p.case[0], j: p.case[1] });
})();
/** Murs du décor : cases interdites où l'on ne marche pas (la cabane). */
const MURS_DECOR: readonly boolean[] = Array.from(
  { length: COLONNES * RANGEES },
  (_, k) => INTERDITES.has(k) && !FIXES.includes(k),
);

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

/** Taille de l'objet tourné : largeur selon i, profondeur selon j. */
function tailleTournee(o: ObjetDeplacable, r: Rotation): { largeur: number; profondeur: number } {
  const { largeur, profondeur } = o.taille;
  return r % 2 === 0 ? { largeur, profondeur } : { largeur: profondeur, profondeur: largeur };
}

/** Pose de départ d'un objet (case et rotation du contenu). */
const poseDepart = (o: ObjetDeplacable): Pose => ({
  i: o.caseDepart.i,
  j: o.caseDepart.j,
  rotation: o.rotationDepart,
});

/** Chaque objet sur sa pose de départ (nouvelle ferme, migration v5 → v6). */
export function dispositionDepart(): Disposition {
  return Object.fromEntries(OBJETS_DEPLACABLES.map((o) => [o.id, poseDepart(o)])) as Disposition;
}

/** L'objet est-il dans la scène maintenant ? (acheté s'il s'achète, pas remplacé par un achat). */
function estPresent(achats: readonly AchatId[], o: ObjetDeplacable): boolean {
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
  return OBJETS_DEPLACABLES.filter((o) => estPresent(ferme.achats, o)).map((o) => o.id);
}

/**
 * Les cases couvertes par cet objet, coin sur `coin`, tourné de `rotation` (selon i, puis selon j).
 * Aux rotations 1 et 3, largeur et profondeur s'échangent (la mangeoire 2 × 1 devient 1 × 2).
 */
export function casesDe(objet: ObjetId, coin: CaseFerme, rotation: Rotation): CaseFerme[] {
  const { largeur, profondeur } = tailleTournee(objetDe(objet), rotation);
  const cases: CaseFerme[] = [];
  for (let dj = 0; dj < profondeur; dj++) {
    for (let di = 0; di < largeur; di++) cases.push({ i: coin.i + di, j: coin.j + dj });
  }
  return cases;
}

/**
 * Les cases d'accès de l'objet ainsi posé : les voisines de l'emprise, du côté de chaque côté
 * d'accès tourné (dans l'ordre de `acces`, puis de `casesDe`), sans doublon et dans la grille.
 * Ne dit pas si elles sont libres ni atteignables.
 */
export function casesAcces(objet: ObjetId, coin: CaseFerme, rotation: Rotation): CaseFerme[] {
  const o = objetDe(objet);
  const emprise = casesDe(objet, coin, rotation);
  const dedans = new Set(emprise.map((c) => `${c.i},${c.j}`));
  const vues = new Set<string>();
  const cases: CaseFerme[] = [];
  for (const cote of o.acces) {
    const { di, dj } = DIRECTION[coteTourne(cote, rotation)];
    for (const c of emprise) {
      const n = { i: c.i + di, j: c.j + dj };
      const k = `${n.i},${n.j}`;
      if (dedans.has(k) || vues.has(k) || !dansLaGrille(n)) continue;
      vues.add(k);
      cases.push(n);
    }
  }
  return cases;
}

/** Un objet posé (pour vérifier une disposition, réelle ou envisagée). */
interface Posee {
  id: ObjetId;
  pose: Pose;
}

/** Les objets présents, sauf `sauf`, avec leur pose. */
function autresPresents(ferme: Ferme, sauf: ObjetId | null): Posee[] {
  return objetsPresents(ferme)
    .filter((id) => id !== sauf)
    .map((id) => ({ id, pose: ferme.disposition[id] }));
}

/** Cases atteignables (indices) depuis le portillon, avec ces murs. */
function atteignables(murs: readonly boolean[]): boolean[] {
  const vu = new Array<boolean>(murs.length).fill(false);
  if (murs[PORTILLON]) return vu;
  const pile = [PORTILLON];
  vu[PORTILLON] = true;
  while (pile.length > 0) {
    const k = pile.pop()!;
    const i = k % COLONNES;
    const j = (k - i) / COLONNES;
    const voisins: number[] = [];
    if (i > 0) voisins.push(k - 1);
    if (i < COLONNES - 1) voisins.push(k + 1);
    if (j > 0) voisins.push(k - COLONNES);
    if (j < RANGEES - 1) voisins.push(k + COLONNES);
    for (const n of voisins) {
      if (vu[n] || murs[n]) continue;
      vu[n] = true;
      pile.push(n);
    }
  }
  return vu;
}

/**
 * La « physique » d'une disposition dont les emprises sont déjà bonnes (grille, cases interdites,
 * chevauchements) : vrai si chaque objet a une case d'accès atteignable et si chaque point fixe
 * est atteignable.
 */
function accesOuverts(posees: readonly Posee[]): boolean {
  const murs = MURS_DECOR.slice();
  for (const p of posees) {
    for (const c of casesDe(p.id, p.pose, p.pose.rotation)) murs[indice(c)] = true;
  }
  const vu = atteignables(murs);
  if (!FIXES.every((k) => vu[k])) return false;
  return posees.every(
    (p) =>
      objetDe(p.id).acces.length === 0 ||
      casesAcces(p.id, p.pose, p.pose.rotation).some((c) => vu[indice(c)]),
  );
}

/** Vérifie la pose de `objet` parmi `autres` (déjà bien posés) : la disposition complète obtenue. */
function verifierParmi(
  autres: readonly Posee[],
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): VerdictPose {
  if (!estRotation(rotation)) return { ok: false, raison: 'hors' };
  const cases = casesDe(objet, coin, rotation);
  if (!cases.every(dansLaGrille)) return { ok: false, raison: 'hors' };
  const prises = new Set<number>();
  for (const p of autres) {
    for (const c of casesDe(p.id, p.pose, p.pose.rotation)) prises.add(indice(c));
  }
  if (cases.some((c) => INTERDITES.has(indice(c)) || prises.has(indice(c)))) {
    return { ok: false, raison: 'occupe' };
  }
  const nouvelle = { id: objet, pose: { i: coin.i, j: coin.j, rotation } };
  if (!accesOuverts([...autres, nouvelle])) return { ok: false, raison: 'bloque' };
  return { ok: true };
}

/**
 * Peut-on poser `objet` avec son coin sur `coin`, tourné de `rotation` ? Teste la disposition
 * complète obtenue (les AUTRES objets présents restent où ils sont) :
 * - 'hors' : une case sort de la grille (ou case, rotation pas entières) ;
 * - 'occupe' : une case interdite ou déjà prise par un autre objet ;
 * - 'bloque' : un objet (celui-ci ou un autre) n'a plus d'accès atteignable, ou un point de
 *   ACCES_FIXES (porte de la cabane, chemin, portillon) est pris ou coupé ;
 * - 'nidOccupe' : c'est le nid et il est en pleine sieste (`ferme.nid.etat === 'occupe'`).
 * Ne regarde pas si l'objet lui-même est présent (voir `deplacerObjet`).
 */
export function verifierPose(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): VerdictPose {
  if (nidEnSieste(ferme, objet)) return { ok: false, raison: 'nidOccupe' };
  return verifierParmi(autresPresents(ferme, objet), objet, coin, rotation);
}

/** Le nid ne bouge pas pendant la sieste : les parents y sont, les bébés arrivent. */
const nidEnSieste = (ferme: Ferme, objet: ObjetId) =>
  objet === 'nid' && ferme.nid.etat === 'occupe';

/** `verifierPose(...).ok`. */
export function peutPoser(
  ferme: Ferme,
  objet: ObjetId,
  coin: CaseFerme,
  rotation: Rotation,
): boolean {
  return verifierPose(ferme, objet, coin, rotation).ok;
}

/** La disposition des objets présents est-elle valide (emprises, accès, points fixes) ? */
export function dispositionValide(ferme: Ferme): boolean {
  const posees = autresPresents(ferme, null);
  const prises = new Set<number>();
  for (const p of posees) {
    if (!estRotation(p.pose.rotation)) return false;
    for (const c of casesDe(p.id, p.pose, p.pose.rotation)) {
      const k = indice(c);
      if (!dansLaGrille(c) || INTERDITES.has(k) || prises.has(k)) return false;
      prises.add(k);
    }
  }
  return accesOuverts(posees);
}

/**
 * Toutes les cases de coin où l'objet peut aller avec cette rotation (surbrillance verte), rangée
 * par rangée (j, puis i). Au plus 64 remplissages de 64 cases. Aucune pour le nid en sieste.
 */
export function casesPossibles(ferme: Ferme, objet: ObjetId, rotation: Rotation): CaseFerme[] {
  if (nidEnSieste(ferme, objet)) return [];
  const autres = autresPresents(ferme, objet);
  const cases: CaseFerme[] = [];
  for (let j = 0; j < RANGEES; j++) {
    for (let i = 0; i < COLONNES; i++) {
      if (verifierParmi(autres, objet, { i, j }, rotation).ok) cases.push({ i, j });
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
  const v = verifierPose(ferme, objet, vers, rotation);
  if (!v.ok) {
    const cle = v.raison === 'bloque' || v.raison === 'nidOccupe' ? v.raison : 'refuse';
    return { ok: false, ferme, message: message(cle) };
  }
  return {
    ok: true,
    ferme: {
      ...ferme,
      disposition: { ...ferme.disposition, [objet]: { i: vers.i, j: vers.j, rotation } },
    },
    message: message('pose'),
  };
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
 * (l'achat n'est jamais bloqué).
 */
export function caseApparition(ferme: Ferme, objet: ObjetId): Pose {
  const o = objetDe(objet);
  const autres = autresPresents(ferme, objet);
  const remplaces = (o.remplace ?? []).map(objetDe);
  const reperes = remplaces.map((r) => ferme.disposition[r.id]);
  const rotations = rotationsDepuis(reperes[0]?.rotation ?? o.rotationDepart);
  const rienBouge = remplaces.every((r) => memePose(ferme.disposition[r.id], poseDepart(r)));
  const candidats: Pose[] = rienBouge ? [poseDepart(o)] : [];
  for (const rotation of rotations) {
    const { largeur, profondeur } = tailleTournee(o, rotation);
    for (const r of reperes) {
      for (let dj = 0; dj < profondeur; dj++) {
        for (let di = 0; di < largeur; di++) candidats.push({ i: r.i - di, j: r.j - dj, rotation });
      }
    }
  }
  const reprise = candidats.find((c) => verifierParmi(autres, objet, c, c.rotation).ok);
  if (reprise) return reprise;
  return plusProche(autres, objet, reperes[0] ?? o.caseDepart, rotations) ?? poseDepart(o);
}

/** Après un achat : pose chaque objet que cet achat fait apparaître (`caseApparition`). */
export function poserAchat(ferme: Ferme, achat: AchatId): Ferme {
  let f = ferme;
  for (const o of OBJETS_DEPLACABLES) {
    if (o.achat !== achat) continue;
    f = { ...f, disposition: { ...f.disposition, [o.id]: caseApparition(f, o.id) } };
  }
  return f;
}

/**
 * Relecture d'une sauvegarde : si la disposition n'est pas valide (contenu changé, sauvegarde
 * d'avant la rotation ou d'avant « tout se déplace », bricolée), on la reprend en deux temps.
 * 1. Dans l'ordre de OBJETS_DEPLACABLES, chaque objet présent garde sa pose si elle va avec ceux
 *    déjà gardés ; sinon il attend.
 * 2. Ceux qui attendent, dans le même ordre, prennent la pose valide la plus proche de la leur
 *    (`plusProche`, leur rotation d'abord).
 * Ainsi, seuls les objets mal posés bougent, et pas un objet bien posé qui passerait après eux.
 * Si un objet ne trouve aucune pose : disposition de départ pour tous.
 */
export function reparerDisposition(ferme: Ferme): Ferme {
  if (dispositionValide(ferme)) return ferme;
  const disposition: Disposition = { ...ferme.disposition };
  const posees: Posee[] = [];
  const enAttente: ObjetId[] = [];
  for (const id of objetsPresents(ferme)) {
    const ici = disposition[id];
    if (verifierParmi(posees, id, ici, ici.rotation).ok) posees.push({ id, pose: ici });
    else enAttente.push(id);
  }
  for (const id of enAttente) {
    const ici = disposition[id];
    const pose = plusProche(posees, id, ici, rotationsDepuis(ici.rotation));
    if (!pose) return { ...ferme, disposition: dispositionDepart() };
    disposition[id] = pose;
    posees.push({ id, pose });
  }
  const g = { ...ferme, disposition };
  return dispositionValide(g) ? g : { ...ferme, disposition: dispositionDepart() };
}

/**
 * Pose valide la plus proche de `repere` parmi `autres` (distance de Manhattan du coin ; à
 * égalité, la première rotation de `rotations`, puis le plus petit j, puis le plus petit i), ou
 * `null` s'il n'y en a aucune. Au plus 4 × 64 remplissages.
 */
function plusProche(
  autres: readonly Posee[],
  objet: ObjetId,
  repere: CaseFerme,
  rotations: readonly Rotation[],
): Pose | null {
  let meilleure: Pose | null = null;
  let meilleureDistance = Infinity;
  for (const rotation of rotations) {
    for (let j = 0; j < RANGEES; j++) {
      for (let i = 0; i < COLONNES; i++) {
        const d = Math.abs(i - repere.i) + Math.abs(j - repere.j);
        if (d >= meilleureDistance) continue;
        if (!verifierParmi(autres, objet, { i, j }, rotation).ok) continue;
        meilleure = { i, j, rotation };
        meilleureDistance = d;
      }
    }
  }
  return meilleure;
}
