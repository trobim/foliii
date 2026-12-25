import { useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import type {
  AchatId,
  CoteFerme,
  Heros,
  MondeAventureId,
  NidId,
  NourritureId,
  PotId,
  RecolteId,
  TypeId,
  VillageoisId,
  VISAGES,
} from '@foliii/content';
import { casesDe, porteCabane, type NoeudMaison } from '@foliii/game-core';
import { identite } from './identite';
import { Ambiance } from './Ambiance';
import { Ciel } from './Ciel';
import { RenduMaquette } from './RenduMaquette';
import { CameraLibre, type CadrageScene } from './CameraLibre';
import {
  CochonPromeneur,
  SEUIL_GLISSE,
  type PositionEcran,
  type Positions,
} from './CochonPromeneur';
import { BarreSante } from './BarreSante';
import { Menage, Saletes, Sol } from './Decor';
import { FleursChocolat } from './FleursChocolat';
import { ClotureModele, PiquouModele } from './DecorModeles';
import { Maison, type FantomeModule, type PlaceFantome } from './Maison';
import {
  casesSolMaison,
  hautSurCabane,
  noeudsSouleves,
  type EtageVu,
  type PorteMaison,
} from './maisonScene';
import {
  ContexteSecousses,
  ObjetPose,
  ObjetsRepas,
  Surbrillance,
  type SecoussesObjets,
} from './Placement3D';
import { CacheCache3D, type CacheCacheEnScene } from './CacheCache3D';
import {
  FIN_COURSE,
  POLAIRE_JEU_PORTRAIT,
  RESERVE_BAS,
  cachettesEnScene,
  casesBottes,
  pointsCadrage,
  pointsCadrageDemo,
  reserveHaut,
  retourChocolat,
  type Point,
} from './cacheCacheScene';
import { Constructions } from './Constructions3D';
import type { ObjetId, PieceAventure } from '@foliii/content';
import { lieuxDeJeu, lieuxMaison, type LieuJeu } from './jeuxScene';
import { TerrainsAVendre } from './Terrains';
import { JardinsDesCopains } from './Jardin';
import { Cultures } from './Cultures';
import { englobant, rectTerrain } from './terrainsPlan';
import { SANS_BANDES, bandesDeCle, cleBandes, type BandesScene } from './formeScene';
import {
  casesOccupees,
  surCaseOccupee,
  cheminEnScene,
  cleCase,
  placementDepart,
  poseObjet,
  type DeplacementEnScene,
  type PlacementEnScene,
} from './placementScene';
import { GEO, MAT_INVISIBLE } from './partage';
import { PALETTES, type Palette } from './palettes';
import { Fige } from './Fige';
import { Plantes } from './Plantes';
import { CALQUES_SOLEIL } from './Modele';
import { GestionQualite, useQualite } from './Qualite';
import { NidDouillet } from './NidDouillet';
import { dormeurs, type NidEnScene } from './nidScene';
import {
  TAILLE_DEPART,
  departs,
  echelleFoule,
  ileDeTaille,
  ileSimple,
  placesNid,
  planDe,
  type Ile,
} from './plan';
import { ContexteForme } from './planContexte';
import { Marche } from './Marche';
import { Horizon, type PortailsMondes } from './Horizon';
import type { ColonnesScene } from './aventurePlan';
import { BoiteAuxLettres, OmbresBoite } from './BoiteAuxLettres';
import { cabaneLocale, tailleDeNiveau, zoneCabane } from './cabaneScene';
import type { DepartEnScene, MarcheEnScene } from './marcheScene';

/**
 * Un cochon d'Inde dans la scène. Ferme v2 : `id` (graine de sa robe unique) et `type` (sa race,
 * page du carnet). Ancienne forme (J1) acceptée : `heros`, dont l'id sert d'id et de type.
 */
export type CochonEnScene = DetailsCochonEnScene &
  (
    | { id: string; type: TypeId; heros?: Heros | undefined }
    | { heros: Heros; id?: undefined; type?: TypeId | undefined }
  );

// `identite` vit dans identite.ts : CochonPromeneur l'importait d'ici, ce qui faisait une boucle
// d'imports (Prairie → NidDouillet → CochonPromeneur → Prairie) et cassait le toucher des cochons.
export { identite } from './identite';

interface DetailsCochonEnScene {
  /**
   * Taille affichée, de `REPRODUCTION.tailleBebe` (0,55) à 1 (adulte) : `tailleCochon(cochon,
   * maintenant)` de @foliii/game-core. La scène la rejoint en douceur. 1 si absente.
   */
  taille?: number | undefined;
  /** N'est plus affichée dans la scène (seule la barre de santé reste). */
  humeur?: keyof typeof VISAGES | undefined;
  animation?: { emoji: string; n: number } | undefined; // n change à chaque action : petit saut + émoji qui s'envole
  /**
   * Santé de 0 à 100 (= `satisfaction()`) : petite barre au-dessus de la tête, verte, jaune
   * ou orange (seuils de `SOINS.humeur`). Pas de barre si absente.
   */
  sante?: number | undefined;
  /**
   * J3 : nourriture de l'envie en cours (`envieDe(ferme, id, maintenant)?.nourriture`) : petite
   * bulle dessinée qui flotte au-dessus du cochon d'Inde, puis s'efface. Depuis le garde-manger
   * (19 décembre 2026), une envie peut aussi être une récolte (carotte, pomme…) : sa bulle montre
   * l'icône de la récolte. `null` ou absente : rien.
   */
  envie?: NourritureId | RecolteId | null | undefined;
  /**
   * J3 : change de valeur (compteur, horodatage…) → saut de joie (« popcorning ») : trois petits
   * bonds et un tour rapide. À changer quand l'envie est satisfaite. Rien au premier affichage.
   */
  joie?: number | undefined;
}

export type { PositionEcran };

export interface PrairieProps {
  cochons: CochonEnScene[];
  sale: boolean; // crottes / brins de foin par terre, balai et étincelles près de la cabane
  /** Propreté de la cabane de 0 à 100 : barre au-dessus du toit (mêmes couleurs que la santé). Cachée si absente. */
  propreteCabane?: number | undefined;
  selectionId: string | null;
  /** Appui sur un cochon d'Inde → son id ; appui sur le sol ou le décor → null. Un glissé ne choisit rien. */
  onSelection: (id: string | null) => void;
  /**
   * Appui sur la maison (la cabane, zone généreuse, barre comprise, ou n'importe quel module) :
   * le menu de la cabane. `module` : l'élément touché, 'cabane' ou l'id du module (« m3 », game-core
   * `ModuleMaison.id`). Un glissé de caméra ne touche pas. Absent : la maison compte comme le décor.
   */
  onCabane?: ((module: string) => void) | undefined;
  /**
   * Maison en modules : l'étage regardé (`null` ou absent : toute la maison, toits posés ; 1, 2
   * ou 3 : étages au-dessus cachés, toit de cet étage enlevé, étages en dessous un peu
   * assombris ; transition douce). Les cochons d'Inde des étages cachés disparaissent aussi.
   */
  etageVu?: EtageVu | undefined;
  /**
   * Mode construction : le module à poser (translucide, vert si `ok`, rouge doux sinon), à son
   * coin et son étage (repère des poses). `null` ou absent : aucun.
   */
  fantomeModule?: FantomeModule | null | undefined;
  /** Mode construction : les places possibles (game-core `posesPossibles`), en points lumineux. */
  placesModule?: readonly PlaceFantome[] | undefined;
  /** Ce cochon d'Inde s'arrête et se tourne vers la caméra (menu ouvert). */
  immobileId?: string | null | undefined;
  /**
   * Position à l'écran (px CSS, relative au canvas) du haut de la tête du cochon d'Inde
   * `immobileId`, appelée à chaque image où elle bouge de plus d'un demi-pixel.
   */
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
  /** Change de valeur → la caméra revient doucement à la vue de départ. */
  recentrer?: number | undefined;
  /**
   * Réduction des mouvements (à brancher sur `prefers-reduced-motion`) : pas de saut,
   * l'émoji de l'action reste immobile 1 s, Piquou ne se balance plus, et les cochons d'Inde
   * se déplacent moins souvent. Faux par défaut.
   */
  mouvementReduit?: boolean;
  /**
   * Le nid douillet : `nidEnScene(ferme, maintenant)` (nidScene.ts). Plat, préparé, doré, ou
   * occupé : le duo trottine au nid et y fait la sieste 💤, une barre de progression flotte
   * au-dessus. `null` ou absent : nid plat.
   */
  nid?: NidEnScene | null | undefined;
  /**
   * Extensions : les nids en plus (`nid2` du Jardin des copains, `nid3` du potager, `nid4` du
   * verger), chacun avec son apparence (`nidEnScene(ferme, maintenant, id)`). Seuls ceux dont
   * l'objet est présent sont dessinés. Absent : aucun.
   */
  nidsEnPlus?: ReadonlyArray<{ id: NidId; nid: NidEnScene }> | undefined;
  /**
   * Appui sur un nid douillet, dans tous ses états (zone généreuse, barre comprise) : l'interface
   * ouvre le menu de ce nid (`nid`, `nid2`, `nid3` ou `nid4`). Absent : le nid compte comme le décor.
   */
  onToucherNid?: ((nid: NidId) => void) | undefined;
  /**
   * Appui sur un terrain à acheter (la bande ou son panneau ; `marche.terrains`) : l'interface
   * ouvre la carte d'achat de l'extension pour ce côté. Absent : le terrain compte comme le décor.
   */
  onToucherTerrain?: ((cote: CoteFerme) => void) | undefined;
  /**
   * J3 : le marché du village, `marcheEnScene(ferme)` (marcheScene.ts) : villageois à la
   * barrière avec leur bulle de commande, emplacements de la mangeoire et de l'abreuvoir (ou
   * les objets achetés), niveau de la cabane (1 à 4). Absent : barrière et parvis seuls (décor).
   */
  marche?: MarcheEnScene | null | undefined;
  /**
   * J3 : cochons d'Inde confiés en train de partir. À ajouter dans le même rendu que celui où le
   * cochon d'Inde et le villageois quittent la ferme, et à garder DUREE_DEPART_MS
   * (marchePlan.ts) : le cochon d'Inde trottine au portillon et part avec le villageois.
   */
  departs?: readonly DepartEnScene[] | undefined;
  /** J3 : appui sur un villageois qui attend (zone généreuse, bulle comprise). */
  onToucherVillageois?: ((id: VillageoisId) => void) | undefined;
  /**
   * J3 : appui sur l'emplacement de la mangeoire ou de l'abreuvoir (contour, panneau, ou l'objet
   * une fois acheté). Absent : il compte comme le décor.
   */
  onToucherEmplacement?: ((achat: Extract<AchatId, 'mangeoire' | 'abreuvoir'>) => void) | undefined;
  /**
   * Placement libre : déplacement d'un objet en cours (l'interface gère l'appui long et le
   * glissé). Les cases possibles s'allument en vert menthe doux, la case visée en menthe plus
   * franc (ou en rouge doux si elle est refusée), et l'objet, soulevé, flotte au-dessus de la case
   * visée (à sa place si `coin` est `null`). Absent ou `null` : rien de tout ça.
   * Où sont les objets : `marche.placement` (`marcheEnScene(ferme)`), sinon cases de départ.
   */
  deplacement?: DeplacementEnScene | null | undefined;
  /**
   * J5 : la boîte aux lettres, à sa pose (`placement`, case de départ : BOITE dans plan.ts). `drapeau` vrai : un cadeau
   * attend, le drapeau rouge se lève en ressort doux et une lettre dépasse de la fente.
   * `null` ou absent : pas de boîte.
   */
  boite?: { drapeau: boolean } | null | undefined;
  /**
   * J5 : appui sur la boîte aux lettres (zone généreuse, drapeau compris ; un glissé ne touche
   * pas). Absent : la boîte compte comme le décor.
   */
  onToucherBoite?: (() => void) | undefined;
  /**
   * Appui court sur Piquou (zone généreuse ; un glissé ne touche pas, l'appui long le déplace
   * comme avant) : l'interface ouvre sa carte. Absent : Piquou compte comme le décor.
   */
  onToucherPiquou?: (() => void) | undefined;
  /**
   * Potager (15 décembre 2026) : appui sur la parcelle n° `n` (0 à 5, ordre de
   * `ferme.potager` et de PARCELLES_POTAGER), dans tous ses états (zone généreuse, bulle
   * « prêt » comprise ; un glissé ne touche pas). L'interface ouvre le menu des graines (parcelle
   * vide) ou récolte (prête) : game-core `actionParcelle(ferme, n, t)`. Les parcelles et leur
   * étape viennent de `marche.cultures` (`marcheEnScene`). Absent : la parcelle compte comme le
   * décor.
   */
  onToucherParcelle?: ((n: number) => void) | undefined;
  /**
   * Verger : appui sur l'arbre n° `n` (0 à 2, ordre de `ferme.verger` et de
   * EMPLACEMENTS_VERGER), vide ou planté (zone généreuse, bulle comprise). L'interface ouvre le
   * menu des arbres (emplacement vide) ou cueille : game-core `actionArbre(ferme, n, t)`.
   * Absent : l'arbre compte comme le décor.
   */
  onToucherArbre?: ((n: number) => void) | undefined;
  /**
   * Petits pots (19 décembre 2026) : appui sur le pot `pot` (`pot1` à `pot6`), vide, en pousse ou
   * prêt (zone généreuse, bulle comprise ; un glissé ne touche pas). L'interface ouvre le menu des
   * graines (pot vide) ou récolte (prêt) : game-core `actionPot(ferme, pot, t)`. Les pots et leur
   * plante viennent de `marche.cultures.pots` (`marcheEnScene`). Un appui long le déplace comme
   * les autres objets (groupe `objet-<pot>`). Absent : le pot compte comme le décor.
   */
  onToucherPot?: ((pot: PotId) => void) | undefined;
  /**
   * Garde-manger : appui sur le buffet (2 × 1 cases ; ses étagères montrent `marche.cultures
   * .gardeManger.contenu`). L'interface ouvre sa carte (game-core `gardeManger(ferme)`). Un appui
   * long le déplace (groupe `objet-gardeManger`). Absent : il compte comme le décor.
   */
  onToucherGardeManger?: (() => void) | undefined;
  /**
   * Départ vers le Mont Givre : depuis le 19 décembre 2026, la place des cristaux du coin des
   * aventures (CoinAventures.tsx) remplace la porte de glace. `ouverte` : niveau atteint
   * (`etatNeige(ferme, t).ouvert`), le cristal Neige brille et la dalle de départ luit ; sinon
   * cristal terne et pancarte « cadenas + `niveau` ». `null` ou absent : la place ne se touche pas.
   */
  porteGlace?: { ouverte: boolean; niveau: number } | null | undefined;
  /** Appui sur la place des cristaux (zone généreuse : toute la place). */
  onToucherPorteGlace?: (() => void) | undefined;
  /** Chocolat a son pouvoir (Jungle) : des fleurs poussent sous les pas de ce cochon d'Inde. */
  fleursDe?: string | null | undefined;
  /** Popcorn a son pouvoir (Espace) : ce cochon d'Inde vole au-dessus de l'herbe. */
  voleDe?: string | null | undefined;
  /** Les portails des mondes d'après la Neige ; `null` ou absent : éteints, sans pancarte. */
  portailsMondes?: PortailsMondes | null | undefined;
  onToucherPortailMonde?: ((monde: MondeAventureId) => void) | undefined;
  /**
   * Coin des aventures : colonnes de la place des cristaux et de la course dans la bande du fond
   * (celles de la ferme, ou celles du glissé en cours). Absent : AVENTURES.depart.
   */
  aventures?: ColonnesScene | undefined;
  /** La pièce du coin des aventures soulevée au doigt (elle flotte), sinon `null`. */
  pieceSoulevee?: PieceAventure | null | undefined;
  /**
   * Cache-cache avec Chocolat en cours (`null` ou absent : pas de partie) : la partie de
   * game-core (`cachettesCacheCache`), l'état du mini-jeu (`useCacheCache(...).etat`) et
   * `onToucher` (`useCacheCache(...).toucher`). Pendant la partie, la Prairie :
   * - pose les bottes de paille, rend chaque cachette touchable (zones prioritaires) et montre
   *   secousses, bulles, marques et Chocolat (CacheCache3D) ;
   * - cache et fige le vrai Chocolat (`cacheCache.chocolat`, « chocolat » par défaut), qui
   *   réapparaît devant la bonne cachette quand la prop repasse à `null` ;
   * - coupe tous les autres touchers de la scène (cochons d'Inde, cabane, nid, boîte, villageois,
   *   emplacements, terrains, sol) : aucun menu habituel ne s'ouvre ;
   * - garde les autres cochons d'Inde tranquilles (pas de jeu aux objets, bottes contournées).
   */
  cacheCache?: CacheCacheEnScene | null | undefined;
  /**
   * Mini-jeu : la piste de la course au coin des aventures, hors de l'enclos. Faux ou absent : pas
   * de piste. En visite chez un copain, elle est là mais ne se touche pas (`onToucherCourse` absent).
   */
  course?: boolean | undefined;
  /** Appui sur l'arche de la course (un glissé ne touche pas). */
  onToucherCourse?: (() => void) | undefined;
}

export type { CacheCacheEnScene };

/**
 * La caméra reste près pendant la course de Chocolat et un peu après (part de la démo), puis
 * recule sur toute la ferme avant le frémissement de toutes les cachettes.
 */
const PROLONGE_CADRAGE_DEMO = 0.08;

export type { NidEnScene, DepartEnScene, MarcheEnScene, DeplacementEnScene, PlacementEnScene };

/**
 * Encombrement à l'écran de la Prairie vue en isométrique, en unités de la scène, pour une ferme
 * de côté `taille` (île de taille + 2 cases) : largeur et hauteur.
 */
export function encombrementEcran(taille = TAILLE_DEPART): { largeur: number; hauteur: number } {
  return encombrementIle(ileDeTaille(taille));
}

/**
 * Encombrement à l'écran d'une île rectangulaire (largeur selon x, profondeur selon z) : vue en
 * diagonale, sa largeur à l'écran suit la somme des deux côtés.
 */
export function encombrementIle(ile: { largeur: number; profondeur: number }): {
  largeur: number;
  hauteur: number;
} {
  const moyen = (ile.largeur + ile.profondeur) / 2;
  return { largeur: moyen * Math.SQRT2 + 0.9, hauteur: 8.6 * (moyen / TAILLE_DEPART) };
}

/**
 * Zoom conseillé de la caméra orthographique (position [10, 10, 10]) pour que toute la Prairie
 * tienne à l'écran. `part` = part de la hauteur laissée à la scène (le reste pour l'interface).
 * Exemples (ferme de départ) : tablette 1024 × 768 → 64 ; téléphone 412 × 915 → 33.
 * `taille` : côté de la ferme (8 par défaut, la ferme de départ).
 */
export function zoomPrairie(
  largeur: number,
  hauteur: number,
  part = 0.72,
  taille = TAILLE_DEPART,
): number {
  const e = encombrementEcran(taille);
  return Math.max(10, Math.floor(Math.min(largeur / e.largeur, (hauteur * part) / e.hauteur)));
}

/**
 * Combien la caméra recule, par rapport au cadrage de la ferme de départ, pour que toute l'île
 * d'une ferme de côté `taille` tienne à l'écran : 1 pour 8 × 8, puis proportionnel au côté de
 * l'île (12/10 pour 10 × 10…). L'interface cadre la ferme de départ (Cadrage.tsx) ; la caméra
 * libre applique ce facteur à la distance de départ et à ses limites de zoom.
 */
export function reculPourTaille(taille: number): number {
  return reculPourIle(ileDeTaille(taille));
}

/** Le recul pour une île rectangulaire (ferme agrandie de ses bandes, route comprise). */
export function reculPourIle(ile: { largeur: number; profondeur: number }): number {
  const a = encombrementEcran(TAILLE_DEPART);
  const b = encombrementIle(ile);
  return Math.max(b.largeur / a.largeur, b.hauteur / a.hauteur);
}

/** Marge autour de l'île et du terrain à vendre quand la vue de départ les cadre ensemble. */
const MARGE_CADRE_TERRAIN = 0.6;

/** Le rectangle `r` vu comme une île (mesures et centre) : pour cadrer la vue dessus. */
export function ileCadree(r: { xMin: number; xMax: number; zMin: number; zMax: number }): Ile {
  return ileSimple(r);
}

/**
 * De combien la vue de départ glisse (x, z) pour rester au milieu de l'île agrandie : le centre
 * de l'île moins celui de l'île de la ferme de la cabane seule (0 sans bande).
 */
export function decalageVue(ile: Ile, taille: number): { x: number; z: number } {
  const base = ileDeTaille(taille);
  return { x: ile.centreX - base.centreX, z: ile.centreZ - base.centreZ };
}

/**
 * Ensemble de clés « i,j » depuis leur liste jointe par « ; » (vide : aucune), même référence
 * tant que la liste ne change pas.
 */
/**
 * Lieux où les cochons d'Inde mangent, boivent et jouent : recalculés seulement quand la clé
 * (disposition, objets présents, objet soulevé), les cases prises ou la taille changent.
 */
function useLieux(
  cle: string,
  placement: PlacementEnScene,
  prises: ReadonlySet<string>,
  taille: number,
  souleve: ObjetId | null,
): LieuJeu[] {
  return useMemo(
    () => lieuxDeJeu(placement, prises, taille, souleve),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `placement` et `souleve` sont dans `cle`
    [cle, prises, taille],
  );
}

/**
 * Les éléments de la maison (`marche.maison`, game-core `voisinsMaison`), même référence tant
 * qu'ils ne changent pas ; sans données, la cabane de base seule, à sa pose.
 */
function useNoeudsMaison(
  maison: readonly NoeudMaison[] | undefined,
  placement: PlacementEnScene,
  taille: number,
): readonly NoeudMaison[] {
  const pose = placement.disposition.cabane;
  const cle = maison ? JSON.stringify(maison) : `${pose.i},${pose.j},${pose.rotation}|${taille}`;
  return useMemo<readonly NoeudMaison[]>(
    () =>
      maison && maison.some((n) => n.id === 'cabane')
        ? maison
        : [
            {
              id: 'cabane',
              sorte: 'cabane',
              etage: 1,
              i: pose.i,
              j: pose.j,
              cases: casesDe('cabane', pose, pose.rotation, taille),
              voisins: [],
              dessous: null,
              dessus: null,
            },
          ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `maison` et `pose` sont dans `cle`
    [cle],
  );
}

/**
 * La porte de la cabane (game-core `porteCabane`), dans le repère de la cabane posée : pendant
 * un déplacement de la cabane, celle de la pose visée (tournée), ramenée à la pose actuelle (la
 * maison suit la cabane soulevée).
 */
function usePorteMaison(
  placement: PlacementEnScene,
  deplacement: DeplacementEnScene | null,
  taille: number,
): PorteMaison {
  const pose = placement.disposition.cabane;
  const d = deplacement?.objet === 'cabane' ? deplacement : null;
  const coin = d?.coin ?? pose;
  const rotation = d ? d.rotation : pose.rotation;
  const cle = `${pose.i},${pose.j}|${coin.i},${coin.j},${rotation}|${taille}`;
  return useMemo(() => {
    const { porte, devant } = porteCabane(coin, rotation, taille);
    const di = pose.i - coin.i;
    const dj = pose.j - coin.j;
    return {
      porte: { i: porte.i + di, j: porte.j + dj },
      devant: { i: devant.i + di, j: devant.j + dj },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tout est dans `cle`
  }, [cle]);
}

function useEnsembleDeCles(cle: string): ReadonlySet<string> {
  return useMemo(() => new Set(cle === '' ? [] : cle.split(';')), [cle]);
}

const rien = () => {};
const SANS_LIEU: LieuJeu[] = [];

/** Chocolat dans la liste des cochons d'Inde (id et race), « chocolat » si elle n'y est pas. */
function chocolatEnScene(
  cochons: readonly CochonEnScene[],
  id: string,
): { id: string; type?: TypeId | undefined } {
  const c = cochons.find((k) => identite(k).id === id);
  return c ? identite(c) : { id, type: 'chocolat' };
}

/** Largeur (px) de la barre de propreté, un peu plus large que celle des cochons d'Inde. */
const LARGEUR_BARRE_CABANE = 64;

/** Sol invisible, plus grand que l'écran : un appui hors des cochons d'Inde le touche. */
const TAILLE_SOL_APPUI = 200;

/**
 * La Prairie (à poser dans un `<Canvas orthographic shadows>`, caméra en [10, 10, 10] et zoom
 * de `zoomPrairie`) : sol en tuiles, cabane de jardin, clôture, coin repas, cactus kawaii, les
 * cochons d'Inde qui se promènent, et la caméra libre (tourner, zoomer, recentrer).
 */
export function Prairie({
  cochons,
  sale,
  propreteCabane,
  selectionId,
  immobileId = null,
  onPositionEcran,
  recentrer,
  mouvementReduit = false,
  nid = null,
  nidsEnPlus,
  marche = null,
  departs: departsEnCours,
  deplacement = null,
  boite = null,
  onToucherBoite: toucherBoite,
  onToucherPiquou: toucherPiquou,
  course = false,
  onToucherCourse: toucherCourse,
  cacheCache = null,
  onSelection: choisir,
  onCabane: toucherCabane,
  onToucherNid: toucherNid,
  onToucherTerrain: toucherTerrain,
  onToucherVillageois: toucherVillageois,
  onToucherEmplacement: toucherEmplacement,
  onToucherParcelle: toucherParcelle,
  onToucherArbre: toucherArbre,
  onToucherPot: toucherPot,
  onToucherGardeManger: toucherGardeManger,
  porteGlace = null,
  onToucherPorteGlace,
  fleursDe = null,
  voleDe = null,
  portailsMondes = null,
  onToucherPortailMonde,
  etageVu = null,
  fantomeModule = null,
  placesModule,
}: PrairieProps): JSX.Element {
  // Cache-cache : pendant la partie, seules les cachettes se touchent (aucun menu habituel).
  const enJeu = cacheCache !== null;
  const onSelection = enJeu ? rien : choisir;
  const onCabane = enJeu ? undefined : toucherCabane;
  const onToucherNid = enJeu ? undefined : toucherNid;
  const onToucherTerrain = enJeu ? undefined : toucherTerrain;
  const onToucherVillageois = enJeu ? undefined : toucherVillageois;
  const onToucherEmplacement = enJeu ? undefined : toucherEmplacement;
  const onToucherBoite = enJeu ? undefined : toucherBoite;
  const onToucherPiquou = enJeu ? undefined : toucherPiquou;
  const onToucherCourse = enJeu ? undefined : toucherCourse;
  const onToucherParcelle = enJeu ? undefined : toucherParcelle;
  const onToucherArbre = enJeu ? undefined : toucherArbre;
  const onToucherPot = enJeu ? undefined : toucherPot;
  const onToucherGardeManger = enJeu ? undefined : toucherGardeManger;
  const idChocolat = cacheCache?.chocolat ?? 'chocolat';
  const secousses = useRef<SecoussesObjets>(new Map());
  const palette = PALETTES.prairie;
  const positions = useRef<Positions>(new Map());
  const niveauCabane = marche?.niveauCabane ?? 1;
  // Côté de la grille : `tailleGrille(ferme)` (via marcheEnScene), sinon celui du niveau de cabane.
  const taille = marche?.tailleGrille ?? tailleDeNiveau(niveauCabane);
  // Bandes achetées (extensions) : même référence tant qu'elles ne changent pas.
  const cleDesBandes = cleBandes(marche?.bandes ?? SANS_BANDES);
  const bandes = useMemo<BandesScene>(() => bandesDeCle(cleDesBandes), [cleDesBandes]);
  const plan = planDe(taille, bandes);
  const forme = useMemo(() => ({ taille: plan.taille, bandes }), [plan.taille, bandes]);
  const terrains = marche?.terrains ?? null;
  // Là où la vue peut aller : l'île et les terrains à acheter autour.
  const cleTerrains = (terrains?.cotes ?? []).join(',');
  const bornes = useMemo(
    () =>
      englobant([
        plan.ile,
        ...(cleTerrains === ''
          ? []
          : cleTerrains.split(',').map((c) => rectTerrain(c as CoteFerme, plan.ile))),
      ]),
    [plan.ile, cleTerrains],
  );
  // La vue de départ recule assez pour l'île ET le terrain à vendre (on voit tout d'un coup d'œil).
  // (Une petite marge en plus : le coin du terrain ne touche pas le bord du téléphone.)
  const cadre = useMemo(() => {
    if (cleTerrains === '') return plan.ile;
    const m = MARGE_CADRE_TERRAIN;
    return ileCadree({
      xMin: bornes.xMin - m,
      xMax: bornes.xMax + m,
      zMin: bornes.zMin - m,
      zMax: bornes.zMax + m,
    });
  }, [bornes, cleTerrains, plan.ile]);
  // Au milieu des portails (et pas du terrain à vendre) : de chaque côté, ils restent entiers.
  const vue = useMemo(() => decalageVue(plan.ile, plan.taille), [plan.ile, plan.taille]);
  const placement =
    marche?.placement ?? placementDepart(marche?.emplacements, plan.taille, plan.bandes);
  // Cases prises par les objets, la cabane comprise (les promenades des cochons d'Inde les
  // contournent), et pavés du chemin de la porte de la cabane au portillon (game-core
  // `cheminCabane` ; pendant un déplacement accepté, tel qu'il serait avec cette pose).
  // Les bacs du potager et les grands pots du verger sont des objets : `casesOccupees` les compte.
  const cultures = marche?.cultures;
  // La maison en modules (game-core `voisinsMaison`) ; sans données, la cabane de base seule.
  const noeuds = useNoeudsMaison(marche?.maison, placement, plan.taille);
  // Pendant un déplacement de la cabane, la maison montrée tourne avec la rotation visée.
  const poseCabane = placement.disposition.cabane;
  const rotationVisee = deplacement?.objet === 'cabane' ? deplacement.rotation : null;
  const noeudsVus = useMemo(
    () => noeudsSouleves(noeuds, poseCabane, deplacement),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la pose et la rotation visée suffisent
    [noeuds, poseCabane.i, poseCabane.j, poseCabane.rotation, rotationVisee],
  );
  const casesMaison = casesSolMaison(noeuds);
  const clePrises = [...new Set([...casesOccupees(placement, plan.taille), ...casesMaison])]
    .sort()
    .join(';');
  const chemin = cheminEnScene(placement, deplacement, plan.taille, plan.bandes);
  const cleChemin = chemin.map(cleCase).join(';');
  // Ce qui cache l'herbe haute, les cailloux et la saleté : les objets posés (pas les petites
  // plantes, posées dans l'herbe) et les pavés du chemin.
  const cleCaches = [
    ...new Set([
      ...casesOccupees(placement, plan.taille, true),
      ...chemin.map(cleCase),
      ...casesMaison,
    ]),
  ]
    .sort()
    .join(';');
  // Mêmes références tant que les cases ne changent pas.
  const prises = useEnsembleDeCles(clePrises);
  // Les entrées des lieux (manger, boire, jouer) : une petite plante n'en bouche jamais une
  // (game-core : elle n'est pas un mur), même posée devant le bec du biberon.
  // Les modules au sol de la maison, eux, sont des murs.
  const clePrisesSansPlantes = [
    ...new Set([...casesOccupees(placement, plan.taille, true), ...casesMaison]),
  ]
    .sort()
    .join(';');
  const prisesLieux = useEnsembleDeCles(clePrisesSansPlantes);
  // Lieux où les cochons d'Inde vont manger, boire et jouer (sauf l'objet soulevé), et qui y
  // est déjà (une place par lieu).
  const souleve = deplacement?.objet ?? null;
  const porte = usePorteMaison(placement, deplacement, plan.taille);
  const lieuxObjets = useLieux(
    `${JSON.stringify(placement.disposition)}|${placement.presents.join(',')}|${souleve ?? ''}`,
    placement,
    prisesLieux,
    plan.taille,
    souleve,
  );
  // Les pièces de la maison (dormir, manger, jouer) : on y entre par la porte ou un tunnel.
  const lieux = useMemo(
    () =>
      souleve === 'cabane'
        ? lieuxObjets
        : [...lieuxObjets, ...lieuxMaison(noeuds, porte, prisesLieux, plan.taille)],
    [lieuxObjets, noeuds, porte, prisesLieux, plan.taille, souleve],
  );
  const reserves = useRef(new Map<string, string>());
  const enAction = useRef(new Map<string, number>());
  // Pendant la partie : les bottes sont des obstacles, et personne ne va jouer aux objets.
  // Une petite plante n'est jamais un mur (règle de game-core) : Chocolat passe à travers les
  // fleurs, sinon une rangée de plantes pourrait l'empêcher d'atteindre sa cachette.
  const cleBottes = cacheCache ? casesBottes(cacheCache.partie).sort().join(';') : '';
  const prisesJeu = useEnsembleDeCles(
    cacheCache ? [clePrisesSansPlantes, cleBottes].filter((k) => k !== '').join(';') : clePrises,
  );
  const lieuxJeu = enJeu ? SANS_LIEU : lieux;
  // Où le vrai Chocolat réapparaît après la partie : devant la bonne cachette.
  const retourJeu = cacheCache
    ? retourChocolat(cacheCache.partie, plan.taille, plan.cloture)
    : null;
  const [retour, setRetour] = useState<Point | null>(null);
  if (retourJeu && (retour?.[0] !== retourJeu[0] || retour[1] !== retourJeu[1])) {
    setRetour(retourJeu);
  }
  const caches = useEnsembleDeCles(cleCaches);
  const paves = useEnsembleDeCles(cleChemin);
  // Île d'avant : quand la ferme grandit (cabane ou bande), les dalles neuves poussent en douceur.
  const [iles, setIles] = useState({ actuelle: plan.ile, avant: plan.ile });
  if (iles.actuelle !== plan.ile) setIles({ actuelle: plan.ile, avant: iles.actuelle });
  const points = useMemo(
    () => departs(cochons.length, planDe(taille, bandes).enclos),
    [cochons.length, taille, bandes],
  );
  // Cochons d'Inde présents au premier affichage (non vide) : ceux qui arrivent ensuite (les
  // bébés) apparaissent avec un petit ressort.
  const [presents, setPresents] = useState<ReadonlySet<string> | null>(null);
  if (presents === null && cochons.length > 0) {
    setPresents(new Set(cochons.map((c) => identite(c).id)));
  }
  // Les nids dessinés : celui de départ, puis ceux des extensions dont l'objet est présent.
  const nids: Array<{ id: NidId; nid: NidEnScene | null }> = [
    { id: 'nid', nid },
    ...(nidsEnPlus ?? []).filter((n) => n.id !== 'nid' && placement.presents.includes(n.id)),
  ];
  // Places des parents dans chaque nid, à sa pose courante (un nid occupé ne se déplace pas).
  const placesAuNid = new Map<string, readonly [number, number, number]>();
  for (const n of nids) {
    const duo = dormeurs(n.nid);
    if (!duo) continue;
    const pose = poseObjet(n.id, placement, null, plan.taille);
    const places = placesNid(pose.x, pose.z);
    duo.forEach((id, k) => placesAuNid.set(id, places[k]!));
  }
  const foule = echelleFoule(cochons.length);
  const curseurCabane = useRef(false);
  // La cabane dans le repère de son emprise : l'`ObjetPose` la pose et la tourne (étape B).
  const cabane = cabaneLocale(niveauCabane);
  const zone = zoneCabane(cabane);
  // Pendant la partie, la caméra cadre serré la ferme et toutes les cachettes, sous le bandeau.
  // Pendant la course de la démo, elle est plus proche : les cachettes de sa course (détour,
  // puis la bonne) et son point de départ, au moins 85 % de l'enclos ; elle recule sur toute la ferme juste avant que toutes les cachettes frémissent.
  const partieJeu = cacheCache?.partie ?? null;
  const hautJeu = cacheCache ? reserveHaut(cacheCache.etat.phase) : 0;
  const etatJeu = cacheCache?.etat;
  const demoSerree =
    etatJeu?.phase === 'demo' && etatJeu.demo.progression < FIN_COURSE + PROLONGE_CADRAGE_DEMO;
  const parcoursJeu = demoSerree ? etatJeu.demo.parcours.join(',') : null;
  // D'où part Chocolat (donné par CacheCache3D au début de sa course).
  const [departJeu, setDepartJeu] = useState<Point | null>(null);
  const departCle = departJeu ? departJeu.map((v) => v.toFixed(1)).join(',') : '';
  const cadrage = useMemo<CadrageScene | null>(() => {
    if (!partieJeu) return null;
    const cachettes = cachettesEnScene(partieJeu, plan.taille, cabane.hauteur, plan.cloture);
    const base = `${plan.taille}|${cachettes.length}|${hautJeu}|${plan.cloture.xMin},${plan.cloture.zMax}`;
    // On attend de savoir d'où part Chocolat (première image) : un seul mouvement de caméra.
    if (parcoursJeu !== null && departJeu !== null) {
      return {
        cle: `${base}|demo:${parcoursJeu}|${departCle}`,
        points: pointsCadrageDemo(
          cachettes,
          parcoursJeu.split(',').map(Number),
          plan.cloture,
          departJeu,
        ),
        haut: hautJeu,
        bas: RESERVE_BAS,
        polairePortrait: POLAIRE_JEU_PORTRAIT,
      };
    }
    return {
      cle: base,
      points: pointsCadrage(cachettes, plan.cloture),
      haut: hautJeu,
      bas: RESERVE_BAS,
      polairePortrait: POLAIRE_JEU_PORTRAIT,
    };
    // `departJeu` suit `departCle` (arrondi : pas de nouveau cadrage pour un détail).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partieJeu, plan.taille, plan.cloture, cabane.hauteur, hautJeu, parcoursJeu, departCle]);

  useEffect(
    () => () => {
      if (curseurCabane.current) document.body.style.cursor = '';
    },
    [],
  );

  const appuiSol = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    onSelection(null);
  };

  const appuiPiquou = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucherPiquou) onToucherPiquou();
    else onSelection(null);
  };

  const appuiCabane = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE || enJeu) return;
    if (onCabane) onCabane('cabane');
    else onSelection(null);
  };
  // Un module (ou la cabane) touché : le menu de la cabane, avec l'élément touché.
  const toucherMaison = (id: string) => {
    if (enJeu) return;
    if (onCabane) onCabane(id);
    else onSelection(null);
  };

  return (
    <ContexteForme.Provider value={forme}>
      <ContexteSecousses.Provider value={secousses}>
        <GestionQualite>
          <CameraLibre
            recul={reculPourIle(cadre)}
            recentrer={recentrer}
            mouvementReduit={mouvementReduit}
            suivi={{ id: enJeu ? null : immobileId, positions }}
            bornes={bornes}
            decalage={vue}
            cadrage={cadrage}
          />
          <Ciel palette={palette} />
          <RenduMaquette palette={palette} />
          <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.4]} />
          <Soleil palette={palette} ile={plan.ile} decalage={vue} />
          {/* Nouvelle forme (cabane ou bande) : le décor figé est refait (fusion au montage). */}
          <Fige key={plan.forme.cle}>
            <Sol palette={palette} depuis={iles.avant} chemin={paves} immobile={mouvementReduit} />
          </Fige>
          {/* Jardins des copains achetés : ruisseau, pont, pas japonais, massifs (rendu C). */}
          <JardinsDesCopains palette={palette} caches={caches} paves={paves} />
          {/* Potager et verger achetés : bacs, légumes, arbres, fruits, petit décor (rendus CULT, ARBRE). */}
          <Cultures
            palette={palette}
            cultures={cultures}
            caches={caches}
            mouvementReduit={mouvementReduit}
            placement={placement}
            deplacement={deplacement}
            onToucherParcelle={onToucherParcelle}
            onToucherArbre={onToucherArbre}
            onToucherPot={onToucherPot}
            onToucherGardeManger={onToucherGardeManger}
            onAutre={() => onSelection(null)}
          />
          {/* Terrain à vendre (un seul) : herbe haute, fleurs, brouette, piquets, panneau. */}
          <TerrainsAVendre
            palette={palette}
            terrains={terrains}
            mouvementReduit={mouvementReduit}
            onToucher={onToucherTerrain}
            onAutre={() => onSelection(null)}
          />
          {/* Petites plantes (fleurs, buissons, champignons) : déplaçables comme les objets. */}
          <Plantes
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
          />
          <Ambiance palette={palette} immobile={mouvementReduit} prises={caches} />
          <ClotureModele palette={palette} />
          <mesh
            geometry={GEO.cube}
            material={MAT_INVISIBLE}
            scale={[TAILLE_SOL_APPUI, 0.01, TAILLE_SOL_APPUI]}
            position={[0, -0.02, 0]}
            onClick={appuiSol}
          />
          <group
            onClick={appuiCabane}
            onPointerOver={(ev) => {
              if (!onCabane) return;
              ev.stopPropagation();
              document.body.style.cursor = 'pointer';
              curseurCabane.current = true;
            }}
            onPointerOut={() => {
              if (curseurCabane.current) document.body.style.cursor = '';
              curseurCabane.current = false;
            }}
          >
            {/* La maison se déplace avec la cabane (étape B) : posée à sa pose, soulevée pendant
                un déplacement ; les modules suivent d'un bloc (`fixe`), tournés avec la rotation
                visée (`noeudsSouleves`). */}
            <ObjetPose
              objet="cabane"
              sol={null}
              palette={palette}
              placement={placement}
              deplacement={deplacement}
              mouvementReduit={mouvementReduit}
              fixe={
                <>
                  <Maison
                    palette={palette}
                    noeuds={noeudsVus}
                    porte={porte}
                    etageVu={etageVu}
                    fantome={fantomeModule}
                    places={placesModule}
                    immobile={mouvementReduit}
                    onToucher={toucherMaison}
                  />
                  {propreteCabane !== undefined && (
                    <BarreSante
                      sante={propreteCabane}
                      palette={palette}
                      tete={hautSurCabane(noeuds) + 0.2}
                      largeur={LARGEUR_BARRE_CABANE}
                    />
                  )}
                </>
              }
            >
              {/* Zone d'appui invisible : la cabane, plus large (doigts d'enfant). */}
              <mesh
                name="zone-cabane"
                geometry={GEO.cube}
                material={MAT_INVISIBLE}
                scale={[zone.largeur, zone.hauteur, zone.profondeur]}
                position={[zone.x, zone.hauteur / 2, zone.z]}
              />
              {sale && <Menage palette={palette} cabane={cabane} immobile={mouvementReduit} />}
            </ObjetPose>
          </group>
          <ObjetsRepas
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
          />
          <Constructions
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
            achetables={marche?.constructionsAchetables}
            serre={marche?.serre}
            enAction={enAction}
          />
          <Surbrillance palette={palette} deplacement={deplacement} />
          <ObjetPose
            objet="piquou"
            ombre={[1.3, 1.3]}
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
          >
            <group name="piquou-corps" {...(onToucherPiquou ? { onClick: appuiPiquou } : {})}>
              <PiquouModele
                palette={palette}
                position={[0, 0, 0]}
                immobile={mouvementReduit}
                ombre={false}
              />
              {/* Zone d'appui invisible, plus large que le cactus (doigts d'enfant), moins haute
                  que lui : le haut du repère reste celui de sa fleur. */}
              {onToucherPiquou && (
                <mesh
                  name="zone-piquou"
                  geometry={GEO.cylindre}
                  material={MAT_INVISIBLE}
                  scale={[1.3, 1.3, 1.3]}
                  position={[0, 0.65, 0]}
                />
              )}
            </group>
          </ObjetPose>
          {sale && <Saletes palette={palette} caches={prises} />}
          {nids.map((n) => (
            <NidDouillet
              key={n.id}
              objet={n.id}
              palette={palette}
              nid={n.nid}
              onToucher={onToucherNid ? () => onToucherNid(n.id) : undefined}
              onAutre={() => onSelection(null)}
              placement={placement}
              deplacement={deplacement}
              mouvementReduit={mouvementReduit}
            />
          ))}
          {boite && (
            <ObjetPose
              objet="boite"
              sol={<OmbresBoite palette={palette} />}
              palette={palette}
              placement={placement}
              deplacement={deplacement}
              mouvementReduit={mouvementReduit}
            >
              <BoiteAuxLettres
                palette={palette}
                drapeau={boite.drapeau}
                onToucher={onToucherBoite}
                onAutre={() => onSelection(null)}
                mouvementReduit={mouvementReduit}
                ombres={false}
              />
            </ObjetPose>
          )}
          <Marche
            palette={palette}
            marche={marche}
            departs={departsEnCours}
            positions={positions}
            foule={foule}
            mouvementReduit={mouvementReduit}
            onToucherVillageois={onToucherVillageois}
            onToucherEmplacement={onToucherEmplacement}
            onAutre={() => onSelection(null)}
            placement={placement}
            deplacement={deplacement}
          />
          <Horizon
            palette={palette}
            ile={plan.ile}
            neigeOuverte={porteGlace?.ouverte ?? false}
            niveauNeige={porteGlace ? porteGlace.niveau : null}
            onToucherNeige={enJeu || !porteGlace ? undefined : onToucherPorteGlace}
            mondes={portailsMondes}
            onToucherMonde={enJeu || !portailsMondes ? undefined : onToucherPortailMonde}
            onToucherCourse={onToucherCourse}
            onAutre={() => onSelection(null)}
            course={course}
            mouvementReduit={mouvementReduit}
          />
          {cochons.map((cochon, index) => {
            const { id } = identite(cochon);
            return (
              <CochonPromeneur
                key={id}
                cochon={cochon}
                index={index}
                depart={points[index] ?? [0, 0]}
                palette={palette}
                selectionne={id === selectionId}
                onSelection={onSelection}
                positions={positions}
                mouvementReduit={mouvementReduit}
                immobile={id === immobileId}
                onPositionEcran={onPositionEcran}
                auNid={placesAuNid.get(id) ?? null}
                apparition={presents !== null && !presents.has(id)}
                foule={foule}
                obstacles={prisesJeu}
                lieux={lieuxJeu}
                reserves={reserves}
                enAction={enAction}
                absent={enJeu && id === idChocolat}
                retour={id === idChocolat ? retour : null}
                etageVu={etageVu}
                vole={id === voleDe}
              />
            );
          })}
          {/* Pas pendant le cache-cache : ses fleurs diraient où elle se cache. */}
          {fleursDe && !enJeu && (
            <FleursChocolat
              id={fleursDe}
              positions={positions}
              libre={(x, z) => !surCaseOccupee(prises, x, z, 0, plan.taille)}
              immobile={mouvementReduit}
            />
          )}
          {cacheCache && (
            <CacheCache3D
              partie={cacheCache.partie}
              etat={cacheCache.etat}
              onToucher={cacheCache.onToucher}
              palette={palette}
              taille={plan.taille}
              hauteurCabane={cabane.hauteur}
              limites={plan.cloture}
              obstacles={prisesJeu}
              positions={positions}
              chocolat={chocolatEnScene(cochons, idChocolat)}
              secousses={secousses}
              mouvementReduit={mouvementReduit}
              onDepart={setDepartJeu}
            />
          )}
        </GestionQualite>
      </ContexteSecousses.Provider>
    </ContexteForme.Provider>
  );
}

/**
 * Soleil doux : ombres floues filtrées par la carte graphique (PCF, bords lisses, pas de
 * gros pixels), carte d'ombre et flou selon la qualité. Les ombres « PCSS » ont été retirées :
 * sur téléphone, elles laissaient des carrés clairs et des bords en escalier sous les cochons.
 */
export function Soleil({
  palette,
  ile,
  decalage,
}: {
  palette: Palette;
  ile: Ile;
  decalage: { x: number; z: number };
}) {
  const q = useQualite();
  // La carte d'ombre couvre toute l'île (7 unités de chaque côté pour la ferme de départ). Avec
  // des bandes, la lumière et sa cible glissent avec le milieu de l'île (`decalage`).
  const demi = 7 * (ile.cote / ileDeTaille(TAILLE_DEPART).cote);
  const { x: dx, z: dz } = decalage;
  const lumiere = useRef<DirectionalLight>(null);
  useLayoutEffect(() => {
    const l = lumiere.current;
    if (!l) return;
    l.target.position.set(dx, 0, dz);
    l.target.updateMatrixWorld();
  }, [dx, dz]);
  useEffect(() => {
    const l = lumiere.current;
    if (!l) return;
    // Nouvelle taille de carte d'ombre : l'ancienne est libérée, Three.js la recrée.
    l.shadow.mapSize.set(q.ombre, q.ombre);
    l.shadow.map?.dispose();
    l.shadow.map = null;
  }, [q.ombre]);
  useEffect(() => {
    // Nouvelle taille d'île : le cadre de la carte d'ombre suit.
    lumiere.current?.shadow.camera.updateProjectionMatrix();
  }, [demi]);
  return (
    <>
      <directionalLight
        ref={lumiere}
        position={[-4 + dx, 10, 6 + dz]}
        intensity={2.0}
        color={palette.lumiere.soleil}
        castShadow
        shadow-camera-layers-mask={CALQUES_SOLEIL}
        shadow-camera-left={-demi}
        shadow-camera-right={demi}
        shadow-camera-top={demi}
        shadow-camera-bottom={-demi}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={q.rayonOmbre}
        shadow-intensity={0.6}
      />
    </>
  );
}
