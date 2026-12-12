import { useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Cactus } from './Cactus';
import { Cabane, Cloture, CoinRepas, type RemplacesParAchats } from './Decor';
import { Modele, ModeleInstancie, type Placement } from './Modele';
import { OmbreDouce } from './partage';
import type { Palette } from './palettes';
import { BIBERON, CABANE, CLOTURE, FOIN, GAMELLE } from './plan';

/** Hauteur de la cabane Meshy (la barre de propreté flotte au-dessus, à HAUT_CABANE). */
const HAUT_MODELE_CABANE = 2.05;

/** Cabane Meshy : porte tournée vers l'enclos, fenêtre vers la caméra. */
export function CabaneModele({ palette }: { palette: Palette }): JSX.Element {
  return (
    <Modele
      nom="cabane"
      taille={HAUT_MODELE_CABANE}
      axe="y"
      secours={<Cabane palette={palette} />}
      enveloppe={(m) => (
        <group position={[CABANE.x, 0, CABANE.z]}>
          <OmbreDouce c={palette.lumiere.ombre} p={[0.1, 0, 0.15]} s={[3.1, 2.7]} opacite={0.45} />
          <group rotation={[0, Math.PI / 2, 0]}>{m}</group>
        </group>
      )}
    />
  );
}

/** Piquou (Meshy) : se balance doucement, tourné vers la caméra. */
export function PiquouModele({
  palette,
  position,
  immobile = false,
}: {
  palette: Palette;
  position: readonly [number, number, number];
  immobile?: boolean;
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
      secours={<Cactus palette={palette} position={position} immobile={immobile} />}
      enveloppe={(m) => (
        <group position={position as [number, number, number]} rotation={[0, Math.PI / 4, 0]}>
          <OmbreDouce c={palette.lumiere.ombre} s={[1.3, 1.3]} />
          <group ref={corps}>{m}</group>
        </group>
      )}
    />
  );
}

/**
 * Coin repas Meshy : balle de foin, gamelle, biberon accroché à la clôture du fond. La grande
 * mangeoire achetée remplace le foin et la gamelle, le gros abreuvoir le biberon (`remplaces`).
 */
export function CoinRepasModele({
  palette,
  remplaces = {},
}: {
  palette: Palette;
  remplaces?: RemplacesParAchats | undefined;
}): JSX.Element {
  const ombre = palette.lumiere.ombre;
  return (
    <Modele
      nom="foin"
      taille={1.15}
      secours={<CoinRepas palette={palette} remplaces={remplaces} />}
      enveloppe={(foin) => (
        <group>
          <group
            position={[FOIN.x, 0, FOIN.z]}
            rotation={[0, Math.PI / 4, 0]}
            visible={!remplaces.foin}
          >
            <OmbreDouce c={ombre} s={[1.6, 1.5]} />
            {foin}
          </group>
          <group position={[GAMELLE.x, 0, GAMELLE.z]} visible={!remplaces.foin}>
            <OmbreDouce c={ombre} s={[1.1, 1.1]} />
            <Modele nom="gamelle" taille={0.85} secours={null} />
          </group>
          <group position={[BIBERON.x, 0, BIBERON.z]} visible={!remplaces.biberon}>
            <Modele nom="biberon" taille={0.95} axe="y" secours={null} />
          </group>
        </group>
      )}
    />
  );
}

/** Clôture Meshy : une section (deux poteaux, deux lattes) entre chaque paire de poteaux. */
export function ClotureModele({ palette }: { palette: Palette }): JSX.Element {
  const { bord, poteaux, porteDevant } = CLOTURE;
  const pas = (2 * bord) / (poteaux - 1);
  const sections = useMemo(() => {
    const liste: Placement[] = [];
    const cotes = [
      { long: 'x', fixe: -bord, porte: -1 },
      { long: 'x', fixe: bord, porte: porteDevant },
      { long: 'z', fixe: -bord, porte: -1 },
      { long: 'z', fixe: bord, porte: -1 },
    ] as const;
    for (const cote of cotes) {
      for (let k = 0; k < poteaux - 1; k++) {
        if (k === cote.porte) continue;
        const t = -bord + (k + 0.5) * pas;
        liste.push(
          cote.long === 'x'
            ? { p: [t, 0, cote.fixe], r: 0 }
            : { p: [cote.fixe, 0, t], r: Math.PI / 2 },
        );
      }
    }
    return liste;
  }, [bord, poteaux, porteDevant, pas]);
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
