import { describe, expect, it } from 'vitest';
import { BoxGeometry, InstancedMesh, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { cleFusion } from './Fige';

const pose = (m: Mesh) => {
  m.updateMatrixWorld(true);
  return m;
};

describe('Fige : quels maillages fusionner sans changer l’image', () => {
  const mat = new MeshStandardMaterial({ color: '#8fd16a' });

  it('même matière et mêmes ombres : même paquet, quelle que soit la forme', () => {
    const a = pose(new Mesh(new SphereGeometry(0.5, 20, 14), mat));
    const b = pose(new Mesh(new BoxGeometry(), mat));
    b.position.set(2, 0, 1);
    b.updateMatrixWorld(true);
    expect(cleFusion(a)).not.toBeNull();
    expect(cleFusion(a)).toBe(cleFusion(b));
  });

  it('une autre matière ou d’autres ombres : paquets séparés', () => {
    const a = pose(new Mesh(new BoxGeometry(), mat));
    const autre = pose(new Mesh(new BoxGeometry(), new MeshStandardMaterial()));
    const ombre = pose(new Mesh(new BoxGeometry(), mat));
    ombre.castShadow = true;
    expect(cleFusion(autre)).not.toBe(cleFusion(a));
    expect(cleFusion(ombre)).not.toBe(cleFusion(a));
  });

  it('laisse tels quels : transparent, miroir, instancié, caché', () => {
    const transparent = pose(
      new Mesh(new BoxGeometry(), new MeshStandardMaterial({ transparent: true })),
    );
    const miroir = new Mesh(new BoxGeometry(), mat);
    miroir.scale.set(-1, 1, 1);
    pose(miroir);
    const inst = pose(new InstancedMesh(new BoxGeometry(), mat, 3));
    const cache = pose(new Mesh(new BoxGeometry(), mat));
    cache.visible = false;
    expect(cleFusion(transparent)).toBeNull();
    expect(cleFusion(miroir)).toBeNull();
    expect(cleFusion(inst)).toBeNull();
    expect(cleFusion(cache)).toBeNull();
  });
});
