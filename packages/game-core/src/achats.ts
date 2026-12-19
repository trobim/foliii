import {
  ACHATS,
  CABANE_NIVEAUX,
  CONFORT,
  EXTENSIONS_ACHETABLES,
  FERME_GRILLE,
  REPRODUCTION,
  SOINS,
  modeleModule,
  type Achat,
  type AchatId,
  type BesoinAuto,
  type CoteFerme,
} from '@foliii/content';
import { HEURE, MAX } from './etat';
import { niveauDe } from './niveaux';
import { aDeLaPlacePour, achatsInstalles, poserAchat } from './placement';
import { avancerQuete } from './quetes';
import { cotesLibres, estCoteFerme, estExtension } from './extensions';
import { reparerNids } from './nids';
import { reparerCultures } from './cultures';
import { figerMaison, modulesDe } from './maisonCases';
import type { Ferme, Message } from './types';

/** Où en est un achat pour le joueur (carte d'achat, emplacement dans la scène). */
export type EtatAchat =
  /** Déjà acheté (« Déjà installé »). */
  | { etat: 'achete' }
  /** Pas encore construit dans ce jalon (« Bientôt ! »). */
  | { etat: 'bientot' }
  /** Il faut d'abord cet autre achat (« D'abord : {nom}. »). */
  | { etat: 'requiert'; achat: AchatId }
  /** Cadenas : il faut ce niveau. */
  | { etat: 'niveau'; niveau: number }
  /**
   * J6 : construction sans place libre sur la grille (« Plus de place »). Jamais pour une
   * extension tant qu'il reste un côté libre (toujours, avec le contenu actuel).
   */
  | { etat: 'pasDePlace' }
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

/**
 * Vrai si cet achat est fait et compte vraiment : tout ce qu'il `requiert` est en place aussi.
 * Une sauvegarde trouée (manoir sans cabane à étage) ne compte que jusqu'au premier trou.
 */
function enPlace(ferme: Ferme, id: AchatId): boolean {
  if (!aAchete(ferme, id)) return false;
  const requis = achatDe(id).requiert;
  return requis === undefined || enPlace(ferme, requis);
}

/**
 * Places de la cabane : REPRODUCTION.capaciteCabane (8), + celles de chaque agrandissement du
 * terrain en place (12, 16, 20), + celles de chaque module de la maison qui en donne (chambre :
 * PLACES_PAR_DORMIR, à n'importe quel étage).
 */
export function capaciteCabane(ferme: Ferme): number {
  let places: number = REPRODUCTION.capaciteCabane;
  for (const a of ACHATS) {
    if (a.effet.genre === 'places' && enPlace(ferme, a.id)) places += a.effet.placesEnPlus;
  }
  for (const m of modulesDe(ferme)) {
    const effet = modeleModule(m.sorte).effet;
    if (effet.genre === 'places') places += effet.placesEnPlus;
  }
  return places;
}

/**
 * Niveau de la cabane (1 à 4, section 9.1) : 1 + nombre d'achats de CABANE_NIVEAUX faits, dans
 * l'ordre ; on s'arrête au premier qui manque (sauvegarde trouée). Une vieille sauvegarde avec
 * seulement `cabane` est au niveau 2.
 */
export function niveauCabane(ferme: Ferme): number {
  let niveau = 1;
  for (const id of CABANE_NIVEAUX) {
    if (!aAchete(ferme, id)) break;
    niveau += 1;
  }
  return niveau;
}

/** Côté de la grille de la ferme, en cases : un anneau de plus par évolution (8, 10, 12, 14). */
export function tailleGrille(ferme: Ferme): number {
  return (
    FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * (niveauCabane(ferme) - 1)
  );
}

/** La prochaine évolution de la cabane à proposer, ou `null` quand le manoir est là. */
export function prochaineCabane(ferme: Ferme): AchatId | null {
  return CABANE_NIVEAUX[niveauCabane(ferme) - 1] ?? null;
}

/**
 * L'état d'un achat, dans cet ordre : déjà acheté, bientôt (pas dans ce jalon), un autre achat
 * requis d'abord, niveau trop bas, pas assez de pièces (avec ce qui manque), disponible.
 */
export function etatAchat(ferme: Ferme, id: AchatId): EtatAchat {
  const a = achatDe(id);
  if (aAchete(ferme, id)) return { etat: 'achete' };
  if (a.effet.genre === 'bientot') return { etat: 'bientot' };
  if (a.requiert !== undefined && !enPlace(ferme, a.requiert)) {
    return { etat: 'requiert', achat: a.requiert };
  }
  if (niveauDe(ferme.xp).niveau < a.niveau) return { etat: 'niveau', niveau: a.niveau };
  if (a.ou === 'construire' && !aDeLaPlacePour(ferme, id)) return { etat: 'pasDePlace' };
  if (estExtension(id) && cotesLibres(ferme).length === 0) return { etat: 'pasDePlace' };
  if (ferme.pieces < a.prix) return { etat: 'pasAssez', manque: a.prix - ferme.pieces };
  return { etat: 'disponible', prix: a.prix };
}

/** Tous les achats (ordre de ACHATS) avec leur état, pour les emplacements et le menu de la cabane. */
export function achatsEtats(ferme: Ferme): { achat: Achat; etat: EtatAchat }[] {
  return ACHATS.map((achat) => ({ achat, etat: etatAchat(ferme, achat.id) }));
}

/**
 * Achète (prix retiré une seule fois, quête « acheter », objet posé à la place de ce qu'il
 * remplace : `caseApparition`) ; sinon un refus gentil avec la raison. Une extension s'ajoute
 * sur le côté `cote` choisi sur un panneau (refus `coteRefuse` si ce côté n'existe pas ou est
 * pris, voir `cotesLibres`), ou, sans côté (ancien jeu), sur le premier côté libre, `coteDepart`
 * d'abord. Ses objets (son nid) sont posés dans la bande, hors des cultures ; rien d'autre ne
 * bouge. Le potager et le verger arrivent avec leurs parcelles et emplacements vides.
 */
export function acheter(
  ferme: Ferme,
  id: AchatId,
  cote?: CoteFerme,
): { ok: boolean; ferme: Ferme; message: Message } {
  const e = etatAchat(ferme, id);
  const refus = (message: Message) => ({ ok: false, ferme, message });
  switch (e.etat) {
    case 'achete':
      return refus({ groupe: 'marche', cle: 'libelles.dejaAchete', valeurs: {} });
    case 'bientot':
      return refus({ groupe: 'marche', cle: 'achats.bientot', valeurs: {} });
    case 'requiert':
      return refus({
        groupe: 'marche',
        cle: 'achats.requiert',
        valeurs: { nom: achatDe(e.achat).nom },
      });
    case 'niveau':
      return refus({ groupe: 'marche', cle: 'achats.niveauRequis', valeurs: { n: e.niveau } });
    case 'pasDePlace':
      return refus({ groupe: 'marche', cle: 'achats.pasDePlace', valeurs: {} });
    case 'pasAssez':
      return refus({ groupe: 'marche', cle: 'achats.pasAssez', valeurs: { n: e.manque } });
    case 'disponible': {
      let extensions = ferme.extensions;
      if (estExtension(id)) {
        const libres = cotesLibres(ferme);
        if (cote !== undefined && (!estCoteFerme(cote) || !libres.includes(cote))) {
          return refus({ groupe: 'marche', cle: 'achats.coteRefuse', valeurs: {} });
        }
        const depart = EXTENSIONS_ACHETABLES.find((x) => x.id === id)!.coteDepart;
        // `etatAchat` a vérifié qu'il reste un côté libre.
        const choisi = cote ?? (libres.includes(depart) ? depart : libres[0]!);
        extensions = { ...extensions, [id]: { cote: choisi } };
      }
      // v6 : l'objet acheté (mangeoire, abreuvoir) prend la place de ce qu'il remplace ; celui
      // d'une extension (2e nid) se pose dans la bande achetée.
      // Un nid en plus (extension) arrive plat ; les parcelles et les arbres arrivent vides.
      // Maison : agrandir le terrain ne donne pas de module offert (ceux d'avant sont figés).
      const avant = CABANE_NIVEAUX.includes(id) ? figerMaison(ferme) : ferme;
      const g = reparerCultures(
        reparerNids(
          poserAchat(
            { ...avant, pieces: ferme.pieces - e.prix, achats: [...ferme.achats, id], extensions },
            id,
          ),
        ),
      );
      return {
        ok: true,
        ferme: avancerQuete(g, 'acheter'),
        message: { groupe: 'achat', cle: id, valeurs: {} },
      };
    }
  }
}

/**
 * Confort de la ferme (J6) : somme des points des constructions achetées et des modules de la
 * maison qui en donnent (salle de jeu), au plus CONFORT.max. 0 sans construction ni salle de jeu.
 */
export function confortFerme(ferme: Ferme): number {
  let points = 0;
  // Un objet rangé dans la réserve ne donne rien (`achatsInstalles`).
  const installes = achatsInstalles(ferme);
  for (const a of ACHATS) {
    if (a.effet.genre === 'confort' && installes.includes(a.id)) points += a.effet.points;
  }
  for (const m of modulesDe(ferme)) {
    const effet = modeleModule(m.sorte).effet;
    if (effet.genre === 'confort') points += effet.points;
  }
  return Math.min(CONFORT.max, points);
}

/**
 * Les besoins tenus hauts par un achat (mangeoire : satiété ; abreuvoir : hydratation ; J6 : le
 * bonheur, tenu à SOINS.plancher + confort dès qu'il y a une construction).
 */
export function besoinsAuto(
  ferme: Ferme,
): { besoin: BesoinAuto | 'bonheur'; maintenu: number; remonteeParHeure: number }[] {
  const confort = confortFerme(ferme);
  const installes = achatsInstalles(ferme);
  const bonheur =
    confort > 0
      ? [
          {
            besoin: 'bonheur' as const,
            maintenu: SOINS.plancher + confort,
            remonteeParHeure: CONFORT.remonteeParHeure,
          },
        ]
      : [];
  return [
    ...bonheur,
    ...ACHATS.flatMap((a) =>
      a.effet.genre === 'besoinAuto' && installes.includes(a.id)
        ? [
            {
              besoin: a.effet.besoin,
              maintenu: a.effet.maintenu,
              remonteeParHeure: a.effet.remonteeParHeure,
            },
          ]
        : [],
    ),
  ];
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
