import { NIDS, OBJETS_DEPLACABLES, type NidId } from '@foliii/content';
import type { Ferme, Nid, NidEnPlusId, NidsEnPlus } from './types';

/*
 * Plusieurs nids (extensions, 13 décembre 2026) : le nid de départ (`ferme.nid`) et un nid de
 * plus par extension qui en donne un (NIDS de packages/content ; l'objet déplaçable du même id
 * arrive avec son achat). Chaque nid se prépare, accueille son duo et fait naître séparément ;
 * un cochon d'Inde n'est jamais dans deux nids.
 */

const VIDE: Nid = { etat: 'vide' };

/** L'achat qui fait apparaître ce nid (aucun pour le nid de départ). */
const achatDuNid = (id: NidId) => OBJETS_DEPLACABLES.find((o) => o.id === id)?.achat;

/** Vrai si ce nid est dans la ferme (le nid de départ toujours, les autres avec leur achat). */
export function aLeNid(ferme: Ferme, id: NidId): boolean {
  const achat = achatDuNid(id);
  return achat === undefined || ferme.achats.includes(achat);
}

/** Vrai si c'est un id de nid (NIDS). */
export const estNidId = (x: unknown): x is NidId =>
  typeof x === 'string' && (NIDS as readonly string[]).includes(x);

/** L'état du nid `id` (plat s'il n'est pas dans la ferme). */
export function nidDe(ferme: Ferme, id: NidId = 'nid'): Nid {
  if (id === 'nid') return ferme.nid;
  return (aLeNid(ferme, id) && ferme.nidsEnPlus[id]) || VIDE;
}

/** Les nids de la ferme, dans l'ordre de NIDS, avec leur état. */
export function nidsDe(ferme: Ferme): { id: NidId; nid: Nid }[] {
  return NIDS.filter((id) => aLeNid(ferme, id)).map((id) => ({ id, nid: nidDe(ferme, id) }));
}

/** La ferme avec ce nouvel état du nid `id`. */
export function avecNid(ferme: Ferme, id: NidId, nid: Nid): Ferme {
  if (id === 'nid') return { ...ferme, nid };
  return { ...ferme, nidsEnPlus: { ...ferme.nidsEnPlus, [id]: nid } };
}

/** Le nid où ce cochon d'Inde fait la sieste, ou `null`. */
export function auNid(ferme: Ferme, cochonId: string): NidId | null {
  for (const { id, nid } of nidsDe(ferme)) {
    if (nid.etat === 'occupe' && nid.parents.includes(cochonId)) return id;
  }
  return null;
}

/** Les ids des cochons d'Inde en sieste dans un nid (tous les nids). */
export function enSiesteAuNid(ferme: Ferme): Set<string> {
  const ids = new Set<string>();
  for (const { nid } of nidsDe(ferme)) {
    if (nid.etat === 'occupe') for (const p of nid.parents) ids.add(p);
  }
  return ids;
}

/**
 * Remet les nids en ordre (après un achat, à la lecture) : un nid en plus pour chaque extension
 * achetée qui en donne un, plat s'il manquait, et aucun autre. Un nid occupé dont un parent n'est
 * plus à la ferme, ou déjà dans un nid précédent (NIDS), redevient plat : un cochon d'Inde n'est
 * jamais à deux endroits. Ferme rendue telle quelle si rien ne change.
 */
export function reparerNids(ferme: Ferme): Ferme {
  const ids = new Set(ferme.cochons.map((c) => c.id));
  const pris = new Set<string>();
  const garde = (nid: Nid): Nid => {
    if (nid.etat !== 'occupe') return nid;
    const [a, b] = nid.parents;
    if (a === b || !ids.has(a) || !ids.has(b) || pris.has(a) || pris.has(b)) return VIDE;
    pris.add(a);
    pris.add(b);
    return nid;
  };
  const premier = garde(ferme.nid);
  const nidsEnPlus: NidsEnPlus = {};
  for (const id of NIDS) {
    if (id === 'nid' || !aLeNid(ferme, id)) continue;
    nidsEnPlus[id as NidEnPlusId] = garde(ferme.nidsEnPlus[id as NidEnPlusId] ?? VIDE);
  }
  const memes =
    premier === ferme.nid &&
    NIDS.every(
      (id) => id === 'nid' || nidsEnPlus[id as NidEnPlusId] === ferme.nidsEnPlus[id as NidEnPlusId],
    );
  return memes ? ferme : { ...ferme, nid: premier, nidsEnPlus };
}
