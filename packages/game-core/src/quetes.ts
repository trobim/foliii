import { QUETES, XP, type ObjectifQuete, type Quete } from '@foliii/content';
import type { Evenement, Ferme, Message } from './types';

/**
 * Ce que la ferme a déjà fait pour cette quête avant qu'elle commence et qui se lit dans son état :
 * un achat fait avant la quête « premier achat » la termine (Piquou ne propose pas la mangeoire
 * à qui l'a déjà). Les autres objectifs ne laissent pas de trace : 0.
 */
function dejaFait(ferme: Ferme, quete: Quete): number {
  return quete.objectif === 'acheter' ? ferme.achats.length : 0;
}

/** La quête « premiers pas » en cours, vue par la carte de Piquou. */
export interface QueteEnCours {
  quete: Quete;
  /** Fois déjà faites (0 à `quete.nombre`). */
  progres: number;
  /** Finie : la récompense attend (badge sur Piquou). */
  finie: boolean;
}

/** La quête en cours (une à la fois, dans l'ordre de QUETES) ; `null` quand toutes sont faites. */
export function queteEnCours(ferme: Ferme): QueteEnCours | null {
  const quete = QUETES[ferme.quete.index];
  if (!quete) return null;
  const progres = Math.min(Math.max(ferme.quete.progres, dejaFait(ferme, quete)), quete.nombre);
  return { quete, progres, finie: progres >= quete.nombre };
}

/** Vrai si une récompense de quête attend : petit badge sur Piquou. */
export function queteATerminer(ferme: Ferme): boolean {
  return queteEnCours(ferme)?.finie ?? false;
}

/**
 * Compte `fois` actions de ce genre pour la quête en cours. Seule la quête en cours avance, et
 * jamais au-delà de son nombre : une action faite avant (ou après) ne compte pas.
 */
export function avancerQuete(ferme: Ferme, objectif: ObjectifQuete, fois = 1): Ferme {
  const q = queteEnCours(ferme);
  if (!q || q.finie || q.quete.objectif !== objectif || fois <= 0) return ferme;
  return {
    ...ferme,
    quete: { ...ferme.quete, progres: Math.min(q.quete.nombre, q.progres + fois) },
  };
}

/** `queteFinie` si la quête en cours vient d'être finie entre ces deux états. */
export function evenementsQuete(avant: Ferme, apres: Ferme): Evenement[] {
  const a = queteEnCours(avant);
  const b = queteEnCours(apres);
  if (!b?.finie || avant.quete.index !== apres.quete.index || a?.finie) return [];
  return [
    {
      type: 'queteFinie',
      quete: b.quete.id,
      message: { groupe: 'marche', cle: 'quetes.finie', valeurs: {} },
    },
  ];
}

/**
 * Récompense de la quête finie : pièces + XP.quete, puis la quête suivante. `ok: false` (et la
 * consigne en cours, ou « tout est fini ») s'il n'y a rien à récupérer.
 */
export function recompenserQuete(ferme: Ferme): { ok: boolean; ferme: Ferme; message: Message } {
  const q = queteEnCours(ferme);
  if (!q) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'marche', cle: 'quetes.toutesFinies', valeurs: {} },
    };
  }
  if (!q.finie)
    return { ok: false, ferme, message: { groupe: 'quete', cle: q.quete.id, valeurs: {} } };
  const index = ferme.quete.index + 1;
  const suivante = QUETES[index];
  const suite: Message = suivante
    ? {
        groupe: 'marche',
        cle: 'quetes.suivante',
        valeurs: {},
        suite: { groupe: 'quete', cle: suivante.id, valeurs: {} },
      }
    : { groupe: 'marche', cle: 'quetes.toutesFinies', valeurs: {} };
  return {
    ok: true,
    ferme: {
      ...ferme,
      pieces: ferme.pieces + q.quete.pieces,
      xp: ferme.xp + XP.quete,
      quete: { index, progres: 0 },
    },
    message: { groupe: 'marche', cle: 'quetes.bravo', valeurs: { n: q.quete.pieces }, suite },
  };
}
