import {
  QUETES,
  QUETES_DU_JOUR,
  REGLES_QUETES_DU_JOUR,
  type ObjectifQueteDuJour,
  type QueteDuJour,
  type QueteDuJourId,
} from '@foliii/content';
import { hasardNumero } from './hasard';
import type { EtatQuetesDuJour, Evenement, Ferme, Message } from './types';

/** Flux de hasard des quêtes du jour (les autres flux du marché ont 0 à 2). */
const FLUX_QUETES_DU_JOUR = 7;

const formatJour = new Intl.DateTimeFormat('en-CA', {
  timeZone: REGLES_QUETES_DU_JOUR.fuseau,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Le jour de cet instant, `AAAA-MM-JJ`, à l'heure de REGLES_QUETES_DU_JOUR.fuseau. */
export function jourDe(maintenant: number): string {
  return formatJour.format(new Date(maintenant));
}

/** Numéro du jour (jours depuis 1970) : le numéro du tirage. */
function numeroDuJour(jour: string): number {
  const [a, m, j] = jour.split('-').map(Number);
  return Math.floor(Date.UTC(a ?? 1970, (m ?? 1) - 1, j ?? 1) / 86_400_000);
}

/** Les quêtes « premiers pas » sont finies : les quêtes du jour peuvent commencer. */
export const premiersPasFinis = (ferme: Ferme) => ferme.quete.index >= QUETES.length;

/** Mangeoire posée dans la ferme (achetée et pas rangée dans la réserve). */
const mangeoirePosee = (ferme: Ferme) =>
  ferme.achats.includes('mangeoire') && !(ferme.reserve ?? []).includes('mangeoire');

const possible = (ferme: Ferme, q: QueteDuJour) =>
  q.condition === 'toujours' || !mangeoirePosee(ferme);

/**
 * Les quêtes de ce jour pour cette ferme : `parJour` quêtes différentes parmi celles qui ont du
 * sens (`condition`), tirées avec la graine du marché et le numéro du jour. Le même jour donne
 * toujours le même tirage (sur le téléphone comme sur le serveur).
 */
export function tirerQuetesDuJour(ferme: Ferme, jour: string): EtatQuetesDuJour {
  const hasard = hasardNumero(ferme.marche.graine, FLUX_QUETES_DU_JOUR, numeroDuJour(jour));
  const restantes = QUETES_DU_JOUR.filter((q) => possible(ferme, q));
  const quetes = [];
  while (quetes.length < REGLES_QUETES_DU_JOUR.parJour && restantes.length > 0) {
    const [q] = restantes.splice(Math.floor(hasard() * restantes.length), 1);
    quetes.push({ id: q!.id, progres: 0, recue: false });
  }
  return { jour, quetes };
}

/**
 * Pièces et XP des quêtes finies mais pas encore prises (et le bonus si c'étaient les dernières) :
 * une récompense gagnée n'est jamais perdue au changement de jour.
 */
function oubliees(etat: EtatQuetesDuJour | null | undefined) {
  if (!etat) return { pieces: 0, xp: 0, champignons: 0 };
  const finies = etat.quetes.filter((t) => {
    const q = queteDe(t.id);
    return q !== undefined && !t.recue && t.progres >= q.nombre;
  });
  const toutes = etat.quetes.every((t) => t.recue || finies.includes(t));
  const { bonus, xp } = REGLES_QUETES_DU_JOUR;
  const avecBonus = finies.length > 0 && toutes;
  return {
    pieces:
      finies.reduce((s, t) => s + (queteDe(t.id)?.pieces ?? 0), 0) + (avecBonus ? bonus.pieces : 0),
    xp: finies.length * xp + (avecBonus ? bonus.xp : 0),
    champignons: avecBonus ? bonus.champignons : 0,
  };
}

/**
 * Met les quêtes du jour à jour : rien avant la fin des premiers pas ; un nouveau tirage au
 * premier passage d'un nouveau jour. Une quête d'hier pas finie disparaît, sans rien enlever ;
 * une quête finie mais pas prise est payée d'office (`oubliees`).
 */
export function renouvelerQuetesDuJour(ferme: Ferme, maintenant: number): Ferme {
  if (!premiersPasFinis(ferme) || !Number.isFinite(maintenant)) return ferme;
  const jour = jourDe(maintenant);
  if (ferme.quetesDuJour?.jour === jour) return ferme;
  const dues = oubliees(ferme.quetesDuJour);
  return {
    ...ferme,
    pieces: ferme.pieces + dues.pieces,
    xp: ferme.xp + dues.xp,
    champignons: ferme.champignons + dues.champignons,
    quetesDuJour: tirerQuetesDuJour(ferme, jour),
  };
}

const queteDe = (id: QueteDuJourId) => QUETES_DU_JOUR.find((q) => q.id === id);

/** Une quête du jour vue par la carte de Piquou. */
export interface QueteDuJourEnCours {
  quete: QueteDuJour;
  /** 0 à `quete.nombre`. */
  progres: number;
  finie: boolean;
  /** Récompense déjà prise. */
  recue: boolean;
}

/** Les quêtes du jour à montrer (vide avant la fin des premiers pas). */
export function quetesDuJourEnCours(ferme: Ferme): QueteDuJourEnCours[] {
  const etat = ferme.quetesDuJour;
  if (!etat) return [];
  return etat.quetes.flatMap((t) => {
    const quete = queteDe(t.id);
    if (!quete) return [];
    const progres = Math.min(t.progres, quete.nombre);
    return [{ quete, progres, finie: progres >= quete.nombre, recue: t.recue }];
  });
}

/** Vrai si une récompense de quête du jour attend (badge sur Piquou). */
export function queteDuJourATerminer(ferme: Ferme): boolean {
  return quetesDuJourEnCours(ferme).some((q) => q.finie && !q.recue);
}

/** Compte `fois` actions de ce genre pour les quêtes du jour pas encore finies. */
export function avancerQuetesDuJour(ferme: Ferme, objectif: ObjectifQueteDuJour, fois = 1): Ferme {
  const etat = ferme.quetesDuJour;
  if (!etat || fois <= 0) return ferme;
  let change = false;
  const quetes = etat.quetes.map((t) => {
    const q = queteDe(t.id);
    if (!q || q.objectif !== objectif || t.progres >= q.nombre) return t;
    change = true;
    return { ...t, progres: Math.min(q.nombre, t.progres + fois) };
  });
  return change ? { ...ferme, quetesDuJour: { ...etat, quetes } } : ferme;
}

/**
 * Récompense d'une quête du jour finie : ses pièces et REGLES_QUETES_DU_JOUR.xp. La dernière des
 * trois ajoute le bonus (pièces, XP, un champignon exotique : un cadeau peut dépasser le stock).
 */
export function recompenserQueteDuJour(
  ferme: Ferme,
  id: QueteDuJourId,
): { ok: boolean; ferme: Ferme; message: Message } {
  const etat = ferme.quetesDuJour;
  const q = quetesDuJourEnCours(ferme).find((x) => x.quete.id === id);
  if (!etat || !q || !q.finie || q.recue) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'marche', cle: 'quetesDuJour.pasFinie', valeurs: {} },
    };
  }
  const quetes = etat.quetes.map((t) => (t.id === id ? { ...t, recue: true } : t));
  const toutes = quetes.every((t) => t.recue);
  const { bonus, xp } = REGLES_QUETES_DU_JOUR;
  const bravo: Message = {
    groupe: 'marche',
    cle: 'quetesDuJour.bravo',
    valeurs: { n: q.quete.pieces },
  };
  return {
    ok: true,
    ferme: {
      ...ferme,
      quetesDuJour: { ...etat, quetes },
      pieces: ferme.pieces + q.quete.pieces + (toutes ? bonus.pieces : 0),
      xp: ferme.xp + xp + (toutes ? bonus.xp : 0),
      champignons: ferme.champignons + (toutes ? bonus.champignons : 0),
    },
    message: toutes
      ? {
          ...bravo,
          suite: {
            groupe: 'marche',
            cle: 'quetesDuJour.bonus',
            valeurs: { n: bonus.pieces },
            suite: { groupe: 'marche', cle: 'quetesDuJour.demain', valeurs: {} },
          },
        }
      : bravo,
  };
}

/** Nouvelles quêtes du jour, puis chaque quête du jour finie entre ces deux états. */
export function evenementsQuetesDuJour(avant: Ferme, apres: Ferme): Evenement[] {
  const b = apres.quetesDuJour;
  if (!b) return [];
  if (avant.quetesDuJour?.jour !== b.jour) {
    const dues = oubliees(avant.quetesDuJour).pieces;
    const nouvelles: Message = { groupe: 'marche', cle: 'quetesDuJour.nouvelles', valeurs: {} };
    return [
      {
        type: 'quetesDuJourNouvelles',
        message:
          dues > 0
            ? { groupe: 'marche', cle: 'quetesDuJour.hier', valeurs: { n: dues }, suite: nouvelles }
            : nouvelles,
      },
    ];
  }
  const finiesAvant = new Set(
    quetesDuJourEnCours(avant)
      .filter((q) => q.finie)
      .map((q) => q.quete.id),
  );
  return quetesDuJourEnCours(apres)
    .filter((q) => q.finie && !q.recue && !finiesAvant.has(q.quete.id))
    .map((q) => ({
      type: 'queteDuJourFinie' as const,
      quete: q.quete.id,
      message: { groupe: 'marche', cle: 'quetesDuJour.finie', valeurs: {} },
    }));
}
