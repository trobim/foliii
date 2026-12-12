import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Cactus } from './Cactus';
import { Cabane, Cloture, CoinRepas } from './Decor';
import { Modele, ModeleInstancie, prechargerModele, type Placement } from './Modele';
import { MODELES_CABANE, cabaneDeNiveau } from './cabaneScene';
import { OmbreDouce } from './partage';
import type { Palette } from './palettes';
import { usePlan } from './planContexte';

/** Durée (s) du petit « pop » de feutre quand la cabane change de niveau. */
const DUREE_POP = 0.7;

/**
 * Rebond d'apparition : 0 → 1 avec un dépassement doux (la cabane gonfle un peu, puis se pose).
 * `t` de 0 à 1 ; renvoie l'échelle (1 à la fin).
 */
export function rebondPop(t: number): number {
  if (t <= 0) return 0.6;
  if (t >= 1) return 1;
  // Ressort amorti : part de 0,6, dépasse vers 1,12, revient à 1.
  return 1 - 0.4 * Math.exp(-5 * t) * Math.cos(9 * t);
}

/**
 * Cabane Meshy du niveau `niveau` (1 à 4, section 9.1) : porte devant à gauche, ancrée au
 * centre de son emprise. Au changement de niveau, la nouvelle cabane apparaît avec un pop de
 * feutre (pas en mouvement réduit). Seuls le modèle du niveau et le suivant sont chargés.
 */
export function CabaneModele({
  palette,
  niveau = 1,
  immobile = false,
}: {
  palette: Palette;
  niveau?: number;
  immobile?: boolean;
}): JSX.Element {
  const { taille } = usePlan();
  const c = cabaneDeNiveau(niveau, taille);
  const petite = cabaneDeNiveau(1, taille);
  const suivant = MODELES_CABANE[MODELES_CABANE.indexOf(c.modele) + 1];
  useEffect(() => {
    if (suivant) prechargerModele(suivant);
  }, [suivant]);
  // Pop seulement quand le niveau change pendant la partie (pas au premier affichage).
  const premier = useRef(c.modele);
  const pop = useRef<Group>(null);
  const debut = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const g = pop.current;
    if (!g) return;
    if (premier.current === c.modele || immobile) {
      g.scale.setScalar(1);
      premier.current = c.modele;
      debut.current = null;
      return;
    }
    debut.current ??= clock.elapsedTime;
    const t = (clock.elapsedTime - debut.current) / DUREE_POP;
    const e = rebondPop(t);
    // Le feutre s'écrase un peu en largeur quand il monte (squash and stretch doux).
    g.scale.set(e + (1 - e) * 0.5, e, e + (1 - e) * 0.5);
    if (t >= 1) premier.current = c.modele;
  });
  const ombre = palette.lumiere.ombre;
  return (
    <Modele
      key={c.modele}
      nom={c.modele}
      taille={c.taille}
      axe={c.axe}
      secours={
        c.modele === 'cabane' ? (
          <Cabane palette={palette} />
        ) : (
          // Pendant le chargement d'une grande cabane : la petite, à sa place habituelle.
          <Modele
            nom="cabane"
            taille={petite.taille}
            axe="y"
            secours={<Cabane palette={palette} />}
            enveloppe={(m) => (
              <group position={[petite.x, 0, petite.z]}>
                <group rotation={[0, petite.rotation, 0]}>{m}</group>
              </group>
            )}
          />
        )
      }
      enveloppe={(m) => (
        <group position={[c.x, 0, c.z]} name={`cabane-niveau-${niveau}`}>
          <OmbreDouce
            c={ombre}
            p={[0.1, 0, 0.15]}
            s={[c.largeur * 1.3, c.profondeur * 1.3]}
            opacite={0.45}
          />
          <group ref={pop}>
            <group rotation={[0, c.rotation, 0]}>{m}</group>
          </group>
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

/** Coin repas Meshy : balle de foin, gamelle, biberon accroché à la clôture du fond. */
export function CoinRepasModele({ palette }: { palette: Palette }): JSX.Element {
  const ombre = palette.lumiere.ombre;
  const coin = usePlan();
  return (
    <Modele
      nom="foin"
      taille={1.15}
      secours={<CoinRepas palette={palette} />}
      enveloppe={(foin) => (
        <group>
          <group position={[coin.foin.x, 0, coin.foin.z]} rotation={[0, Math.PI / 4, 0]}>
            <OmbreDouce c={ombre} s={[1.6, 1.5]} />
            {foin}
          </group>
          <group position={[coin.gamelle.x, 0, coin.gamelle.z]}>
            <OmbreDouce c={ombre} s={[1.1, 1.1]} />
            <Modele nom="gamelle" taille={0.85} secours={null} />
          </group>
          <group position={[coin.biberon.x, 0, coin.biberon.z]}>
            <Modele nom="biberon" taille={0.95} axe="y" secours={null} />
          </group>
        </group>
      )}
    />
  );
}

/** Clôture Meshy : une section (deux poteaux, deux lattes) entre chaque paire de poteaux. */
export function ClotureModele({ palette }: { palette: Palette }): JSX.Element {
  const { bord, poteaux, porteDevant } = usePlan().cloture;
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
