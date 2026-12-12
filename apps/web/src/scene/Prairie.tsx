import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import type {
  AchatId,
  CaseZone,
  ZoneId,
  Heros,
  NourritureId,
  TypeId,
  VillageoisId,
  VISAGES,
} from '@foliii/content';
import { identite } from './identite';
import { Ambiance } from './Ambiance';
import { Ciel } from './Ciel';
import { RenduMaquette } from './RenduMaquette';
import { CameraLibre } from './CameraLibre';
import {
  CochonPromeneur,
  SEUIL_GLISSE,
  type PositionEcran,
  type Positions,
} from './CochonPromeneur';
import { BarreSante } from './BarreSante';
import { Fleurs, HAUT_CABANE, Menage, Saletes, Sol } from './Decor';
import { CabaneModele, ClotureModele, OmbreCabane, PiquouModele } from './DecorModeles';
import { ObjetPose, ObjetsRepas, Surbrillance } from './Placement3D';
import { Constructions } from './Constructions3D';
import { SolZones } from './SolZones';
import { CloturePre, departsPre, promenadePre } from './Pre';
import { Brume } from './Brume';
import { centreRect, englobant, rectZone, type RectZone } from './zonesPlan';
import {
  casesOccupees,
  cheminEnScene,
  cleCase,
  placementDepart,
  poseObjet,
  tuilesDuChemin,
  type DeplacementEnScene,
  type PlacementEnScene,
} from './placementScene';
import { GEO, MAT_INVISIBLE } from './partage';
import { PALETTES, type Palette } from './palettes';
import { Fige } from './Fige';
import { CALQUES_SOLEIL } from './Modele';
import { GestionQualite, useQualite } from './Qualite';
import { NidDouillet } from './NidDouillet';
import { dormeurs, type NidEnScene } from './nidScene';
import { TAILLE_DEPART, departs, echelleFoule, ileDeTaille, placesNid, planDe } from './plan';
import { ContexteTaille } from './planContexte';
import { Marche } from './Marche';
import { BoiteAuxLettres, OmbresBoite } from './BoiteAuxLettres';
import { NIVEAUX_CABANE, cabaneLocale, tailleDeNiveau, zoneCabane } from './cabaneScene';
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
   * bulle dessinée qui flotte au-dessus du cochon d'Inde, puis s'efface. `null` ou absente : rien.
   */
  envie?: NourritureId | null | undefined;
  /**
   * J3 : change de valeur (compteur, horodatage…) → saut de joie (« popcorning ») : trois petits
   * bonds et un tour rapide. À changer quand l'envie est satisfaite. Rien au premier affichage.
   */
  joie?: number | undefined;
  /**
   * Monde plus grand : il vit au pré des copains (zone `enclos`, `marche.pre`) et s'y promène.
   * Il y apparaît (ou en revient) avec un petit ressort.
   */
  enclos?: boolean | undefined;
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
  /** Appui sur la cabane (zone généreuse, barre comprise) : la nettoyer. Sinon, la cabane compte comme le décor. */
  onCabane?: (() => void) | undefined;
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
   * Appui sur le nid douillet, dans tous ses états (zone généreuse, barre comprise) :
   * l'interface ouvre le menu du nid. Absent : le nid compte comme le décor.
   */
  onToucherNid?: (() => void) | undefined;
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
   * Monde plus grand : appui sur la brume (`marche.brume`) : l'interface ouvre la carte d'achat
   * de la zone, collée sur cette case. Absent : la brume se voit mais ne se touche pas.
   */
  onToucherBrume?: ((id: ZoneId, zone: CaseZone) => void) | undefined;
}

export type { NidEnScene, DepartEnScene, MarcheEnScene, DeplacementEnScene, PlacementEnScene };

/**
 * Encombrement à l'écran de la Prairie vue en isométrique, en unités de la scène, pour une ferme
 * de côté `taille` (île de taille + 2 cases) : largeur et hauteur.
 */
export function encombrementEcran(taille = TAILLE_DEPART): { largeur: number; hauteur: number } {
  const { cote } = ileDeTaille(taille);
  return { largeur: cote * Math.SQRT2 + 0.9, hauteur: 8.6 * (cote / TAILLE_DEPART) };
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
  const a = encombrementEcran(TAILLE_DEPART);
  const b = encombrementEcran(taille);
  return Math.max(b.largeur / a.largeur, b.hauteur / a.hauteur);
}

/**
 * Ensemble de clés « i,j » depuis leur liste jointe par « ; » (vide : aucune), même référence
 * tant que la liste ne change pas.
 */
function useEnsembleDeCles(cle: string): ReadonlySet<string> {
  return useMemo(() => new Set(cle === '' ? [] : cle.split(';')), [cle]);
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
  onSelection,
  onCabane,
  immobileId = null,
  onPositionEcran,
  recentrer,
  mouvementReduit = false,
  nid = null,
  onToucherNid,
  marche = null,
  departs: departsEnCours,
  onToucherVillageois,
  onToucherEmplacement,
  deplacement = null,
  boite = null,
  onToucherBoite,
  onToucherBrume,
}: PrairieProps): JSX.Element {
  const palette = PALETTES.prairie;
  const positions = useRef<Positions>(new Map());
  const niveauCabane = marche?.niveauCabane ?? 1;
  // Côté de la grille : `tailleGrille(ferme)` (via marcheEnScene), sinon celui du niveau de cabane.
  const taille = marche?.tailleGrille ?? tailleDeNiveau(niveauCabane);
  const plan = planDe(taille);
  // Zones de terrain achetées (monde plus grand) : même référence tant qu'elles ne changent pas.
  const cleZones = (marche?.zones ?? []).map((z) => `${z.colonne},${z.rangee}`).join(';');
  const zones = useMemo(
    () =>
      cleZones === ''
        ? []
        : cleZones.split(';').map((k) => {
            const [colonne, rangee] = k.split(',').map(Number);
            return { colonne: colonne!, rangee: rangee! };
          }),
    [cleZones],
  );
  // L'île entière (ferme et zones) : la vue reste au-dessus, toucher une zone la centre.
  const rectsIle = useMemo(
    () => [{ colonne: 0, rangee: 0 }, ...zones].map((z) => rectZone(z, plan.taille)),
    [zones, plan.taille],
  );
  // La vue peut aussi aller au-dessus de la brume (la prochaine zone à acheter).
  const brumeCol = marche?.brume?.zone.colonne;
  const brumeRang = marche?.brume?.zone.rangee;
  const bornes = useMemo(
    () =>
      englobant(
        brumeCol === undefined || brumeRang === undefined
          ? rectsIle
          : [...rectsIle, rectZone({ colonne: brumeCol, rangee: brumeRang }, plan.taille)],
      ),
    [rectsIle, brumeCol, brumeRang, plan.taille],
  );
  const [vers, setVers] = useState<{ x: number; z: number; zone: RectZone } | null>(null);
  const placement = marche?.placement ?? placementDepart(marche?.emplacements, plan.taille);
  // Cases prises par les objets, la cabane comprise (les promenades des cochons d'Inde les
  // contournent), et pavés du chemin de la porte de la cabane au portillon (game-core
  // `cheminCabane` ; pendant un déplacement accepté, tel qu'il serait avec cette pose).
  const clePrises = [...casesOccupees(placement, plan.taille)].sort().join(';');
  const chemin = cheminEnScene(placement, deplacement, plan.taille);
  const tuilesChemin = tuilesDuChemin(chemin, plan.taille);
  // Ce qui cache l'herbe haute, les cailloux, les fleurs et la saleté : les objets posés et les
  // pavés du chemin.
  const cleCaches = [...new Set([...casesOccupees(placement, plan.taille), ...chemin.map(cleCase)])]
    .sort()
    .join(';');
  // Mêmes références tant que les cases ne changent pas.
  const prises = useEnsembleDeCles(clePrises);
  const caches = useEnsembleDeCles(cleCaches);
  // Côté d'avant : quand la ferme grandit, l'anneau neuf de dalles pousse en douceur.
  const [tailles, setTailles] = useState({ actuelle: taille, avant: taille });
  if (tailles.actuelle !== taille) setTailles({ actuelle: taille, avant: tailles.actuelle });
  const points = useMemo(
    () => departs(cochons.length, planDe(taille).enclos),
    [cochons.length, taille],
  );
  // Cochons d'Inde présents au premier affichage (non vide) : ceux qui arrivent ensuite (les
  // bébés) apparaissent avec un petit ressort.
  const [presents, setPresents] = useState<ReadonlySet<string> | null>(null);
  if (presents === null && cochons.length > 0) {
    setPresents(new Set(cochons.map((c) => identite(c).id)));
  }
  const parents = dormeurs(nid);
  // Monde plus grand : le pré des copains (zone `enclos`), s'il est acheté.
  const pre = marche?.pre ?? null;
  const promenadePreZone = pre ? promenadePre(pre, plan.taille) : null;
  const copainsPre = cochons
    .filter((c) => c.enclos === true && !(parents?.includes(identite(c).id) ?? false))
    .map((c) => identite(c).id);
  // Qui était au pré au premier affichage : ceux qui y vont (ou en reviennent) ensuite y
  // apparaissent avec un petit ressort.
  const [preDepart, setPreDepart] = useState<ReadonlySet<string> | null>(null);
  if (preDepart === null && cochons.length > 0) setPreDepart(new Set(pre ? copainsPre : []));
  // Places des parents dans le nid, à sa pose courante (le nid occupé ne se déplace pas).
  const poseNid = poseObjet('nid', placement, null, plan.taille);
  const places = placesNid(poseNid.x, poseNid.z);
  const foule = echelleFoule(cochons.length);
  const curseurCabane = useRef(false);
  // La cabane dans le repère de son emprise : l'`ObjetPose` la pose et la tourne (étape B).
  const cabane = cabaneLocale(niveauCabane);
  const zone = zoneCabane(cabane);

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
    // Monde plus grand : toucher une zone (ou la ferme) la centre, sans changer le zoom.
    const zone = rectsIle.find(
      (r) =>
        ev.point.x >= r.xMin &&
        ev.point.x <= r.xMax &&
        ev.point.z >= r.zMin &&
        ev.point.z <= r.zMax,
    );
    if (zone && zones.length > 0) setVers({ ...centreRect(zone), zone });
  };

  const appuiCabane = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onCabane) onCabane();
    else onSelection(null);
  };

  return (
    <ContexteTaille.Provider value={plan.taille}>
      <GestionQualite>
        <CameraLibre
          recul={reculPourTaille(plan.taille)}
          recentrer={recentrer}
          mouvementReduit={mouvementReduit}
          suivi={{ id: immobileId, positions }}
          vers={vers}
          bornes={bornes}
        />
        <Ciel palette={palette} />
        <RenduMaquette palette={palette} />
        <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.4]} />
        <Soleil palette={palette} taille={plan.taille} />
        {/* Nouvelle taille : le décor figé est refait (fusion au montage). */}
        <Fige key={plan.taille}>
          <Sol
            palette={palette}
            depuis={tailles.avant}
            chemin={tuilesChemin}
            immobile={mouvementReduit}
          />
        </Fige>
        {/* Monde plus grand : le sol des zones collées à la ferme, refait si elles changent. */}
        <Fige key={`zones|${plan.taille}|${cleZones}`}>
          <SolZones palette={palette} zones={zones} taille={plan.taille} />
        </Fige>
        {/* Fleurs : refusionnées quand un objet ou le chemin les cache ailleurs. */}
        <Fige key={`${plan.taille}|${cleCaches}`}>
          <Fleurs palette={palette} caches={caches} />
        </Fige>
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
          {/* La cabane se déplace (étape B) : posée à sa pose, soulevée pendant un déplacement. */}
          <ObjetPose
            objet="cabane"
            sol={<OmbreCabane palette={palette} cabane={cabane} />}
            palette={palette}
            placement={placement}
            deplacement={deplacement}
            mouvementReduit={mouvementReduit}
          >
            <CabaneModele palette={palette} niveau={niveauCabane} immobile={mouvementReduit} />
            {/* Zone d'appui invisible : l'emprise du modèle affiché, plus large (doigts d'enfant). */}
            <mesh
              name="zone-cabane"
              geometry={GEO.cube}
              material={MAT_INVISIBLE}
              scale={[zone.largeur, zone.hauteur, zone.profondeur]}
              position={[zone.x, zone.hauteur / 2, zone.z]}
            />
            {sale && <Menage palette={palette} cabane={cabane} immobile={mouvementReduit} />}
            {propreteCabane !== undefined && (
              <group position={[cabane.x, 0, cabane.z]}>
                <BarreSante
                  sante={propreteCabane}
                  palette={palette}
                  tete={cabane.hauteur + HAUT_CABANE - NIVEAUX_CABANE[0]!.hauteur}
                  largeur={LARGEUR_BARRE_CABANE}
                />
              </group>
            )}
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
          <PiquouModele
            palette={palette}
            position={[0, 0, 0]}
            immobile={mouvementReduit}
            ombre={false}
          />
        </ObjetPose>
        {sale && <Saletes palette={palette} caches={prises} />}
        <NidDouillet
          palette={palette}
          nid={nid}
          onToucher={onToucherNid}
          onAutre={() => onSelection(null)}
          placement={placement}
          deplacement={deplacement}
          mouvementReduit={mouvementReduit}
        />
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
        {pre && <CloturePre zone={pre} taille={plan.taille} />}
        {marche?.brume && (
          <Brume
            brume={marche.brume}
            taille={plan.taille}
            palette={palette}
            onToucher={
              onToucherBrume && marche.brume
                ? () => onToucherBrume(marche.brume!.id, marche.brume!.zone)
                : undefined
            }
          />
        )}
        {cochons.map((cochon, index) => {
          const { id } = identite(cochon);
          const place = parents ? parents.indexOf(id) : -1;
          const auNid = place === 0 || place === 1 ? places[place] : null;
          // Monde plus grand : les copains du pré s'y promènent (au nid, ils sont à la ferme).
          const auPre = promenadePreZone !== null && cochon.enclos === true && auNid === null;
          const rangPre = auPre ? copainsPre.indexOf(id) : -1;
          const nouveau = presents !== null && !presents.has(id);
          const changeDeCoin = presents !== null && auPre !== (preDepart?.has(id) ?? false);
          return (
            <CochonPromeneur
              key={auPre ? `${id}|pre` : id}
              cochon={cochon}
              index={index}
              depart={
                auPre && promenadePreZone
                  ? (departsPre(promenadePreZone, copainsPre.length)[rangPre] ?? [0, 0])
                  : (points[index] ?? [0, 0])
              }
              palette={palette}
              selectionne={id === selectionId}
              onSelection={onSelection}
              positions={positions}
              mouvementReduit={mouvementReduit}
              immobile={id === immobileId}
              onPositionEcran={onPositionEcran}
              auNid={auNid}
              apparition={nouveau || changeDeCoin}
              foule={foule}
              obstacles={auPre ? undefined : prises}
              promenade={auPre ? promenadePreZone! : undefined}
            />
          );
        })}
      </GestionQualite>
    </ContexteTaille.Provider>
  );
}

/**
 * Soleil doux : ombres floues filtrées par la carte graphique (PCF, bords lisses, pas de
 * gros pixels), carte d'ombre et flou selon la qualité. Les ombres « PCSS » ont été retirées :
 * sur téléphone, elles laissaient des carrés clairs et des bords en escalier sous les cochons.
 */
function Soleil({ palette, taille }: { palette: Palette; taille: number }) {
  const q = useQualite();
  // La carte d'ombre couvre toute l'île (7 unités de chaque côté pour la ferme de départ).
  const demi = 7 * (ileDeTaille(taille).cote / ileDeTaille(TAILLE_DEPART).cote);
  const lumiere = useRef<DirectionalLight>(null);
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
        position={[-4, 10, 6]}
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
