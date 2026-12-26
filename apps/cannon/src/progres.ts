import { AMELIORATIONS_VIDES, DEBUT, HEROS, type Progression } from './regles';
import { stockage } from './stockage';

const CLE = 'popcorn-cannon.progression';

/** La partie gardée sur cet appareil. Un contenu abîmé ne bloque jamais le jeu. */
export function lire(): Progression {
  try {
    const p = JSON.parse(stockage.getItem(CLE) ?? '{}') as Partial<Progression>;
    return {
      niveau: Math.max(1, Math.trunc(Number(p.niveau)) || 1),
      etoiles: p.etoiles ?? {},
      pieces: Math.max(0, Math.trunc(Number(p.pieces)) || 0),
      ameliorations: { ...AMELIORATIONS_VIDES, ...p.ameliorations },
      equipe: p.equipe?.filter((h) => HEROS.includes(h)).slice(0, 2) ?? DEBUT.equipe,
    };
  } catch {
    return DEBUT;
  }
}
export function garder(p: Progression): void {
  try {
    stockage.setItem(CLE, JSON.stringify(p));
  } catch {
    // Plus de place sur l'appareil : la partie continue quand même.
  }
}
