import {
  ACHATS,
  REPRODUCTION,
  SOINS,
  type Achat,
  type AchatId,
  type BesoinAuto,
} from '@foliii/content';
import { HEURE, MAX } from './etat';
import { niveauDe } from './niveaux';
import { poserAchat } from './placement';
import { avancerQuete } from './quetes';
import type { Ferme, Message } from './types';

/** Où en est un achat pour le joueur (carte d'achat, emplacement dans la scène). */
export type EtatAchat =
  /** Déjà acheté (« Déjà installé »). */
  | { etat: 'achete' }
  /** Pas encore construit dans ce jalon (« Bientôt ! »). */
  | { etat: 'bientot' }
  /** Cadenas : il faut ce niveau. */
  | { etat: 'niveau'; niveau: number }
  /** Bouton grisé : « Encore {manque} pièces ». */
  | { etat: 'pasAssez'; manque: number }
  /** On peut l'acheter, à ce prix. */
  | { etat: 'disponible'; prix: number };

function achatDe(id: AchatId): Achat {
  const a = ACHATS.find((x) => x.id === id);
  if (!a) throw new Error(`Achat inconnu : ${id}`);
  return a;
}

/** Vrai si cet achat est déjà fait. */
export function aAchete(ferme: Ferme, id: AchatId): boolean {
  return ferme.achats.includes(id);
}

/** Places de la cabane : REPRODUCTION.capaciteCabane (8), + 4 après l'agrandissement (12). */
export function capaciteCabane(ferme: Ferme): number {
  let places: number = REPRODUCTION.capaciteCabane;
  for (const a of ACHATS) {
    if (a.effet.genre === 'places' && aAchete(ferme, a.id)) places += a.effet.placesEnPlus;
  }
  return places;
}

/**
 * L'état d'un achat, dans cet ordre : déjà acheté, bientôt (pas dans ce jalon), niveau trop bas,
 * pas assez de pièces (avec ce qui manque), disponible.
 */
export function etatAchat(ferme: Ferme, id: AchatId): EtatAchat {
  const a = achatDe(id);
  if (aAchete(ferme, id)) return { etat: 'achete' };
  if (a.effet.genre === 'bientot') return { etat: 'bientot' };
  if (niveauDe(ferme.xp).niveau < a.niveau) return { etat: 'niveau', niveau: a.niveau };
  if (ferme.pieces < a.prix) return { etat: 'pasAssez', manque: a.prix - ferme.pieces };
  return { etat: 'disponible', prix: a.prix };
}

/** Tous les achats (ordre de ACHATS) avec leur état, pour les emplacements et le menu de la cabane. */
export function achatsEtats(ferme: Ferme): { achat: Achat; etat: EtatAchat }[] {
  return ACHATS.map((achat) => ({ achat, etat: etatAchat(ferme, achat.id) }));
}

/**
 * Achète (prix retiré une seule fois, quête « acheter », objet posé à la place de ce qu'il
 * remplace : `caseApparition`) ; sinon un refus gentil avec la raison.
 */
export function acheter(
  ferme: Ferme,
  id: AchatId,
): { ok: boolean; ferme: Ferme; message: Message } {
  const e = etatAchat(ferme, id);
  const refus = (message: Message) => ({ ok: false, ferme, message });
  switch (e.etat) {
    case 'achete':
      return refus({ groupe: 'marche', cle: 'libelles.dejaAchete', valeurs: {} });
    case 'bientot':
      return refus({ groupe: 'marche', cle: 'achats.bientot', valeurs: {} });
    case 'niveau':
      return refus({ groupe: 'marche', cle: 'achats.niveauRequis', valeurs: { n: e.niveau } });
    case 'pasAssez':
      return refus({ groupe: 'marche', cle: 'achats.pasAssez', valeurs: { n: e.manque } });
    case 'disponible': {
      // v6 : l'objet acheté (mangeoire, abreuvoir) prend la place de ce qu'il remplace.
      const g = poserAchat(
        { ...ferme, pieces: ferme.pieces - e.prix, achats: [...ferme.achats, id] },
        id,
      );
      return {
        ok: true,
        ferme: avancerQuete(g, 'acheter'),
        message: { groupe: 'achat', cle: id, valeurs: {} },
      };
    }
  }
}

/** Les besoins tenus hauts par un achat (mangeoire : satiété ; abreuvoir : hydratation). */
export function besoinsAuto(
  ferme: Ferme,
): { besoin: BesoinAuto; maintenu: number; remonteeParHeure: number }[] {
  return ACHATS.flatMap((a) =>
    a.effet.genre === 'besoinAuto' && aAchete(ferme, a.id)
      ? [
          {
            besoin: a.effet.besoin,
            maintenu: a.effet.maintenu,
            remonteeParHeure: a.effet.remonteeParHeure,
          },
        ]
      : [],
  );
}

/**
 * Mangeoire et abreuvoir pendant le temps écoulé de `avant` à `apres` : une valeur qui était au
 * moins à `maintenu` n'y descend plus ; une valeur plus basse (achat récent, nouveau-né) remonte de
 * `remonteeParHeure` jusqu'à `maintenu`. Jamais plus bas que sans l'achat, jamais au-dessus de 100.
 */
export function appliquerBesoinsAuto(avant: Ferme, apres: Ferme): Ferme {
  const auto = besoinsAuto(apres);
  if (auto.length === 0) return apres;
  return {
    ...apres,
    cochons: apres.cochons.map((c) => {
      const ancien = avant.cochons.find((x) => x.id === c.id);
      const depuis = ancien ? avant.majLe : c.neLe;
      const heures = Math.max(0, (apres.majLe - depuis) / HEURE);
      const change = { ...c };
      for (const { besoin, maintenu, remonteeParHeure } of auto) {
        const base = ancien ? ancien[besoin] : SOINS.depart;
        const plancher =
          base >= maintenu ? maintenu : Math.min(maintenu, base + remonteeParHeure * heures);
        change[besoin] = Math.min(MAX, Math.max(c[besoin], plancher));
      }
      return change;
    }),
  };
}
