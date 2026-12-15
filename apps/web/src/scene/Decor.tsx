import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  Color,
  ExtrudeGeometry,
  InstancedBufferAttribute,
  LatheGeometry,
  MeshLambertMaterial,
  Object3D,
  Shape,
  Vector2,
  type Group,
  type InstancedMesh,
} from 'three';
import { Bloc, OmbreDouce, boite, mat, matBrillant, melange } from './partage';
import type { Palette } from './palettes';
import { BRINS, CROTTES, hasardFixe, type Ile, type PlanFerme } from './plan';
import { GENRES_TUILE, couleurTuile, genreSurIle } from './tuiles';
import { FEUTRE_LEGER, materiauTuilesLeger } from './feutreLeger';
import type { NiveauCabaneScene } from './cabaneScene';
import { detailVisible } from './ambiancePlan';
import { usePlan } from './planContexte';

type V3 = readonly [number, number, number];

export const EPAISSEUR_TUILE = 0.3;
/**
 * Tuile du sol en mosaïque (choix de Fabio, 12 décembre 2026) : un carré tout plat qui remplit
 * exactement sa case, sans biseau ni joint, collé à ses voisines (jeu de tuiles : tuiles.ts).
 */
export const GEO_TUILE = new BoxGeometry(1, EPAISSEUR_TUILE, 1);

/** Durée (s) de la pousse d'une dalle quand la ferme gagne un anneau de cases. */
export const DUREE_POUSSE = 0.55;
/** Étalement (s) des départs : la nouvelle rangée pousse en vague, du fond vers le devant. */
export const VAGUE_POUSSE = 0.7;

/**
 * Pousse d'une dalle neuve, `t` de 0 à 1 : elle sort de terre, dépasse un peu et se pose
 * (ressort doux). Renvoie l'échelle (0 au départ, 1 à la fin).
 */
export function poussee(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-6 * t) * Math.cos(7 * t);
}

/**
 * Retard (s) de la pousse d'une case neuve (colonne i, rangée j, sur une île de `cote` cases) :
 * une vague qui part du coin du fond et file vers le devant, avec un léger désordre.
 */
export function retardPousse(i: number, j: number, cote: number): number {
  return (VAGUE_POUSSE * (i + j)) / Math.max(1, 2 * cote - 2) + 0.06 * hasardFixe(j, i);
}
/**
 * Matériau des tuiles : feutre mat, sans relief ni velours (aucun reflet ni ombre cuite sur le
 * sol). La couleur de chaque tuile vient du jeu de tuiles (instanceColor). Le sol reçoit encore
 * l'ombre de ce qui bouge (cochons d'Inde, villageois).
 */
let materiauTuiles: MeshLambertMaterial | null = null;
export function materiauDesTuiles(): MeshLambertMaterial {
  // Essai `?leger` : grain des textures Gemini du jeu de tuiles (feutreLeger.ts).
  materiauTuiles ??= FEUTRE_LEGER ? materiauTuilesLeger(GENRES_TUILE) : new MeshLambertMaterial();
  return materiauTuiles;
}

/** Aucun pavé (le chemin n'est pas encore connu). */
const SANS_CHEMIN: ReadonlySet<string> = new Set();

/**
 * Sol de l'île : une mosaïque de tuiles plates (ferme, bandes achetées et bande du village) en un
 * seul appel de dessin, posée sur la tranche de terre. L'île est le rectangle de la ferme
 * (`usePlan().ile`) : elle s'allonge quand une bande s'ajoute. `depuis` : l'île d'avant (la ferme
 * vient de grandir) : les dalles neuves poussent en vague et le socle s'élargit (pas en mouvement
 * réduit). `chemin` : les pavés du chemin intérieur (clés « i,j » du repère des poses) ; il suit
 * la cabane et les objets (game-core `cheminCabane`) : seules les couleurs des tuiles changent,
 * pas de géométrie en plus.
 */
export function Sol({
  palette,
  depuis,
  chemin = SANS_CHEMIN,
  immobile = false,
}: {
  palette: Palette;
  depuis?: Ile | undefined;
  chemin?: ReadonlySet<string> | undefined;
  immobile?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const socle = useRef<Group>(null);
  const s = palette.sol;
  // Essai `?leger` : genre de chaque tuile (attribut d'instance lu par la matière des tuiles).
  const geoTuiles = useMemo(() => (FEUTRE_LEGER ? GEO_TUILE.clone() : GEO_TUILE), []);
  useEffect(
    () => () => {
      if (geoTuiles !== GEO_TUILE) geoTuiles.dispose();
    },
    [geoTuiles],
  );
  const plan = usePlan();
  const { ile, rect } = plan;
  const avant = depuis ?? ile;
  const anime =
    !immobile &&
    (avant.xMin > ile.xMin ||
      avant.xMax < ile.xMax ||
      avant.zMin > ile.zMin ||
      avant.zMax < ile.zMax);
  const nombre = ile.largeur * ile.profondeur;
  /** Dalles neuves : indice d'instance, matrice finale et retard. */
  const neuves = useRef<Array<{ n: number; x: number; y: number; z: number; retard: number }>>([]);
  const debut = useRef<number | null>(null);

  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const o = new Object3D();
    neuves.current = [];
    let n = 0;
    for (let i = 0; i < ile.largeur; i++) {
      for (let j = 0; j < ile.profondeur; j++) {
        const x = ile.xMin + i + 0.5;
        const z = ile.zMin + j + 0.5;
        const y = -EPAISSEUR_TUILE / 2;
        const neuve =
          anime && (x < avant.xMin || x > avant.xMax || z < avant.zMin || z > avant.zMax);
        o.position.set(x, neuve ? -1 : y, z);
        o.scale.setScalar(neuve ? 0.001 : 1);
        o.updateMatrix();
        if (neuve) neuves.current.push({ n, x, y, z, retard: retardPousse(i, j, ile.cote) });
        tuiles.setMatrixAt(n, o.matrix);
        n++;
      }
    }
    tuiles.instanceMatrix.needsUpdate = true;
    debut.current = null;
    poserSocle(socle.current, anime ? avant : ile, ile);
  }, [ile, anime, avant]);

  // Couleurs des tuiles : herbe, bande du village et pavés du chemin, qui suit la cabane.
  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const couleur = new Color();
    const genres = new Float32Array(ile.largeur * ile.profondeur);
    let n = 0;
    for (let i = 0; i < ile.largeur; i++) {
      for (let j = 0; j < ile.profondeur; j++) {
        const x = ile.xMin + i + 0.5;
        const z = ile.zMin + j + 0.5;
        const genre = genreSurIle(rect, chemin, x, z);
        tuiles.setColorAt(n, couleur.set(couleurTuile(palette, genre, x, z)));
        genres[n] = GENRES_TUILE.indexOf(genre);
        n++;
      }
    }
    if (FEUTRE_LEGER) geoTuiles.setAttribute('aGenre', new InstancedBufferAttribute(genres, 1));
    if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;
  }, [palette, ile, rect, chemin, geoTuiles]);

  // Pousse des dalles neuves : seulement pendant la transition (rien à faire ensuite).
  const tampon = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    const tuiles = ref.current;
    if (!tuiles || neuves.current.length === 0) return;
    debut.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - debut.current;
    let fini = true;
    for (const d of neuves.current) {
      const k = (t - d.retard) / DUREE_POUSSE;
      if (k < 1) fini = false;
      const e = poussee(k);
      // Elle monte de sous la tranche, gonfle et se pose (squash and stretch doux).
      tampon.position.set(d.x, d.y - (1 - Math.min(1, e)) * 0.6, d.z);
      tampon.scale.set(Math.max(0.001, e), Math.max(0.001, 2 * e - e * e), Math.max(0.001, e));
      tampon.updateMatrix();
      tuiles.setMatrixAt(d.n, tampon.matrix);
    }
    tuiles.instanceMatrix.needsUpdate = true;
    // Le socle (couche d'herbe et tranche de terre) s'élargit avec la vague.
    const k = Math.min(1, t / (VAGUE_POUSSE + DUREE_POUSSE * 0.6));
    poserSocle(socle.current, avant, ile, 1 - (1 - k) * (1 - k));
    if (fini) {
      neuves.current = [];
      poserSocle(socle.current, ile, ile);
    }
  });

  return (
    <group>
      <instancedMesh
        key={nombre}
        ref={ref}
        args={[geoTuiles, materiauDesTuiles(), nombre]}
        receiveShadow
      />
      {/* Couche d'herbe sous les tuiles, puis la tranche de terre */}
      <group ref={socle} position={[ile.centreX, 0, ile.centreZ]}>
        <mesh
          geometry={boite(ile.largeur + 0.06, 0.3, ile.profondeur + 0.06, 0.15, 6)}
          material={mat(s.joint)}
          position={[0, -0.21, 0]}
          receiveShadow
        />
        <mesh
          geometry={boite(ile.largeur + 0.02, 0.55, ile.profondeur + 0.02, 0.27, 6)}
          material={mat(s.terre)}
          position={[0, -0.6, 0]}
        />
        <mesh
          geometry={boite(ile.largeur - 0.16, 0.3, ile.profondeur - 0.16, 0.15, 6)}
          material={mat(s.terreFoncee)}
          position={[0, -0.95, 0]}
        />
      </group>
    </group>
  );
}

/**
 * Le socle de l'île `ile` montré à la taille de l'île `de` (la ferme vient de grandir), ou entre
 * les deux (`k` de 0 à 1) : il glisse et s'étire jusqu'à couvrir toute l'île.
 */
function poserSocle(g: Group | null, de: Ile, ile: Ile, k = 0) {
  if (!g) return;
  const sx = de.largeur / ile.largeur;
  const sz = de.profondeur / ile.profondeur;
  g.scale.set(sx + (1 - sx) * k, 1, sz + (1 - sz) * k);
  g.position.set(
    de.centreX + (ile.centreX - de.centreX) * k,
    0,
    de.centreZ + (ile.centreZ - de.centreZ) * k,
  );
}

/** Rayon d'une petite fleur au sol : elle se cache dès qu'elle déborde sur une case cachée. */
const RAYON_FLEUR = 0.2;

/**
 * Les petites fleurs de la ferme (`plan.fleurs`), sauf celles qui tomberaient sous un objet posé
 * ou sur un pavé du chemin (`caches`, clés « i,j » du repère des poses). Décor qui ne bouge pas :
 * à poser dans un `Fige` dont la clé change avec les fleurs cachées.
 */
export function Fleurs({ palette, caches }: { palette: Palette; caches: ReadonlySet<string> }) {
  const plan = usePlan();
  return (
    <group name="fleurs">
      {plan.fleurs.map(([x, z], k) =>
        !detailVisible({ x, z }, caches, RAYON_FLEUR, plan.taille) ? null : (
          <group key={k} position={[x, 0, z]} rotation={[0, k * 1.3, 0]}>
            {/* Petit coussin de mousse en trois boules douces (pas de pointes) */}
            {[-1, 0, 1].map((b) => (
              <Bloc
                key={b}
                g="bille"
                c={palette.deco.touffe}
                p={[0.15 + b * 0.07, 0.05, 0.06 - b * 0.04]}
                s={[0.13, 0.11 - Math.abs(b) * 0.02, 0.13]}
              />
            ))}
            {/* Fleur : couronne de pétales et cœur jaune */}
            <Bloc
              g="corolle"
              c={palette.deco.fleurs[k % palette.deco.fleurs.length] ?? palette.deco.touffe}
              p={[0, 0.1, 0]}
              s={[0.3, 0.3, 0.3]}
            />
            <Bloc g="bille" c={palette.repas.foinClair} p={[0, 0.11, 0]} s={[0.08, 0.05, 0.08]} />
          </group>
        ),
      )}
    </group>
  );
}

const LARGEUR = 2;
const PROFONDEUR = 1.6;
const HAUT_MURS = 1.1;
/** Hauteur du pignon (triangle sous le toit). */
const PIGNON = 0.72;
const PENTE = Math.atan2(PIGNON, LARGEUR / 2);
/** Longueur d'un pan de toit (pente + débord). */
const PAN = Math.hypot(LARGEUR / 2, PIGNON) + 0.3;

/** Pignon en prisme aux arêtes adoucies (une seule géométrie, partagée). */
const GEO_PIGNON = (() => {
  const forme = new Shape();
  forme.moveTo(-LARGEUR / 2 + 0.04, 0);
  forme.lineTo(LARGEUR / 2 - 0.04, 0);
  forme.lineTo(0, PIGNON - 0.04);
  forme.closePath();
  const g = new ExtrudeGeometry(forme, {
    depth: PROFONDEUR - 0.12,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 5,
  });
  g.translate(0, 0, -(PROFONDEUR - 0.12) / 2);
  return g;
})();

/**
 * Petite cabane de jardin en planches, toit rouge arrondi, porte vers l'enclos (secours du modèle
 * Meshy), centrée sur l'origine : celui qui la pose la place (repère de son emprise).
 */
export function Cabane({ palette }: { palette: Palette }) {
  const c = palette.cabane;
  return (
    <group>
      <OmbreDouce c={palette.lumiere.ombre} p={[0.1, 0, 0.15]} s={[3.1, 2.7]} opacite={0.45} />
      {/* Socle */}
      <mesh
        geometry={boite(LARGEUR + 0.16, 0.12, PROFONDEUR + 0.16, 0.05)}
        material={mat(c.planches)}
        position={[0, 0.06, 0]}
        castShadow
        receiveShadow
      />
      {/* Murs, et planches horizontales en léger relief */}
      <mesh
        geometry={boite(LARGEUR, HAUT_MURS, PROFONDEUR, 0.06)}
        material={mat(c.murs)}
        position={[0, HAUT_MURS / 2 + 0.06, 0]}
        castShadow
        receiveShadow
      />
      {[0.32, 0.56, 0.8, 1.04].map((y) => (
        <mesh
          key={y}
          geometry={boite(LARGEUR + 0.03, 0.035, PROFONDEUR + 0.03, 0.015)}
          material={mat(c.planches)}
          position={[0, y, 0]}
        />
      ))}
      {/* Poteaux d'angle clairs */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            geometry={boite(0.13, HAUT_MURS + 0.04, 0.13, 0.05)}
            material={mat(c.cadre)}
            position={[(sx * LARGEUR) / 2, HAUT_MURS / 2 + 0.08, (sz * PROFONDEUR) / 2]}
          />
        )),
      )}
      {/* Pignon */}
      <mesh
        geometry={GEO_PIGNON}
        material={mat(c.murs)}
        position={[0, HAUT_MURS + 0.06, 0]}
        castShadow
      />
      {/* Toit à deux pans arrondis, faîtière ronde */}
      {[-1, 1].map((cote) => {
        // Centre du pan : à mi-pente depuis la faîtière, posé sur le pignon (normale vers le haut).
        const x = cote * (Math.cos(PENTE) * (PAN / 2) + Math.sin(PENTE) * 0.06);
        const y = HAUT_MURS + 0.06 + PIGNON - Math.sin(PENTE) * (PAN / 2) + Math.cos(PENTE) * 0.06;
        return (
          <mesh
            key={cote}
            geometry={boite(PAN, 0.16, PROFONDEUR + 0.42, 0.07)}
            material={mat(c.toit)}
            position={[x, y, 0]}
            rotation={[0, 0, -cote * PENTE]}
            castShadow
          />
        );
      })}
      <Bloc
        g="cylindre"
        c={c.toitBord}
        p={[0, HAUT_MURS + 0.06 + PIGNON + 0.13, 0]}
        s={[0.15, PROFONDEUR + 0.34, 0.15]}
        r={[Math.PI / 2, 0, 0]}
      />
      {/* Porte côté enclos (+z) avec hublot et poignée */}
      <mesh
        geometry={boite(0.7, 0.96, 0.06, 0.03)}
        material={mat(c.cadre)}
        position={[0, 0.54, PROFONDEUR / 2 + 0.02]}
      />
      <mesh
        geometry={boite(0.56, 0.86, 0.06, 0.03)}
        material={mat(c.porte)}
        position={[0, 0.51, PROFONDEUR / 2 + 0.05]}
      />
      <Bloc
        g="cylindre"
        f="brillant"
        c={c.vitre}
        p={[0, 0.72, PROFONDEUR / 2 + 0.08]}
        s={[0.22, 0.03, 0.22]}
        r={[Math.PI / 2, 0, 0]}
      />
      <Bloc g="bille" c={c.cadre} p={[0.18, 0.48, PROFONDEUR / 2 + 0.1]} s={[0.07, 0.07, 0.07]} />
      {/* Fenêtre côté droit (+x) avec croisillon */}
      <mesh
        geometry={boite(0.06, 0.54, 0.64, 0.03)}
        material={mat(c.cadre)}
        position={[LARGEUR / 2 + 0.02, 0.68, 0]}
      />
      <mesh
        geometry={boite(0.05, 0.42, 0.52, 0.02)}
        material={matBrillant(c.vitre)}
        position={[LARGEUR / 2 + 0.04, 0.68, 0]}
      />
      <mesh
        geometry={boite(0.04, 0.42, 0.045, 0.015)}
        material={mat(c.cadre)}
        position={[LARGEUR / 2 + 0.07, 0.68, 0]}
      />
      <mesh
        geometry={boite(0.04, 0.045, 0.52, 0.015)}
        material={mat(c.cadre)}
        position={[LARGEUR / 2 + 0.07, 0.68, 0]}
      />
    </group>
  );
}

const GEO_POTEAU = boite(0.15, 0.56, 0.15, 0.06, 1);

/** Un côté de la clôture : le long de x ou de z, sa coordonnée fixe, ses poteaux, sa porte. */
export interface CoteCloture {
  long: 'x' | 'z';
  fixe: number;
  /** Position (selon `long`) de chaque poteau, du premier au dernier (coins compris). */
  poteaux: number[];
  /** Section ouverte (portillon), ou −1. */
  porte: number;
}

/**
 * Les quatre côtés de la clôture unique autour du rectangle de la ferme (`plan.cloture`) : un
 * poteau sur chaque coin de case (partagé aux coins), une section par case, la section du
 * portillon ouverte sur le côté de devant.
 */
export function cotesCloture(c: PlanFerme['cloture']): CoteCloture[] {
  const le = (min: number, max: number, n: number) =>
    Array.from({ length: n + 1 }, (_, k) => min + (k * (max - min)) / n);
  const enX = le(c.xMin, c.xMax, c.colonnes);
  const enZ = le(c.zMin, c.zMax, c.rangees);
  return [
    { long: 'x', fixe: c.zMin, poteaux: enX, porte: -1 },
    { long: 'x', fixe: c.zMax, poteaux: enX, porte: c.porte },
    { long: 'z', fixe: c.xMin, poteaux: enZ, porte: -1 },
    { long: 'z', fixe: c.xMax, poteaux: enZ, porte: -1 },
  ];
}

/** Clôture basse en bois tout autour, avec une ouverture devant au bout du chemin. */
export function Cloture({ palette }: { palette: Palette }) {
  const cotes = cotesCloture(usePlan().cloture);
  const c = palette.cloture;

  // Tous les poteaux : un seul appel de dessin.
  const points: V3[] = [];
  for (const cote of cotes) {
    cote.poteaux.forEach((t, k) => {
      // Les coins sont posés une seule fois (par les côtés en x).
      if (cote.long === 'z' && (k === 0 || k === cote.poteaux.length - 1)) return;
      points.push(cote.long === 'x' ? [t, 0.28, cote.fixe] : [cote.fixe, 0.28, t]);
    });
  }
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    points.forEach((pt, k) => {
      o.position.set(...pt);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        key={points.length}
        ref={ref}
        args={[GEO_POTEAU, mat(c.poteau), points.length]}
        castShadow
        receiveShadow
      />
      {cotes.map((cote, ci) => (
        <group key={ci}>
          {segmentsDeLattes(cote.poteaux, cote.porte).map(([debut, fin]) =>
            [0.2, 0.4].map((y) => {
              const milieu = (debut + fin) / 2;
              const longueur = fin - debut;
              return (
                <mesh
                  key={`${debut}-${y}`}
                  geometry={boite(longueur, 0.08, 0.06, 0.03, 1)}
                  material={mat(c.latte)}
                  position={cote.long === 'x' ? [milieu, y, cote.fixe] : [cote.fixe, y, milieu]}
                  rotation={[0, cote.long === 'x' ? 0 : Math.PI / 2, 0]}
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

/** Gamelle tournée (profil de bol avec un rebord arrondi), partagée. */
const GEO_GAMELLE = new LatheGeometry(
  [
    [0, 0],
    [0.3, 0],
    [0.36, 0.04],
    [0.4, 0.16],
    [0.42, 0.22],
    [0.4, 0.25],
    [0.36, 0.23],
    [0.33, 0.12],
    [0, 0.12],
  ].map(([x, y]) => new Vector2(x, y)),
  24,
);

/** Grains de granulés dans la gamelle (x, z). */
const GRAINS: ReadonlyArray<readonly [number, number]> = [
  [0.18, -0.12],
  [0.05, -0.2],
  [-0.2, 0.0],
  [0.2, 0.12],
  [-0.05, 0.22],
  [-0.18, -0.15],
];

/**
 * Petite botte de foin (secours du modèle Meshy) : une seule botte basse et ficelée, qui tient
 * dans une case, et quelques brins. Centrée sur sa case, posée à y = 0 (l'ombre est à part).
 */
export function FoinCode({ palette }: { palette: Palette }) {
  const c = palette.repas;
  const ficelle = melange(c.foin, c.granule, 0.55);
  return (
    <group rotation={[0, 0.25, 0]}>
      <group position={[0, 0.19, 0]}>
        <mesh
          geometry={boite(0.66, 0.38, 0.48, 0.12)}
          material={mat(c.foin)}
          castShadow
          receiveShadow
        />
        {[-0.17, 0.17].map((x) => (
          <mesh
            key={x}
            geometry={boite(0.045, 0.39, 0.49, 0.02)}
            material={mat(ficelle)}
            position={[x, 0, 0]}
          />
        ))}
      </group>
      {[0, 1, 2].map((k) => (
        <Bloc
          key={k}
          g="capsule"
          c={c.foinClair}
          p={[-0.22 + k * 0.2, 0.025, 0.3 - (k % 2) * 0.06]}
          s={[0.03, 0.14, 0.03]}
          r={[Math.PI / 2, 0, k * 0.8 + 0.4]}
        />
      ))}
    </group>
  );
}

/** Gamelle de légumes et de granulés (secours du modèle Meshy), centrée sur sa case. */
export function GamelleCode({ palette }: { palette: Palette }) {
  const c = palette.repas;
  return (
    <group scale={0.85}>
      <mesh
        geometry={GEO_GAMELLE}
        material={matBrillant(c.gamelle)}
        scale={[0.95, 1, 0.95]}
        castShadow
      />
      <Bloc g="cylindre" c={c.granule} p={[0, 0.17, 0]} s={[0.62, 0.06, 0.62]} />
      {/* Granulés en petits grains ronds */}
      {GRAINS.map(([x, z], k) => (
        <Bloc key={k} g="bille" c={c.granule} p={[x, 0.205, z]} s={[0.09, 0.06, 0.09]} />
      ))}
      {/* Carottes avec leurs fanes, et une feuille de salade */}
      {(
        [
          [0.1, 0.05, 0.4, 0.26],
          [-0.12, -0.1, -0.8, 0.22],
        ] as const
      ).map(([x, z, angle, l], k) => (
        <group key={k} position={[x, 0.24, z]} rotation={[0, angle, Math.PI / 2 - 0.15]}>
          <Bloc g="cone" c={c.carotte} s={[0.09, l, 0.09]} r={[0, 0, Math.PI]} />
          <Bloc g="cone" c={c.salade} p={[0, l / 2 + 0.05, 0]} s={[0.06, 0.12, 0.06]} />
        </group>
      ))}
      <Bloc g="bille" c={c.salade} p={[-0.06, 0.24, 0.14]} s={[0.22, 0.09, 0.18]} />
    </group>
  );
}

/** Petit biberon d'eau sur un piquet en bois (secours du modèle Meshy), centré sur sa case. */
export function BiberonCode({ palette }: { palette: Palette }) {
  const c = palette.repas;
  return (
    <group>
      {/* Piquet rond planté dans l'herbe */}
      <Bloc g="bille" c={palette.cloture.poteau} p={[0, 0.04, -0.1]} s={[0.24, 0.1, 0.24]} />
      <Bloc
        g="capsule"
        c={palette.cloture.poteau}
        p={[0, 0.45, -0.1]}
        s={[0.12, 0.72, 0.12]}
        ombre
      />
      <Bloc
        g="capsule"
        f="brillant"
        c={c.bouteille}
        p={[0, 0.74, 0.06]}
        s={[0.24, 0.26, 0.24]}
        ombre
      />
      <Bloc g="capsule" c={c.eau} p={[0, 0.66, 0.06]} s={[0.2, 0.14, 0.2]} />
      <Bloc g="cylindre" c={c.bouchon} p={[0, 0.47, 0.06]} s={[0.2, 0.08, 0.2]} />
      <Bloc g="cylindre" c={c.tetine} p={[0, 0.38, 0.1]} s={[0.04, 0.16, 0.04]} r={[0.5, 0, 0]} />
    </group>
  );
}

/** Aucune case cachée. */
const AUCUNE_CASE: ReadonlySet<string> = new Set();

/**
 * Saleté visible quand la cabane est sale : petites crottes et brins de foin, sauf sous un objet
 * posé (`caches`, clés « i,j » du repère des poses : la cabane déplacée, la mangeoire…).
 */
export function Saletes({
  palette,
  caches = AUCUNE_CASE,
}: {
  palette: Palette;
  caches?: ReadonlySet<string> | undefined;
}) {
  const { taille } = usePlan();
  const visible = (x: number, z: number) => detailVisible({ x, z }, caches, 0.1, taille);
  return (
    <group>
      {CROTTES.map(([x, z], k) =>
        !visible(x, z) ? null : (
          <Bloc
            key={k}
            g="bille"
            c={palette.salete.crotte}
            p={[x, 0.05, z]}
            s={[0.12, 0.09, 0.17]}
            r={[0, k, 0]}
          />
        ),
      )}
      {BRINS.map(([x, z, angle], k) =>
        !visible(x, z) ? null : (
          <Bloc
            key={k}
            g="capsule"
            c={palette.salete.brin}
            p={[x, 0.03, z]}
            s={[0.04, 0.3, 0.04]}
            r={[Math.PI / 2, 0, angle]}
          />
        ),
      )}
    </group>
  );
}

/** Hauteur du haut du toit de la cabane (la barre de propreté flotte juste au-dessus). */
export const HAUT_CABANE = 2.2;

/** Mesures de la petite cabane Meshy (niveau 1) : le ménage est posé pour elle. */
const LARGEUR_PETITE = 2.28;
const PROFONDEUR_PETITE = 2.0;
const HAUTEUR_PETITE = 2.05;

/** Étincelles autour de la cabane sale : [x, y, z] relatifs à la cabane, déphasage. */
const ETINCELLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [1.35, 0.95, 0.95, 0],
  [-1.2, 1.25, 0.9, 2.1],
  [0.95, 1.75, 0.6, 4.2],
];

/**
 * Ménage à faire : un balai coloré posé contre la cabane et trois étincelles qui pétillent,
 * pour dire « touche la cabane pour la nettoyer ». Immobiles en mouvement réduit. `cabane` : la
 * cabane affichée dans le repère de son emprise (`cabaneLocale`) ; le ménage se pose dans ce
 * repère, à côté du modèle, et tourne avec lui.
 */
export function Menage({
  palette,
  cabane,
  immobile = false,
}: {
  palette: Palette;
  cabane: NiveauCabaneScene;
  immobile?: boolean;
}) {
  const c = palette.menage;
  const etincelles = useRef<Group>(null);
  // Le balai et les étincelles suivent la cabane affichée (posés pour la petite, à l'échelle de
  // la grande) : contre sa façade, à droite de la porte.
  const kx = cabane.largeur / LARGEUR_PETITE;
  const kz = cabane.profondeur / PROFONDEUR_PETITE;
  const ky = cabane.hauteur / HAUTEUR_PETITE;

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
    <group position={[cabane.x, 0, cabane.z]}>
      {/* Balai penché contre la façade, à droite de la porte */}
      <group
        position={[0.62 * kx, 0, cabane.profondeur / 2 - 0.02]}
        rotation={[0, 0, -0.32]}
        scale={1.3}
      >
        <Bloc g="cylindre" c={c.manche} p={[0, 0.72, 0]} s={[0.06, 1.2, 0.06]} ombre />
        <Bloc g="galet" c={c.lien} p={[0, 0.2, 0]} s={[0.24, 0.08, 0.14]} />
        <Bloc g="galet" c={c.brosse} p={[0, 0.08, 0]} s={[0.34, 0.18, 0.16]} ombre />
      </group>
      <group ref={etincelles}>
        {ETINCELLES.map(([x, y, z], k) => (
          <group key={k} position={[x * kx, y * ky, z * kz]}>
            <Bloc
              g="galet"
              f="lumineux"
              c={c.etincelle}
              s={[0.18, 0.18, 0.18]}
              r={[Math.PI / 4, 0, Math.PI / 4]}
            />
          </group>
        ))}
      </group>
    </group>
  );
}
