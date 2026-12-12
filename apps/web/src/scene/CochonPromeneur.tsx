import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Vector3, type Group, type Mesh, type SpriteMaterial } from 'three';
import { BarreSante, PX_HAUT_BARRE, unitesParPixel } from './BarreSante';
import { CochonModele } from './CochonModele';
import { FIN_SAUT, echelleVolume, poseSaut, type PoseSaut } from './etirement';
import { avancerTemps } from './tempsContinu';
import { GEO, MAT_INVISIBLE, OmbreDouce, mat, textureEmoji } from './partage';
import { textureEnvie } from './iconesMarche';
import type { Palette } from './palettes';
import { MARGE_ENCLOS } from './plan';
import { usePlan } from './planContexte';
import { pasBloque, superpose, tropPres, type Position, type Positions } from './voisins';
import { identite } from './identite';
import { casesDuDecor, surCaseOccupee } from './placementScene';
import {
  ENCLOS_COPAINS,
  aireFerme,
  bornerZone,
  casesSansPassage,
  choisirPromenade,
  dansEnclosCopains,
  devantPortillon,
  fonduEnclos,
  herbeLibre,
  memeZone,
  placeCopain,
  suivreZone,
  trajetEntree,
  trajetSortie,
  type Trajet,
  type ZoneCopains,
} from './enclosCopains';
import type { CochonEnScene } from './Prairie';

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
   * J6 : l'enclos des copains (`zoneCopains`), s'il est dans la ferme. Ses 9 cases sont dans
   * `obstacles` : les autres cochons d'Inde le contournent, et en sortent par le portillon si
   * l'enclos est posé sur eux.
   */
  enclosCopains?: ZoneCopains | null | undefined;
  /**
   * J6 : ce cochon d'Inde vit dans l'enclos des copains (`cochon.enclos`) : il s'y promène, et
   * seulement là. Il y entre ou en sort à pied par le portillon (petit saut et fondu doux s'il
   * n'y a pas de chemin simple). Le nid gagne sur l'enclos ; l'enclos déplacé l'emmène.
   */
  copain?: boolean | undefined;
  /** Rang parmi les copains (0 ou 1) : sa place de départ dans l'enclos. */
  rangCopain?: number | undefined;
}

/** L'enclos glisse vers sa nouvelle case à cette vitesse (VITESSE_RELOGE de Placement3D) ; ses occupants aussi. */
const VITESSE_SUIVI = 3;
/** Au-delà de ce trajet, les occupants d'un enclos déplacé le rejoignent par un fondu, sans glisser à travers la ferme. */
const SUIVI_GLISSE = 2.5;
/** Un copain barre la route d'un trajet vers ou depuis l'enclos plus longtemps que ça (s) : fondu doux jusqu'au bout. */
const PATIENCE_TRAJET = 2;
/** Garde-fou : un trajet dure au plus deux fois le temps de marche prévu, plus ce temps (s). */
const MARGE_TRAJET = 4;

/** Distance (unités) entre le centre d'un cochon d'Inde et le bord d'une case prise par un objet. */
const MARGE_OBJET = 0.4;
/**
 * Un cochon d'Inde choisit où s'arrêter un peu plus loin des objets (son museau ne passe pas
 * par-dessus la clôture basse de l'enclos des copains quand il s'y arrête, dehors).
 */
const MARGE_CIBLE = 0.6;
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
  /** Où il doit être : au nid, dans l'enclos des copains, ou dans la prairie. */
  but: 'nid' | 'dedans' | 'dehors';
  /** Trajet à pied vers ou depuis l'enclos des copains (étapes restantes). */
  trajet: {
    etapes: Array<readonly [number, number]>;
    debut: number;
    limite: number;
    /** Depuis combien de temps (s) un copain lui barre la route. */
    bloque: number;
  } | null;
  /** Fondu doux en cours (petit saut, rapetisse, réapparaît en `vers`). */
  fondu: { debut: number; vers: readonly [number, number]; passe: boolean } | null;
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
const ENVIE = { taille: 0.62, flotte: 0.05, vitesseFondu: 5 } as const;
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
  enclosCopains = null,
  copain = false,
  rangCopain = 0,
}: Props) {
  const { animation, sante, envie = null, joie } = cochon;
  const { id, type } = identite(cochon);
  // Taille affichée : âge (bébé) × foule.
  const taille = (cochon.taille ?? 1) * foule;
  const [departX, departZ] = depart;

  const { enclos: ENCLOS, taille: tailleFerme, cloture } = usePlan();
  // Trajets vers l'enclos des copains : ni à travers les objets posés, ni à travers le décor.
  const avecEnclos = enclosCopains !== null;
  const sansPassage = useMemo(
    () => (avecEnclos ? casesSansPassage(obstacles, casesDuDecor(tailleFerme)) : obstacles),
    [avecEnclos, obstacles, tailleFerme],
  );
  /** Enclos des copains vu à l'image d'avant (pour emmener ses occupants s'il bouge). */
  const zonePrec = useRef<ZoneCopains | null>(enclosCopains);
  /** Retard affiché sur la position (l'occupant glisse avec l'enclos déplacé). */
  const decalage = useRef({ x: 0, z: 0 });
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
    const zone = enclosCopains;
    // Un copain déjà dans l'enclos au premier affichage y commence sa promenade.
    const [x0, z0] = copain && zone ? placeCopain(zone, rangCopain) : [departX, departZ];
    const e = (etat.current ??= {
      x: x0,
      z: z0,
      cibleX: x0,
      cibleZ: z0,
      marche: false,
      attente: auHasard(0.4, 1.8),
      angle: 0.6 + index * 1.7,
      but: 'dehors',
      trajet: null,
      fondu: null,
    });
    const commencerFondu = (vers: readonly [number, number]) => {
      e.trajet = null;
      e.marche = false;
      if (mouvementReduit) {
        // Mouvement réduit : il change de place sans animation (comme au nid).
        e.x = vers[0];
        e.z = vers[1];
        e.fondu = null;
      } else e.fondu = { debut: t, vers, passe: false };
    };
    const commencer = (trajet: Trajet) => {
      if ('fondu' in trajet) {
        commencerFondu(trajet.fondu);
        return;
      }
      let longueur = 0;
      let p: readonly [number, number] = [e.x, e.z];
      for (const q of trajet.etapes) {
        longueur += Math.hypot(q[0] - p[0], q[1] - p[1]);
        p = q;
      }
      e.trajet = {
        etapes: [...trajet.etapes],
        debut: t,
        limite: (2 * longueur) / VITESSE + MARGE_TRAJET,
        bloque: 0,
      };
      e.marche = true;
    };

    // L'enclos des copains a bougé : ses occupants le suivent (glissent avec lui, ou fondu).
    if (!memeZone(zonePrec.current, zone)) {
      const avant = zonePrec.current;
      zonePrec.current = zone;
      if (avant && zone && !e.fondu && dansEnclosCopains(avant, e.x, e.z)) {
        const [nx, nz] = suivreZone(avant, zone, e.x, e.z);
        e.trajet = null;
        e.marche = false;
        if (mouvementReduit || Math.hypot(nx - e.x, nz - e.z) <= SUIVI_GLISSE) {
          if (!mouvementReduit) {
            decalage.current.x += e.x - nx;
            decalage.current.z += e.z - nz;
          }
          e.x = nx;
          e.z = nz;
        } else commencerFondu([nx, nz]);
      }
    }
    // Où il doit être. Le nid gagne sur l'enclos ; un nouveau but annule le trajet en cours.
    const but = auNid ? 'nid' : copain && zone ? 'dedans' : 'dehors';
    if (but !== e.but) {
      e.but = but;
      e.trajet = null;
    }
    if (zone && !e.fondu && !e.trajet && !immobile) {
      const dedans = dansEnclosCopains(zone, e.x, e.z);
      if (but === 'dedans' && !dedans) {
        commencer(
          trajetEntree(
            zone,
            [e.x, e.z],
            placeCopain(zone, rangCopain),
            sansPassage,
            aireFerme(cloture.bord),
            tailleFerme,
          ),
        );
      } else if (but !== 'dedans' && dedans) {
        // Herbe libre devant le portillon, loin des copains : il y va (ou y apparaît).
        const secours = herbeLibre(
          ENCLOS,
          obstacles,
          devantPortillon(zone),
          tailleFerme,
          (x, z) => !tropPres(carte, ici, x, z),
        );
        const nid = auNid ? ([auNid[0], auNid[1]] as const) : null;
        commencer(
          trajetSortie(zone, sansPassage, secours, aireFerme(cloture.bord), nid, tailleFerme),
        );
      }
    }
    /** Dans l'enclos des copains, où il vit : il s'y promène sans voir sa clôture comme un obstacle. */
    const chezLesCopains = but === 'dedans' && zone !== null && dansEnclosCopains(zone, e.x, e.z);
    const facteur = chezLesCopains || e.trajet ? ENCLOS_COPAINS.ecart : 1;
    let fondu = { echelle: 1, hauteur: 0 };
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

    if (superpose(carte, ici) && !e.fondu && !e.trajet) {
      // Deux cochons d'Inde au même endroit : celui-ci s'écarte d'un petit pas.
      const px = e.x + Math.cos(index * 2.4) * 0.4;
      const pz = e.z + Math.sin(index * 2.4) * 0.4;
      if (chezLesCopains && zone) [e.x, e.z] = bornerZone(zone, px, pz);
      else {
        e.x = dansEnclos(px, ENCLOS.xMin, ENCLOS.xMax);
        e.z = dansEnclos(pz, ENCLOS.zMin, ENCLOS.zMax);
      }
      e.marche = false;
    }

    if (e.fondu) {
      // Petit saut, il rapetisse, change de place et réapparaît avec un ressort doux.
      const f = fonduEnclos(t - e.fondu.debut, ressortApparition, RESSORT.duree);
      if (f.passe && !e.fondu.passe) {
        e.fondu.passe = true;
        e.x = e.fondu.vers[0];
        e.z = e.fondu.vers[1];
        decalage.current.x = 0;
        decalage.current.z = 0;
      }
      fondu = f;
      if (f.fini) e.fondu = null;
      e.marche = false;
      e.cibleX = e.x;
      e.cibleZ = e.z;
    } else if (e.trajet && !immobile) {
      // Vers ou depuis l'enclos des copains, étape par étape (portillon, coins de l'enclos).
      const tr = e.trajet;
      const [cx, cz] = tr.etapes[0]!;
      const dx = cx - e.x;
      const dz = cz - e.z;
      const distance = Math.hypot(dx, dz);
      if (t - tr.debut > tr.limite || tr.bloque > PATIENCE_TRAJET) {
        // Un copain lui barre la route depuis trop longtemps : fondu doux jusqu'au bout.
        commencerFondu(tr.etapes[tr.etapes.length - 1]!);
      } else if (distance < 0.05) {
        tr.etapes.shift();
        if (tr.etapes.length === 0) {
          e.trajet = null;
          e.marche = false;
          e.attente = auHasard(0.3, 1) * pauses;
        }
      } else {
        e.marche = true;
        const pas = Math.min(distance, vitesseMarche * dt);
        const nx = e.x + (dx / distance) * pas;
        const nz = e.z + (dz / distance) * pas;
        // Un copain sur le chemin : il attend qu'il passe (sans bouger).
        if (pasBloque(carte, ici, nx, nz, facteur)) tr.bloque += dt;
        else {
          tr.bloque = 0;
          e.x = nx;
          e.z = nz;
        }
        const visee = Math.atan2(dx, dz);
        const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
        e.angle += ecart * Math.min(1, dt * 8);
      }
      e.cibleX = e.x;
      e.cibleZ = e.z;
    } else if (auNid && !immobile) {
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
    } else if (!e.marche) {
      e.attente -= dt;
      if (e.attente <= 0 && chezLesCopains && zone) {
        // Dans l'enclos des copains : un nouveau coin, à l'intérieur de sa clôture.
        const cible = choisirPromenade(zone, ici, carte, Math.random);
        if (cible) {
          [e.cibleX, e.cibleZ] = cible;
          e.marche = true;
        } else e.attente = auHasard(0.5, 1.5) * pauses;
      } else if (e.attente <= 0) {
        // Choisit un nouveau coin de l'enclos, loin des copains.
        for (let essai = 0; essai < 12; essai++) {
          const x = auHasard(ENCLOS.xMin + MARGE_ENCLOS, ENCLOS.xMax - MARGE_ENCLOS);
          const z = auHasard(ENCLOS.zMin + MARGE_ENCLOS, ENCLOS.zMax - MARGE_ENCLOS);
          if (
            Math.hypot(x - e.x, z - e.z) > 1 &&
            !tropPres(carte, ici, x, z) &&
            !surCaseOccupee(obstacles, x, z, MARGE_CIBLE, tailleFerme)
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
        // Dans l'enclos des copains, sa clôture n'est pas un obstacle (il vise dans la zone).
        const objetDevant =
          !chezLesCopains &&
          surCaseOccupee(obstacles, nx, nz, MARGE_OBJET, tailleFerme) &&
          !surCaseOccupee(obstacles, e.x, e.z, MARGE_OBJET, tailleFerme);
        if (pasBloque(carte, ici, nx, nz, facteur) || objetDevant) {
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
    const saut = (pose.hauteur * 0.6 + bond.hauteur + fondu.hauteur) * ta;
    const appui = e.marche && !mouvementReduit ? Math.abs(Math.sin(t * 11)) : 1;
    const dandine = e.marche && !mouvementReduit ? appui * 0.05 * ta : 0;
    // Respiration ; au nid, la sieste : lente et un peu plus ample.
    const respire = mouvementReduit
      ? 1
      : endormi.current
        ? 1 + Math.sin(t * 1.4 + index) * 0.03
        : 1 + Math.sin(t * 3 + index) * 0.025;
    // Squash & stretch : saut, petits rebonds de la marche (tassé quand la patte touche le
    // sol) et respiration, toujours à volume constant.
    const ey = pose.vertical * respire * (0.96 + 0.04 * appui);
    const ex = echelleVolume(ey);

    // Occupant d'un enclos déplacé : il le rattrape en glissant avec lui.
    const amorti = Math.exp(-dt * VITESSE_SUIVI);
    const dec = decalage.current;
    dec.x = Math.abs(dec.x) < 1e-3 ? 0 : dec.x * amorti;
    dec.z = Math.abs(dec.z) < 1e-3 ? 0 : dec.z * amorti;
    if (racine.current) racine.current.position.set(e.x + dec.x, 0, e.z + dec.z);
    if (modele.current) {
      modele.current.position.y = saut + dandine;
      modele.current.rotation.y = e.angle + bond.tour;
      modele.current.rotation.z = e.marche && !mouvementReduit ? Math.sin(t * 11) * 0.04 : 0;
      const k = ECHELLE_COCHON * ta * ressort * fondu.echelle;
      modele.current.scale.set(k * ex, k * ey, k * ex);
    }
    if (corps.current) corps.current.scale.setScalar(ta * Math.min(1, ressort * fondu.echelle));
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
    if (bulles.current) bulles.current.position.y = saut + dandine - HAUT_COCHON * (1 - ta);
    // Zone d'appui : du sol jusqu'en haut de la barre (ou un peu au-dessus de la tête). Un bébé
    // garde une zone assez large pour un doigt d'enfant.
    const barre = sante !== undefined && !auNid;
    const hautZone = haut + (barre ? PX_HAUT_BARRE * k : MARGE_APPUI);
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
      envieRef.current.position.y = hautZone + saut + ENVIE.taille * 0.5 + 0.02 + flotte;
      const k = ENVIE.taille * (0.6 + 0.4 * o);
      envieRef.current.scale.set(k, k, 1);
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
      </group>
      {/* Barre de santé juste au-dessus de la tête (cachée si la santé n'est pas donnée) */}
      {/* Au nid, la barre du nid (biberon) suffit : celle des parents se cache. */}
      {sante !== undefined && !auNid && (
        <group ref={bulles}>
          <BarreSante sante={sante} palette={palette} tete={HAUT_COCHON} />
        </group>
      )}
      {envieMontree !== null && (
        <group ref={envieRef} position={[0, 2, 0]} visible={false} name="envie">
          <sprite renderOrder={12}>
            <spriteMaterial
              ref={envieMat}
              map={textureEnvie(envieMontree, palette)}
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
