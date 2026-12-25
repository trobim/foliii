import { Box3, Vector3, type Camera, type Object3D } from 'three';
import type { CibleSceneTuto } from '@foliii/content';

/**
 * Repères écran du tutoriel : où se trouvent, en px CSS, les objets que le doigt de Piquou montre
 * (Popcorn, la cabane, le nid, le villageois à la barrière…). La scène les calcule à chaque image
 * (`ReperesTuto`, dans le Canvas) et les écrit dans ce petit magasin mutable ; le doigt et le
 * projecteur les lisent dans leur propre boucle requestAnimationFrame. Aucun rendu React à
 * chaque image.
 *
 * Seuls les repères demandés (`demander`) sont calculés : rien ne tourne quand le tuto se tait.
 */

/**
 * Une cible de la scène, un cochon d'Inde précis (`cochon:<id>`, ex. celui à confier), ou Piquou
 * (`piquou` : la bulle à icône de l'interface se pose au-dessus de sa tête).
 */
export type NomRepere = CibleSceneTuto | 'piquou' | `cochon:${string}`;

export interface RepereEcran {
  /** Centre de l'objet à l'écran (px CSS, depuis le coin haut gauche de la fenêtre). */
  x: number;
  y: number;
  /** Haut de l'objet à l'écran (px) : la bulle de Piquou se pose juste au-dessus. */
  haut: number;
  /** Demi-taille de l'objet à l'écran (px), pour le trou du projecteur. */
  rayon: number;
  /** Faux : l'objet est absent, derrière la caméra ou hors de l'écran. */
  visible: boolean;
}

/** Nom (ou début de nom) de l'objet Three.js de chaque cible. */
const NOMS: Record<CibleSceneTuto, { nom: string } | { prefixe: string }> = {
  popcorn: { nom: 'cochon-popcorn' },
  chocolat: { nom: 'cochon-chocolat' },
  cabane: { nom: 'zone-cabane' },
  nid: { nom: 'objet-nid' },
  mangeoire: { nom: 'emplacement-mangeoire' },
  course: { nom: 'arche-course' },
  boite: { nom: 'boite-aux-lettres' },
  villageois: { prefixe: 'villageois-' },
  terrain: { prefixe: 'terrain-' },
  porteGlace: { nom: 'portail-neige' },
  portailVolcan: { nom: 'portail-volcan' },
  portailJungle: { nom: 'portail-jungle' },
  portailEspace: { nom: 'portail-espace' },
  // Résolu avec l'id du cochon d'Inde qui a une envie (`definirCochonEnvie`).
  cochonEnvie: { nom: '' },
};

/** Le nom de l'objet à chercher pour ce repère (null : rien à chercher). */
export function nomObjet(
  repere: NomRepere,
  cochonEnvie: string | null,
): { nom: string } | { prefixe: string } | null {
  if (repere.startsWith('cochon:')) return { nom: `cochon-${repere.slice('cochon:'.length)}` };
  if (repere === 'cochonEnvie') return cochonEnvie ? { nom: `cochon-${cochonEnvie}` } : null;
  if (repere === 'piquou') return { nom: 'piquou-corps' };
  return NOMS[repere as CibleSceneTuto] ?? null;
}

/** Bornes du rayon du projecteur (px) : jamais un trou d'épingle, jamais tout l'écran. */
export const RAYON_MIN = 34;
export const RAYON_MAX = 150;

/**
 * Projette une boîte (coins en coordonnées monde) à l'écran : centre et demi-taille en px.
 * Pure (testée) : `projeter` rend les coordonnées normalisées (-1 à 1) d'un point.
 */
export function repereDeBoite(
  coins: readonly Vector3[],
  projeter: (p: Vector3) => Vector3,
  ecran: { left: number; top: number; width: number; height: number },
): RepereEcran {
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  let devant = false;
  for (const c of coins) {
    const p = projeter(c.clone());
    if (p.z < 1) devant = true;
    const x = ecran.left + ((p.x + 1) / 2) * ecran.width;
    const y = ecran.top + ((1 - p.y) / 2) * ecran.height;
    xMin = Math.min(xMin, x);
    xMax = Math.max(xMax, x);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }
  const x = (xMin + xMax) / 2;
  const y = (yMin + yMax) / 2;
  const rayon = Math.min(RAYON_MAX, Math.max(RAYON_MIN, Math.max(xMax - xMin, yMax - yMin) / 2));
  const visible =
    devant &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= ecran.left &&
    x <= ecran.left + ecran.width &&
    y >= ecran.top &&
    y <= ecran.top + ecran.height;
  return { x, y, haut: yMin, rayon, visible };
}

/** Le magasin des repères (un seul pour le jeu). */
export function creerReperes() {
  const demandes = new Map<NomRepere, number>();
  const valeurs = new Map<NomRepere, RepereEcran>();
  let cochonEnvie: string | null = null;
  return {
    /** Demande qu'un repère soit calculé ; la fonction rendue retire la demande. */
    demander(nom: NomRepere): () => void {
      demandes.set(nom, (demandes.get(nom) ?? 0) + 1);
      return () => {
        const n = (demandes.get(nom) ?? 1) - 1;
        if (n <= 0) {
          demandes.delete(nom);
          valeurs.delete(nom);
        } else demandes.set(nom, n);
      };
    },
    /** Les repères demandés en ce moment. */
    demandes: (): NomRepere[] => [...demandes.keys()],
    lire: (nom: NomRepere): RepereEcran | null => valeurs.get(nom) ?? null,
    ecrire: (nom: NomRepere, r: RepereEcran | null) => {
      if (r) valeurs.set(nom, r);
      else valeurs.delete(nom);
    },
    /** Le cochon d'Inde qui a une envie (cible `cochonEnvie`), donné par l'interface. */
    definirCochonEnvie: (id: string | null) => {
      cochonEnvie = id;
    },
    cochonEnvie: () => cochonEnvie,
  };
}

export type Reperes = ReturnType<typeof creerReperes>;

/** Le magasin partagé par la scène (écriture) et le doigt de Piquou (lecture). */
export const reperesTuto = creerReperes();

/** Cherche l'objet d'un repère dans la scène. */
export function chercherObjet(
  racine: Object3D,
  cle: { nom: string } | { prefixe: string },
): Object3D | null {
  if ('nom' in cle) return racine.getObjectByName(cle.nom) ?? null;
  let trouve: Object3D | null = null;
  racine.traverse((o) => {
    if (!trouve && o.visible && o.name.startsWith(cle.prefixe)) trouve = o;
  });
  return trouve;
}

const boite = new Box3();
const COINS = Array.from({ length: 8 }, () => new Vector3());

/** Le repère écran d'un objet (boîte englobante projetée). */
export function repereObjet(
  objet: Object3D,
  camera: Camera,
  ecran: { left: number; top: number; width: number; height: number },
): RepereEcran | null {
  boite.setFromObject(objet);
  if (boite.isEmpty()) return null;
  const { min, max } = boite;
  let k = 0;
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) COINS[k++]!.set(x, y, z);
  return repereDeBoite(COINS, (p) => p.project(camera), ecran);
}
