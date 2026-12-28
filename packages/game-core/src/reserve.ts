/**
 * Appui long sur un objet de la ferme (décision de Fabio, 19 décembre 2026) : « Bouger »,
 * « Vendre +N », « Ranger » ; et la réserve, d'où l'on « Sort » un objet rangé pour le reposer
 * gratuitement. Ce que chaque objet permet : GESTES_OBJETS (packages/content, reserve.ts).
 *
 * Modèle :
 * - un objet revendable est un achat à lui seul (même id) : un acheté = un exemplaire ;
 * - vendre retire l'achat (et ses améliorations) de `ferme.achats` et de la réserve, et rend `prixRevente` : on peut
 *   le racheter ;
 * - ranger ajoute l'objet à `ferme.reserve` : il n'est plus dans la ferme (`objetsPresents`) et
 *   n'a plus d'effet (`achatsInstalles`), mais l'achat reste fait (pas de rachat) ;
 * - quand la mangeoire ou l'abreuvoir partent (vendus ou rangés), ce qu'ils remplaçaient (foin et
 *   gamelle, biberon) revient dans la ferme (`poserObjetsRevenus`) : les cochons d'Inde ne
 *   restent jamais sans repas ni eau. Sans place pour eux, refus `pasDePlace`.
 */
import {
  ACHATS,
  GESTES_OBJETS,
  OBJETS_DEPLACABLES,
  REVENTE,
  type AchatId,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
import { ameliorationsDe } from './ameliorations';
import { ecarterPlantes, objetsPresents, poserObjetsRevenus, verifierPose } from './placement';
import type { CaseFerme, Ferme, Message } from './types';

type Resultat = { ok: boolean; ferme: Ferme; message: Message };

const refus = (ferme: Ferme, cle: CleRefusReserve): Resultat => ({
  ok: false,
  ferme,
  message: { groupe: 'reserve', cle: `refus.${cle}`, valeurs: {} },
});

type CleRefusReserve = 'pasVendable' | 'pasRangeable' | 'absent' | 'pasEnReserve' | 'pasDePlace';

/** Les objets rangés dans la réserve (vide si absente). */
export function reserveDe(ferme: Ferme): readonly ObjetId[] {
  return ferme.reserve ?? [];
}

/** Vrai si cet objet est rangé dans la réserve. */
export const estEnReserve = (ferme: Ferme, objet: ObjetId): boolean =>
  reserveDe(ferme).includes(objet);

/**
 * Pièces rendues à la vente de cet objet : REVENTE.part de tout ce qu'il a coûté (améliorations
 * comprises), arrondi ; `null` s'il
 * ne se vend pas (GESTES_OBJETS).
 */
export function prixRevente(ferme: Ferme, objet: ObjetId): number | null {
  if (GESTES_OBJETS[objet] !== 'revendable') return null;
  const o = OBJETS_DEPLACABLES.find((x) => x.id === objet);
  const achat = ACHATS.find((a) => a.id === o?.achat);
  if (!achat) return null;
  const paye = ACHATS.filter(
    (a) => ameliorationsDe(objet).includes(a.id) && ferme.achats.includes(a.id),
  ).reduce((n, a) => n + a.prix, achat.prix);
  return Math.round(paye * REVENTE.part);
}

/** L'objet est-il à nous (posé ou rangé) ? Un objet acheté doit avoir son achat. */
function possede(ferme: Ferme, objet: ObjetId): boolean {
  return objetsPresents(ferme).includes(objet) || estEnReserve(ferme, objet);
}

/**
 * Ce que l'appui long propose pour cet objet :
 * - `bouger` : il est posé dans la ferme ;
 * - `vendre` : pièces rendues s'il se vend et qu'il est à nous (posé ou rangé), sinon `null` ;
 * - `ranger` : il est posé et se range ;
 * - `sortir` : il est dans la réserve (bouton « Sortir » de la réserve).
 * Un refus reste possible au moment du geste (ex. plus de place pour le foin qui revient).
 */
export function gestesObjet(
  ferme: Ferme,
  objet: ObjetId,
): { bouger: boolean; vendre: number | null; ranger: boolean; sortir: boolean } {
  const pose = objetsPresents(ferme).includes(objet);
  const range = estEnReserve(ferme, objet);
  return {
    bouger: pose,
    vendre: pose || range ? prixRevente(ferme, objet) : null,
    ranger: pose && GESTES_OBJETS[objet] !== 'bouger',
    sortir: range,
  };
}

/**
 * Vend un objet revendable, posé ou rangé : l'achat est retiré (on peut le racheter), la réserve
 * l'oublie, `prixRevente` pièces sont rendues ; son effet part avec lui. Refus (ferme inchangée) :
 * `pasVendable`, `absent` (pas à nous), `pasDePlace` (ce qu'il remplaçait ne peut pas revenir).
 */
export function vendreObjet(ferme: Ferme, objet: ObjetId): Resultat {
  const prix = prixRevente(ferme, objet);
  if (prix === null) return refus(ferme, 'pasVendable');
  const achat = objet as AchatId;
  if (!ferme.achats.includes(achat) || !possede(ferme, objet)) return refus(ferme, 'absent');
  const apres: Ferme = {
    ...ferme,
    pieces: ferme.pieces + prix,
    achats: ferme.achats.filter((a) => a !== achat && !ameliorationsDe(objet).includes(a)),
    reserve: reserveDe(ferme).filter((id) => id !== objet),
  };
  const g = poserObjetsRevenus(ferme, apres);
  if (!g) return refus(ferme, 'pasDePlace');
  return {
    ok: true,
    ferme: g,
    message: { groupe: 'reserve', cle: 'messages.vendu', valeurs: { n: prix } },
  };
}

/**
 * Range un objet posé dans la réserve (gratuit, rien n'est rendu) : il quitte la ferme et perd
 * son effet. Refus : `pasRangeable`, `absent` (pas posé), `pasDePlace`.
 */
export function rangerObjet(ferme: Ferme, objet: ObjetId): Resultat {
  if (GESTES_OBJETS[objet] === 'bouger') return refus(ferme, 'pasRangeable');
  if (!objetsPresents(ferme).includes(objet)) return refus(ferme, 'absent');
  const apres: Ferme = { ...ferme, reserve: [...reserveDe(ferme), objet] };
  const g = poserObjetsRevenus(ferme, apres);
  if (!g) return refus(ferme, 'pasDePlace');
  return { ok: true, ferme: g, message: { groupe: 'reserve', cle: 'messages.range', valeurs: {} } };
}

/**
 * Sort un objet de la réserve et le pose gratuitement, coin sur `vers`, tourné de `rotation`, si
 * la pose va (`verifierPose`, comme un déplacement ; une petite plante recouverte s'écarte). Ce
 * qu'il remplace (foin et gamelle pour la mangeoire) quitte la ferme. Refus : `pasEnReserve`, ou
 * les refus du placement (TEXTES_PLACEMENT.refuse, .bloque).
 */
export function sortirDeReserve(
  ferme: Ferme,
  objet: ObjetId,
  vers: CaseFerme,
  rotation: Rotation,
): Resultat {
  if (!estEnReserve(ferme, objet)) return refus(ferme, 'pasEnReserve');
  const sorti: Ferme = { ...ferme, reserve: reserveDe(ferme).filter((id) => id !== objet) };
  const v = verifierPose(sorti, objet, vers, rotation);
  const refusPose = (cle: 'refuse' | 'bloque'): Resultat => ({
    ok: false,
    ferme,
    message: { groupe: 'placement', cle, valeurs: {} },
  });
  if (!v.ok) return refusPose(v.raison === 'bloque' ? 'bloque' : 'refuse');
  const g = ecarterPlantes({
    ...sorti,
    disposition: { ...sorti.disposition, [objet]: { i: vers.i, j: vers.j, rotation } },
  });
  if (!g) return refusPose('refuse');
  return { ok: true, ferme: g, message: { groupe: 'reserve', cle: 'messages.sorti', valeurs: {} } };
}
