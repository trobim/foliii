/**
 * Les liquides des mondes (la lave du Mont Braise, l'eau du Val Liane) : leur matière animée, les
 * mares au rebord de feutre et les flaques de lumière douce. Tout en code.
 */
import { useEffect, useMemo, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, ExtrudeGeometry, MeshBasicMaterial, Shape, type Material } from 'three';
import { GEO } from './partage';
import { textureBrume } from './PorteGlace';
import { avancerTemps } from './tempsContinu';

/** Le temps de tous les liquides (LiquideVivant le fait avancer). */
export const TEMPS_LIQUIDE = { value: 0 };
const liquides = new Map<string, MeshBasicMaterial>();

export interface TeintesLiquide {
  base: string;
  clair: string;
  sombre: string;
}

/**
 * Un liquide de dessin animé (lave, eau) : une crème qui brille d'elle-même, avec des veines
 * claires qui dérivent lentement (calculées dans la matière, sans texture). Une matière par jeu
 * de teintes, partagée.
 */
export function matLiquide({ base, clair, sombre }: TeintesLiquide): MeshBasicMaterial {
  const cle = `${base}|${clair}|${sombre}`;
  const deja = liquides.get(cle);
  if (deja) return deja;
  const m = new MeshBasicMaterial({ color: base, toneMapped: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTemps = TEMPS_LIQUIDE;
    sh.uniforms.uClair = { value: new Color(clair) };
    sh.uniforms.uSombre = { value: new Color(sombre) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLiquide;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vLiquide = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vLiquide = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLiquide;
        uniform float uTemps;
        uniform vec3 uClair;
        uniform vec3 uSombre;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p = vLiquide.xz + vec2(0.0, vLiquide.y);
        p += 0.55 * vec2(sin(p.y * 1.3 + uTemps * 0.35), cos(p.x * 1.1 - uTemps * 0.3));
        float vague = sin(p.x * 1.6 + uTemps * 0.25) + sin(p.y * 2.1 - uTemps * 0.3)
          + 0.6 * sin((p.x + p.y) * 2.7 + uTemps * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSombre, smoothstep(0.3, 2.2, -vague) * 0.55);
        // Des filets clairs et fins, comme du caramel qu'on remue.
        float filet = 1.0 - smoothstep(0.0, 0.16, abs(vague - 0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb, uClair, filet * 0.65);`,
      );
  };
  liquides.set(cle, m);
  return m;
}

/** Fait avancer les liquides (à poser une fois dans chaque scène qui en montre). */
export function LiquideVivant({ immobile }: { immobile: boolean }): null {
  useFrame((_, dt) => {
    if (!immobile) TEMPS_LIQUIDE.value = avancerTemps(TEMPS_LIQUIDE.value, dt) % 10_000;
  });
  return null;
}

const lueurs = new Map<string, MeshBasicMaterial>();
/** Une flaque de lumière à plat (posée sur le sol, sans ombre). */
export function matLueur(couleur: string, opacite: number): MeshBasicMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = lueurs.get(cle);
  if (!m) {
    m = new MeshBasicMaterial({
      map: textureBrume('#ffffff'),
      color: couleur,
      transparent: true,
      opacity: opacite,
      depthWrite: false,
      toneMapped: false,
    });
    lueurs.set(cle, m);
  }
  return m;
}

export function LueurSol({
  p = [0, 0, 0],
  taille,
  opacite = 0.5,
  couleur,
}: {
  p?: readonly [number, number, number];
  taille: number;
  opacite?: number;
  couleur: string;
}): JSX.Element {
  return (
    <mesh
      geometry={GEO.plan}
      material={matLueur(couleur, opacite)}
      position={[p[0], p[1] + 0.02, p[2]]}
      scale={[taille, 1, taille]}
    />
  );
}

/* ------------------------------------------------------------------ les mares */

function rectangleArrondi(l: number, p: number, r: number): Shape {
  const s = new Shape();
  const x = -l / 2;
  const y = -p / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + l - r, y);
  s.quadraticCurveTo(x + l, y, x + l, y + r);
  s.lineTo(x + l, y + p - r);
  s.quadraticCurveTo(x + l, y + p, x + l - r, y + p);
  s.lineTo(x + r, y + p);
  s.quadraticCurveTo(x, y + p, x, y + p - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Mare au rebord dodu (largeur × profondeur, coins ronds). */
export function Mare({
  largeur,
  profondeur,
  rayon,
  liquide,
  bord: matBord,
  lueur,
}: {
  largeur: number;
  profondeur: number;
  rayon: number;
  liquide: Material;
  bord: Material;
  /** Flaque de lumière tout autour. */
  lueur?: Material;
}): JSX.Element {
  const { creme, bord } = useMemo(() => {
    const creme = new ExtrudeGeometry(
      rectangleArrondi(largeur - 0.2, profondeur - 0.2, rayon - 0.05),
      { depth: 0.03, bevelEnabled: false, curveSegments: 16 },
    ).rotateX(-Math.PI / 2);
    const tour = rectangleArrondi(largeur + 0.12, profondeur + 0.12, rayon + 0.08);
    tour.holes.push(rectangleArrondi(largeur - 0.3, profondeur - 0.3, rayon - 0.1));
    const bord = new ExtrudeGeometry(tour, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 5,
      curveSegments: 16,
    }).rotateX(-Math.PI / 2);
    return { creme, bord };
  }, [largeur, profondeur, rayon]);
  useEffect(
    () => () => {
      creme.dispose();
      bord.dispose();
    },
    [creme, bord],
  );
  return (
    <group>
      {lueur && (
        <mesh
          geometry={GEO.plan}
          material={lueur}
          position={[0, 0.012, 0]}
          scale={[largeur * 1.7, 1, profondeur * 1.9]}
        />
      )}
      <mesh geometry={creme} material={liquide} position={[0, 0.02, 0]} />
      <mesh geometry={bord} material={matBord} receiveShadow />
    </group>
  );
}
