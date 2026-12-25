/**
 * Panneau en bois planté à côté d'un portail : le nom du lieu où il mène, avec son petit dessin
 * (Fabio, 25 décembre 2026). Un portail pas encore ouvert garde son panneau, avec un cadenas.
 */
import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  MeshBasicMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type Group,
} from 'three';
import { Bloc, GEO, OmbreDouce, melange } from './partage';
import type { Palette } from './palettes';

const textures = new Map<string, CanvasTexture>();
const ici = new Vector3();
const q = new Quaternion();

function textureNom(palette: Palette, nom: string, emoji: string, ferme: boolean): CanvasTexture {
  const m = palette.marche;
  const cle = [nom, emoji, ferme, m.bulle, m.trait].join('|');
  const deja = textures.get(cle);
  if (deja) return deja;
  const l = 512;
  const h = 160;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const tex = new CanvasTexture(toile);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const dessiner = () => {
    const ctx = toile.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, l, h);
    ctx.fillStyle = m.trait;
    ctx.beginPath();
    ctx.roundRect(8, 14, l - 16, h - 28, 56);
    ctx.fill();
    ctx.fillStyle = m.bulle;
    ctx.beginPath();
    ctx.roundRect(15, 21, l - 30, h - 42, 50);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = '64px system-ui, "Noto Color Emoji", sans-serif';
    ctx.fillText(ferme ? '🔒' : emoji, 82, h / 2 + 4);
    ctx.font = '800 66px Nunito, "Baloo 2", system-ui, sans-serif';
    ctx.fillStyle = m.trait;
    ctx.globalAlpha = ferme ? 0.75 : 1;
    ctx.fillText(nom, 300, h / 2 + 5, l - 160);
    ctx.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  dessiner();
  // La police arrondie arrive parfois après le premier dessin : on redessine une fois.
  void document.fonts?.ready.then(dessiner);
  textures.set(cle, tex);
  return tex;
}

export function PanneauNom({
  palette,
  nom,
  emoji,
  ferme = false,
  p,
  r = 0,
}: {
  palette: Palette;
  nom: string;
  emoji: string;
  ferme?: boolean;
  p: readonly [number, number, number];
  r?: number;
}): JSX.Element {
  const m = palette.marche;
  const face = useMemo(
    () =>
      new MeshBasicMaterial({
        map: textureNom(palette, nom, emoji, ferme),
        transparent: true,
        toneMapped: false,
        fog: false,
      }),
    [palette, nom, emoji, ferme],
  );
  useEffect(() => () => face.dispose(), [face]);
  // Le panneau se tourne toujours vers la caméra (autour de son poteau) : lisible de partout.
  const ref = useRef<Group>(null);
  useFrame(({ camera }) => {
    const g = ref.current;
    if (!g?.parent) return;
    g.getWorldPosition(ici);
    const a = Math.atan2(camera.position.x - ici.x, camera.position.z - ici.z);
    g.parent.getWorldQuaternion(q);
    // Angle voulu dans le monde, moins la rotation du parent (autour de y seulement).
    const parent = 2 * Math.atan2(q.y, q.w);
    g.rotation.y = a - parent;
  });
  const bois = m.panneau;
  const L = 1.6;
  const H = 0.5;
  return (
    <group ref={ref} position={p as [number, number, number]} rotation={[0, r, 0]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.6, 0.35]} opacite={0.3} />
      <Bloc
        g="capsule"
        c={melange(bois, m.trait, 0.15)}
        p={[0, 0.42, -0.05]}
        s={[0.12, 0.62, 0.12]}
      />
      {/* La planche penche un peu en arrière : lisible même vue de haut. */}
      <group position={[0, 0.95, 0]} rotation={[-0.45, 0, 0]}>
        <Bloc
          g="galet"
          c={melange(bois, m.trait, 0.3)}
          p={[0, 0, -0.02]}
          s={[L + 0.08, H + 0.08, 0.08]}
        />
        <Bloc g="galet" c={bois} p={[0, 0, 0.01]} s={[L, H, 0.08]} />
        <mesh
          geometry={GEO.plan}
          material={face}
          position={[0, 0, 0.055]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[L * 0.96, 1, H * 0.96]}
        />
      </group>
    </group>
  );
}
