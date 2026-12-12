import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Cactus } from './Cactus';
import { Cabane, Cloture } from './Decor';
import { Modele, ModeleInstancie, prechargerModele, type Placement } from './Modele';
import { MODELES_CABANE, cabaneLocale, casesCabane, type NiveauCabaneScene } from './cabaneScene';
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
 * Ombre douce posée au sol sous la cabane du niveau `niveau`, dans le repère de son emprise
 * (`cabaneLocale`) : à donner en `sol` à l'`ObjetPose` de la cabane (elle reste au sol quand la
 * cabane se soulève, et tourne avec elle).
 */
export function OmbreCabane({
  palette,
  cabane,
}: {
  palette: Palette;
  cabane: NiveauCabaneScene;
}): JSX.Element {
  return (
    <OmbreDouce
      c={palette.lumiere.ombre}
      p={[cabane.x + 0.1, 0, cabane.z + 0.15]}
      s={[cabane.largeur * 1.3, cabane.profondeur * 1.3]}
      opacite={0.45}
    />
  );
}

/**
 * Cabane Meshy du niveau `niveau` (1 à 4, section 9.1), dessinée dans le repère de son emprise en
 * cases (`cabaneLocale` : origine au centre de l'emprise, rotation 0, porte devant à gauche sur la
 * case de porte). Un `ObjetPose` la pose et la tourne (la cabane se déplace, étape B). Au
 * changement de niveau, la nouvelle cabane apparaît avec un pop de feutre (pas en mouvement
 * réduit). Seuls le modèle du niveau et le suivant sont chargés. Pas d'ombre douce ici
 * (`OmbreCabane`, posée au sol par l'`ObjetPose`).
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
  const c = cabaneLocale(niveau);
  // Secours (la petite cabane) : sa porte sur la case de porte de la cabane affichée.
  const petite = cabaneLocale(1);
  const { largeur, profondeur } = casesCabane(niveau);
  const sx = petite.x + 1.5 - largeur / 2;
  const sz = petite.z + profondeur / 2 - 1.5;
  const secoursCode = (
    <group position={[sx, 0, sz]}>
      <Cabane palette={palette} />
    </group>
  );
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
  return (
    <Modele
      key={c.modele}
      nom={c.modele}
      taille={c.taille}
      axe={c.axe}
      secours={
        c.modele === 'cabane' ? (
          secoursCode
        ) : (
          // Pendant le chargement d'une grande cabane : la petite, porte sur la même case.
          <Modele
            nom="cabane"
            taille={petite.taille}
            axe="y"
            secours={secoursCode}
            enveloppe={(m) => (
              <group position={[sx, 0, sz]}>
                <group rotation={[0, petite.rotation, 0]}>{m}</group>
              </group>
            )}
          />
        )
      }
      enveloppe={(m) => (
        <group position={[c.x, 0, c.z]} name={`cabane-niveau-${niveau}`}>
          <group ref={pop}>
            <group rotation={[0, c.rotation, 0]}>{m}</group>
          </group>
        </group>
      )}
    />
  );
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
