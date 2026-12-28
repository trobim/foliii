import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  LatheGeometry,
  MeshStandardMaterial,
  Object3D,
  TubeGeometry,
  Vector2,
  type BufferGeometry,
  type Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
 * Objets dessinés en code : leurs pièces fusionnées en une seule géométrie, couleurs dans les
 * sommets (grands objets, améliorations du garde-manger, de l'abreuvoir et de la mangeoire).
 */

/** Feutrine et bois peint : mat, couleur par sommet. Une seule matière pour tous ces objets. */
export const MAT_SOMMETS = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.9,
  metalness: 0,
});

/** Une pièce : sa forme (à elle), sa couleur, sa place. */
export function piece(
  g: BufferGeometry,
  couleur: string,
  p: readonly [number, number, number] = [0, 0, 0],
  r: readonly [number, number, number] = [0, 0, 0],
  s: readonly [number, number, number] = [1, 1, 1],
): BufferGeometry {
  const o = new Object3D();
  o.position.set(...p);
  o.rotation.set(...r);
  o.scale.set(...s);
  o.updateMatrix();
  // Copie sans index : les formes extrudées n'en ont pas, et la fusion les veut toutes pareilles.
  const copie = g.index ? g.toNonIndexed() : g.clone();
  copie.deleteAttribute('uv');
  copie.applyMatrix4(o.matrix);
  peindre(copie, () => couleur);
  return copie;
}

/** Couleur de chaque sommet, selon sa hauteur. */
export function peindre(g: BufferGeometry, couleurDe: (y: number) => string | Color): void {
  const pos = g.getAttribute('position');
  const t = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let k = 0; k < pos.count; k++) c.set(couleurDe(pos.getY(k))).toArray(t, k * 3);
  g.setAttribute('color', new BufferAttribute(t, 3));
}

export function fusion(pieces: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  if (!g) throw new Error('Formes incompatibles');
  g.computeBoundingSphere();
  return g;
}

/** Une géométrie construite une seule fois par palette, partagée par toutes les scènes. */
export function parPalette<C extends object, T>(faire: (c: C) => T): (c: C) => T {
  const faites = new WeakMap<C, T>();
  return (c) => {
    let g = faites.get(c);
    if (!g) faites.set(c, (g = faire(c)));
    return g;
  };
}

export const profil = (points: readonly (readonly [number, number])[], segments = 48) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    segments,
  );

/** Un tube dodu le long de points (arches, jets d'eau). */
export const tube = (points: Vector3[], rayon: number, segments = 28) =>
  new TubeGeometry(new CatmullRomCurve3(points), segments, rayon, 10, false);
