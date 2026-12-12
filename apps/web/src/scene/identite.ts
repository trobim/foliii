import { TYPES, type TypeId } from '@foliii/content';
import type { CochonEnScene } from './Prairie';

/** Identifiant et race d'un cochon d'Inde de la scène, quelle que soit sa forme. */
export function identite(c: CochonEnScene): { id: string; type: TypeId | undefined } {
  if (c.id !== undefined) return { id: c.id, type: c.type };
  const id = c.heros.id;
  return { id, type: c.type ?? TYPES.find((t) => t.id === id)?.id };
}
