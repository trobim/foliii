import type {
  AchatId,
  CoteFerme,
  IconeCommande,
  ObjetId,
  TypeId,
  VillageoisId,
  VisuelVillageois,
} from '@foliii/content';
import { ACHATS, EXTENSIONS_ACHETABLES, FRUITS, LEGUMES } from '@foliii/content';
import {
  achatsEtats,
  allureObjet,
  cheminCabane,
  cotesLibres,
  niveauCabane,
  objetsPresents,
  tailleGrille,
  villageoisALaBarriere,
  arbresVerger,
  parcellesPotager,
  potsFerme,
  stockDe,
  type CultureEnPlace,
  type PotEnPlace,
  type EtatAchat,
  type EtatArbre,
  type EtatParcelle,
  type Ferme,
  type NoeudMaison,
  voisinsMaison,
  etatSerre,
} from '@foliii/game-core';
import { bandesDeFerme, type BandesScene } from './formeScene';
import type { PlacementEnScene } from './placementScene';
import type { AllureGardeManger, ContenuGardeManger, GardeMangerPose } from './culturesPlan';
import { estConstruction, type ConstructionId } from './constructionsScene';

/**
 * Terrain à acheter (extensions) : la prochaine extension à proposer, son état et le côté où
 * planter le panneau. Un seul terrain à la fois (choix de Fabio, 13 décembre 2026) : le premier
 * côté libre (`cotesLibres`, ordre gauche, arrière, droite, avant). Toujours montré, dès le
 * niveau 1 (cadenas et « Niveau 5 » sur la pancarte), puis avec la pièce et le prix : l'île
 * carrée lui garde sa bande dès le départ, une bande vide laissait le joueur sans repère
 * (retour de Fabio, 19 décembre 2026, ferme de Deniz au niveau 2).
 */
export interface TerrainsEnScene {
  achat: AchatId;
  etat: 'disponible' | 'pasAssez' | 'niveau';
  prix: number;
  /** Niveau du joueur qu'il faut pour l'acheter. */
  niveau: number;
  /** Le côté du terrain à vendre (un seul : liste d'un élément, vide jamais). */
  cotes: readonly CoteFerme[];
}

/**
 * Le terrain à montrer pour cette ferme : la première extension pas encore achetée (ordre de
 * EXTENSIONS_ACHETABLES), qu'on puisse l'acheter, qu'il manque des pièces ou des niveaux ;
 * `null` seulement s'il n'y a plus de côté libre ou que tout est acheté.
 */
export function terrainsEnScene(ferme: Ferme, etats = achatsEtats(ferme)): TerrainsEnScene | null {
  // Un seul terrain à la fois : le premier côté libre.
  const cotes = cotesLibres(ferme).slice(0, 1);
  if (cotes.length === 0) return null;
  for (const e of EXTENSIONS_ACHETABLES) {
    const etat: EtatAchat | undefined = etats.find((x) => x.achat.id === e.id)?.etat;
    if (!etat || etat.etat === 'achete') continue;
    const achat = ACHATS.find((a) => a.id === e.id);
    if (!achat) return null;
    const base = { achat: e.id, prix: achat.prix, niveau: achat.niveau, cotes };
    if (etat.etat === 'disponible' || etat.etat === 'pasAssez') return { ...base, etat: etat.etat };
    if (etat.etat === 'niveau') return { ...base, etat: 'niveau' };
    return null;
  }
  return null;
}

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
  /** Allure de chacun, de 1 à 5 (game-core `allureObjet`). Absent : celle du premier achat. */
  allures?: Readonly<Record<AchatEmplacement, number>> | undefined;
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
   * Extensions : bandes achetées de chaque côté (game-core `bandesParCote`) et vrai côté de
   * chaque extension (`bandesDeFerme` : le genre de chaque bande, jardin, potager ou verger). La
   * ferme reste un rectangle, une seule clôture autour, la route du village longe son bord
   * extérieur. Absent : aucune bande.
   */
  bandes?: BandesScene | undefined;
  /** Terrains à acheter autour de la ferme (`terrainsEnScene`). Absent ou `null` : aucun. */
  terrains?: TerrainsEnScene | null | undefined;
  /**
   * Potager et verger (15 décembre 2026) : les parcelles et les arbres, avec leur case et leur
   * état à l'heure de la ferme (`culturesEnScene`). Absent : aucune culture (le décor des bandes
   * reste).
   */
  cultures?: CulturesEnScene | undefined;
  /** La serre à champignons et ce qui y pousse. `null` ou absent : pas posée. */
  serre?: SerreEnScene | null | undefined;
  /**
   * Maison en modules (19 décembre 2026) : la cabane de base et les modules, avec leurs voisins
   * (arches) et ce qu'il y a dessus et dessous (rampes) : game-core `voisinsMaison`. Absent : la
   * cabane de base seule.
   */
  maison?: readonly NoeudMaison[] | undefined;
}

/** La serre : champignons prêts à cueillir, et taille (0 à 1, par dixièmes) du suivant. */
export interface SerreEnScene {
  prets: number;
  pousse: number;
}

/** La serre de la ferme à l'heure `t`, ou `null` si elle n'est pas posée. */
export function serreEnScene(ferme: Ferme, t: number): SerreEnScene | null {
  const e = etatSerre(ferme, t);
  return e ? { prets: e.prets, pousse: Math.floor(e.progression * 10) / 10 } : null;
}

/** Ce que la scène sait des cultures de la ferme (game-core `parcellesPotager`, `arbresVerger`). */
export interface CulturesEnScene {
  parcelles: readonly CultureEnPlace<EtatParcelle>[];
  arbres: readonly CultureEnPlace<EtatArbre>[];
  /** Les petits pots présents et leur plante (game-core `potsFerme`). Absent : aucun. */
  pots?: readonly PotEnPlace[] | undefined;
  /** Le garde-manger, sa pose et ses étagères (`contenuGardeManger`). Absent : pas dessiné. */
  gardeManger?: GardeMangerPose | null | undefined;
}

/**
 * Ce que montrent les étagères du garde-manger : le sac de granulés s'il en reste, les légumes
 * et les fruits qu'il y a (au moins un). Le foin, gratuit, est toujours là.
 */
export function contenuGardeManger(ferme: Ferme): ContenuGardeManger {
  return {
    granules: stockDe(ferme, 'granules') > 0,
    legumes: LEGUMES.map((l) => l.id).filter((id) => stockDe(ferme, id) > 0),
    fruits: FRUITS.map((f) => f.id).filter((id) => stockDe(ferme, id) > 0),
  };
}

/**
 * Les parcelles du potager et les arbres du verger de la ferme, à l'heure `t` (vides si ces
 * extensions ne sont pas achetées). Les étapes se lisent à toute heure : la scène suit l'horloge
 * de la ferme (`ferme.majLe`, avancée à chaque tic par l'interface).
 */
export function culturesEnScene(ferme: Ferme, t: number): CulturesEnScene {
  const gm = objetsPresents(ferme).includes('gardeManger') ? ferme.disposition.gardeManger : null;
  return {
    parcelles: parcellesPotager(ferme, t),
    arbres: arbresVerger(ferme, t),
    pots: potsFerme(ferme, t),
    gardeManger: gm
      ? {
          pose: gm,
          contenu: contenuGardeManger(ferme),
          allure: allureObjet(ferme, 'gardeManger') as AllureGardeManger,
        }
      : null,
  };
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

/**
 * Ce que l'interface donne à la scène à partir de la ferme. `t` : l'heure où lire les cultures
 * (par défaut celle de la ferme, `majLe`, que l'horloge avance à chaque tic).
 */
export function marcheEnScene(ferme: Ferme, t: number = ferme.majLe): MarcheEnScene {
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
    allures: {
      mangeoire: allureObjet(ferme, 'mangeoire'),
      abreuvoir: allureObjet(ferme, 'abreuvoir'),
    },
    niveauCabane: niveauCabane(ferme),
    tailleGrille: tailleGrille(ferme),
    placement: {
      disposition: ferme.disposition,
      presents: objetsPresents(ferme),
      chemin: cheminCabane(ferme),
    },
    constructionsAchetables: constructionsAchetables(etats),
    bandes: bandesDeFerme(ferme),
    terrains: terrainsEnScene(ferme, etats),
    cultures: culturesEnScene(ferme, t),
    serre: serreEnScene(ferme, t),
    maison: voisinsMaison(ferme),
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
