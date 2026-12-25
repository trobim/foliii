import { useEffect, useRef, useState, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group, type Mesh, type SpriteMaterial } from 'three';
import { BarreSante, PX_HAUT_BARRE, PX_HAUT_BARRE_FINE, unitesParPixel } from './BarreSante';
import { CochonModele } from './CochonModele';
import { Cape, Trainee } from './DecorEspace';
import { FIN_SAUT, echelleVolume, poseSaut, type PoseSaut } from './etirement';
import { avancerTemps } from './tempsContinu';
import { GEO, MAT_INVISIBLE, OmbreDouce, mat, textureEmoji } from './partage';
import { textureEnvie } from './iconesMarche';
import { textureRecolte } from './iconesCultures';
import type { Palette } from './palettes';
import { MARGE_ENCLOS } from './plan';
import { usePlan } from './planContexte';
import {
  pasBloque,
  pasBloqueSerre,
  superpose,
  tropPres,
  type Position,
  type Positions,
} from './voisins';
import { identite } from './identite';
import { surCaseOccupee } from './placementScene';
import type { CochonEnScene } from './Prairie';
import {
  CHANCE_JEU,
  DUREES,
  ENTRE_JEUX,
  PREMIER_JEU,
  VITESSE_COURSE,
  cacheDans,
  faufile,
  hauteurSaut,
  cheminDepuis,
  profilEn,
  surEmprise,
  choisirLieu,
  itineraire,
  segmentLibre,
  type LieuJeu,
  type Point,
} from './jeuxScene';
import type { PointMaison } from './maisonScene';
import { NOURRITURES, VOL_POPCORN as V, type NourritureId, type RecolteId } from '@foliii/content';

/** Vrai pour une nourriture du menu (foin, granulés…), faux pour une récolte (carotte, pomme…). */
const estNourriture = (x: NourritureId | RecolteId): x is NourritureId =>
  NOURRITURES.some((n) => n.id === x);

export type { Position, Positions } from './voisins';

interface Props {
  cochon: CochonEnScene;
  index: number;
  /** Point de départ, distinct pour chaque cochon d'Inde (voir `departs` dans plan.ts). */
  depart: readonly [number, number];
  palette: Palette;
  selectionne: boolean;
  onSelection: (id: string) => void;
  positions: RefObject<Positions>;
  mouvementReduit: boolean;
  /** Menu ouvert sur ce cochon d'Inde : il s'arrête et se tourne vers la caméra. */
  immobile: boolean;
  /** Position à l'écran du haut de la tête (seulement quand `immobile`). */
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
  /**
   * Place au nid douillet (x, z, angle) pendant la sieste : le cochon d'Inde y trottine, s'y
   * blottit et dort (respiration lente, pas de saut ni d'émoji) sans se promener. `null` ou absent : il se promène dans l'enclos.
   */
  auNid?: readonly [number, number, number] | null | undefined;
  /** Vient d'arriver (naissance) : il apparaît avec un petit ressort doux. */
  apparition?: boolean | undefined;
  /** Échelle de foule (`echelleFoule`) : tous rapetissent un peu quand ils sont nombreux. */
  foule?: number | undefined;
  /**
   * Cases prises par les objets déplaçables (clés « i,j », `casesOccupees`) : le cochon d'Inde
   * n'y choisit jamais sa destination et s'arrête avant d'y entrer.
   */
  obstacles?: ReadonlySet<string> | undefined;
  /**
   * Lieux où aller manger, boire et jouer (`lieuxDeJeu`) : de temps en temps, le cochon d'Inde y
   * va de lui-même. Visuel seulement.
   */
  lieux?: readonly LieuJeu[] | undefined;
  /** Qui occupe chaque lieu (clé du lieu → id du cochon d'Inde), partagé : une place par lieu. */
  reserves?: RefObject<Map<string, string>> | undefined;
  /**
   * Jeux en train de se jouer (clé du lieu → sens de la course, ou 1), partagé : la grande roue
   * tourne et la fontaine éclabousse tant qu'un cochon d'Inde y est.
   */
  enAction?: RefObject<Map<string, number>> | undefined;
  /**
   * Cache-cache : ce cochon d'Inde (Chocolat) joue ailleurs. Il est caché, figé, ne se touche
   * plus et libère sa place (les autres ne le contournent plus). Redevenu présent, il reprend là
   * où il était, ou à `retour` s'il est donné (devant la cachette d'où il est sorti), tourné vers
   * la caméra, sans à-coup.
   */
  absent?: boolean | undefined;
  /** Où il réapparaît quand `absent` repasse à faux (x, z). `null` ou absent : là où il était. */
  retour?: readonly [number, number] | null | undefined;
  /**
   * Maison en modules : l'étage regardé (vue par étage, `null` : tout). Dans une pièce d'un étage
   * caché, le cochon d'Inde disparaît en douceur (il revient quand on regarde tout).
   */
  etageVu?: number | null | undefined;
  /**
   * Pouvoir de Popcorn (Espace) : il flotte au-dessus de l'herbe, cape au vent. Il se pose pour
   * jouer, dormir ou quand on le touche. Visuel seulement.
   */
  vole?: boolean | undefined;
}

/** Un jeu en cours : le lieu, le chemin (dans son sens), le point visé, la fin de l'action. */
interface Jeu {
  lieu: LieuJeu;
  /** Itinéraire jusqu'à l'entrée (autour des objets), puis le chemin du lieu. */
  chemin: Point[];
  /** Index de l'entrée du lieu dans `chemin` (avant : on y va). */
  entree: number;
  /** Index du point où se fait l'action (−1 : aucune). */
  arret: number;
  /** Regard pendant l'action, et hauteur sur l'objet (sol tout doux). */
  angle: number;
  hauteur: number;
  /** Fontaine : cabré au bord ; grande roue : sens de la course (voir `CheminJeu`). */
  cabre: number;
  sens: number;
  etape: number;
  /** Fin de l'action à l'arrêt (temps d'animation), `null` en marche. */
  fin: number | null;
  /** Depuis combien de temps (s) un copain lui barre la route. */
  bloque: number;
  /** Pas de côté déjà faits pour contourner un copain. */
  detours: number;
  /** Pièce de la maison : le chemin du lieu (dès l'entrée) et son profil (hauteurs, tunnels). */
  lieuPoints?: readonly Point[] | undefined;
  profil?: PointMaison[] | undefined;
}

/** Un copain barre la route vers le lieu plus longtemps que ça (s) : il fait un pas de côté. */
const PATIENCE = 0.8;
/** En allant à un lieu de jeu, les cochons d'Inde se serrent (fraction de l'écart habituel). */
const SERRE = 0.8;
/** Au-delà de ce nombre de pas de côté, il renonce. */
const DETOURS_MAX = 3;
/** Longueur d'un pas de côté (unités). */
const PAS_DE_COTE = 0.9;

/** La poussière d'étoiles derrière Popcorn quand il vole. */
const SILLAGE = [0, -0.25, -1.1] as const;
const SANS_LIEU: readonly LieuJeu[] = [];
/** Grignoter (manger, boire, ronger) : la tête hoche. */
const HOCHE = { vitesse: 11, angle: 0.13 } as const;
/** Allongé sur le sol tout doux : tassé en hauteur. */
const ALLONGE = 0.8;
/** Petits bonds en courant autour de l'aire de jeu (en tailles de cochon d'Inde). */
const BOND_COURSE = { vitesse: 9, hauteur: 0.16 } as const;

/** Il barbote dans la fontaine : petits bonds et balancement (rad/s, tailles, radians). */
const BARBOTE = { vitesse: 5, hauteur: 0.12, angle: 0.16 } as const;

/** Distance (unités) entre le centre d'un cochon d'Inde et le bord d'une case prise par un objet. */
const MARGE_OBJET = 0.4;
/** Le museau, devant le centre (un cochon d'Inde fait 1,6 unité de long), et sa marge. */
const NEZ = 0.6;
const MARGE_NEZ = 0.1;
/** Sur un itinéraire, il tourne à cette distance avant le coin. */
const VIRAGE = 0.45;
const SANS_OBSTACLE: ReadonlySet<string> = new Set();

/** Position à l'écran, en pixels CSS relatifs au canvas. */
export interface PositionEcran {
  x: number;
  y: number;
  visible: boolean;
}

interface Etat {
  x: number;
  z: number;
  cibleX: number;
  cibleZ: number;
  marche: boolean;
  attente: number;
  angle: number;
}

const VITESSE = 0.75; // unités par seconde : une promenade tranquille
/** Un bébé trotte moins vite qu'un adulte : vitesse × (BEBE_LENT + (1 - BEBE_LENT) × taille). */
const BEBE_LENT = 0.45;
/** Vitesse à laquelle la taille affichée rejoint la taille donnée (par seconde). */
const VITESSE_CROISSANCE = 2;
/** Ressort de l'apparition : amorti et pulsation (une seconde environ, un seul petit rebond). */
const RESSORT = { amorti: 5, pulsation: 9, duree: 1.1 } as const;
const RALENTI_SELECTION = 0.5; // le cochon d'Inde choisi marche moitié moins vite
const PAUSES_REDUITES = 3; // mouvement réduit : pauses trois fois plus longues
const DUREE_SAUT = 0.6;
const DUREE_EMOJI = 1.4;
const DUREE_EMOJI_IMMOBILE = 1;
/**
 * Taille des cochons d'Inde dans la ferme : gros et ronds comme sur les rendus de référence
 * (une fois et demie une dalle de long), le modèle de base mesure 1,2 unité.
 */
export const ECHELLE_COCHON = 1.35;
export const HAUT_COCHON = 0.92 * ECHELLE_COCHON; // la barre flotte juste au-dessus de la tête
/** Marge d'appui au-dessus de la tête quand il n'y a pas de barre (unités). */
const MARGE_APPUI = 0.3;
const TAILLE_EMOJI = 0.75;
/** Bulle d'envie (J3) : petite, au-dessus de la barre, elle flotte doucement. */
const ENVIE = { taille: 0.42, flotte: 0.05, vitesseFondu: 5 } as const;
/**
 * Saut de joie (« popcorning ») : trois petits bonds de plus en plus bas et un tour rapide
 * sur lui-même au milieu, en DUREE_JOIE secondes.
 */
export const DUREE_JOIE = 1.3;

/**
 * Pose du saut de joie à `u` (0 → 1) : hauteur (en tailles de cochon d'Inde) et tour
 * supplémentaire (radians, 0 → 2π). Hors de [0, 1[ : posé, sans tour. Jamais de NaN.
 */
export function poseJoie(u: number): { hauteur: number; tour: number } {
  if (!(u >= 0 && u < 1)) return { hauteur: 0, tour: 0 };
  const hauteur = Math.abs(Math.sin(Math.PI * 3 * u)) * 0.42 * (1 - 0.45 * u);
  const v = Math.min(1, Math.max(0, (u - 0.3) / 0.35));
  const tour = Math.PI * 2 * v * v * (3 - 2 * v);
  return { hauteur, tour };
}
/** Zone d'appui invisible : un cylindre qui couvre le cochon d'Inde et sa barre. */
// Au plus ECART / 2 : la zone d'un cochon ne doit pas couvrir celui qui est derrière.
const RAYON_APPUI = 0.6 * ECHELLE_COCHON;
/** Au-delà de ce déplacement (px) entre l'appui et le relâché, c'est un glissé : on tourne. */
export const SEUIL_GLISSE = 10;
/** Seuil de changement (px) pour signaler une nouvelle position à l'écran. */
const SEUIL_POSITION = 0.5;
/** Vitesse à laquelle le cochon d'Inde immobile se tourne vers la caméra. */
const VITESSE_VERS_CAMERA = 6;

function auHasard(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/**
 * Échelle de l'apparition à `t` secondes : part de 0, dépasse un peu 1 (petit rebond) et s'y
 * pose. Ressort doux, jamais brusque.
 */
export function ressortApparition(t: number): number {
  if (t <= 0) return 0;
  if (t >= RESSORT.duree) return 1;
  return 1 - Math.exp(-RESSORT.amorti * t) * Math.cos(RESSORT.pulsation * t);
}

function dansEnclos(v: number, min: number, max: number) {
  return Math.min(max - MARGE_ENCLOS, Math.max(min + MARGE_ENCLOS, v));
}

/** Un cochon d'Inde qui se promène dans l'enclos, avec sa barre de santé au-dessus. */
export function CochonPromeneur({
  cochon,
  index,
  depart,
  palette,
  selectionne,
  onSelection,
  positions,
  mouvementReduit,
  immobile,
  onPositionEcran,
  auNid = null,
  apparition = false,
  foule = 1,
  obstacles = SANS_OBSTACLE,
  lieux = SANS_LIEU,
  reserves,
  enAction,
  absent = false,
  retour = null,
  etageVu = null,
  vole = false,
}: Props) {
  const { animation, sante, envie = null, joie } = cochon;
  const { id, type } = identite(cochon);
  // Taille affichée : âge (bébé) × foule.
  const taille = (cochon.taille ?? 1) * foule;
  const [departX, departZ] = depart;

  const { enclos: ENCLOS, taille: tailleFerme } = usePlan();
  const racine = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const tailleAffichee = useRef(taille);
  const apparitionDebut = useRef<number | null>(apparition ? Number.NaN : null);
  const anneau = useRef<Mesh>(null);
  const appuiZone = useRef<Mesh>(null);
  const bulles = useRef<Group>(null);
  const point = useRef(new Vector3());
  const derniere = useRef({ x: Number.NaN, y: Number.NaN, visible: false });
  const envol = useRef<Group>(null);
  const envolMat = useRef<SpriteMaterial>(null);
  const etat = useRef<Etat | null>(null);
  const moi = useRef<Position>({ x: departX, z: departZ, taille });
  const nPrecedent = useRef(animation?.n);
  const sautDemande = useRef(false);
  /** Temps d'animation de ce cochon d'Inde (s) : ne recule jamais (voir tempsContinu). */
  const temps = useRef(0);
  const sautDebut = useRef<number | null>(null);
  const poseRef = useRef<PoseSaut>({ hauteur: 0, vertical: 1 });
  const curseurMis = useRef(false);
  const joieDemandee = useRef(false);
  const joieDebut = useRef<number | null>(null);
  const joiePrecedente = useRef(joie);
  const envieRef = useRef<Group>(null);
  const envieMat = useRef<SpriteMaterial>(null);
  const envieOpacite = useRef(0);
  // Dernière envie montrée : elle reste le temps de s'effacer en douceur.
  const [envieMontree, setEnvieMontree] = useState(envie);
  if (envie !== null && envie !== envieMontree) setEnvieMontree(envie);
  /** Arrivé à sa place au nid : il dort. */
  const endormi = useRef(false);
  /** Le jeu en cours (manger, boire, cachette…), et quand il pourra rejouer. */
  const jeu = useRef<Jeu | null>(null);
  const prochainJeu = useRef<number | null>(null);
  /** Hauteur (sur le sol tout doux) et tassement (allongé) affichés, qui suivent en douceur. */
  const leve = useRef(0);
  const tasse = useRef(1);
  const cabre = useRef(0);
  /** Envol de Popcorn : 0 posé, 1 à sa hauteur. */
  const envole = useRef(0);
  const sillage = useRef<Group>(null);
  /** Absent (cache-cache) à l'image d'avant. */
  const etaitAbsent = useRef(false);

  // Une nouvelle action (animation.n change) : petit saut joyeux et émoji qui s'envole.
  const n = animation?.n;
  useEffect(() => {
    if (n !== undefined && n !== nPrecedent.current) sautDemande.current = true;
    nPrecedent.current = n;
  }, [n]);

  // Envie satisfaite (joie change) : saut de joie.
  useEffect(() => {
    if (joie !== undefined && joie !== joiePrecedente.current) joieDemandee.current = true;
    joiePrecedente.current = joie;
  }, [joie]);

  // Inscrit la position partagée, et la retire quand le cochon d'Inde quitte la scène.
  useEffect(() => {
    const carte = positions.current;
    carte.set(id, moi.current);
    return () => {
      carte.delete(id);
    };
  }, [id, positions]);

  // Quitte la scène : libère sa place au lieu de jeu.
  useEffect(
    () => () => {
      const j = jeu.current;
      if (!j || reserves?.current.get(j.lieu.cle) !== id) return;
      reserves.current.delete(j.lieu.cle);
      enAction?.current.delete(j.lieu.cle);
    },
    [id, reserves, enAction],
  );

  // Remet le curseur normal si ce cochon d'Inde l'avait changé et disparaît sous la souris.
  useEffect(
    () => () => {
      if (curseurMis.current) document.body.style.cursor = '';
    },
    [],
  );

  // Devient immobile : la position à l'écran sera signalée à nouveau.
  useEffect(() => {
    if (immobile) derniere.current.x = Number.NaN;
  }, [immobile]);

  useFrame(({ camera, size }, delta) => {
    temps.current = avancerTemps(temps.current, delta);
    const t = temps.current;
    const dt = Math.min(delta, 0.1);
    const carte = positions.current;
    const ici = moi.current;
    const e = (etat.current ??= {
      x: departX,
      z: departZ,
      cibleX: departX,
      cibleZ: departZ,
      marche: false,
      attente: auHasard(0.4, 1.8),
      angle: 0.6 + index * 1.7,
    });
    const pauses = mouvementReduit ? PAUSES_REDUITES : 1;
    // Taille : elle rejoint doucement celle donnée (un bébé grandit sans à-coup).
    const tc = tailleAffichee.current;
    const ta = mouvementReduit
      ? taille
      : tc + (taille - tc) * (1 - Math.exp(-dt * VITESSE_CROISSANCE));
    tailleAffichee.current = ta;
    ici.taille = ta;
    // Apparition (naissance) : petit ressort doux à partir de la première image.
    if (apparitionDebut.current !== null && Number.isNaN(apparitionDebut.current)) {
      apparitionDebut.current = t;
    }
    const ressort =
      apparitionDebut.current === null || mouvementReduit
        ? 1
        : ressortApparition(t - apparitionDebut.current);
    const vitesseMarche = VITESSE * (BEBE_LENT + (1 - BEBE_LENT) * Math.min(1, ta / foule));

    prochainJeu.current ??= t + auHasard(PREMIER_JEU[0], PREMIER_JEU[1]);
    /** Fin d'un jeu (ou abandon) : la place est libérée, le prochain attendra un peu. */
    const finirJeu = () => {
      const j = jeu.current;
      if (!j) return;
      if (reserves?.current.get(j.lieu.cle) === id) {
        reserves.current.delete(j.lieu.cle);
        enAction?.current.delete(j.lieu.cle);
      }
      jeu.current = null;
      prochainJeu.current = t + auHasard(ENTRE_JEUX[0], ENTRE_JEUX[1]);
      e.marche = false;
      e.attente = auHasard(0.6, 2) * pauses;
    };
    // Cache-cache : caché et figé tant qu'il joue ailleurs ; il revient à `retour`, face caméra.
    if (absent) {
      if (!etaitAbsent.current) {
        etaitAbsent.current = true;
        finirJeu();
        leve.current = 0;
        envole.current = 0;
        carte.delete(id);
      }
      if (racine.current) racine.current.visible = false;
      return;
    }
    if (etaitAbsent.current) {
      etaitAbsent.current = false;
      carte.set(id, ici);
      if (retour) {
        e.x = retour[0];
        e.z = retour[1];
      }
      e.cibleX = e.x;
      e.cibleZ = e.z;
      e.marche = false;
      e.attente = auHasard(1.2, 2.4) * pauses;
      camera.getWorldDirection(point.current);
      e.angle = Math.atan2(-point.current.x, -point.current.z);
    }
    // Lieux recalculés (un objet soulevé, posé ailleurs) : le même lieu (même clé) continue ; un
    // lieu disparu arrête le jeu, comme le nid ou le menu.
    let lieuParti = false;
    if (jeu.current && !lieux.includes(jeu.current.lieu)) {
      const cle = jeu.current.lieu.cle;
      const meme = lieux.find((l) => l.cle === cle);
      if (meme) jeu.current.lieu = meme;
      else lieuParti = true;
    }
    // Le nid ou le menu passent avant : il sort tout de suite de sa cachette ou du sol tout doux.
    if (jeu.current && (auNid || immobile || lieuParti)) {
      const j = jeu.current;
      if (cacheDans(j.lieu, e.x, e.z) || leve.current > 0.01 || surEmprise(j.lieu, e.x, e.z)) {
        const [sx, sz] = j.chemin[j.entree]!;
        e.x = sx;
        e.z = sz;
        leve.current = 0;
      }
      finirJeu();
    }

    if (!jeu.current && superpose(carte, ici)) {
      // Deux cochons d'Inde au même endroit : celui-ci s'écarte d'un petit pas.
      e.x = dansEnclos(e.x + Math.cos(index * 2.4) * 0.4, ENCLOS.xMin, ENCLOS.xMax);
      e.z = dansEnclos(e.z + Math.sin(index * 2.4) * 0.4, ENCLOS.zMin, ENCLOS.zMax);
      e.marche = false;
    }

    if (auNid && !immobile) {
      // Naissance en cours : il va au nid douillet et s'y blottit, sans se promener.
      const [nx0, nz0, angleNid] = auNid;
      // Le nid est au fond, à droite de la cabane : depuis l'enclos (devant), on longe d'abord
      // l'enclos jusqu'à la colonne du nid, puis on remonte tout droit (jamais à travers la cabane).
      const detour = Math.abs(nx0 - e.x) > 0.15 && e.z > nz0 + 0.5;
      const dx = nx0 - e.x;
      const dz = detour ? 0 : nz0 - e.z;
      const distance = Math.hypot(dx, dz);
      if ((!detour && distance < 0.05) || mouvementReduit) {
        endormi.current = true;
        e.x = nx0;
        e.z = nz0;
        e.marche = false;
        const ecartAngle = Math.atan2(Math.sin(angleNid - e.angle), Math.cos(angleNid - e.angle));
        e.angle += mouvementReduit ? ecartAngle : ecartAngle * Math.min(1, dt * 4);
      } else {
        e.marche = true;
        const pas = Math.min(distance, vitesseMarche * dt);
        e.x += (dx / distance) * pas;
        e.z += (dz / distance) * pas;
        const visee = Math.atan2(dx, dz);
        const ecartAngle = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
        e.angle += ecartAngle * Math.min(1, dt * 8);
      }
      e.cibleX = e.x;
      e.cibleZ = e.z;
      e.attente = auHasard(0.5, 1.5);
    } else if (immobile) {
      endormi.current = false;
      // Menu ouvert : il s'arrête et regarde la caméra (dans l'axe de la vue).
      e.marche = false;
      e.attente = Math.max(e.attente, 0.8);
      camera.getWorldDirection(point.current);
      const visee = Math.atan2(-point.current.x, -point.current.z);
      const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
      e.angle += mouvementReduit ? ecart : ecart * Math.min(1, dt * VITESSE_VERS_CAMERA);
    } else if (jeu.current) {
      // Au lieu de jeu : il suit son chemin, s'arrête pour son action, puis repart.
      const j = jeu.current;
      const genre = j.lieu.genre;
      if (j.fin !== null) {
        e.marche = false;
        const ecart = Math.atan2(Math.sin(j.angle - e.angle), Math.cos(j.angle - e.angle));
        e.angle += mouvementReduit ? ecart : ecart * Math.min(1, dt * 5);
        if (t >= j.fin) {
          j.fin = null;
          enAction?.current.delete(j.lieu.cle);
          j.etape++;
          if (j.etape >= j.chemin.length) finirJeu();
        }
      } else {
        const [cx, cz] = j.chemin[j.etape]!;
        const dx = cx - e.x;
        const dz = cz - e.z;
        const distance = Math.hypot(dx, dz);
        // Sur l'itinéraire (avant l'entrée), il tourne un peu avant chaque coin : son museau ne
        // va pas toucher l'objet qui est droit devant au bout de la ligne.
        const virage = j.etape < j.entree ? VIRAGE : 0.05;
        if (distance < virage) {
          if (j.etape === j.arret) {
            const [d0, d1] = DUREES[genre];
            j.fin = t + auHasard(d0, d1);
            enAction?.current.set(j.lieu.cle, j.sens);
          } else {
            j.etape++;
            if (j.etape >= j.chemin.length) {
              // Fin du tour de l'aire de jeu : un saut de joie.
              if (genre === 'course') joieDemandee.current = true;
              finirJeu();
            }
          }
        } else {
          const vitesse =
            vitesseMarche *
            (genre === 'course' && j.etape > j.entree ? VITESSE_COURSE : 1) *
            (selectionne ? RALENTI_SELECTION : 1);
          const pas = Math.min(distance, vitesse * dt);
          const nx = e.x + (dx / distance) * pas;
          const nz = e.z + (dz / distance) * pas;
          // En route vers l'entrée (autour des objets) : un copain sur le chemin, il attend un
          // peu qu'il passe, puis renonce.
          const bloque = j.etape <= j.entree && pasBloqueSerre(carte, ici, nx, nz, SERRE);
          if (bloque) {
            e.marche = false;
            j.bloque += dt;
            if (j.bloque > PATIENCE) {
              // Un pas de côté (à gauche ou à droite, là où c'est libre), puis il reprend sa route.
              j.bloque = 0;
              j.detours++;
              const ux = dx / distance;
              const uz = dz / distance;
              const cotes = Math.random() < 0.5 ? [1, -1] : [-1, 1];
              const cote = cotes
                .map((c): Point => [
                  e.x - uz * c * PAS_DE_COTE + ux * 0.2,
                  e.z + ux * c * PAS_DE_COTE + uz * 0.2,
                ])
                .find(
                  (pt) =>
                    segmentLibre(obstacles, [e.x, e.z], pt, tailleFerme) &&
                    segmentLibre(obstacles, pt, [cx, cz], tailleFerme) &&
                    !tropPres(carte, ici, pt[0], pt[1]),
                );
              if (!cote || j.detours > DETOURS_MAX) {
                finirJeu();
              } else {
                j.chemin.splice(j.etape, 0, cote);
                j.entree++;
                if (j.arret >= 0) j.arret++;
              }
            }
          } else {
            j.bloque = 0;
            e.marche = true;
            e.x = nx;
            e.z = nz;
            const visee = Math.atan2(dx, dz);
            const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
            e.angle += ecart * Math.min(1, dt * 8);
          }
        }
      }
      e.cibleX = e.x;
      e.cibleZ = e.z;
    } else if (!e.marche) {
      e.attente -= dt;
      // Envie d'aller manger, boire ou jouer quelque part ?
      if (
        e.attente <= 0 &&
        reserves &&
        t >= (prochainJeu.current ?? Infinity) &&
        Math.random() < CHANCE_JEU
      ) {
        const choix = choisirLieu(lieux, reserves.current, id, e.x, e.z, Math.random);
        const lieu = choix?.lieu;
        const ch = choix && cheminDepuis(choix.lieu, choix.entree, Math.random);
        const route = ch && itineraire(obstacles, [e.x, e.z], ch.points[0]!, tailleFerme);
        if (lieu && ch && route) {
          reserves.current.set(lieu.cle, id);
          const entree = route.length - 1;
          jeu.current = {
            lieu,
            chemin: [...route.slice(0, -1), ...ch.points],
            entree,
            arret: ch.arret < 0 ? -1 : ch.arret + entree,
            angle: ch.angle,
            hauteur: ch.hauteur,
            cabre: ch.cabre ?? 0,
            sens: ch.sens ?? 1,
            etape: 0,
            fin: null,
            bloque: 0,
            detours: 0,
            lieuPoints: ch.profil ? ch.points : undefined,
            profil: ch.profil,
          };
        } else {
          prochainJeu.current = t + auHasard(ENTRE_JEUX[0], ENTRE_JEUX[1]) / 2;
        }
      }
      if (e.attente <= 0 && !jeu.current) {
        // Choisit un nouveau coin de l'enclos, loin des copains.
        for (let essai = 0; essai < 12; essai++) {
          const x = auHasard(ENCLOS.xMin + MARGE_ENCLOS, ENCLOS.xMax - MARGE_ENCLOS);
          const z = auHasard(ENCLOS.zMin + MARGE_ENCLOS, ENCLOS.zMax - MARGE_ENCLOS);
          if (
            Math.hypot(x - e.x, z - e.z) > 1 &&
            !tropPres(carte, ici, x, z) &&
            !surCaseOccupee(obstacles, x, z, MARGE_OBJET, tailleFerme)
          ) {
            e.cibleX = x;
            e.cibleZ = z;
            e.marche = true;
            break;
          }
        }
        if (!e.marche) e.attente = auHasard(0.5, 1.5) * pauses;
      }
    } else {
      const dx = e.cibleX - e.x;
      const dz = e.cibleZ - e.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.05) {
        e.marche = false;
        e.attente = auHasard(1.2, 4) * pauses;
      } else {
        const vitesse = vitesseMarche * (selectionne ? RALENTI_SELECTION : 1);
        const pas = Math.min(distance, vitesse * dt);
        const nx = e.x + (dx / distance) * pas;
        const nz = e.z + (dz / distance) * pas;
        // Un objet devant lui (s'il est déjà dessus, objet posé sur lui : il en sort).
        // Le museau (à NEZ devant le centre) compte aussi : il ne rentre pas dans l'objet.
        const ux = dx / distance;
        const uz = dz / distance;
        const objetDevant =
          (surCaseOccupee(obstacles, nx, nz, MARGE_OBJET, tailleFerme) ||
            surCaseOccupee(obstacles, nx + ux * NEZ, nz + uz * NEZ, MARGE_NEZ, tailleFerme)) &&
          !surCaseOccupee(obstacles, e.x, e.z, MARGE_OBJET, tailleFerme);
        if (pasBloque(carte, ici, nx, nz) || objetDevant) {
          // Un copain ou un objet sur le chemin : on s'arrête poliment et on repart ailleurs.
          e.marche = false;
          e.attente = auHasard(0.3, 1) * pauses;
        } else {
          e.x = nx;
          e.z = nz;
        }
        // Se tourne doucement vers sa direction de marche.
        const visee = Math.atan2(dx, dz);
        const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
        e.angle += ecart * Math.min(1, dt * 8);
      }
    }
    if (!auNid) endormi.current = false;
    ici.x = e.x;
    ici.z = e.z;

    // Saut joyeux (jamais en mouvement réduit, ni pendant la sieste au nid).
    if (sautDemande.current && auNid) sautDemande.current = false;
    if (sautDemande.current) {
      sautDemande.current = false;
      sautDebut.current = t;
    }
    const ecoule = sautDebut.current === null ? Infinity : t - sautDebut.current;
    const u = mouvementReduit ? FIN_SAUT : ecoule / DUREE_SAUT;
    const pose = poseSaut(u, poseRef.current);
    // Saut de joie (popcorning) : jamais en mouvement réduit, ni pendant la sieste au nid.
    if (joieDemandee.current) {
      joieDemandee.current = false;
      if (!auNid && !mouvementReduit) joieDebut.current = t;
    }
    const joieEnCours = joieDebut.current === null ? null : (t - joieDebut.current) / DUREE_JOIE;
    if (joieEnCours !== null && joieEnCours >= 1) joieDebut.current = null;
    const bond = poseJoie(joieEnCours ?? -1);
    const saut = (pose.hauteur * 0.6 + bond.hauteur) * ta;
    // Dans la grande roue, il court sur place : mêmes petits pas qu'en marche, plus vifs.
    const surPlace = jeu.current?.fin != null && jeu.current.lieu.genre === 'roue';
    const trotte = (e.marche || surPlace) && !mouvementReduit;
    const cadence = surPlace ? 17 : 11;
    const appui = trotte ? Math.abs(Math.sin(t * cadence)) : 1;
    const dandine = trotte ? appui * (surPlace ? 0.08 : 0.05) * ta : 0;
    // Respiration ; au nid, la sieste : lente et un peu plus ample.
    const respire = mouvementReduit
      ? 1
      : endormi.current
        ? 1 + Math.sin(t * 1.4 + index) * 0.03
        : 1 + Math.sin(t * 3 + index) * 0.025;
    // Squash & stretch : saut, petits rebonds de la marche (tassé quand la patte touche le
    // sol) et respiration, toujours à volume constant.
    // Au lieu de jeu : caché (cachette, tunnel), posé sur le sol tout doux, allongé, grignote.
    const j = jeu.current;
    const action = j !== null && j.fin !== null ? j.lieu.genre : null;
    // Il se faufile dans la cachette ou le tunnel (seulement une fois à l'entrée, pas en passant à
    // côté) : il rapetisse à l'ouverture, puis disparaît.
    // Dans la maison : hauteur du plancher et de la rampe, tunnels et étages cachés (profil).
    const dansMaison =
      j !== null && j.profil && j.lieuPoints && j.etape >= j.entree
        ? profilEn(j.profil, j.lieuPoints, j.etape - j.entree, e.x, e.z, etageVu)
        : null;
    const serre = dansMaison
      ? dansMaison.taille
      : j !== null && j.etape > j.entree
        ? faufile(j.lieu, e.x, e.z)
        : 1;
    const cache = serre < 0.02;
    const surObjet =
      j !== null && j.hauteur > 0 && (j.cabre > 0 ? j.fin !== null : surEmprise(j.lieu, e.x, e.z));
    // Fontaine et grande roue : il saute par-dessus le bord (seulement une fois à l'entrée).
    const bondBord = j !== null && j.etape > j.entree ? hauteurSaut(j.lieu, e.x, e.z) : null;
    const lisse = (v: number, cible: number, k: number) =>
      mouvementReduit ? cible : v + (cible - v) * (1 - Math.exp(-dt * k));
    leve.current = dansMaison
      ? lisse(leve.current, dansMaison.h, 16)
      : bondBord !== null
        ? lisse(leve.current, bondBord, 16)
        : lisse(leve.current, surObjet ? j.hauteur : 0, 6);
    envole.current = lisse(envole.current, vole && !auNid && !immobile && j === null ? 1 : 0, 2.5);
    const vol =
      envole.current *
      (V.hauteur + (mouvementReduit ? 0 : Math.sin(t * 1.7 + index) * V.balance)) *
      ta;
    tasse.current = lisse(tasse.current, action === 'sieste' ? ALLONGE : 1, 3);
    cabre.current = lisse(cabre.current, j !== null && j.fin !== null ? j.cabre : 0, 5);
    const grignote =
      action === 'manger' || action === 'boire' || action === 'ronger' || action === 'renifler';
    const barbote = action === 'bain' && !mouvementReduit;
    const bondBain = barbote
      ? Math.max(0, Math.sin(t * BARBOTE.vitesse)) * BARBOTE.hauteur * ta
      : 0;
    const hoche =
      grignote && !mouvementReduit ? Math.max(0, Math.sin(t * HOCHE.vitesse)) * HOCHE.angle : 0;
    const course = j !== null && j.lieu.genre === 'course' && j.etape > j.entree && e.marche;
    const bondCourse =
      course && !mouvementReduit
        ? Math.abs(Math.sin(t * BOND_COURSE.vitesse)) * BOND_COURSE.hauteur * ta
        : 0;
    const sieste = action === 'sieste' && !mouvementReduit;
    const respireJeu = sieste ? 1 + Math.sin(t * 1.4 + index) * 0.03 : respire;
    const ey = pose.vertical * respireJeu * (0.96 + 0.04 * appui) * tasse.current;
    const ex = echelleVolume(ey);

    if (racine.current) {
      racine.current.position.set(e.x, leve.current, e.z);
      racine.current.visible = !cache;
    }
    if (modele.current) {
      modele.current.position.y = saut + dandine + bondCourse + bondBain + vol;
      modele.current.rotation.order = 'YXZ';
      modele.current.rotation.x = hoche - cabre.current - envole.current * 0.12;
      modele.current.rotation.y = e.angle + bond.tour;
      modele.current.rotation.z = trotte
        ? Math.sin(t * cadence) * 0.04
        : barbote
          ? Math.sin(t * BARBOTE.vitesse) * BARBOTE.angle
          : 0;
      const k = ECHELLE_COCHON * ta * ressort * (mouvementReduit ? 1 : serre);
      modele.current.scale.set(k * ex, k * ey, k * ex);
    }
    if (corps.current) {
      corps.current.scale.setScalar(ta * Math.min(1, ressort) * (1 - envole.current * 0.18));
    }
    sillage.current?.scale.setScalar(Math.max(0.001, envole.current));
    if (anneau.current) {
      anneau.current.scale.setScalar(mouvementReduit ? 1 : 1 + Math.sin(t * 4) * 0.06);
    }

    // Barre de santé : taille constante à l'écran, elle suit le saut.
    const haut = HAUT_COCHON * ta;
    const loin = Math.hypot(
      camera.position.x - e.x,
      camera.position.y - haut,
      camera.position.z - e.z,
    );
    const k = unitesParPixel(camera, size.height, loin);
    if (bulles.current) bulles.current.position.y = saut + dandine + vol - HAUT_COCHON * (1 - ta);
    // Zone d'appui : du sol jusqu'en haut de la barre (ou un peu au-dessus de la tête). Un bébé
    // garde une zone assez large pour un doigt d'enfant.
    const barre = sante !== undefined && !auNid;
    const hautZone = haut + vol + (barre ? PX_HAUT_BARRE * k : MARGE_APPUI);
    const rayon = RAYON_APPUI * Math.max(0.75, ta);
    if (appuiZone.current) {
      appuiZone.current.scale.set(rayon * 2, hautZone, rayon * 2);
      appuiZone.current.position.y = hautZone / 2;
    }

    // Émoji de l'action : il monte et disparaît, ou reste immobile 1 s en mouvement réduit.
    const baseEmoji = hautZone + TAILLE_EMOJI * 0.5 + 0.05;
    if (mouvementReduit) {
      const visible = ecoule < DUREE_EMOJI_IMMOBILE;
      if (envol.current) {
        envol.current.position.y = baseEmoji;
        envol.current.visible = visible;
      }
      if (envolMat.current) envolMat.current.opacity = visible ? 1 : 0;
    } else {
      const v = ecoule / DUREE_EMOJI;
      if (envol.current) {
        envol.current.position.y = baseEmoji + Math.min(v, 1) * 1.1;
        envol.current.visible = v < 1;
      }
      if (envolMat.current) envolMat.current.opacity = v < 1 ? 1 - v * v : 0;
    }

    // Bulle d'envie : apparaît et s'efface en douceur, flotte au-dessus de la barre.
    const cibleEnvie = envie !== null && !auNid ? 1 : 0;
    const o = mouvementReduit
      ? cibleEnvie
      : envieOpacite.current +
        (cibleEnvie - envieOpacite.current) * (1 - Math.exp(-dt * ENVIE.vitesseFondu));
    envieOpacite.current = o;
    if (envieRef.current) {
      envieRef.current.visible = o > 0.01;
      const flotte = mouvementReduit ? 0 : Math.sin(t * 2.4 + index) * ENVIE.flotte;
      // Juste au-dessus de la barre fine (la zone d'appui, elle, reste haute pour les doigts).
      const dessus = haut + (barre ? PX_HAUT_BARRE_FINE * k : MARGE_APPUI);
      envieRef.current.position.y = dessus + saut + vol + ENVIE.taille * 0.5 + 0.02 + flotte;
      const taille = ENVIE.taille * (0.6 + 0.4 * o);
      envieRef.current.scale.set(taille, taille, 1);
    }
    if (envieMat.current) envieMat.current.opacity = o;

    // Position à l'écran du haut de la tête (pour poser le menu autour), sans allocation.
    if (immobile && onPositionEcran) {
      const v = point.current.set(e.x, haut, e.z).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const visible =
        v.z >= -1 && v.z <= 1 && x >= 0 && x <= size.width && y >= 0 && y <= size.height;
      const d = derniere.current;
      if (
        Number.isNaN(d.x) ||
        visible !== d.visible ||
        Math.abs(x - d.x) > SEUIL_POSITION ||
        Math.abs(y - d.y) > SEUIL_POSITION
      ) {
        d.x = x;
        d.y = y;
        d.visible = visible;
        onPositionEcran(id, { x, y, visible });
      }
    }
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    if (absent) return;
    ev.stopPropagation();
    // Un glissé (rotation de la caméra) ne choisit rien.
    if (ev.delta > SEUIL_GLISSE) return;
    onSelection(id);
  };

  return (
    <group
      ref={racine}
      name={`cochon-${id}`}
      position={[departX, 0, departZ]}
      onClick={appui}
      onPointerOver={(ev) => {
        if (absent) return;
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseurMis.current = true;
      }}
      onPointerOut={() => {
        if (curseurMis.current) document.body.style.cursor = '';
        curseurMis.current = false;
      }}
    >
      {/* Zone d'appui invisible (mais `visible` pour recevoir les appuis) */}
      <mesh ref={appuiZone} geometry={GEO.cylindre} material={MAT_INVISIBLE} />
      {selectionne && (
        <mesh
          ref={anneau}
          geometry={GEO.anneau}
          material={mat(palette.selection)}
          position={[0, 0.04, 0]}
        />
      )}
      {/* Ombre douce au sol : le cochon d'Inde est posé sur l'herbe */}
      <group ref={corps}>
        <OmbreDouce c={palette.lumiere.ombre} s={[1.25 * ECHELLE_COCHON, 1.4 * ECHELLE_COCHON]} />
      </group>
      <group ref={modele}>
        <CochonModele graine={id} type={type} nom={cochon.heros?.nom ?? id} palette={palette} />
        {vole && (
          <>
            <Cape />
            <group ref={sillage} position={[0, 0.35, -0.55]}>
              <Trainee
                sens={SILLAGE}
                largeur={0.4}
                nombre={V.etoiles}
                taille={0.09}
                vitesse={2.5 / V.vie}
                immobile={mouvementReduit}
              />
            </group>
          </>
        )}
      </group>
      {/* Barre de santé juste au-dessus de la tête (cachée si la santé n'est pas donnée) */}
      {/* Au nid, la barre du nid (biberon) suffit : celle des parents se cache. */}
      {sante !== undefined && !auNid && (
        <group ref={bulles}>
          <BarreSante
            sante={sante}
            palette={palette}
            tete={HAUT_COCHON}
            selectionne={selectionne}
          />
        </group>
      )}
      {envieMontree !== null && (
        <group ref={envieRef} position={[0, 2, 0]} visible={false} name="envie">
          <sprite renderOrder={12}>
            <spriteMaterial
              ref={envieMat}
              map={
                estNourriture(envieMontree)
                  ? textureEnvie(envieMontree, palette)
                  : textureRecolte(envieMontree, palette)
              }
              transparent
              opacity={0}
              depthTest={false}
              toneMapped={false}
            />
          </sprite>
        </group>
      )}
      {animation && (
        <group ref={envol} position={[0, 2, 0]} visible={false}>
          <sprite scale={[TAILLE_EMOJI, TAILLE_EMOJI, 1]} renderOrder={11}>
            <spriteMaterial
              ref={envolMat}
              map={textureEmoji(animation.emoji)}
              transparent
              opacity={0}
              depthTest={false}
              toneMapped={false}
            />
          </sprite>
        </group>
      )}
    </group>
  );
}
