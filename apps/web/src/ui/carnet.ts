import { ORIGINES, RARETES, type OrigineId, type TypeCochon, type TypeId } from '@foliii/content';
import { pagesCarnet, type Ferme, type PageCarnet } from '@foliii/game-core';
import { remplir, TI } from './textes';
import { TEXTES } from '@foliii/content';

/** Pages vues au carnet (pastille « Nouveau ! » pour les autres), gardées sur l'appareil. */
export const CLE_CARNET_VU = 'foliii.carnet.vu.v1';

/**
 * Les pages dans l'ordre d'affichage (retour de Fabio, 12 décembre 2026 : trop de défilement) :
 * d'abord ce qu'on a trouvé, pages dorées de Popcorn et Chocolat en tête, puis les races dans
 * l'ordre de TYPES ; les pages encore cachées viennent après, dans une petite grille à part.
 */
export function pagesEnOrdre(ferme: Ferme): PageCarnet[] {
  const pages = pagesCarnet(ferme);
  const obtenues = pages.filter((p) => p.obtenu);
  return [
    ...obtenues.filter((p) => p.type.pageDoree),
    ...obtenues.filter((p) => !p.type.pageDoree),
    ...pages.filter((p) => !p.obtenu),
  ];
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

/** « Monde Neige, bientôt » : le cadenas d'une page qu'on ne peut pas encore obtenir. */
export const bientotMonde = (origine: OrigineId) =>
  remplir(TEXTES.carnet.bientotMonde, { monde: ORIGINES[origine].nom });

/**
 * Les pages encore cachées qu'on ne peut pas obtenir à la ferme (types des mondes), regroupées
 * par monde, dans l'ordre des mondes (Neige d'abord, le premier monde) : une ligne « Monde Neige,
 * bientôt » par monde.
 */
export function groupesVerrouilles(
  pages: readonly PageCarnet[],
): { origine: OrigineId; pages: PageCarnet[] }[] {
  const groupes: { origine: OrigineId; pages: PageCarnet[] }[] = [];
  for (const p of pages) {
    if (p.obtenu || p.type.obtenable) continue;
    const g = groupes.find((x) => x.origine === p.type.origine);
    if (g) g.pages.push(p);
    else groupes.push({ origine: p.type.origine, pages: [p] });
  }
  const ordre = Object.keys(ORIGINES);
  return groupes.sort((a, b) => ordre.indexOf(a.origine) - ordre.indexOf(b.origine));
}
