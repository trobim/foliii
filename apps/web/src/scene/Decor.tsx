import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  ExtrudeGeometry,
  LatheGeometry,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Shape,
  Vector2,
  type Group,
  type InstancedMesh,
} from 'three';
import { Bloc, OmbreDouce, boite, mat, matBrillant, melange, textureFibres } from './partage';
import type { Palette } from './palettes';
import { BRINS, CROTTES, hasardFixe, ileDeTaille, type PlanFerme } from './plan';
import { cabaneDeNiveau } from './cabaneScene';
import { usePlan } from './planContexte';

type V3 = readonly [number, number, number];

const EPAISSEUR_TUILE = 0.3;
/**
 * Dalle d'herbe en coussin de feutre : bords bien arrondis, un peu plus petite que la case, les
 * joints se creusent comme une couette piquée.
 */
const GEO_TUILE = boite(0.96, EPAISSEUR_TUILE, 0.96, 0.14, 5);
/** Pierre plate du chemin (dalle de jardin), mise à l'échelle et tournée pour chaque pierre. */
const GEO_PIERRE = boite(1, 0.1, 1, 0.05, 4);
/** Deux grosses pierres par case de chemin, posées un peu en désordre (toujours le même). */
function pierresDe(plan: PlanFerme) {
  const demi = plan.taille / 2;
  return plan.chemin.flatMap(([i, j], k) =>
    [0, 1].map((n) => {
      const h = hasardFixe(i * 7 + n, j * 3 + n);
      const x = i - demi + 0.5 + (n === 1 ? 0.17 : -0.15) + (h - 0.5) * 0.1;
      const z = j - demi + 0.5 + (n - 0.5) * 0.46 + (h - 0.5) * 0.06;
      return { x, z, l: 0.5 + h * 0.14, p: 0.34 + h * 0.08, a: (h - 0.5) * 0.7, k: (k + n) % 2 };
    }),
  );
}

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
 * Matériau des dalles (créé au premier affichage : il a besoin d'un canvas) : feutre d'herbe
 * avec un velours clair (sheen) qui accroche la lumière sur les bords arrondis, comme le duvet
 * des cochons d'Inde. La couleur de chaque dalle vient de la palette (instanceColor).
 */
let materiauTuiles: MeshPhysicalMaterial | null = null;
function materiauDesTuiles(velours: string): MeshPhysicalMaterial {
  materiauTuiles ??= new MeshPhysicalMaterial({
    roughness: 0.95,
    metalness: 0,
    sheen: 1,
    sheenColor: velours,
    sheenRoughness: 0.55,
    bumpMap: textureFibres(),
    bumpScale: 1.2,
  });
  return materiauTuiles;
}
let materiauPierres: MeshStandardMaterial | null = null;
function materiauDesPierres(): MeshStandardMaterial {
  materiauPierres ??= new MeshStandardMaterial({
    roughness: 0.92,
    bumpMap: textureFibres(),
    bumpScale: 0.8,
  });
  return materiauPierres;
}

/**
 * Sol de l'île : les dalles d'herbe arrondies (ferme et bande du village) en un seul appel de
 * dessin (teintes variées, un peu de chemin), posées sur une couche d'herbe, puis la tranche de
 * terre en dessous. `depuis` : côté de la ferme d'avant (elle vient de grandir) : les dalles de
 * l'anneau neuf poussent en vague et le socle s'élargit (pas en mouvement réduit).
 */
export function Sol({
  palette,
  depuis,
  immobile = false,
}: {
  palette: Palette;
  depuis?: number | undefined;
  immobile?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const refPierres = useRef<InstancedMesh>(null);
  const socle = useRef<Group>(null);
  const s = palette.sol;
  const plan = usePlan();
  const { ile, taille, chemin } = plan;
  const demi = taille / 2;
  const pierresChemin = useMemo(() => pierresDe(plan), [plan]);
  const avant = ileDeTaille(depuis !== undefined && depuis < taille ? depuis : taille);
  const anime = !immobile && avant.cote < ile.cote;
  /** Dalles neuves : indice d'instance, matrice finale et retard. */
  const neuves = useRef<Array<{ n: number; x: number; y: number; z: number; retard: number }>>([]);
  const debut = useRef<number | null>(null);

  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const o = new Object3D();
    const couleur = new Color();
    neuves.current = [];
    let n = 0;
    for (let i = 0; i < ile.cote; i++) {
      for (let j = 0; j < ile.cote; j++) {
        // Bande du village (hors de la grille de la ferme) : la rangée contre la ferme porte le
        // chemin pavé des villageois, la rangée du bord reste en herbe (les pavés n'en couvrent
        // qu'une partie).
        const bande = (i === taille && j <= taille) || (j === taille && i <= taille);
        const surChemin = bande || chemin.some(([ci, cj]) => ci === i && cj === j);
        const h = hasardFixe(i, j);
        const teintes = surChemin ? s.chemin : s.herbe;
        // Herbe en damier à deux teintes (comme les rendus), à peine bosselée. Le damier et le
        // hasard suivent le repère du monde (pas l'indice) : une dalle garde sa teinte quand la
        // ferme grandit.
        const x = i - demi + 0.5;
        const z = j - demi + 0.5;
        const iw = Math.round(x - 0.5) + 100;
        const jw = Math.round(z - 0.5) + 100;
        const hw = hasardFixe(iw, jw);
        const hauteur = surChemin ? -0.04 : Math.floor(hw * 2) * 0.015;
        const teinte = surChemin ? Math.floor(h * 97) : (iw + jw) % 2;
        const y = hauteur - EPAISSEUR_TUILE / 2;
        const neuve =
          anime && (x < avant.xMin || x > avant.xMax || z < avant.zMin || z > avant.zMax);
        o.position.set(x, neuve ? -1 : y, z);
        o.scale.setScalar(neuve ? 0.001 : 1);
        o.updateMatrix();
        if (neuve) neuves.current.push({ n, x, y, z, retard: retardPousse(i, j, ile.cote) });
        tuiles.setMatrixAt(n, o.matrix);
        tuiles.setColorAt(n, couleur.set(teintes[teinte % teintes.length] ?? s.terre));
        n++;
      }
    }
    tuiles.instanceMatrix.needsUpdate = true;
    if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;
    debut.current = null;
    const r = anime ? avant.cote / ile.cote : 1;
    socle.current?.scale.set(r, 1, r);
    const pierres = refPierres.current;
    if (!pierres) return;
    pierresChemin.forEach((pi, k) => {
      o.position.set(pi.x, 0.0, pi.z);
      o.rotation.set(0, pi.a, 0);
      o.scale.set(pi.l, 1, pi.p);
      o.updateMatrix();
      pierres.setMatrixAt(k, o.matrix);
      pierres.setColorAt(k, couleur.set(s.pierre[pi.k] ?? s.terre));
    });
    pierres.instanceMatrix.needsUpdate = true;
    if (pierres.instanceColor) pierres.instanceColor.needsUpdate = true;
  }, [
    s,
    ile,
    taille,
    chemin,
    demi,
    pierresChemin,
    anime,
    avant.xMin,
    avant.xMax,
    avant.zMin,
    avant.zMax,
    avant.cote,
  ]);

  // Pousse de l'anneau neuf : seulement pendant la transition (rien à faire ensuite).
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
    const g = socle.current;
    if (g) {
      // Le socle (couche d'herbe et tranche de terre) s'élargit avec la vague.
      const k = Math.min(1, t / (VAGUE_POUSSE + DUREE_POUSSE * 0.6));
      const r = avant.cote / ile.cote;
      const v = r + (1 - r) * (1 - (1 - k) * (1 - k));
      g.scale.set(v, 1, v);
    }
    if (fini) {
      neuves.current = [];
      if (g) g.scale.set(1, 1, 1);
    }
  });

  return (
    <group>
      <instancedMesh
        ref={ref}
        args={[GEO_TUILE, materiauDesTuiles(s.velours), ile.cote * ile.cote]}
        receiveShadow
      />
      {/* Pierres plates du chemin : un seul appel de dessin */}
      <instancedMesh
        ref={refPierres}
        args={[GEO_PIERRE, materiauDesPierres(), pierresChemin.length]}
        receiveShadow
      />
      {/* Couche d'herbe sous les dalles (couleur des joints), puis la tranche de terre */}
      <group ref={socle} position={[ile.centre, 0, ile.centre]}>
        <mesh
          geometry={boite(ile.cote + 0.06, 0.3, ile.cote + 0.06, 0.15, 6)}
          material={mat(s.joint)}
          position={[0, -0.21, 0]}
          receiveShadow
        />
        <mesh
          geometry={boite(ile.cote + 0.02, 0.55, ile.cote + 0.02, 0.27, 6)}
          material={mat(s.terre)}
          position={[0, -0.6, 0]}
        />
        <mesh
          geometry={boite(ile.cote - 0.16, 0.3, ile.cote - 0.16, 0.15, 6)}
          material={mat(s.terreFoncee)}
          position={[0, -0.95, 0]}
        />
      </group>
      {plan.fleurs.map(([x, z], k) => (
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
      ))}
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

/** Petite cabane de jardin en planches, toit rouge arrondi, porte vers l'enclos. */
export function Cabane({ palette }: { palette: Palette }) {
  const c = palette.cabane;
  // À la place de la petite cabane (niveau 1), dans la ferme affichée (coin du fond à gauche).
  const place = cabaneDeNiveau(1, usePlan().taille);
  return (
    <group position={[place.x, 0, place.z]}>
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

/** Clôture basse en bois tout autour, avec une ouverture devant au bout du chemin. */
export function Cloture({ palette }: { palette: Palette }) {
  const { bord, poteaux, porteDevant } = usePlan().cloture;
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

  // Tous les poteaux : un seul appel de dessin.
  const points: V3[] = [];
  for (const cote of cotes) {
    positions.forEach((t, k) => {
      // Les coins sont posés une seule fois (par les côtés en x).
      if (cote.long === 'z' && (k === 0 || k === poteaux - 1)) return;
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
        ref={ref}
        args={[GEO_POTEAU, mat(c.poteau), points.length]}
        castShadow
        receiveShadow
      />
      {cotes.map((cote, ci) => (
        <group key={ci}>
          {segmentsDeLattes(positions, cote.porte).map(([debut, fin]) =>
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

/** Coin repas : balles de foin, gamelle de légumes et granulés, biberon d'eau sur la clôture. */
export function CoinRepas({ palette }: { palette: Palette }) {
  const c = palette.repas;
  const ombre = palette.lumiere.ombre;
  const ficelle = melange(c.foin, c.granule, 0.55);
  const { foin, gamelle, biberon } = usePlan();
  return (
    <group>
      <group position={[foin.x, 0, foin.z]}>
        <OmbreDouce c={ombre} s={[1.9, 1.7]} />
        {/* Deux balles de foin rondes et ficelées, et un petit tas de foin en vrac */}
        {(
          [
            [[-0.05, 0.27, -0.1], 0.2, 1],
            [[0.05, 0.78, -0.12], -0.15, 0.85],
          ] as const
        ).map(([p, angle, k], i) => (
          <group
            key={i}
            position={p as unknown as [number, number, number]}
            rotation={[0, angle, 0]}
            scale={k}
          >
            <mesh
              geometry={boite(1.0, 0.52, 0.66, 0.14)}
              material={mat(c.foin)}
              castShadow
              receiveShadow
            />
            {[-0.25, 0.25].map((x) => (
              <mesh
                key={x}
                geometry={boite(0.05, 0.535, 0.675, 0.02)}
                material={mat(ficelle)}
                position={[x, 0, 0]}
              />
            ))}
          </group>
        ))}
        <Bloc g="boule" c={c.foinClair} p={[-0.35, 0.1, 0.5]} s={[0.55, 0.26, 0.42]} ombre />
        {[0, 1, 2, 3].map((k) => (
          <Bloc
            key={k}
            g="capsule"
            c={c.foinClair}
            p={[-0.55 + k * 0.32, 0.025, 0.62 - (k % 2) * 0.18]}
            s={[0.035, 0.2, 0.035]}
            r={[Math.PI / 2, 0, k * 0.8 + 0.4]}
          />
        ))}
      </group>
      <group position={[gamelle.x, 0, gamelle.z]}>
        <OmbreDouce c={ombre} s={[1.1, 1.1]} />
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
      <group position={[biberon.x, 0, biberon.z]}>
        {/* Planchette accrochée à la clôture */}
        <mesh
          geometry={boite(0.32, 0.62, 0.06, 0.03)}
          material={mat(palette.cloture.poteau)}
          position={[0, 0.55, -0.08]}
        />
        <Bloc
          g="capsule"
          f="brillant"
          c={c.bouteille}
          p={[0, 0.74, 0.08]}
          s={[0.24, 0.26, 0.24]}
          ombre
        />
        <Bloc g="capsule" c={c.eau} p={[0, 0.66, 0.08]} s={[0.2, 0.14, 0.2]} />
        <Bloc g="cylindre" c={c.bouchon} p={[0, 0.47, 0.08]} s={[0.2, 0.08, 0.2]} />
        <Bloc
          g="cylindre"
          c={c.tetine}
          p={[0, 0.38, 0.12]}
          s={[0.04, 0.16, 0.04]}
          r={[0.5, 0, 0]}
        />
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
          g="bille"
          c={palette.salete.crotte}
          p={[x, 0.05, z]}
          s={[0.12, 0.09, 0.17]}
          r={[0, k, 0]}
        />
      ))}
      {BRINS.map(([x, z, angle], k) => (
        <Bloc
          key={k}
          g="capsule"
          c={palette.salete.brin}
          p={[x, 0.03, z]}
          s={[0.04, 0.3, 0.04]}
          r={[Math.PI / 2, 0, angle]}
        />
      ))}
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
 * pour dire « touche la cabane pour la nettoyer ». Immobiles en mouvement réduit.
 */
export function Menage({ palette, immobile = false }: { palette: Palette; immobile?: boolean }) {
  const c = palette.menage;
  const etincelles = useRef<Group>(null);
  // Le balai et les étincelles suivent la cabane affichée (posés pour la petite, à l'échelle de
  // la grande) : contre sa façade, à droite de la porte.
  const cabane = usePlan().cabane;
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
