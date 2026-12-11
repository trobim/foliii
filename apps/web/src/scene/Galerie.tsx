import { HEROS } from '@foliii/content';
import { BarreSante } from './BarreSante';
import { Cactus } from './Cactus';
import { ECHELLE_COCHON, HAUT_COCHON } from './CochonPromeneur';
import { CochonLowPoly } from './CochonLowPoly';
import { Bloc, OmbreDouce } from './partage';
import { PALETTES } from './palettes';

/** Rotation de trois quarts des cochons d'Inde (radians, vers la droite de l'écran). */
const TROIS_QUARTS = 0.4;
/** Santés d'exemple pour montrer les trois couleurs de la barre (vert, jaune, orange). */
const SANTES = [90, 55, 25, 100] as const;

/**
 * Galerie des modèles de la scène, immobiles et tournés vers la caméra isométrique :
 * sert à les regarder de près et à les capturer (Playwright) après chaque changement.
 * Les cochons d'Inde sont tournés de trois quarts pour montrer le visage et le pelage
 * (calotte de Popcorn, écaille et rosettes de Chocolat), chacun avec une barre de santé d'exemple.
 * Caméra conseillée : perspective (champ FOV_PRAIRIE), en [10, 10, 10] vers l'origine, à la
 * distance `distancePourEchelle(110, hauteur)` (1024 × 768). La barre de santé y est montrée
 * aux trois couleurs (vert, jaune, orange).
 */
export function Galerie() {
  const palette = PALETTES.prairie;
  return (
    <>
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <directionalLight
        position={[-4, 10, 6]}
        intensity={2.5}
        color={palette.lumiere.soleil}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-intensity={0.6}
        shadow-normalBias={0.02}
      />
      <Bloc
        c={palette.sol.herbe[0] ?? palette.sol.terre}
        p={[0, -0.15, 0]}
        s={[8.2, 0.3, 2.6]}
        r={[0, Math.PI / 4, 0]}
        ombre
      />
      {HEROS.map((heros, k) => {
        // Alignés le long de l'axe gauche-droite de l'écran (x - z), tête vers la caméra.
        const d = (k - (HEROS.length - 1) / 2) * 1.45 + 0.75;
        return (
          <group
            key={heros.id}
            position={[d * 0.707 + 0.3, 0, -d * 0.707 + 0.3]}
            rotation={[0, Math.PI / 4 + TROIS_QUARTS, 0]}
          >
            <OmbreDouce c={palette.lumiere.ombre} s={[1.25, 1.25]} />
            <CochonLowPoly heros={heros} palette={palette} />
            <BarreSante
              sante={SANTES[k % SANTES.length] ?? 100}
              palette={palette}
              tete={HAUT_COCHON / ECHELLE_COCHON}
            />
          </group>
        );
      })}
      <Cactus palette={palette} position={[-2.5 * 0.707, 0, 2.5 * 0.707]} />
    </>
  );
}
