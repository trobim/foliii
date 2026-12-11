import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshStandardMaterial, Object3D, type Group, type InstancedMesh } from 'three';
import { Bloc, GEO } from './partage';
import type { Palette } from './palettes';
import {
  BIBERON,
  BRINS,
  CABANE,
  CHEMIN,
  CLOTURE,
  CROTTES,
  FLEURS,
  FOIN,
  GAMELLE,
  TAILLE,
  hasardFixe,
} from './plan';

const EPAISSEUR_TUILE = 0.3;
/** Matériau neutre des tuiles : la couleur de chaque tuile vient de la palette (instanceColor). */
const MATERIAU_TUILES = new MeshStandardMaterial({ flatShading: true, roughness: 0.9 });

/** Sol en gros blocs : 64 tuiles en un seul appel de dessin, herbe variée et un peu de chemin. */
export function Sol({ palette }: { palette: Palette }) {
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const o = new Object3D();
    const couleur = new Color();
    let n = 0;
    for (let i = 0; i < TAILLE; i++) {
      for (let j = 0; j < TAILLE; j++) {
        const chemin = CHEMIN.some(([ci, cj]) => ci === i && cj === j);
        const h = hasardFixe(i, j);
        const teintes = chemin ? palette.sol.chemin : palette.sol.herbe;
        const hauteur = chemin ? -0.04 : Math.floor(h * 3) * 0.03;
        o.position.set(i - TAILLE / 2 + 0.5, hauteur - EPAISSEUR_TUILE / 2, j - TAILLE / 2 + 0.5);
        o.scale.set(1, EPAISSEUR_TUILE, 1);
        o.updateMatrix();
        tuiles.setMatrixAt(n, o.matrix);
        tuiles.setColorAt(
          n,
          couleur.set(teintes[Math.floor(h * 97) % teintes.length] ?? palette.sol.terre),
        );
        n++;
      }
    }
    tuiles.instanceMatrix.needsUpdate = true;
    if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;
  }, [palette]);

  return (
    <group>
      <instancedMesh ref={ref} args={[GEO.cube, MATERIAU_TUILES, TAILLE * TAILLE]} receiveShadow />
      {/* Bloc de terre sous la prairie, avec une bande plus foncée */}
      <Bloc c={palette.sol.terre} p={[0, -0.55, 0]} s={[TAILLE, 0.5, TAILLE]} />
      <Bloc c={palette.sol.terreFoncee} p={[0, -0.95, 0]} s={[TAILLE - 0.2, 0.3, TAILLE - 0.2]} />
      {FLEURS.map(([x, z], k) => (
        <group key={k} position={[x, 0, z]}>
          <Bloc c={palette.deco.touffe} g="cone" p={[0.12, 0.1, 0.05]} s={[0.16, 0.22, 0.16]} />
          <Bloc
            c={palette.deco.fleurs[k % palette.deco.fleurs.length] ?? palette.deco.touffe}
            p={[0, 0.1, 0]}
            s={[0.16, 0.1, 0.16]}
            r={[0, 0.6, 0]}
          />
          <Bloc c={palette.repas.foinClair} p={[0, 0.16, 0]} s={[0.07, 0.04, 0.07]} />
        </group>
      ))}
    </group>
  );
}

/** Petite cabane de jardin en bois, porte vers l'enclos. */
export function Cabane({ palette }: { palette: Palette }) {
  const c = palette.cabane;
  const largeur = 2;
  const profondeur = 1.6;
  const hauteurMurs = 1.15;
  return (
    <group position={[CABANE.x, 0, CABANE.z]}>
      <Bloc c={c.murs} p={[0, hauteurMurs / 2, 0]} s={[largeur, hauteurMurs, profondeur]} ombre />
      {/* Planches horizontales */}
      {[0.3, 0.65, 1.0].map((y) => (
        <Bloc key={y} c={c.planches} p={[0, y, 0]} s={[largeur + 0.02, 0.05, profondeur + 0.02]} />
      ))}
      {/* Pignons en blocs empilés */}
      {[0, 1, 2].map((k) => (
        <Bloc
          key={k}
          c={c.murs}
          p={[0, hauteurMurs + 0.1 + k * 0.2, 0]}
          s={[largeur - 0.55 * (k + 1), 0.2, profondeur - 0.1]}
        />
      ))}
      {/* Toit à deux pans */}
      {[-1, 1].map((cote) => (
        <group key={cote}>
          <Bloc
            c={c.toit}
            p={[cote * 0.55, hauteurMurs + 0.42, 0]}
            s={[1.35, 0.14, profondeur + 0.35]}
            r={[0, 0, -cote * 0.62]}
            ombre
          />
          <Bloc
            c={c.toitBord}
            p={[cote * 0.55, hauteurMurs + 0.42, profondeur / 2 + 0.19]}
            s={[1.35, 0.17, 0.06]}
            r={[0, 0, -cote * 0.62]}
          />
        </group>
      ))}
      {/* Porte côté enclos (+z) avec hublot */}
      <Bloc c={c.cadre} p={[0, 0.45, profondeur / 2 + 0.02]} s={[0.66, 0.92, 0.04]} />
      <Bloc c={c.porte} p={[0, 0.43, profondeur / 2 + 0.04]} s={[0.54, 0.84, 0.04]} />
      <Bloc c={c.vitre} p={[0, 0.65, profondeur / 2 + 0.07]} s={[0.22, 0.22, 0.03]} />
      {/* Fenêtre côté droit (+x) */}
      <Bloc c={c.cadre} p={[largeur / 2 + 0.02, 0.62, 0]} s={[0.04, 0.5, 0.6]} />
      <Bloc c={c.vitre} p={[largeur / 2 + 0.04, 0.62, 0]} s={[0.04, 0.38, 0.48]} />
      <Bloc c={c.cadre} p={[largeur / 2 + 0.07, 0.62, 0]} s={[0.03, 0.38, 0.05]} />
    </group>
  );
}

/** Clôture basse tout autour, avec une ouverture devant au bout du chemin. */
export function Cloture({ palette }: { palette: Palette }) {
  const { bord, poteaux, porteDevant } = CLOTURE;
  const pas = (2 * bord) / (poteaux - 1);
  const positions = Array.from({ length: poteaux }, (_, k) => -bord + k * pas);
  // Chaque côté : [axe des lattes, coordonnée fixe, ouverture éventuelle]
  const cotes = [
    { long: 'x', fixe: -bord, porte: -1 },
    { long: 'x', fixe: bord, porte: porteDevant },
    { long: 'z', fixe: -bord, porte: -1 },
    { long: 'z', fixe: bord, porte: -1 },
  ] as const;
  const c = palette.cloture;
  return (
    <group>
      {cotes.map((cote, ci) => (
        <group key={ci}>
          {positions.map((t, k) =>
            // Les coins sont posés une seule fois (par les côtés en x).
            cote.long === 'z' && (k === 0 || k === poteaux - 1) ? null : (
              <Bloc
                key={k}
                c={c.poteau}
                p={cote.long === 'x' ? [t, 0.25, cote.fixe] : [cote.fixe, 0.25, t]}
                s={[0.13, 0.5, 0.13]}
                ombre
              />
            ),
          )}
          {segmentsDeLattes(positions, cote.porte).map(([debut, fin]) =>
            [0.2, 0.38].map((y) => {
              const milieu = (debut + fin) / 2;
              const longueur = fin - debut;
              return (
                <Bloc
                  key={`${debut}-${y}`}
                  c={c.latte}
                  p={cote.long === 'x' ? [milieu, y, cote.fixe] : [cote.fixe, y, milieu]}
                  s={cote.long === 'x' ? [longueur, 0.07, 0.06] : [0.06, 0.07, longueur]}
                />
              );
            }),
          )}
        </group>
      ))}
    </group>
  );
}

/** Lattes continues d'un poteau à l'autre, coupées à l'endroit de la porte. */
function segmentsDeLattes(positions: number[], porte: number): Array<[number, number]> {
  const a = (k: number) => positions[k] ?? 0;
  const dernier = positions.length - 1;
  if (porte < 0) return [[a(0), a(dernier)]];
  const segments: Array<[number, number]> = [
    [a(0), a(porte)],
    [a(porte + 1), a(dernier)],
  ];
  return segments.filter(([debut, fin]) => fin > debut);
}

/** Coin repas : tas de foin, gamelle de légumes et granulés, biberon d'eau sur la clôture. */
export function CoinRepas({ palette }: { palette: Palette }) {
  const c = palette.repas;
  return (
    <group>
      <group position={[FOIN.x, 0, FOIN.z]}>
        <Bloc g="caillou" c={c.foin} p={[0, 0.3, 0]} s={[1.1, 0.7, 1.0]} ombre />
        <Bloc g="caillou" c={c.foinClair} p={[0.25, 0.55, 0.15]} s={[0.6, 0.45, 0.6]} />
        <Bloc g="caillou" c={c.foin} p={[-0.35, 0.2, 0.4]} s={[0.55, 0.38, 0.5]} />
        {[0, 1, 2, 3].map((k) => (
          <Bloc
            key={k}
            c={c.foinClair}
            p={[-0.5 + k * 0.3, 0.03, 0.62 - (k % 2) * 0.15]}
            s={[0.4, 0.04, 0.05]}
            r={[0, k * 0.8, 0]}
          />
        ))}
      </group>
      <group position={[GAMELLE.x, 0, GAMELLE.z]}>
        <Bloc g="pot" c={c.gamelle} p={[0, 0.12, 0]} s={[0.7, 0.24, 0.7]} ombre />
        <Bloc g="cylindre" c={c.gamelleBord} p={[0, 0.245, 0]} s={[0.74, 0.04, 0.74]} />
        <Bloc g="cylindre" c={c.granule} p={[0, 0.25, 0]} s={[0.58, 0.04, 0.58]} />
        <Bloc c={c.carotte} p={[0.1, 0.3, 0.05]} s={[0.26, 0.07, 0.07]} r={[0, 0.5, 0.2]} />
        <Bloc c={c.carotte} p={[-0.1, 0.3, -0.1]} s={[0.22, 0.07, 0.07]} r={[0, -0.7, 0]} />
        <Bloc g="caillou" c={c.salade} p={[-0.08, 0.31, 0.12]} s={[0.2, 0.1, 0.2]} />
      </group>
      <group position={[BIBERON.x, 0, BIBERON.z]}>
        {/* Support accroché à la clôture */}
        <Bloc c={palette.cloture.poteau} p={[0, 0.55, -0.08]} s={[0.3, 0.6, 0.06]} />
        <Bloc g="cylindre" c={c.bouteille} p={[0, 0.72, 0.08]} s={[0.24, 0.52, 0.24]} ombre />
        <Bloc g="cylindre" c={c.eau} p={[0, 0.62, 0.08]} s={[0.26, 0.3, 0.26]} />
        <Bloc g="cylindre" c={c.bouchon} p={[0, 0.42, 0.08]} s={[0.18, 0.1, 0.18]} />
        <Bloc c={c.tetine} p={[0, 0.3, 0.13]} s={[0.04, 0.18, 0.04]} r={[0.5, 0, 0]} />
      </group>
    </group>
  );
}

/** Saleté visible quand la cabane est sale : petites crottes et brins de foin. */
export function Saletes({ palette }: { palette: Palette }) {
  return (
    <group>
      {CROTTES.map(([x, z], k) => (
        <Bloc
          key={k}
          g="caillou"
          c={palette.salete.crotte}
          p={[x, 0.07, z]}
          s={[0.14, 0.1, 0.18]}
        />
      ))}
      {BRINS.map(([x, z, angle], k) => (
        <Bloc
          key={k}
          c={palette.salete.brin}
          p={[x, 0.04, z]}
          s={[0.36, 0.04, 0.05]}
          r={[0, angle, 0]}
        />
      ))}
    </group>
  );
}

/** Hauteur du haut du toit de la cabane (la barre de propreté flotte juste au-dessus). */
export const HAUT_CABANE = 2.25;

/** Étincelles autour de la cabane sale : [x, y, z] relatifs à la cabane, déphasage. */
const ETINCELLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [1.35, 0.95, 0.95, 0],
  [-1.2, 1.25, 0.9, 2.1],
  [0.95, 1.75, 0.6, 4.2],
];

/**
 * Ménage à faire : un balai coloré posé contre la cabane et trois étincelles qui pétillent,
 * pour dire « touche la cabane pour la nettoyer ». Immobiles en mouvement réduit.
 */
export function Menage({ palette, immobile = false }: { palette: Palette; immobile?: boolean }) {
  const c = palette.menage;
  const etincelles = useRef<Group>(null);

  useFrame(({ clock }) => {
    const g = etincelles.current;
    if (!g || immobile) return;
    const t = clock.elapsedTime;
    g.children.forEach((e, k) => {
      const phase = ETINCELLES[k]?.[3] ?? 0;
      const v = 0.6 + 0.4 * Math.abs(Math.sin(t * 2.4 + phase));
      e.scale.setScalar(v);
      e.rotation.y = t * 1.5 + phase;
    });
  });

  return (
    <group position={[CABANE.x, 0, CABANE.z]}>
      {/* Balai penché contre la façade, à droite de la porte */}
      <group position={[0.62, 0, 0.98]} rotation={[0, 0, -0.32]} scale={1.3}>
        <Bloc g="cylindre" c={c.manche} p={[0, 0.72, 0]} s={[0.06, 1.2, 0.06]} ombre />
        <Bloc c={c.lien} p={[0, 0.2, 0]} s={[0.24, 0.07, 0.14]} />
        <Bloc c={c.brosse} p={[0, 0.08, 0]} s={[0.34, 0.18, 0.16]} ombre />
      </group>
      <group ref={etincelles}>
        {ETINCELLES.map(([x, y, z], k) => (
          <group key={k} position={[x, y, z]}>
            <Bloc c={c.etincelle} s={[0.18, 0.18, 0.18]} r={[Math.PI / 4, 0, Math.PI / 4]} />
          </group>
        ))}
      </group>
    </group>
  );
}
