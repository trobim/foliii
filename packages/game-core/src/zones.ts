import {
  ENCLOS_COPAINS,
  ZONES,
  ZONES_ACHETABLES,
  type CaseZone,
  type ZoneId,
} from '@foliii/content';
import type { Ferme, Message, ZonesFerme } from './types';

/*
 * Monde plus grand (Fabio, 12 décembre 2026) : une seule île qui grandit. La ferme est la zone
 * « cabane », toujours en (0, 0) de la grille des zones (ZONES de packages/content) ; chaque zone
 * achetée (ACHATS dont `ou` vaut 'zone', ZONES_ACHETABLES) a sa case de zone dans `ferme.zones`.
 *
 * Une zone existe dès que son achat est fait (`ferme.achats`, que même un ancien jeu garde) ; sa
 * case n'est qu'une place : relue abîmée ou absente, elle reprend une place valide
 * (`reparerZones`). Règles d'une place : dans la grille (−portee à +portee), pas sur la ferme ni
 * sur une autre zone, et toutes les zones restent reliées à la ferme par leurs côtés.
 */

/** Une zone de l'île : la ferme (« cabane ») ou une zone achetée. */
export type ZoneIle = { id: 'cabane' | ZoneId } & CaseZone;

const CENTRE: CaseZone = { colonne: 0, rangee: 0 };
const cle = (c: CaseZone) => `${c.colonne},${c.rangee}`;

/** Vrai si c'est une case de la grille des zones (entiers, à `portee` au plus du centre). */
export function estCaseZone(c: unknown): c is CaseZone {
  if (typeof c !== 'object' || c === null) return false;
  const { colonne, rangee } = c as Record<string, unknown>;
  return (
    Number.isInteger(colonne) &&
    Number.isInteger(rangee) &&
    Math.abs(colonne as number) <= ZONES.portee &&
    Math.abs(rangee as number) <= ZONES.portee
  );
}

/** Chaque zone achetable à sa case de départ (nouvelle ferme, sauvegarde d'avant les zones). */
export function zonesDepart(): ZonesFerme {
  return Object.fromEntries(ZONES_ACHETABLES.map((z) => [z.id, { ...z.caseDepart }])) as ZonesFerme;
}

/** Les zones de l'île : la ferme d'abord, puis les zones achetées (ordre de ZONES_ACHETABLES). */
export function zonesIle(ferme: Ferme): ZoneIle[] {
  return [
    { id: 'cabane', ...CENTRE },
    ...ZONES_ACHETABLES.filter((z) => ferme.achats.includes(z.id)).map((z) => ({
      id: z.id,
      ...ferme.zones[z.id],
    })),
  ];
}

/** Vrai si cette zone est achetée. */
export function aLaZone(ferme: Ferme, id: ZoneId): boolean {
  return ferme.achats.includes(id);
}

const VOISINS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Vrai si toutes ces cases (la ferme comprise) sont distinctes et reliées à la ferme par un côté. */
function reliees(cases: readonly CaseZone[]): boolean {
  const toutes = new Set(cases.map(cle));
  if (toutes.size !== cases.length || !toutes.has(cle(CENTRE))) return false;
  const vues = new Set([cle(CENTRE)]);
  const pile: CaseZone[] = [CENTRE];
  while (pile.length > 0) {
    const c = pile.pop()!;
    for (const [dc, dr] of VOISINS) {
      const n = { colonne: c.colonne + dc, rangee: c.rangee + dr };
      if (toutes.has(cle(n)) && !vues.has(cle(n))) {
        vues.add(cle(n));
        pile.push(n);
      }
    }
  }
  return vues.size === toutes.size;
}

/**
 * Peut-on mettre la zone `id` sur la case `vers` ? Les AUTRES zones de l'île restent où elles
 * sont (celle-ci, si elle est déjà là, est comptée à sa nouvelle place) : la case est dans la
 * grille, pas sur la ferme ni sur une autre zone, et toutes les zones restent reliées à la ferme.
 */
export function peutPoserZone(ferme: Ferme, id: ZoneId, vers: CaseZone): boolean {
  if (!estCaseZone(vers)) return false;
  const autres = zonesIle(ferme).filter((z) => z.id !== id);
  return reliees([...autres, vers]);
}

/**
 * Les cases où la zone `id` peut aller maintenant (pour la brume ou un déplacement), dans un ordre
 * fixe : sa case de départ d'abord si elle est libre, puis rangée par rangée, colonne par colonne.
 */
export function casesZoneLibres(ferme: Ferme, id: ZoneId): CaseZone[] {
  const depart = ZONES_ACHETABLES.find((z) => z.id === id)?.caseDepart;
  const cases: CaseZone[] = [];
  if (depart && peutPoserZone(ferme, id, depart)) cases.push({ ...depart });
  for (let rangee = -ZONES.portee; rangee <= ZONES.portee; rangee++) {
    for (let colonne = -ZONES.portee; colonne <= ZONES.portee; colonne++) {
      const c = { colonne, rangee };
      if (depart && cle(c) === cle(depart)) continue;
      if (peutPoserZone(ferme, id, c)) cases.push(c);
    }
  }
  return cases;
}

/**
 * Remet chaque zone achetée sur une place valide, dans l'ordre de ZONES_ACHETABLES : une zone bien
 * placée garde sa case, une zone mal placée (case abîmée, sur une autre, coupée de la ferme) prend
 * la première de `casesZoneLibres`. Les cases des zones pas encore achetées ne changent pas.
 * Le pré des copains garde ENCLOS_COPAINS.places cochons d'Inde au plus (les premiers de la liste).
 */
export function reparerZones(ferme: Ferme): Ferme {
  let f = ferme;
  let auPre = 0;
  if (f.cochons.some((c) => c.enclos)) {
    const cochons = f.cochons.map((c) => {
      if (!c.enclos || ++auPre <= ENCLOS_COPAINS.places) return c;
      const copie = { ...c };
      delete copie.enclos;
      return copie;
    });
    if (auPre > ENCLOS_COPAINS.places) f = { ...f, cochons };
  }
  const posees: ZoneId[] = [];
  for (const z of ZONES_ACHETABLES) {
    if (!aLaZone(ferme, z.id)) continue;
    // On vérifie chaque zone parmi celles déjà vérifiées (les suivantes ne comptent pas encore).
    const vue: Ferme = { ...f, achats: f.achats.filter((a) => !estZone(a) || posees.includes(a)) };
    const avec: Ferme = { ...vue, achats: [...vue.achats, z.id] };
    if (!peutPoserZone(avec, z.id, f.zones[z.id])) {
      const libre = casesZoneLibres(avec, z.id)[0];
      // La grille est assez grande pour toutes les zones achetables : il reste toujours une case.
      if (libre) f = { ...f, zones: { ...f.zones, [z.id]: libre } };
    }
    posees.push(z.id);
  }
  return f;
}

/** Vrai si cet id d'achat est une zone (ZONES_ACHETABLES). */
export function estZone(id: string): id is ZoneId {
  return ZONES_ACHETABLES.some((z) => z.id === id);
}

/**
 * Pose la zone `id` (déjà achetée) sur `vers` : refus gentil si la place ne va pas
 * (`peutPoserZone`). La ferme reste la même en cas de refus.
 */
export function deplacerZone(
  ferme: Ferme,
  id: ZoneId,
  vers: CaseZone,
): { ok: boolean; ferme: Ferme; message: Message } {
  if (!aLaZone(ferme, id) || !peutPoserZone(ferme, id, vers)) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'marche', cle: 'achats.zoneRefusee', valeurs: {} },
    };
  }
  const zones = { ...ferme.zones, [id]: { colonne: vers.colonne, rangee: vers.rangee } };
  return {
    ok: true,
    ferme: { ...ferme, zones },
    message: { groupe: 'placement', cle: 'pose', valeurs: {} },
  };
}

/** Vrai si la zone `id` a encore une place libre (toujours, sauf grille pleine). */
export function aDeLaPlacePourZone(ferme: Ferme, id: ZoneId): boolean {
  return casesZoneLibres(ferme, id).length > 0;
}
