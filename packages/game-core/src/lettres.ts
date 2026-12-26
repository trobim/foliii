import { ACHATS, OBJETS_CADEAU, TEXTES_LETTRES } from '@foliii/content';
import { reserveDe } from './reserve';
import type { Ferme, Message } from './types';

/** Un cadeau de l'admin pour la ferme ; `id` : le numéro de sa lettre, donné par le serveur. */
export type CadeauFerme = { id: number } & (
  { quoi: 'pieces'; nombre: number } | { quoi: 'objet'; objet: string }
);

/**
 * Les cadeaux de l'admin (lettres de la page des jeux). La ferme retient la dernière lettre reçue :
 * les redemander ne donne rien de plus. Un objet arrive dans la réserve, à poser où l'on veut ;
 * celui qu'on a déjà devient son prix en pièces, car la ferme n'en a qu'un de chaque.
 */
export function recevoirLettres(
  f: Ferme,
  cadeaux: readonly CadeauFerme[],
): { ok: boolean; ferme: Ferme; message: Message } {
  const attendus = cadeaux
    .filter((c) => c.id > (f.derniereLettre ?? 0))
    .sort((a, b) => a.id - b.id);
  // Un objet que cette version ne connaît pas : lui et la suite attendent la mise à jour.
  const inconnu = attendus.findIndex(
    (c) => c.quoi === 'objet' && !OBJETS_CADEAU.some((o) => o.id === c.objet),
  );
  const nouveaux = inconnu < 0 ? attendus : attendus.slice(0, inconnu);
  let pieces = 0;
  let achats = f.achats;
  let reserve = reserveDe(f);
  for (const c of nouveaux) {
    if (c.quoi === 'pieces') {
      pieces += c.nombre;
      continue;
    }
    const id = OBJETS_CADEAU.find((o) => o.id === c.objet)?.id;
    if (id === undefined) continue;
    if (achats.includes(id)) pieces += ACHATS.find((a) => a.id === id)?.prix ?? 0;
    else {
      achats = [...achats, id];
      reserve = [...reserve, id];
    }
  }
  const objet = achats !== f.achats;
  const message: Message = {
    groupe: 'lettres',
    cle: !objet ? 'fermePieces' : pieces === 0 ? 'fermeObjet' : 'fermeTout',
    valeurs: { n: pieces },
  };
  if (pieces === 0 && !objet) return { ok: false, ferme: f, message };
  return {
    ok: true,
    ferme: {
      ...f,
      pieces: f.pieces + pieces,
      ...(objet ? { achats, reserve: [...reserve] } : {}),
      derniereLettre: nouveaux.at(-1)!.id,
    },
    message,
  };
}

/** Clés des phrases de la ferme dans TEXTES_LETTRES. */
export type CleLettres = Extract<keyof typeof TEXTES_LETTRES, `ferme${string}`>;
