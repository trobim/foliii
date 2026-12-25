/* ============================================================================
 * Les hybrides : un monde × la ferme, puis deux mondes ensemble (demandes de Fabio, 25 déc. 2026).
 *
 * Règle pour un enfant : « Fais dormir au nid un copain d'un monde (un Givre, une Braise…) avec un
 * cochon d'Inde de la ferme : le bébé peut naître mi-ferme, mi-glace. Il y en a un par race ! Et
 * deux copains de deux mondes ? Encore autre chose… »
 *
 * - Chaque race de la ferme a SON hybride dans chaque monde : le même poil (rosettes, bouclettes,
 *   longue cape…), ses couleurs à elle, et le manteau du monde sur le dos (glace, lave, feuilles,
 *   ciel de nuit). Fiches : hybridesNeige.ts, hybridesMondes.ts.
 * - Popcorn compte comme un Américain, Chocolat comme un Abyssin, Poupi comme un Givre, Mimou
 *   comme une Braise (`TYPES[].heritage`).
 * - Un hybride adulte compte au nid comme sa race de la ferme (`heritage`) : la magie vient
 *   toujours d'un copain d'un monde, jamais de deux hybrides.
 * - Dans le code, ce sont des recettes comme les autres (RECETTES) : au carnet, des « Secrets ».
 *
 * Comme neige.ts, ces fichiers n'importent que des types de ./index (sinon boucle d'import).
 * ========================================================================== */
import { traduire } from '@foliii/langues';
import type { MondeId, Recette, TypeCochon, TypeId } from './index';
import { HYBRIDES_NEIGE } from './hybridesNeige';
import {
  HYBRIDES_ESPACE,
  HYBRIDES_JUNGLE,
  HYBRIDES_VOLCAN,
  MELANGES_MONDES,
} from './hybridesMondes';

export { HYBRIDES_NEIGE, MELANGES_MONDES };

/** Le copain sauvage qui apporte la magie de chaque monde. */
export const SAUVAGE_DU_MONDE: Readonly<Record<MondeId, TypeId>> = {
  neige: 'givre',
  volcan: 'braise',
  jungle: 'liane',
  espace: 'comete',
};

/** Le manteau d'un monde : couleur du milieu du dos, du bord, et des petits détails dessus. */
export interface Manteau {
  milieu: string;
  bord: string;
  /** Flocons, veines de lave, fleurs, étoiles. */
  detail: string;
}

export const MANTEAUX: Readonly<Record<MondeId, Manteau>> = {
  neige: { milieu: '#a9dcf8', bord: '#6fb6ea', detail: '#f6f2ea' },
  volcan: { milieu: '#ee6a35', bord: '#8a2c20', detail: '#ffd35c' },
  jungle: { milieu: '#8ccb52', bord: '#3f7f33', detail: '#ffc2d8' },
  espace: { milieu: '#4d5ca6', bord: '#2b3361', detail: '#fff1b8' },
};

/** Les pages du carnet des hybrides : la Neige, les autres mondes, puis les mélanges. */
export const TYPES_HYBRIDES: readonly TypeCochon[] = [
  ...HYBRIDES_NEIGE,
  ...HYBRIDES_VOLCAN,
  ...HYBRIDES_JUNGLE,
  ...HYBRIDES_ESPACE,
  ...MELANGES_MONDES,
];

/**
 * Chance (en %) que chaque bébé d'un duo monde × ferme soit l'hybride, selon la rareté de
 * l'hybride. Portée de 2 en moyenne : avec une race courante, la première portée en donne un
 * environ deux fois sur trois. Un mélange de deux mondes est légendaire, comme le bébé d'un Doré.
 */
export const CHANCES_HYBRIDE = { rare: 40, epique: 30, legendaire: 15 } as const;

const chance = (t: TypeCochon) =>
  t.rarete === 'legendaire' || t.rarete === 'epique' || t.rarete === 'rare'
    ? CHANCES_HYBRIDE[t.rarete]
    : CHANCES_HYBRIDE.rare;

/** Un secret du carnet par hybride : le sauvage du monde + la race de la ferme, ou deux sauvages. */
export const RECETTES_HYBRIDES: readonly Recette[] = TYPES_HYBRIDES.map((t) => {
  const [a, b] = t.mondes ?? [];
  if (!a) throw new Error(`Hybride sans monde : ${t.id}`);
  if (b)
    return {
      parents: [SAUVAGE_DU_MONDE[a], SAUVAGE_DU_MONDE[b]],
      resultat: t.id,
      chance: chance(t),
    };
  if (!t.heritage) throw new Error(`Hybride sans race : ${t.id}`);
  return { parents: [SAUVAGE_DU_MONDE[a], t.heritage], resultat: t.id, chance: chance(t) };
});

/** Textes du carnet (70 caractères au plus). */
export const TEXTES_HYBRIDES = traduire({
  /** Page cachée, monde ouvert : comment l'obtenir. */
  indice: 'Un copain {monde} + un cochon d’Inde de la ferme, au nid…',
  indiceMelange: 'Un copain {monde} + un copain {autre}, au nid…',
  monde: {
    neige: 'de la Neige',
    volcan: 'du Volcan',
    jungle: 'de la Jungle',
    espace: 'de l’Espace',
  },
});
