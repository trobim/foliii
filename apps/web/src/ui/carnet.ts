import {
  ORIGINES,
  RARETES,
  SAUVAGE_DU_MONDE,
  TYPES,
  type OrigineId,
  type TypeCochon,
  type TypeId,
} from '@foliii/content';
import {
  pagesCarnet,
  recettesCarnet,
  type Ferme,
  type PageCarnet,
  type RecetteCarnet,
} from '@foliii/game-core';
import { remplir, TI } from './textes';
import { TEXTES } from '@foliii/content';
import { cadenasMonde, indiceNeige, obtenableMaintenant } from './neige';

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

/** Texte d'une page encore cachée : où la chercher (au Mont Givre : le Givre, la grotte). */
export function indicePageCachee(t: TypeCochon): string {
  if (t.source === 'naissance') return TEXTES.carnet.cacheNaissance;
  return indiceNeige(t) ?? remplir(TEXTES.carnet.cacheMonde, { monde: ORIGINES[t.origine].nom });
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

/** « Monde Volcan, bientôt » : le cadenas d'un monde qui n'a pas encore sa porte. */
export const bientotMonde = (origine: OrigineId) =>
  remplir(TEXTES.carnet.bientotMonde, { monde: ORIGINES[origine].nom });

/**
 * Le cadenas d'une page qu'on ne peut pas encore obtenir : « Monde Neige, niveau 10 » tant que
 * la porte de glace est fermée, « Monde Volcan, bientôt » pour les mondes à venir.
 */
export const cadenasPage = (origine: OrigineId) => cadenasMonde(origine, bientotMonde);

/** La page peut s'obtenir maintenant (à la ferme, ou au Mont Givre porte ouverte). */
export const pageObtenable = (p: PageCarnet, ferme: Ferme) => obtenableMaintenant(p.type, ferme);

/**
 * Les pages encore cachées qu'on ne peut pas obtenir maintenant (mondes fermés), regroupées par
 * monde, dans l'ordre des mondes (Neige d'abord, le premier monde) : une ligne de cadenas par
 * monde. Porte de glace ouverte, les pages de la Neige rejoignent les pages cachées ordinaires.
 */
export function groupesVerrouilles(
  pages: readonly PageCarnet[],
  ferme: Ferme,
): { origine: OrigineId; pages: PageCarnet[] }[] {
  const groupes: { origine: OrigineId; pages: PageCarnet[] }[] = [];
  for (const p of pages) {
    if (p.obtenu || pageObtenable(p, ferme)) continue;
    const g = groupes.find((x) => x.origine === p.type.origine);
    if (g) g.pages.push(p);
    else groupes.push({ origine: p.type.origine, pages: [p] });
  }
  const ordre = Object.keys(ORIGINES);
  return groupes.sort((a, b) => ordre.indexOf(a.origine) - ordre.indexOf(b.origine));
}

/** Un secret du carnet, et les parents qu'on montre déjà (les autres restent « ??? »). */
export interface SecretVisible extends RecetteCarnet {
  parentsConnus: readonly boolean[];
}

/** Les copains sauvages des mondes : au carnet, leur nom est écrit dans les secrets. */
const SAUVAGES: ReadonlySet<TypeId> = new Set(Object.values(SAUVAGE_DU_MONDE));

/**
 * Les secrets à montrer : ceux des hybrides n'arrivent qu'avec leur monde (le dernier des deux
 * pour un mélange), et dès qu'on a un Givre au carnet, ce parent est écrit : « Givre + ??? ».
 */
export function secretsVisibles(ferme: Ferme): SecretVisible[] {
  return recettesCarnet(ferme)
    .filter((r) => {
      const t = TYPES.find((x) => x.id === r.recette.resultat);
      return r.decouverte || t?.source !== 'hybride' || obtenableMaintenant(t, ferme);
    })
    .map((r) => ({
      ...r,
      parentsConnus: r.recette.parents.map(
        (p) => r.decouverte || (SAUVAGES.has(p) && (ferme.carnet.types[p] ?? 0) > 0),
      ),
    }));
}

/** Le parent connu en premier : « Liane + ??? », jamais « ??? + Liane ». */
function connuDAbord(s: SecretVisible): SecretVisible {
  const [a, b] = s.recette.parents;
  const [aConnu, bConnu] = s.parentsConnus;
  if (aConnu || !bConnu) return s;
  return { ...s, recette: { ...s.recette, parents: [b, a] }, parentsConnus: [true, false] };
}

/**
 * Les secrets rangés pour l'écran : d'abord les découverts, puis les autres, réunis quand on en
 * sait la même chose (neuf fois « Braise + ??? » : une seule ligne, « ×9 »).
 */
export function secretsRanges(ferme: Ferme): (SecretVisible & { combien: number })[] {
  const lignes = new Map<string, SecretVisible & { combien: number }>();
  const secrets = secretsVisibles(ferme);
  for (const s of [
    ...secrets.filter((x) => x.decouverte),
    ...secrets.filter((x) => !x.decouverte).map(connuDAbord),
  ]) {
    const cle = s.decouverte
      ? s.cle
      : s.recette.parents.map((p, k) => (s.parentsConnus[k] ? p : '?')).join('+');
    const deja = lignes.get(cle);
    if (deja) deja.combien++;
    else lignes.set(cle, { ...s, combien: 1 });
  }
  return [...lignes.values()];
}
