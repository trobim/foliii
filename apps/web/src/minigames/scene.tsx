/** Morceaux 3D communs aux jeux des mondes : la caméra qui cadre, Popcorn et ses copains. */
import { useRef, type JSX, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group, type PerspectiveCamera } from 'three';
import type { TypeId } from '@foliii/content';
import { CochonModele } from '../scene/CochonModele';
import { ECHELLE_COCHON } from '../scene/CochonPromeneur';
import type { Palette } from '../scene/palettes';
import { OmbreDouce } from '../scene/partage';

/** Point visé, inclinaison (rad), et ce qui doit tenir à l'écran (largeur, hauteur utile). */
export interface Cadre {
  vise: Vector3;
  angle: number;
  l: number;
  h: number;
}

/** La caméra glisse vers le cadre voulu (lu à chaque image). */
export function CameraJeu({
  cadre,
  sansMouvement,
  vitesse = 3.5,
}: {
  cadre: () => Cadre;
  sansMouvement: boolean;
  vitesse?: number;
}): null {
  const etat = useRef<{ vise: Vector3; angle: number; d: number } | null>(null);
  useFrame(({ camera, size }, dt) => {
    const c = cadre();
    const demi = Math.tan((((camera as PerspectiveCamera).fov / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(1, size.height);
    const d = Math.max(c.l / (2 * demi * aspect), c.h / (2 * demi));
    const e = (etat.current ??= { vise: c.vise.clone(), angle: c.angle, d });
    const k = sansMouvement ? 1 : 1 - Math.exp(-dt * vitesse);
    e.vise.lerp(c.vise, k);
    e.angle += (c.angle - e.angle) * k;
    e.d += (d - e.d) * k;
    camera.position.set(
      e.vise.x,
      e.vise.y + Math.sin(e.angle) * e.d,
      e.vise.z + Math.cos(e.angle) * e.d,
    );
    camera.lookAt(e.vise);
  });
  return null;
}

/** Tourne doucement un cochon d'Inde vers un cap, par le plus court chemin. */
export function tourner(g: Group, cap: number, dt: number) {
  const ecart = Math.atan2(Math.sin(cap - g.rotation.y), Math.cos(cap - g.rotation.y));
  g.rotation.y += ecart * Math.min(1, dt * 12);
}

/** Un cochon d'Inde du jeu : `racine` se déplace, `corps` saute et se tasse, l'ombre reste au sol. */
export function CochonJeu({
  racine,
  corps,
  type,
  graine,
  nom,
  palette,
  taille = 1,
  tour = 0,
  ombre = true,
  children,
}: {
  racine: RefObject<Group | null>;
  corps: RefObject<Group | null>;
  type: TypeId;
  graine: string;
  nom?: string;
  palette: Palette;
  taille?: number;
  /** Cap de départ. */
  tour?: number;
  ombre?: boolean;
  /** Ce qu'il porte (casque, cape), dans son repère. */
  children?: ReactNode;
}): JSX.Element {
  return (
    <group ref={racine} rotation={[0, tour, 0]}>
      <group ref={corps}>
        <group scale={ECHELLE_COCHON * taille}>
          <CochonModele graine={graine} type={type} nom={nom ?? graine} palette={palette} />
          {children}
        </group>
      </group>
      {ombre && (
        <OmbreDouce c={palette.lumiere.ombre} s={[1.5 * taille, 1.6 * taille]} opacite={0.4} />
      )}
    </group>
  );
}
