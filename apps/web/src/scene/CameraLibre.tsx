import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type Camera, type PerspectiveCamera } from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { HAUT_COCHON, type Positions } from './CochonPromeneur';

/** Angle vertical (depuis la verticale) : ni vue de dessus, ni vue rasante. */
export const ANGLE_MIN = (25 * Math.PI) / 180;
export const ANGLE_MAX = (65 * Math.PI) / 180;
/**
 * Champ de vision vertical de la caméra en perspective : très étroit, comme un téléobjectif.
 * L'image est presque isométrique (le sol reste droit, le fond de l'île n'est pas écrasé, le
 * devant pas gonflé), mais garde un peu de profondeur. 30° déformait l'île sur téléphone
 * (retour de Fabio du 12 décembre 2026).
 */
export const FOV_PRAIRIE = 20;
/** Zoom permis (rapprochement), par rapport à la distance de départ choisie par l'interface. */
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 2.5;
/** Vitesse du retour doux de la distance quand on recentre (par seconde). */
const VITESSE_RETOUR = 5;
/** Vitesse du zoom amorti (molette, pincement) : le zoom glisse au lieu de sauter. */
const VITESSE_ZOOM = 9;

/**
 * Prochaine distance de la caméra : elle rejoint `cible` en douceur (amorti exponentiel,
 * indépendant du nombre d'images par seconde) et s'y pose quand l'écart devient invisible.
 */
export function distanceAmortie(
  actuelle: number,
  cible: number,
  delta: number,
  vitesse: number,
): number {
  const suivante = actuelle + (cible - actuelle) * (1 - Math.exp(-Math.min(delta, 0.1) * vitesse));
  return Math.abs(cible - suivante) < 0.002 * Math.abs(cible) ? cible : suivante;
}

/**
 * Distance caméra-cible qui montre `pixelsParUnite` pixels CSS par unité de la scène au niveau
 * de la cible, pour un canvas de `hauteur` px (équivalent perspective d'un zoom orthographique).
 */
export function distancePourEchelle(pixelsParUnite: number, hauteur: number, fov = FOV_PRAIRIE) {
  return hauteur / (2 * Math.tan((fov * Math.PI) / 360) * Math.max(pixelsParUnite, 1e-3));
}

/** Clé posée par l'interface sur `camera.userData` : distance de départ (unités). */
export const CLE_DISTANCE_DEPART = 'distanceDepart';

/** Distance de départ posée par l'interface sur la caméra, ou NaN si absente. */
export function distanceDepartDe(camera: Camera): number {
  const d: unknown = camera.userData[CLE_DISTANCE_DEPART];
  return typeof d === 'number' ? d : Number.NaN;
}

/**
 * Place du menu en cercle autour du cochon d'Inde choisi (px CSS), à garder d'accord avec
 * `ui/MenuCochon.tsx` (MESURES_MENU, DECALAGE_CENTRE, HAUT_RESERVE) et `style.css`.
 */
export const PLACE_MENU = {
  /**
   * Au-dessus du centre du cercle : haut des boutons du haut (libellé compris, 149 px pour le menu
   * à sept boutons de rayon 148) + écart + fiche du cochon d'Inde (152 px depuis J2 : sexe et race).
   */
  dessus: 149 + 22 + 152,
  /** Sous le centre : rayon + demi-bouton + libellé. */
  dessous: 148 + 32 + 30,
  /** Le centre du cercle est sous le haut de la tête de tant de px. */
  sousLaTete: 22,
  /** Ligne du haut (Piquou, réglages) et marge du bas. */
  hautReserve: 80,
  margeBas: 8,
  /** Diamètre maximal du cochon d'Inde à l'écran : il tient bien dans l'anneau (vu par Fabio, 180 était trop gros). */
  diametreCochon: 110,
} as const;

/** Diamètre du cochon d'Inde (unités de la scène, barre de santé comprise). */
export const DIAMETRE_COCHON = 1.4;
/** Vitesse du glissé de la caméra vers le cochon d'Inde choisi (par seconde). */
const VITESSE_SUIVI = 4;

/**
 * Hauteur à l'écran (px depuis le haut du canvas) où poser le haut de la tête du cochon d'Inde
 * choisi pour que tout le menu (fiche au-dessus, boutons autour) tienne à l'écran, centré sur lui.
 * Si l'écran est trop bas pour tout montrer, la fiche (en haut) passe en premier.
 */
export function hauteurTeteVoulue(hauteur: number, place = PLACE_MENU): number {
  const centreMin = place.hautReserve + place.dessus;
  const centreMax = hauteur - place.margeBas - place.dessous;
  const centre = centreMax >= centreMin ? (centreMin + centreMax) / 2 : centreMin;
  return centre - place.sousLaTete;
}

/**
 * Distance minimale de la caméra pour que le cochon d'Inde (diamètre `diametreMonde` unités)
 * tienne dans l'anneau du menu (`diametrePx` px) sur un canvas de `hauteur` px.
 */
export function distancePourTenir(
  diametreMonde: number,
  diametrePx: number,
  hauteur: number,
  fov = FOV_PRAIRIE,
): number {
  return distancePourEchelle(diametrePx / diametreMonde, hauteur, fov);
}

type Controles = MapControls;

interface Props {
  /**
   * Recul de la caméra pour la taille de la ferme (`reculPourTaille` de Prairie.tsx) : 1 pour la
   * ferme de départ. L'interface cadre la ferme de départ ; la distance de départ et les limites
   * de zoom sont multipliées par ce recul, et la caméra recule en douceur quand la ferme grandit.
   */
  recul?: number | undefined;
  /** Change de valeur → retour doux à la vue de départ (azimut, angle et distance initiaux). */
  recentrer?: number | undefined;
  mouvementReduit: boolean;
  /**
   * Cochon d'Inde choisi (menu ouvert) et positions de tous : la caméra glisse pour le poser au
   * centre du menu en cercle, et recule si besoin pour qu'il tienne dans l'anneau. `null` :
   * retour doux au centre de la ferme.
   */
  suivi?: { id: string | null; positions: { current: Positions } } | undefined;
  /**
   * Monde plus grand : la vue glisse jusqu'à ce point du sol (x, z), sans changer le zoom ni
   * l'angle (toucher une zone la centre). Un nouvel objet relance le glissé.
   */
  vers?:
    | {
        x: number;
        z: number;
        /** La zone touchée : si la vue la regarde déjà, elle ne bouge pas. */
        zone?: { xMin: number; xMax: number; zMin: number; zMax: number } | undefined;
      }
    | null
    | undefined;
  /**
   * Monde plus grand : rectangle du sol (île et zones) où doit rester le point regardé ; le
   * glissé du doigt s'y arrête. Absent : pas de borne.
   */
  bornes?: { xMin: number; xMax: number; zMin: number; zMax: number } | undefined;
}

/**
 * Le point (x, z) ramené dans le rectangle `bornes` (inchangé sans bornes). La vue peut aller
 * jusqu'au bord de l'île, pas au-delà.
 */
export function dansBornes(
  x: number,
  z: number,
  bornes?: { xMin: number; xMax: number; zMin: number; zMax: number },
): { x: number; z: number } {
  if (!bornes) return { x, z };
  return {
    x: Math.min(Math.max(x, bornes.xMin), bornes.xMax),
    z: Math.min(Math.max(z, bornes.zMin), bornes.zMax),
  };
}

interface Etat {
  /** Centre de la ferme (cible de départ des contrôles). */
  centre: Vector3 | null;
  /** Distance posée par l'interface (userData.distanceDepart), pour la ferme de départ. */
  distanceInterface: number;
  /** Recul appliqué pour la taille de la ferme. */
  recul: number;
  /** Distance de référence : celle de l'interface × le recul pour la taille de la ferme. */
  distanceDepart: number;
  azimut: number;
  polaire: number;
  angles: boolean;
  retour: boolean;
  /** Distance affichée (amortie) et distance visée par le joueur. NaN : à relire sur la caméra. */
  lisse: number;
  cible: number;
  /**
   * Point regardé par le joueur hors du suivi d'un cochon d'Inde (là où il a glissé la vue) : la
   * vue y revient quand le menu se ferme. `null` : à relire sur les contrôles.
   */
  repos: Vector3 | null;
  /** Vrai tant que la vue revient à `repos` (après un suivi) ou glisse vers une zone touchée. */
  glisse: boolean;
  /** Vrai pendant le suivi d'un cochon d'Inde (au moins une image). */
  suit: boolean;
  /** Vrai tant que les angles reviennent à ceux de départ (Recentrer). */
  retourAngles: boolean;
}

/**
 * Prochains angles (azimut, polaire) en allant de `de` vers `vers` en douceur : l'azimut prend le
 * plus court chemin (on ne fait jamais un tour entier). `fini` : arrivés.
 */
export function tournerVers(
  de: { azimut: number; polaire: number },
  vers: { azimut: number; polaire: number },
  k: number,
): { azimut: number; polaire: number; fini: boolean } {
  let da = (vers.azimut - de.azimut) % (2 * Math.PI);
  if (da > Math.PI) da -= 2 * Math.PI;
  if (da < -Math.PI) da += 2 * Math.PI;
  const dp = vers.polaire - de.polaire;
  if (Math.abs(da) < 1e-3 && Math.abs(dp) < 1e-3) return { ...vers, fini: true };
  return { azimut: de.azimut + da * k, polaire: de.polaire + dp * k, fini: false };
}

/**
 * Caméra libre de la Prairie (caméra en perspective, focale étroite) : un doigt (ou le clic
 * gauche) glisse la vue, deux doigts (ou la molette) zooment vers l'endroit pincé et tournent à
 * 360° (clic droit : tourner). Amorti doux, angles, distance et point regardé bornés. La distance de départ
 * reste celle posée par l'interface : si l'interface la change (nouvelle taille d'écran), elle
 * devient la nouvelle référence.
 */
export function CameraLibre({ recul = 1, recentrer, mouvementReduit, suivi, vers, bornes }: Props) {
  const controles = useRef<Controles>(null);
  const tmp = useRef({ voulue: new Vector3(), haut: new Vector3(), pas: new Vector3() });
  const etat = useRef<Etat>({
    centre: null,
    distanceInterface: Number.NaN,
    recul: 1,
    distanceDepart: Number.NaN,
    azimut: 0,
    polaire: 0,
    angles: false,
    retour: false,
    lisse: Number.NaN,
    cible: Number.NaN,
    repos: null,
    glisse: false,
    suit: false,
    retourAngles: false,
  });

  // Recentrer : seulement quand la valeur change (pas au premier affichage).
  const precedent = useRef(recentrer);
  useEffect(() => {
    if (recentrer === precedent.current) return;
    precedent.current = recentrer;
    const c = controles.current;
    const e = etat.current;
    if (!c || !e.angles) return;
    // Les angles de départ reviennent en douceur (voir `tournerVers`), la distance aussi.
    e.retourAngles = true;
    e.retour = true;
    // La vue revient aussi sur la ferme (monde plus grand : on a pu glisser ailleurs).
    if (e.centre) {
      e.repos = e.centre.clone();
      e.glisse = true;
    }
  }, [recentrer]);

  // Toucher une zone : la vue glisse jusqu'à son centre (même zoom, même angle).
  useEffect(() => {
    if (!vers) return;
    const e = etat.current;
    const c = controles.current;
    if (!c) return;
    const z = vers.zone;
    const t = c.target;
    if (z && !e.suit && t.x >= z.xMin && t.x <= z.xMax && t.z >= z.zMin && t.z <= z.zMax) return;
    const p = dansBornes(vers.x, vers.z, bornes);
    e.repos = new Vector3(p.x, c.target.y, p.z);
    e.glisse = true;
    // `bornes` est lu au moment du toucher.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vers]);

  // Avant OrbitControls : lit la vue de départ et repère une distance posée par l'interface.
  useFrame(({ camera }) => {
    const c = controles.current;
    if (!c) return;
    const e = etat.current;
    if (!e.angles) {
      const dx = camera.position.x - c.target.x;
      const dy = camera.position.y - c.target.y;
      const dz = camera.position.z - c.target.z;
      const r = Math.hypot(dx, dy, dz);
      e.azimut = Math.atan2(dx, dz);
      e.polaire = Math.acos(Math.min(1, Math.max(-1, dy / (r || 1))));
      e.angles = true;
    }
    const d = distanceDepartDe(camera);
    if (Number.isFinite(d) && d !== e.distanceInterface) {
      e.distanceInterface = d;
      e.recul = recul;
      e.distanceDepart = d * recul;
      c.minDistance = e.distanceDepart / ZOOM_MAX;
      c.maxDistance = e.distanceDepart / ZOOM_MIN;
      e.retour = false;
      // L'interface a replacé la caméra pour la ferme de départ (nouvelle taille d'écran) : elle
      // recule pour la ferme affichée, sans amorti pour ce saut.
      if (recul !== 1) {
        camera.position.sub(c.target).multiplyScalar(recul).add(c.target);
        camera.updateMatrixWorld();
      }
      e.lisse = Number.NaN;
    } else if (Number.isFinite(d) && recul !== e.recul) {
      // La ferme vient de grandir (ou rapetisser) : la vue de départ et les limites suivent, et la
      // caméra recule en douceur d'autant (le zoom choisi par le joueur est gardé).
      const k = recul / e.recul;
      e.recul = recul;
      e.distanceDepart = d * recul;
      c.minDistance = e.distanceDepart / ZOOM_MAX;
      c.maxDistance = e.distanceDepart / ZOOM_MIN;
      if (Number.isFinite(e.cible))
        e.cible = Math.min(Math.max(e.cible * k, c.minDistance), c.maxDistance);
    }
  }, -2);

  // Recentrer : les angles de départ reviennent en douceur (avant les contrôles).
  useFrame(({ camera }, delta) => {
    const c = controles.current;
    const e = etat.current;
    if (!c || !e.retourAngles) return;
    const ecart = camera.position.clone().sub(c.target);
    const r = ecart.length() || 1;
    const de = {
      azimut: Math.atan2(ecart.x, ecart.z),
      polaire: Math.acos(Math.min(1, Math.max(-1, ecart.y / r))),
    };
    const k = mouvementReduit ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * VITESSE_RETOUR);
    const a = tournerVers(de, { azimut: e.azimut, polaire: e.polaire }, k);
    if (a.fini) e.retourAngles = false;
    camera.position.set(
      c.target.x + r * Math.sin(a.polaire) * Math.sin(a.azimut),
      c.target.y + r * Math.cos(a.polaire),
      c.target.z + r * Math.sin(a.polaire) * Math.cos(a.azimut),
    );
    camera.updateMatrixWorld();
  }, -2);

  // Suivi du cochon d'Inde choisi : la cible des contrôles et la caméra glissent ensemble (les
  // angles ne changent pas), jusqu'à poser le cochon au centre du menu en cercle. Sans suivi, la
  // vue reste où le joueur l'a glissée ; elle y revient quand le menu se ferme, et glisse vers
  // une zone touchée (`vers`). Le point regardé reste dans `bornes`.
  useFrame(({ camera, size }, delta) => {
    const c = controles.current;
    if (!c) return;
    const e = etat.current;
    e.centre ??= c.target.clone();
    e.repos ??= c.target.clone();
    const { voulue, haut, pas } = tmp.current;
    const id = suivi?.id ?? null;
    const p = id ? suivi?.positions.current.get(id) : undefined;
    if (p) {
      if (!e.suit) {
        // Début du suivi : on retiendra où était la vue (sauf si elle glissait déjà ailleurs).
        if (!e.glisse) e.repos.copy(c.target);
        e.glisse = true;
        e.suit = true;
      }
      const fov = (camera as PerspectiveCamera).fov || FOV_PRAIRIE;
      // Recule si le cochon d'Inde ne tiendrait pas dans l'anneau de boutons.
      const dMin = distancePourTenir(DIAMETRE_COCHON, PLACE_MENU.diametreCochon, size.height, fov);
      if (Number.isFinite(e.cible) && e.cible < dMin) {
        e.cible = Math.min(dMin, c.maxDistance);
        e.retour = false;
      }
      // La cible des contrôles est vue au centre du canvas (décalé vers le bas en portrait).
      const vue = (camera as PerspectiveCamera).view;
      const yCentre = size.height / 2 - (vue?.enabled ? vue.offsetY : 0);
      const distance = Number.isFinite(e.cible) ? e.cible : camera.position.distanceTo(c.target);
      const pxParUnite = size.height / (2 * Math.tan((fov * Math.PI) / 360) * distance);
      // Monter la caméra (et sa cible) de s unités fait descendre la ferme de s × pxParUnite px.
      haut.setFromMatrixColumn(camera.matrixWorld, 1);
      const s = (hauteurTeteVoulue(size.height) - yCentre) / pxParUnite;
      voulue.set(p.x, HAUT_COCHON, p.z).addScaledVector(haut, s);
    } else {
      e.suit = false;
      if (!e.glisse) {
        // Le joueur glisse la vue : elle reste là, dans les bornes.
        const b = dansBornes(c.target.x, c.target.z, bornes);
        if (b.x !== c.target.x || b.z !== c.target.z) {
          pas.set(b.x - c.target.x, 0, b.z - c.target.z);
          c.target.add(pas);
          camera.position.add(pas);
          camera.updateMatrixWorld();
        }
        e.repos.copy(c.target);
        return;
      }
      voulue.copy(e.repos);
    }
    const k = mouvementReduit ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * VITESSE_SUIVI);
    pas.subVectors(voulue, c.target).multiplyScalar(k);
    if (pas.lengthSq() < 1e-10) {
      if (!p) e.glisse = false;
      return;
    }
    c.target.add(pas);
    camera.position.add(pas);
    camera.updateMatrixWorld();
  }, -1);

  // Après les contrôles : retour doux de la distance de départ, recul pour le menu en cercle.
  // Le zoom du joueur (molette, pincé) est pris tel quel : il va vers l'endroit pincé, et le
  // recaler autour du point regardé ferait glisser cet endroit sous les doigts.
  useFrame(({ camera }, delta) => {
    const e = etat.current;
    const c = controles.current;
    if (!c) return;
    const actuelle = camera.position.distanceTo(c.target);
    if (!Number.isFinite(e.lisse)) {
      e.lisse = actuelle;
      e.cible = actuelle;
    }
    if (Math.abs(actuelle - e.lisse) > 1e-6 * e.lisse) {
      e.lisse = actuelle;
      e.cible = Math.min(Math.max(actuelle, c.minDistance), c.maxDistance);
    }
    if (e.retour && Number.isFinite(e.distanceDepart)) e.cible = e.distanceDepart;
    const suivante = mouvementReduit
      ? e.cible
      : distanceAmortie(e.lisse, e.cible, delta, e.retour ? VITESSE_RETOUR : VITESSE_ZOOM);
    if (e.retour && suivante === e.cible) e.retour = false;
    e.lisse = suivante;
    if (Math.abs(suivante - actuelle) < 1e-6 * suivante) return;
    camera.position
      .sub(c.target)
      .multiplyScalar(suivante / (actuelle || 1))
      .add(c.target);
    camera.updateMatrixWorld();
  });

  // Contrôles de three.js (MapControls) : celui de three-stdlib ne zoome pas vers l'endroit
  // pincé, seulement vers la molette. Branchés sur le canvas, contrôles par défaut de la scène
  // (GestePlacement les coupe pendant un déplacement d'objet).
  const camera = useThree((st) => st.camera);
  const dom = useThree(
    (st) => (st.events.connected as HTMLElement | undefined) ?? st.gl.domElement,
  );
  const set = useThree((st) => st.set);
  const lire = useThree((st) => st.get);
  const controles3 = useMemo(() => new MapControls(camera), [camera]);
  controles.current = controles3;
  useLayoutEffect(() => {
    const c = controles3;
    // Monde plus grand (prototype validé par Fabio) : un doigt (ou le clic gauche) glisse la vue
    // au ras du sol ; deux doigts zooment vers l'endroit pincé et tournent à 360° (clic droit :
    // tourner ; molette : zoomer vers le curseur).
    c.screenSpacePanning = false;
    c.zoomToCursor = true;
    c.enableDamping = !mouvementReduit;
    c.dampingFactor = 0.06;
    c.rotateSpeed = 0.7;
    c.zoomSpeed = 0.8;
    c.minPolarAngle = ANGLE_MIN;
    c.maxPolarAngle = ANGLE_MAX;
  }, [controles3, mouvementReduit]);
  useEffect(() => {
    const c = controles3;
    c.connect(dom);
    const debut = () => {
      // Le joueur reprend la main : le retour automatique et les glissés s'arrêtent.
      etat.current.retour = false;
      etat.current.glisse = false;
      etat.current.retourAngles = false;
    };
    c.addEventListener('start', debut);
    const avant = lire().controls;
    set({ controls: c });
    return () => {
      c.removeEventListener('start', debut);
      c.dispose();
      set({ controls: avant });
    };
  }, [controles3, dom, set, lire]);
  useFrame((_, delta) => {
    if (controles3.enabled) controles3.update(delta);
  }, -1);

  return null;
}
