import { ORIGINES, RARETES, type TypeCochon, type TypeId } from '@foliii/content';
import { pagesCarnet, type Ferme, type PageCarnet } from '@foliii/game-core';
import { remplir, TI } from './textes';
import { TEXTES } from '@foliii/content';

/** Pages vues au carnet (pastille « Nouveau ! » pour les autres), gardées sur l'appareil. */
export const CLE_CARNET_VU = 'foliii.carnet.vu.v1';

/**
 * Les pages dans l'ordre d'affichage : les races d'abord (ordre de TYPES), et les pages dorées
 * de Popcorn et Chocolat en dernier, comme la plus belle page d'un album.
 */
export function pagesEnOrdre(ferme: Ferme): PageCarnet[] {
  const pages = pagesCarnet(ferme);
  return [...pages.filter((p) => !p.type.pageDoree), ...pages.filter((p) => p.type.pageDoree)];
}

/** Pages obtenues que le joueur n'a pas encore vues au carnet. */
export function pagesNouvelles(ferme: Ferme, vues: ReadonlySet<string>): Set<TypeId> {
  return new Set(
    pagesCarnet(ferme)
      .filter((p) => p.obtenu && !vues.has(p.type.id))
      .map((p) => p.type.id),
  );
}

export const rareteDe = (t: TypeCochon) => RARETES.find((r) => r.id === t.rarete) ?? RARETES[0]!;

/** Texte d'une page encore cachée : où la chercher. */
export function indicePageCachee(t: TypeCochon): string {
  if (t.source === 'naissance') return TEXTES.carnet.cacheNaissance;
  return remplir(TEXTES.carnet.cacheMonde, { monde: ORIGINES[t.origine].nom });
}

/**
 * Ce que le lecteur d'écran entend en plus du nom visible d'une vignette : la rareté (le cadre de
 * couleur), ou « Page cachée » pour « ??? ». Le compte « ×3 » est déjà écrit sur la vignette.
 */
export function precisionPage(p: PageCarnet): string {
  const rarete = rareteDe(p.type).libelle;
  return p.obtenu ? `, ${rarete}` : `, ${remplir(TI.pageCachee, { nom: rarete })}`;
}

/** Lit les pages déjà vues (liste d'ids) ; vide si rien ou illisible. */
export function lireVues(brut: string | null): Set<string> {
  try {
    const lu: unknown = JSON.parse(brut ?? '[]');
    return new Set(Array.isArray(lu) ? lu.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
