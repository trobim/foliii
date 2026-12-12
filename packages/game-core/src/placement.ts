import {
  CASES_INTERDITES,
  GRILLE,
  OBJETS_DEPLACABLES,
  type AchatId,
  type ObjetDeplacable,
  type ObjetId,
} from '@foliii/content';
import type { CaseFerme, Disposition, Ferme, Message } from './types';

/*
 * Placement libre des objets de la ferme (v6). Règle pour un enfant : « Appuie longtemps sur un
 * objet, glisse-le sur une case libre, lâche : il reste là. » Grille, cases interdites, tailles et
 * cases de départ : packages/content (placement.ts). Une case d'objet = son coin aux plus petits
 * i et j ; l'objet couvre `largeur` cases selon i et `profondeur` selon j.
 */

function objetDe(id: ObjetId): ObjetDeplacable {
  const o = OBJETS_DEPLACABLES.find((x) => x.id === id);
  if (!o) throw new Error(`Objet inconnu : ${id}`);
  return o;
}

/** Chaque objet sur sa case de départ (nouvelle ferme, migration v5 → v6). */
export function dispositionDepart(): Disposition {
  return Object.fromEntries(
    OBJETS_DEPLACABLES.map((o) => [o.id, { i: o.caseDepart.i, j: o.caseDepart.j }]),
  ) as Disposition;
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
 * mangeoire n'est pas achetée, puis la mangeoire ; le biberon, puis l'abreuvoir.
 */
export function objetsPresents(ferme: Ferme): ObjetId[] {
  return OBJETS_DEPLACABLES.filter((o) => estPresent(ferme.achats, o)).map((o) => o.id);
}

/** Les cases couvertes par cet objet posé avec son coin sur `coin` (selon i, puis selon j). */
export function casesDe(objet: ObjetId, coin: CaseFerme): CaseFerme[] {
  const { largeur, profondeur } = objetDe(objet).taille;
  const cases: CaseFerme[] = [];
  for (let dj = 0; dj < profondeur; dj++) {
    for (let di = 0; di < largeur; di++) cases.push({ i: coin.i + di, j: coin.j + dj });
  }
  return cases;
}

const dansLaGrille = (c: CaseFerme) =>
  Number.isInteger(c.i) &&
  Number.isInteger(c.j) &&
  c.i >= 0 &&
  c.j >= 0 &&
  c.i < GRILLE.colonnes &&
  c.j < GRILLE.rangees;

const estInterdite = (c: CaseFerme) => CASES_INTERDITES.some(([i, j]) => i === c.i && j === c.j);

/** Les cases prises par les objets présents, sauf `sauf` (l'objet qu'on déplace ou pose). */
function casesPrises(ferme: Ferme, sauf: ObjetId): Set<string> {
  const prises = new Set<string>();
  for (const id of objetsPresents(ferme)) {
    if (id === sauf) continue;
    for (const c of casesDe(id, ferme.disposition[id])) prises.add(`${c.i},${c.j}`);
  }
  return prises;
}

function peutPoserSans(prises: Set<string>, objet: ObjetId, coin: CaseFerme): boolean {
  return casesDe(objet, coin).every(
    (c) => dansLaGrille(c) && !estInterdite(c) && !prises.has(`${c.i},${c.j}`),
  );
}

/**
 * Vrai si l'objet tient avec son coin sur `coin` : toutes ses cases dans la grille, aucune case
 * interdite, aucun chevauchement avec les AUTRES objets présents. Ne regarde pas si l'objet
 * lui-même est présent (voir `deplacerObjet`).
 */
export function peutPoser(ferme: Ferme, objet: ObjetId, coin: CaseFerme): boolean {
  return peutPoserSans(casesPrises(ferme, objet), objet, coin);
}

/** Toutes les cases de coin où l'objet peut aller (surbrillance verte), rangée par rangée (j, puis i). */
export function casesPossibles(ferme: Ferme, objet: ObjetId): CaseFerme[] {
  const prises = casesPrises(ferme, objet);
  const cases: CaseFerme[] = [];
  for (let j = 0; j < GRILLE.rangees; j++) {
    for (let i = 0; i < GRILLE.colonnes; i++) {
      if (peutPoserSans(prises, objet, { i, j })) cases.push({ i, j });
    }
  }
  return cases;
}

const message = (cle: 'pose' | 'refuse'): Message => ({ groupe: 'placement', cle, valeurs: {} });

/**
 * Pose un objet présent sur une nouvelle case. Refuse (ferme inchangée, TEXTES_PLACEMENT.refuse)
 * si l'objet n'est pas dans la scène ou si la case ne va pas (`peutPoser`).
 */
export function deplacerObjet(
  ferme: Ferme,
  objet: ObjetId,
  vers: CaseFerme,
): { ok: boolean; ferme: Ferme; message: Message } {
  if (!objetsPresents(ferme).includes(objet) || !peutPoser(ferme, objet, vers)) {
    return { ok: false, ferme, message: message('refuse') };
  }
  return {
    ok: true,
    ferme: { ...ferme, disposition: { ...ferme.disposition, [objet]: { i: vers.i, j: vers.j } } },
    message: message('pose'),
  };
}

const memeCase = (a: CaseFerme, b: CaseFerme) => a.i === b.i && a.j === b.j;

/**
 * La case d'un objet qui vient d'apparaître (achat fait, `ferme.achats` à jour). Si les objets
 * qu'il remplace n'ont jamais bougé, sa case de départ (si elle est libre). Sinon, la case
 * de chaque objet qu'il remplace, dans l'ordre de `remplace`, avec les décalages vers les petits i
 * puis les petits j qui gardent cette case sous l'objet (mangeoire 2×1 : la case, puis i − 1) ;
 * sinon la case possible la plus proche de la première (distance de Manhattan, puis plus petit j,
 * puis plus petit i) ; sinon, plus une seule place : sa case de départ (l'achat n'est jamais bloqué).
 */
export function caseApparition(ferme: Ferme, objet: ObjetId): CaseFerme {
  const o = objetDe(objet);
  const prises = casesPrises(ferme, objet);
  const remplaces = (o.remplace ?? []).map(objetDe);
  const reperes = remplaces.map((r) => ferme.disposition[r.id]);
  // Rien n'a bougé : la case de départ choisie par le game-designer (mangeoire en (5, 1)-(6, 1)).
  const rienBouge = remplaces.every((r) => memeCase(ferme.disposition[r.id], r.caseDepart));
  const decales = reperes.flatMap((r) => {
    const cs: CaseFerme[] = [];
    for (let dj = 0; dj < o.taille.profondeur; dj++) {
      for (let di = 0; di < o.taille.largeur; di++) cs.push({ i: r.i - di, j: r.j - dj });
    }
    return cs;
  });
  const candidats = rienBouge ? [o.caseDepart, ...decales] : decales;
  const reprise = candidats.find((c) => peutPoserSans(prises, objet, c));
  if (reprise) return { i: reprise.i, j: reprise.j };

  return plusProche(prises, objet, reperes[0] ?? o.caseDepart);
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
 * Relecture d'une sauvegarde : un objet présent hors grille, sur une case interdite ou sur un
 * autre (contenu changé, sauvegarde bricolée) est reposé à la case possible la plus proche ; les
 * autres ne bougent pas. Dans l'ordre de OBJETS_DEPLACABLES : le premier garde sa place.
 */
export function reparerDisposition(ferme: Ferme): Ferme {
  let f = ferme;
  const poses: ObjetId[] = [];
  for (const id of objetsPresents(ferme)) {
    // Seuls les objets déjà vérifiés comptent : on regarde la ferme où les suivants sont absents.
    const prises = new Set<string>();
    for (const p of poses) {
      for (const c of casesDe(p, f.disposition[p])) prises.add(`${c.i},${c.j}`);
    }
    const ici = f.disposition[id];
    if (!peutPoserSans(prises, id, ici)) {
      f = { ...f, disposition: { ...f.disposition, [id]: plusProche(prises, id, ici) } };
    }
    poses.push(id);
  }
  return f;
}

/**
 * Case possible la plus proche de `repere` (distance de Manhattan ; à égalité, plus petit j puis
 * plus petit i : le parcours va par j puis i et garde la première) ; sinon sa case de départ.
 */
function plusProche(prises: Set<string>, objet: ObjetId, repere: CaseFerme): CaseFerme {
  let meilleure: CaseFerme | null = null;
  let meilleureDistance = Infinity;
  for (let j = 0; j < GRILLE.rangees; j++) {
    for (let i = 0; i < GRILLE.colonnes; i++) {
      if (!peutPoserSans(prises, objet, { i, j })) continue;
      const d = Math.abs(i - repere.i) + Math.abs(j - repere.j);
      if (d < meilleureDistance) {
        meilleure = { i, j };
        meilleureDistance = d;
      }
    }
  }
  return meilleure ?? { ...objetDe(objet).caseDepart };
}
