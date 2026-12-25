/**
 * L'interface des mondes d'après la Neige (Volcan, puis Jungle et Espace), en logique pure :
 * game-core décide (`etatMonde`, `agir`), ces fonctions choisissent quoi montrer. Un nouveau
 * monde n'ajoute ici que son dessin (`EMBLEMES`).
 */
import {
  MONDES,
  MONDES_AVENTURE_IDS,
  PORTAIL_DANS,
  TEXTES_MONDES,
  TYPES,
  estMondeAventure,
  type MondeAventureId,
  type OrigineId,
  type TypeCochon,
} from '@foliii/content';
import type { Evenement, VueMonde, VueSauvage } from '@foliii/game-core';
import type { ToucherNeige } from './neige';
import { remplir } from './textes';

/** Le dessin de chaque monde (Illustrations.tsx) : voyage, portail, adoptions, fête. */
export const EMBLEMES: Readonly<Record<MondeAventureId, string>> = {
  volcan: '🔥',
  jungle: '🍃',
  espace: '⭐',
};

/** Les portails posés dans un lieu : à la ferme, ou dans un monde carrefour (Mont Braise). */
export const portailsDans = (lieu: 'ferme' | MondeAventureId): readonly MondeAventureId[] =>
  MONDES_AVENTURE_IDS.filter((id) => PORTAIL_DANS[id] === lieu);

/** Ce que fait un toucher sur un sauvage (mêmes choix qu'au Mont Givre). */
export function toucherSauvage(
  s: VueSauvage | undefined,
  vue: Pick<VueMonde, 'adoptions'>,
  fermePleine: boolean,
): ToucherNeige {
  if (!s) return 'rien';
  if (!s.pleine) return 'aventure';
  return !fermePleine && vue.adoptions.stock > 0 ? 'adopter' : 'attente';
}

/** « Braise aujourd'hui : {n} » (adoptions possibles maintenant). */
export const texteAdoptionsMonde = (monde: MondeAventureId, stock: number) =>
  remplir(TEXTES_MONDES[monde].libelles.adoptionsRestantes, { n: stock });

/** Page nouvelle d'un sauvage ou d'un héros : l'arrivée elle-même l'annonce déjà. */
export const estPageMonde = (e: Evenement): boolean =>
  e.type === 'nouvellePage' &&
  MONDES_AVENTURE_IDS.some(
    (id) => e.typeId === MONDES[id].typeSauvage || e.typeId === MONDES[id].heros.type,
  );

/** Le nom du héros d'un monde (« Mimou »). */
export const nomHeros = (monde: MondeAventureId) =>
  TYPES.find((t) => t.id === MONDES[monde].heros.type)?.nom ?? '';

/** Cadenas des pages d'un monde fermé (« Monde Volcan, niveau 12 »), `null` s'il n'a pas de portail. */
export const cadenasAventure = (origine: OrigineId): string | null =>
  estMondeAventure(origine)
    ? remplir(TEXTES_MONDES[origine].carnet.cadenasNiveau, { n: MONDES[origine].niveauDeblocage })
    : null;

/** L'indice d'une page cachée d'un monde ouvert, `null` pour les autres. */
export function indiceAventure(type: TypeCochon): string | null {
  for (const id of MONDES_AVENTURE_IDS) {
    if (type.id === MONDES[id].typeSauvage) return TEXTES_MONDES[id].carnet.indiceSauvage;
    if (type.id === MONDES[id].heros.type) return TEXTES_MONDES[id].carnet.indiceHeros;
  }
  return null;
}
