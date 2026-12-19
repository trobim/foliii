import { useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Cactus } from './Cactus';
import { Cloture, cotesCloture } from './Decor';
import { Modele, ModeleInstancie, type Placement } from './Modele';
import { OmbreDouce } from './partage';
import type { Palette } from './palettes';
import { usePlan } from './planContexte';

/**
 * Rebond d'apparition : 0 → 1 avec un dépassement doux (gonfle un peu, puis se pose).
 * `t` de 0 à 1 ; renvoie l'échelle (1 à la fin).
 */
export function rebondPop(t: number): number {
  if (t <= 0) return 0.6;
  if (t >= 1) return 1;
  // Ressort amorti : part de 0,6, dépasse vers 1,12, revient à 1.
  return 1 - 0.4 * Math.exp(-5 * t) * Math.cos(9 * t);
}

/**
 * Piquou (Meshy) : se balance doucement, tourné vers la caméra. `ombre` faux : pas d'ombre douce
 * (un `ObjetPose` la dessine au sol à sa place).
 */
export function PiquouModele({
  palette,
  position,
  immobile = false,
  ombre = true,
}: {
  palette: Palette;
  position: readonly [number, number, number];
  immobile?: boolean;
  ombre?: boolean;
}): JSX.Element {
  const corps = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = immobile ? 0 : clock.elapsedTime;
    if (corps.current) corps.current.rotation.z = Math.sin(t * 1.6) * 0.05;
  });
  return (
    <Modele
      nom="piquou"
      taille={1.55}
      axe="y"
      secours={<Cactus palette={palette} position={position} immobile={immobile} ombre={ombre} />}
      enveloppe={(m) => (
        <group position={position as [number, number, number]} rotation={[0, Math.PI / 4, 0]}>
          {ombre && <OmbreDouce c={palette.lumiere.ombre} s={[1.3, 1.3]} />}
          <group ref={corps}>{m}</group>
        </group>
      )}
    />
  );
}

/** Clôture Meshy : une section (deux poteaux, deux lattes) entre chaque paire de poteaux. */
export function ClotureModele({ palette }: { palette: Palette }): JSX.Element {
  const cloture = usePlan().cloture;
  const { sections, pas } = useMemo(() => {
    const liste: Placement[] = [];
    let plusLong = 0;
    for (const cote of cotesCloture(cloture)) {
      const n = cote.poteaux.length - 1;
      for (let k = 0; k < n; k++) {
        if (k === cote.porte) continue;
        const a = cote.poteaux[k]!;
        const b = cote.poteaux[k + 1]!;
        plusLong = Math.max(plusLong, b - a);
        const t = (a + b) / 2;
        liste.push(
          cote.long === 'x'
            ? { p: [t, 0, cote.fixe], r: 0 }
            : { p: [cote.fixe, 0, t], r: Math.PI / 2 },
        );
      }
    }
    return { sections: liste, pas: plusLong };
  }, [cloture]);
  // Toutes les sections en un seul maillage instancié : 1 appel de dessin au lieu de 31.
  return (
    <ModeleInstancie
      nom="cloture"
      taille={pas + 0.16}
      axe="x"
      placements={sections}
      secours={<Cloture palette={palette} />}
    />
  );
}
