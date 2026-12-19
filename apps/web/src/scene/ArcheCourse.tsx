import { useEffect, useRef, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { Fige } from './Fige';
import { GEO, MAT_INVISIBLE, OmbreDouce, boite, mat, matPelage } from './partage';
import type { Palette } from './palettes';

/** Hauteur des poteaux et écart entre eux (unités de la case). */
const HAUT_ARCHE = 1.05;
const ECART_ARCHE = 0.78;
/** Zone d'appui invisible, plus large que l'arche (doigts d'enfant). */
export const ZONE_ARCHE = { largeur: 1.2, hauteur: 1.4, profondeur: 0.9 } as const;
const GEO_FANION = boite(0.15, 0.17, 0.03, 0.014, 3);
const GEO_CASE = boite(0.15, 0.025, 0.15, 0.01, 2);
const NB_FANIONS = 5;

/**
 * L'arche de départ de la course, sur une case de la ferme : deux poteaux ronds en bois, une
 * corde et ses fanions en feutre, un damier au sol. Formes en code (élément de décor) : aucune
 * ombre en direct, une ombre douce au sol tient lieu de lumière cuite. Toucher l'arche ouvre la
 * course.
 */
export function ArcheCourse({
  palette,
  onToucher,
  onAutre,
  ombres = true,
  ecart = ECART_ARCHE,
  haut = HAUT_ARCHE,
}: {
  palette: Palette;
  /** Écart entre les poteaux (la piste du coin des aventures : ses trois couloirs). */
  ecart?: number | undefined;
  /** Hauteur des poteaux. */
  haut?: number | undefined;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  ombres?: boolean | undefined;
}): JSX.Element {
  const c = palette.course;
  const ECART = ecart;
  const HAUT = haut;
  const colonnes = Math.max(5, Math.round(ECART / 0.15));
  const nbFanions = Math.max(NB_FANIONS, Math.round(ECART / 0.16));
  const zone = { ...ZONE_ARCHE, largeur: Math.max(ZONE_ARCHE.largeur, ECART + 0.4) };
  const curseur = useRef(false);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher) onToucher();
    else onAutre?.();
  };
  return (
    <group name="arche-course">
      {ombres && <OmbresArche palette={palette} />}
      <Fige>
        {/* Damier au sol, entre les poteaux */}
        {Array.from({ length: colonnes * 2 }, (_, k) => {
          const i = k % colonnes;
          const j = Math.floor(k / colonnes);
          return (
            <mesh
              key={k}
              geometry={GEO_CASE}
              material={mat((i + j) % 2 ? c.damierFonce : c.damierClair)}
              position={[(i - (colonnes - 1) / 2) * 0.15, 0.015, (j - 0.5) * 0.15]}
            />
          );
        })}
        {[-1, 1].map((s) => (
          <group key={s} position={[(s * ECART) / 2, 0, 0]}>
            <mesh
              geometry={GEO.galet}
              material={mat(c.poteauBord)}
              position={[0, 0.05, 0]}
              scale={[0.2, 0.1, 0.2]}
            />
            <mesh
              geometry={GEO.cylindre}
              material={mat(c.poteau)}
              position={[0, HAUT / 2, 0]}
              scale={[0.11, HAUT, 0.11]}
            />
            <mesh
              geometry={GEO.bille}
              material={mat(c.poteauBord)}
              position={[0, HAUT + 0.03, 0]}
              scale={0.15}
            />
          </group>
        ))}
        {/* Corde un peu tombante et fanions */}
        <mesh
          geometry={GEO.cylindre}
          material={mat(c.corde)}
          position={[0, HAUT - 0.06, 0]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[0.025, ECART, 0.025]}
        />
        {Array.from({ length: nbFanions }, (_, k) => {
          const x = ((k + 0.5) / nbFanions - 0.5) * (ECART - 0.08);
          const creux = 0.05 * Math.cos((x / ECART) * Math.PI);
          return (
            <mesh
              key={k}
              geometry={GEO_FANION}
              material={matPelage(c.fanions[k % c.fanions.length]!, c.corde)}
              position={[x, HAUT - 0.16 - creux, 0]}
              rotation={[0, 0, Math.PI / 4]}
              scale={[1, 1, 1]}
            />
          );
        })}
      </Fige>
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[zone.largeur, zone.hauteur, zone.profondeur]}
        position={[0, zone.hauteur / 2, 0]}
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

/** Ombres douces de l'arche au sol : sous chaque poteau, et l'ombre de la corde poussée par le soleil. */
export function OmbresArche({ palette }: { palette: Palette }): JSX.Element {
  return (
    <group>
      <OmbreDouce
        c={palette.lumiere.ombre}
        p={[-ECART_ARCHE / 2, 0, 0]}
        s={[0.3, 0.3]}
        opacite={0.4}
      />
      <OmbreDouce
        c={palette.lumiere.ombre}
        p={[ECART_ARCHE / 2, 0, 0]}
        s={[0.3, 0.3]}
        opacite={0.4}
      />
      <OmbreDouce c={palette.lumiere.ombre} p={[0.2, 0, -0.35]} s={[0.9, 0.3]} opacite={0.15} />
    </group>
  );
}
