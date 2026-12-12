import type {
  AchatId,
  CaseZone,
  IconeCommande,
  ObjetId,
  TypeId,
  VillageoisId,
  VisuelVillageois,
} from '@foliii/content';
import {
  achatsEtats,
  cheminCabane,
  niveauCabane,
  objetsPresents,
  tailleGrille,
  villageoisALaBarriere,
  aLaZone,
  casesZoneLibres,
  etatAchat,
  zonesIle,
  type Ferme,
} from '@foliii/game-core';
import { ACHATS, ZONES_ACHETABLES } from '@foliii/content';
import type { PlacementEnScene } from './placementScene';
import type { BrumeEnScene } from './Pre';
import { estConstruction, type ConstructionId } from './constructionsScene';

/**
 * Le marché du village vu par la scène (J3). Module pur (pas de Three.js) : l'interface le
 * construit avec `marcheEnScene(ferme)` et le passe à `<Prairie marche={…} />`.
 */

/** Un villageois qui attend à la barrière, avec sa bulle de commande dessinée. */
export interface VillageoisEnScene {
  id: VillageoisId;
  visuel: VisuelVillageois;
  /** Icône de la bulle : tête de cochon d'Inde de la race, biberon, cœur ou étoile. */
  icone: IconeCommande;
  /** Race demandée (icône `race`) : la petite tête prend ses couleurs. */
  race?: TypeId | undefined;
}

/** Achats qui ont un emplacement dans la scène en J3. */
export type AchatEmplacement = Extract<AchatId, 'mangeoire' | 'abreuvoir'>;
export const ACHATS_EMPLACEMENT: readonly AchatEmplacement[] = ['mangeoire', 'abreuvoir'];

/** État d'un emplacement : contour et panneau, cadenas (niveau), ou l'objet installé (achete). */
export type EtatEmplacement =
  'achete' | 'disponible' | 'pasAssez' | 'niveau' | 'bientot' | 'requiert' | 'pasDePlace';

export interface MarcheEnScene {
  /** Dans l'ordre d'arrivée (3 au plus). */
  villageois: readonly VillageoisEnScene[];
  emplacements: Readonly<Record<AchatEmplacement, EtatEmplacement>>;
  /** Niveau de la cabane (1 à 4, section 9.1) : la scène affiche le modèle de ce niveau. */
  niveauCabane: number;
  /**
   * Côté de la grille de la ferme (8, 10, 12, 14 : `tailleGrille(ferme)`) : un anneau de cases de
   * plus à chaque évolution. Absent : celui du niveau de la cabane.
   */
  tailleGrille?: number | undefined;
  /**
   * Placement libre (ferme v6) : où sont la cabane, le foin, la gamelle, le biberon, la mangeoire,
   * l'abreuvoir, le nid, Piquou et la boîte, lesquels sont là, et le chemin de la porte de la
   * cabane au portillon. Absent : cases de départ (`placementDepart`).
   */
  placement?: PlacementEnScene | undefined;
  /**
   * J6 : constructions pas encore achetées mais dont le niveau est atteint (achetables tout de
   * suite ou bientôt) : la scène télécharge leur modèle en avance, et seulement celles-là.
   */
  constructionsAchetables?: readonly ObjetId[] | undefined;
  /**
   * Monde plus grand : les zones de terrain achetées, collées à la ferme (cases de la grille des
   * zones, game-core `zonesIle` sans la ferme). Absent ou vide : la ferme seule.
   */
  zones?: readonly CaseZone[] | undefined;
  /** Le pré des copains (zone `enclos`), s'il est acheté : sa case de zone. */
  pre?: CaseZone | null | undefined;
  /** La brume : la prochaine zone à acheter, où elle irait et à quel prix. `null` : rien. */
  brume?: BrumeEnScene | null | undefined;
}

/**
 * La brume de la prochaine zone à acheter (ZONES_ACHETABLES, dans l'ordre) : sa première place
 * libre (`casesZoneLibres` : sa case de départ si elle est libre) et l'état de son achat.
 */
export function brumeDe(ferme: Ferme): BrumeEnScene | null {
  for (const z of ZONES_ACHETABLES) {
    if (aLaZone(ferme, z.id)) continue;
    const zone = casesZoneLibres(ferme, z.id)[0];
    const achat = ACHATS.find((a) => a.id === z.id);
    const e = etatAchat(ferme, z.id);
    if (!zone || !achat) continue;
    if (e.etat !== 'disponible' && e.etat !== 'pasAssez' && e.etat !== 'niveau') continue;
    return { id: z.id, zone, emoji: z.emoji, etat: e.etat, prix: achat.prix, niveau: achat.niveau };
  }
  return null;
}

/**
 * Un cochon d'Inde confié à un villageois : il marche jusqu'au portillon et part avec lui.
 * L'interface l'ajoute à `departs` au moment où elle retire le cochon d'Inde et le villageois
 * de la ferme (même rendu), et l'y laisse DUREE_DEPART_MS (marchePlan.ts).
 */
export interface DepartEnScene {
  cochonId: string;
  type: TypeId;
  villageoisId: VillageoisId;
  /** Taille affichée (1 = adulte, plus petit pour un bébé). 1 si absente. */
  taille?: number | undefined;
}

/** Ce que l'interface donne à la scène à partir de la ferme. */
export function marcheEnScene(ferme: Ferme): MarcheEnScene {
  const etats = achatsEtats(ferme);
  const etatDe = (id: AchatEmplacement): EtatEmplacement =>
    etats.find((e) => e.achat.id === id)?.etat.etat ?? 'bientot';
  return {
    villageois: villageoisALaBarriere(ferme).map((v) => ({
      id: v.id,
      visuel: v.villageois.visuel,
      icone: v.icone,
      race: v.commande.type === 'type' ? v.commande.race : undefined,
    })),
    emplacements: { mangeoire: etatDe('mangeoire'), abreuvoir: etatDe('abreuvoir') },
    niveauCabane: niveauCabane(ferme),
    tailleGrille: tailleGrille(ferme),
    placement: {
      disposition: ferme.disposition,
      presents: objetsPresents(ferme),
      chemin: cheminCabane(ferme),
    },
    constructionsAchetables: constructionsAchetables(etats),
    zones: zonesIle(ferme)
      .filter((z) => z.id !== 'cabane')
      .map(({ colonne, rangee }) => ({ colonne, rangee })),
    pre: aLaZone(ferme, 'enclos') ? { ...ferme.zones.enclos } : null,
    brume: brumeDe(ferme),
  };
}

/** États d'achat où le niveau est atteint (l'achat peut servir bientôt). */
const NIVEAU_ATTEINT: ReadonlySet<string> = new Set(['disponible', 'pasAssez', 'pasDePlace']);

/** Constructions de J6 pas encore achetées dont le niveau est atteint. */
export function constructionsAchetables(
  etats: ReadonlyArray<{ achat: { id: AchatId }; etat: { etat: string } }>,
): ObjetId[] {
  return etats
    .filter((e) => NIVEAU_ATTEINT.has(e.etat.etat))
    .map((e) => e.achat.id as string)
    .filter((id): id is ConstructionId => estConstruction(id as ObjetId));
}

/* ============================================================================
 * Villageois affichés (arrivée, attente, départ) : la scène garde un villageois parti le temps
 * de son animation de départ, seul (« À demain ! ») ou avec le cochon d'Inde confié.
 * ========================================================================== */

export type EtatAffiche = 'arrive' | 'present' | 'part';

export interface Affiche {
  /** Clé React unique (un même villageois peut revenir plus tard). */
  cle: string;
  villageois: VillageoisEnScene;
  /** Indice dans PLACES_VILLAGEOIS. */
  place: number;
  etat: EtatAffiche;
  /** Cochon d'Inde confié qui part avec lui (seulement quand `etat` = 'part'). */
  cochon: DepartEnScene | null;
}

/** Nombre de places à la barrière (PLACES_VILLAGEOIS : 3 + une de secours). */
export const NB_PLACES = 4;

/**
 * Met à jour les villageois affichés d'après ceux de la ferme. Les nouveaux arrivent (ou sont
 * déjà là si `instantane`, au premier affichage), ceux qui ne sont plus dans la ferme partent,
 * avec le cochon d'Inde de `departs` qui leur est confié s'il y en a un. Renvoie `avant` tel
 * quel si rien ne change (pas de rendu inutile). `numero` : pour des clés uniques.
 */
export function synchroniserAffiches(
  avant: readonly Affiche[],
  actuels: readonly VillageoisEnScene[],
  departs: readonly DepartEnScene[],
  instantane: boolean,
  numero: () => number,
): readonly Affiche[] {
  let change = false;
  const ids = new Set(actuels.map((v) => v.id));
  const suite: Affiche[] = avant.map((a) => {
    if (a.etat !== 'part' && !ids.has(a.villageois.id)) {
      change = true;
      const cochon = departs.find((d) => d.villageoisId === a.villageois.id) ?? null;
      return { ...a, etat: 'part', cochon };
    }
    if (a.etat === 'part' && a.cochon === null) {
      // Le départ du cochon d'Inde arrive un rendu après celui du villageois.
      const cochon = departs.find((d) => d.villageoisId === a.villageois.id) ?? null;
      if (cochon) {
        change = true;
        return { ...a, cochon };
      }
    }
    return a;
  });
  for (const v of actuels) {
    if (suite.some((a) => a.etat !== 'part' && a.villageois.id === v.id)) continue;
    // Une place libre : ni prise par un villageois qui attend, ni par un qui attend son cochon.
    const prises = new Set(
      suite.filter((a) => a.etat !== 'part' || a.cochon !== null).map((a) => a.place),
    );
    let place = 0;
    while (place < NB_PLACES && prises.has(place)) place++;
    if (place >= NB_PLACES) place = suite.length % NB_PLACES;
    suite.push({
      cle: `${v.id}-${numero()}`,
      villageois: v,
      place,
      etat: instantane ? 'present' : 'arrive',
      cochon: null,
    });
    change = true;
  }
  return change ? suite : avant;
}
