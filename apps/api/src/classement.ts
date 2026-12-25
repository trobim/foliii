import { niveauDe, retenirProgression, type Ferme } from '@foliii/game-core';
import { AMIS } from '@foliii/content';
import type { Deps } from './contexte.ts';

/**
 * Met à jour la ligne du classement de ce joueur après un enregistrement de sa ferme :
 * `retenirProgression` de game-core (plafonds AMIS.plafonds), précédent = la ligne actuelle,
 * temps écoulé = maintenant − sa date ; sans ligne : avance de départ. Valeurs gardées
 * décimales (les petites avances se cumulent), arrondies seulement dans les réponses.
 * Ne lève jamais : la sauvegarde d'un enfant n'est jamais refusée à cause du classement.
 */
export async function retenirClassement(deps: Deps, joueurId: string, ferme: Ferme) {
  try {
    const t = deps.maintenant();
    const precedent = (await deps.depot.classementDe([joueurId])).get(joueurId) ?? null;
    const retenue = retenirProgression(
      precedent ? { xp: precedent.xp, carnet: precedent.carnet } : null,
      ferme,
      precedent ? t - precedent.majLe : 0,
    );
    await deps.depot.ecrireClassement(joueurId, {
      xp: retenue.xp,
      carnet: retenue.carnet,
      niveau: niveauDe(retenue.xp).niveau,
      majLe: t,
    });
  } catch (e) {
    console.error('[api] classement :', (e as Error).message);
  }
}

/** Jour (AAAA-MM-JJ) à l'heure de AMIS.fuseau (Zurich) : les limites du jour y repartent. */
const FORMAT_JOUR = new Intl.DateTimeFormat('en-CA', {
  timeZone: AMIS.fuseau,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export function jourDe(t: number): string {
  const p = Object.fromEntries(
    FORMAT_JOUR.formatToParts(new Date(t)).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Un jour AAAA-MM-JJ, `n` jours plus tôt. */
export const joursAvant = (jour: string, n: number): string =>
  new Date(Date.parse(jour) - n * JOUR_MS).toISOString().slice(0, 10);
/** Le lundi de la semaine de ce jour. */
export const lundiDe = (jour: string): string =>
  joursAvant(jour, (new Date(Date.parse(jour)).getUTCDay() + 6) % 7);
