/**
 * Le pouvoir de Chocolat (gagné dans la Jungle) : des petites fleurs poussent où elle marche, puis
 * s'effacent. Pour le plaisir des yeux : aucune règle n'en dépend, rien n'est sauvegardé.
 */
import { useLayoutEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLEURS_CHOCOLAT } from '@foliii/content';
import { TEINTES_JUNGLE as T } from './palettes';
import { matPelage } from './partage';
import { avancerTemps } from './tempsContinu';
import type { Positions } from './voisins';

const F = FLEURS_CHOCOLAT;
const COULEURS = [T.roses[0], '#ffffff', T.jaune, '#b79cf0'].map((c) => new Color(c));
const PETALES = mergeGeometries(
  [0, 1, 2, 3, 4].map((k) =>
    new SphereGeometry(0.5, 8, 6)
      .scale(0.13, 0.05, 0.1)
      .rotateZ(0.25)
      .translate(0.075, 0.1, 0)
      .rotateY((k / 5) * Math.PI * 2),
  ),
);
const COEUR = new SphereGeometry(0.5, 8, 6).scale(0.08, 0.06, 0.08).translate(0, 0.12, 0);
const FEUILLES = mergeGeometries(
  [0, 1, 2].map((k) =>
    new SphereGeometry(0.5, 8, 6)
      .scale(0.17, 0.04, 0.08)
      .rotateZ(0.3)
      .translate(0.09, 0.03, 0)
      .rotateY(k * 2.1 + 0.4),
  ),
);

export interface FleurAuSol {
  x: number;
  z: number;
  /** Heure de la pousse (s). */
  nee: number;
}

/** Une fleur de plus si elle a assez marché depuis la dernière ; les plus vieilles partent. */
export function semer(
  fleurs: readonly FleurAuSol[],
  t: number,
  p: { x: number; z: number },
): readonly FleurAuSol[] {
  const der = fleurs.at(-1);
  if (der && Math.hypot(p.x - der.x, p.z - der.z) < F.ecart) return fleurs;
  return [...fleurs.filter((f) => t - f.nee < F.vie), { ...p, nee: t }].slice(-F.max);
}

/** Taille d'une fleur selon son âge : elle éclot, reste, puis s'efface doucement. */
export function tailleFleur(age: number): number {
  if (age <= 0 || age >= F.vie) return 0;
  const pousse = Math.min(1, age / 0.7);
  return Math.min(pousse * (1 + Math.sin(pousse * Math.PI) * 0.25), (F.vie - age) / 2);
}

export function FleursChocolat({
  id,
  positions,
  libre,
  immobile,
}: {
  /** Le cochon d'Inde qui fait pousser les fleurs. */
  id: string;
  positions: RefObject<Positions>;
  /** Pas de fleur dans la cabane ni sous un objet. */
  libre: (x: number, z: number) => boolean;
  immobile: boolean;
}): JSX.Element {
  const fleurs = useRef<readonly FleurAuSol[]>([]);
  const temps = useRef(0);
  const petales = useRef<InstancedMesh>(null);
  const coeurs = useRef<InstancedMesh>(null);
  const feuilles = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  /** Rien à redessiner quand tout est effacé. */
  const vide = useRef(false);

  useLayoutEffect(() => {
    for (const m of [petales.current, coeurs.current, feuilles.current]) if (m) m.count = 0;
  }, []);

  useFrame((_, dt) => {
    temps.current = avancerTemps(temps.current, dt);
    const t = temps.current;
    const p = positions.current.get(id);
    if (p) {
      // Sur le côté de ses pas, un coup à gauche, un coup à droite.
      const n = fleurs.current.length;
      const ici = { x: p.x + Math.sin(n * 2.4 + t) * 0.12, z: p.z + Math.cos(n * 1.7 + t) * 0.12 };
      if (libre(ici.x, ici.z)) fleurs.current = semer(fleurs.current, t, ici);
    }
    const vivantes = fleurs.current.filter((f) => t - f.nee < F.vie);
    if (vivantes.length === 0 && vide.current) return;
    vide.current = vivantes.length === 0;
    const [a, b, c] = [petales.current, coeurs.current, feuilles.current];
    if (!a || !b || !c) return;
    vivantes.forEach((f, k) => {
      // Sa couleur et son angle viennent de sa place : ils ne changent pas quand d'autres partent.
      const graine = Math.abs(Math.round(f.nee * 997));
      o.position.set(f.x, 0, f.z);
      o.rotation.y = graine;
      o.scale.setScalar(
        Math.max(0.001, immobile ? 1 : tailleFleur(t - f.nee)) * (1.1 + (graine % 5) * 0.09),
      );
      o.updateMatrix();
      a.setMatrixAt(k, o.matrix);
      b.setMatrixAt(k, o.matrix);
      c.setMatrixAt(k, o.matrix);
      a.setColorAt(k, COULEURS[graine % COULEURS.length]!);
    });
    for (const m of [a, b, c]) {
      m.count = vivantes.length;
      m.instanceMatrix.needsUpdate = true;
    }
    if (a.instanceColor) a.instanceColor.needsUpdate = true;
  });

  return (
    <group name="fleurs-chocolat">
      <instancedMesh
        ref={petales}
        args={[PETALES, matPelage('#ffffff', '#ffffff'), F.max]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={coeurs}
        args={[COEUR, matPelage(T.coeur, '#fff3c4'), F.max]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={feuilles}
        args={[FEUILLES, matPelage(T.palmes[1], T.reflet), F.max]}
        frustumCulled={false}
      />
    </group>
  );
}
