import { useEffect, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Group } from 'three';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { Fige } from './Fige';
import { GEO, MAT_INVISIBLE, OmbreDouce, boite, mat, matPelage } from './partage';
import type { Palette } from './palettes';
import { BOITE } from './plan';
import { ANGLE_BAISSE, angleDrapeau, avancerDrapeau, type EtatDrapeau } from './boiteScene';

/** Taille de toute la boîte : assez grosse pour se voir et se toucher sur téléphone. */
export const ECHELLE_BOITE = 1.4;
/** Hauteur du poteau (le dessous de la boîte). */
const HAUT_POTEAU = 0.56;
/** Boîte dodue : longueur (x, de l'arrière vers la porte), hauteur, largeur (z). */
const CORPS = { l: 0.56, h: 0.38, p: 0.4 } as const;
/** Centre de la boîte (y). */
const Y_CORPS = HAUT_POTEAU + CORPS.h / 2;
/**
 * Zone d'appui invisible (cylindre, comme les villageois), bien plus large que la boîte (doigts
 * d'enfant), drapeau levé compris. En unités de la boîte (avant ECHELLE_BOITE) : 1,4 unité de
 * large dans la scène, soit environ 48 px sur un téléphone de 390 px au cadrage de départ.
 */
export const ZONE_BOITE = { rayon: 0.5, hauteur: 1.3 } as const;
/** Drapeau : longueur de la tige et taille du fanion. */
const TIGE = 0.36;
const FANION = { l: 0.16, h: 0.13 } as const;
/** La porte de la boîte regarde le chemin (+x) ; le drapeau est sur le côté vu par la caméra (+z). */
const GEO_CORPS = boite(CORPS.l, CORPS.h, CORPS.p, 0.17, 5);
const GEO_PORTE = boite(0.06, CORPS.h - 0.08, CORPS.p - 0.1, 0.03, 4);
const GEO_PLATEAU = boite(CORPS.l - 0.06, 0.06, CORPS.p - 0.08, 0.03, 3);
const GEO_FANION = boite(FANION.l, FANION.h, 0.035, 0.017, 3);
const GEO_LETTRE = boite(0.26, 0.18, 0.025, 0.012, 2);

export interface BoiteAuxLettresProps {
  palette: Palette;
  /** Vrai : une lettre (un cadeau) attend, le drapeau se lève et l'enveloppe dépasse de la fente. */
  drapeau: boolean;
  /** Appui sur la boîte (zone généreuse). Absent : la boîte compte comme le décor (`onAutre`). */
  onToucher?: (() => void) | undefined;
  /** Appui sur la boîte quand elle n'est pas interactive (désélectionner, comme le sol). */
  onAutre?: (() => void) | undefined;
  /** Drapeau immobile : il passe d'une position à l'autre sans ressort. */
  mouvementReduit?: boolean | undefined;
  /**
   * Dessine ses ombres douces au sol (vrai par défaut). Faux quand un `ObjetPose` les dessine à
   * sa place (`OmbresBoite`), pour qu'elles restent au sol quand la boîte est soulevée.
   */
  ombres?: boolean | undefined;
}

/** Ombres douces de la boîte au sol : sous le poteau, et celle de la boîte poussée par le soleil. */
export function OmbresBoite({ palette }: { palette: Palette }): JSX.Element {
  return (
    <group scale={ECHELLE_BOITE}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.42, 0.42]} opacite={0.45} />
      <OmbreDouce c={palette.lumiere.ombre} p={[0.22, 0, -0.26]} s={[0.75, 0.6]} opacite={0.22} />
    </group>
  );
}

/**
 * Boîte aux lettres en feutrine (J5) : une boîte bleue toute ronde sur un poteau en bois, dessinée
 * au centre de sa case (la scène la pose à sa pose courante, case de départ : BOITE dans plan.ts). Formes en code (élément de décor) : rien ne porte
 * d'ombre en direct, une ombre douce posée au sol tient lieu de lumière cuite. Les parties fixes
 * sont fusionnées (Fige) ; seuls le drapeau et la lettre bougent.
 */
export function BoiteAuxLettres({
  palette,
  drapeau,
  onToucher,
  onAutre,
  mouvementReduit = false,
  ombres = true,
}: BoiteAuxLettresProps): JSX.Element {
  const b = palette.boite;
  const pivot = useRef<Group>(null);
  const lettre = useRef<Group>(null);
  const etat = useRef<EtatDrapeau>({ angle: angleDrapeau(drapeau), vitesse: 0 });
  const curseur = useRef(false);

  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );

  useFrame((_, dt) => {
    const e = etat.current;
    const cible = angleDrapeau(drapeau);
    if (e.angle !== cible || e.vitesse !== 0) avancerDrapeau(e, cible, dt, mouvementReduit);
    if (pivot.current) pivot.current.rotation.z = e.angle;
    if (lettre.current) {
      // L'enveloppe sort de la fente au rythme du drapeau (0 : rangée, 1 : bien visible).
      const p = Math.min(1, Math.max(0, 1 - e.angle / ANGLE_BAISSE));
      lettre.current.visible = p > 0.02;
      lettre.current.position.y = HAUT_POTEAU + CORPS.h - 0.1 + 0.19 * p;
    }
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher) onToucher();
    else onAutre?.();
  };

  const matCorps = matPelage(b.corps, b.corpsClair);
  return (
    <group name="boite-aux-lettres" scale={ECHELLE_BOITE}>
      {/* Lumière cuite : ombre douce sous le poteau, et celle de la boîte poussée par le soleil. */}
      {ombres && (
        <group scale={1 / ECHELLE_BOITE}>
          <OmbresBoite palette={palette} />
        </group>
      )}
      {/* La boîte tournée de BOITE.angle (les ombres, poussées par le soleil, restent en place). */}
      <group rotation={[0, BOITE.angle, 0]}>
        <Fige>
          {/* Pied rond et poteau en bois clair */}
          <mesh
            geometry={GEO.galet}
            material={mat(b.poteauBord)}
            position={[0, 0.05, 0]}
            scale={[0.24, 0.1, 0.24]}
          />
          <mesh
            geometry={GEO.cylindre}
            material={mat(b.poteau)}
            position={[0, HAUT_POTEAU / 2, 0]}
            scale={[0.13, HAUT_POTEAU, 0.13]}
          />
          <mesh
            geometry={GEO_PLATEAU}
            material={mat(b.poteauBord)}
            position={[0, HAUT_POTEAU - 0.01, 0]}
          />
          {/* La boîte dodue, sa porte plus claire et son bouton */}
          <mesh geometry={GEO_CORPS} material={matCorps} position={[0, Y_CORPS + 0.02, 0]} />
          <mesh
            geometry={GEO_PORTE}
            material={matPelage(b.corpsClair, b.tige)}
            position={[CORPS.l / 2 - 0.005, Y_CORPS + 0.02, 0]}
          />
          <mesh
            geometry={GEO.bille}
            material={mat(b.bouton)}
            position={[CORPS.l / 2 + 0.03, Y_CORPS + 0.04, 0.09]}
            scale={0.07}
          />
          {/* Petit axe du drapeau */}
          <mesh
            geometry={GEO.bille}
            material={mat(b.tige)}
            position={[-0.1, Y_CORPS + 0.02, CORPS.p / 2 + 0.01]}
            scale={0.07}
          />
        </Fige>
        {/* La lettre qui dépasse de la fente, tournée vers la caméra (quelle que soit BOITE.angle) */}
        <group ref={lettre} position={[0.06, 0, 0]} rotation={[0, Math.PI / 4 - BOITE.angle, 0.18]}>
          <mesh geometry={GEO_LETTRE} material={mat(b.lettre)} />
          <mesh
            geometry={GEO.bille}
            material={mat(b.cachet)}
            position={[0, 0.01, 0.018]}
            scale={[0.07, 0.07, 0.025]}
          />
        </group>
        {/* Le drapeau : couché le long du côté, ou dressé quand une lettre attend */}
        <group ref={pivot} position={[-0.1, Y_CORPS + 0.02, CORPS.p / 2 + 0.035]}>
          <mesh
            geometry={GEO.cylindre}
            material={mat(b.tige)}
            position={[0, TIGE / 2, 0]}
            scale={[0.04, TIGE, 0.04]}
          />
          <mesh
            geometry={GEO_FANION}
            material={matPelage(b.drapeau, b.lettre)}
            position={[FANION.l / 2 - 0.01, TIGE - FANION.h / 2, 0]}
          />
        </group>
      </group>
      <mesh
        geometry={GEO.cylindre}
        material={MAT_INVISIBLE}
        scale={[ZONE_BOITE.rayon * 2, ZONE_BOITE.hauteur, ZONE_BOITE.rayon * 2]}
        position={[0, ZONE_BOITE.hauteur / 2, 0]}
        onClick={appui}
        onPointerOver={(ev) => {
          if (!onToucher) return;
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
          curseur.current = true;
        }}
        onPointerOut={() => {
          if (curseur.current) document.body.style.cursor = '';
          curseur.current = false;
        }}
      />
    </group>
  );
}
