import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  MeshStandardMaterial,
  Object3D,
  TubeGeometry,
  Vector3,
  type InstancedMesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GEO_TOUFFE, materiauHerbeHaute } from './Ambiance';
import { caseDuDetail, detailVisible } from './ambiancePlan';
import { Fige } from './Fige';
import { jardinDe, RUISSEAU, type PlanJardin } from './jardinPlan';
import { Bloc, GEO, mat } from './partage';
import type { Palette } from './palettes';
import { usePlan } from './planContexte';
import type { Brin } from './terrainsPlan';

/*
 * Jardin des copains acheté (rendu C choisi par Fabio, 13 décembre 2026), dans chaque bande de
 * genre 'copains' : un petit ruisseau bleu le long du bord extérieur entre deux berges dodues, un
 * petit pont en bois arrondi, un chemin de pas japonais, des massifs de fleurs bleues, roses et
 * violettes et quelques buissons ronds. Pas de clôture au milieu : la bande fait partie de la
 * ferme.
 * Briques du monde : rien ne bouge ici, donc aucune ombre en direct (lumière cuite comme le sol).
 * Rien ne bloque une pose : le ruisseau et les pierres sont à plat au ras du sol (le ruisseau
 * s'interrompt sous les pavés du chemin) ; le pont, les pierres, les massifs et les buissons se
 * cachent sur une case prise par un objet ou par le chemin (`caches`).
 * Appels de dessin par jardin : ruisseau et pont fusionnés par matière dans un `Fige` (berges,
 * eau, reflets, bois clair, bois foncé : 5), puis pierres, feuillages, fleurs, cœurs, épis et
 * buissons instanciés (6).
 */

type Point = readonly [number, number];

/** Hauteurs au-dessus des dalles (les plus hautes montent à 0,015). */
const Y_EAU = 0.026;
const Y_REFLET = 0.032;

/** Ruban plat le long d'une ligne (x, z), de demi-largeur `w`, à la hauteur `y` (normales en haut). */
function ruban(points: readonly Point[], w: number, y: number): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  points.forEach((p, k) => {
    const a = points[Math.max(0, k - 1)]!;
    const b = points[Math.min(points.length - 1, k + 1)]!;
    const tx = b[0] - a[0];
    const tz = b[1] - a[1];
    const n = Math.hypot(tx, tz) || 1;
    const nx = -tz / n;
    const nz = tx / n;
    pos.push(p[0] + nx * w, y, p[1] + nz * w, p[0] - nx * w, y, p[1] - nz * w);
    nor.push(0, 1, 0, 0, 1, 0);
    const t = k / Math.max(1, points.length - 1);
    uv.push(t, 0, t, 1);
    if (k > 0) {
      const i = 2 * k;
      idx.push(i - 2, i, i - 1, i - 1, i, i + 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Ligne décalée de `d` sur le côté (même sens que `ruban`). */
function decale(points: readonly Point[], d: number): Vector3[] {
  return points.map((p, k) => {
    const a = points[Math.max(0, k - 1)]!;
    const b = points[Math.min(points.length - 1, k + 1)]!;
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return new Vector3(p[0] - ((b[1] - a[1]) / n) * d, 0.02, p[1] + ((b[0] - a[0]) / n) * d);
  });
}

/** Morceaux du ruisseau hors des pavés du chemin (on ne coupe pas un chemin par de l'eau). */
function morceauxRuisseau(
  ruisseau: readonly Point[],
  paves: ReadonlySet<string>,
  taille: number,
): Point[][] {
  const morceaux: Point[][] = [];
  let courant: Point[] = [];
  for (const p of ruisseau) {
    const sous = paves.size > 0 && paves.has(caseDuDetail({ x: p[0], z: p[1] }, taille));
    if (sous) {
      if (courant.length > 1) morceaux.push(courant);
      courant = [];
    } else courant.push(p);
  }
  if (courant.length > 1) morceaux.push(courant);
  return morceaux;
}

/** Le ruisseau : berges dodues (tubes), eau (ruban), petits reflets clairs. */
function Ruisseau({
  palette,
  morceaux,
}: {
  palette: Palette;
  morceaux: readonly (readonly Point[])[];
}) {
  const j = palette.jardin;
  const geos = useMemo(() => {
    const berges: BufferGeometry[] = [];
    const eaux: BufferGeometry[] = [];
    const reflets: BufferGeometry[] = [];
    const w = RUISSEAU.largeur / 2;
    for (const m of morceaux) {
      eaux.push(ruban(m, w + 0.02, Y_EAU));
      for (const cote of [-1, 1]) {
        const courbe = new CatmullRomCurve3(decale(m, cote * (w + 0.03)));
        berges.push(new TubeGeometry(courbe, m.length * 2, RUISSEAU.berge / 1.6, 8, false));
      }
      // Petits reflets : des traits clairs, courts, un peu décalés du milieu.
      for (let k = 2; k + 3 < m.length; k += 7) {
        reflets.push(ruban(m.slice(k, k + 3), 0.035, Y_REFLET).translate(0, 0, 0));
      }
    }
    const fusion = (l: BufferGeometry[]) => {
      const g = l.length > 0 ? mergeGeometries(l) : null;
      for (const x of l) x.dispose();
      return g;
    };
    return { berges: fusion(berges), eau: fusion(eaux), reflets: fusion(reflets) };
  }, [morceaux]);
  useEffect(
    () => () => {
      geos.berges?.dispose();
      geos.eau?.dispose();
      geos.reflets?.dispose();
    },
    [geos],
  );
  return (
    <group>
      {geos.berges && <mesh geometry={geos.berges} material={mat(j.berge)} receiveShadow />}
      {geos.eau && <mesh geometry={geos.eau} material={mat(j.eau)} receiveShadow />}
      {geos.reflets && <mesh geometry={geos.reflets} material={mat(j.reflet)} />}
    </group>
  );
}

/** Le pont : longueur de la traversée (axe x), largeur, hauteur du dos d'âne. */
const PONT = { longueur: 1.05, largeur: 0.6, bosse: 0.16 } as const;
const hauteurPont = (x: number) =>
  0.06 + PONT.bosse * Math.cos((Math.PI * x) / (PONT.longueur + 0.15));

/** Longerons et rampes du pont (géométries partagées, construites une fois). */
const GEO_PONT = (() => {
  const arc = (dz: number, dy: number, n = 12) =>
    new CatmullRomCurve3(
      Array.from({ length: n + 1 }, (_, k) => {
        const x = -PONT.longueur / 2 + (PONT.longueur * k) / n;
        return new Vector3(x, hauteurPont(x) + dy, dz);
      }),
    );
  const z = PONT.largeur / 2 - 0.02;
  const longerons = mergeGeometries([
    new TubeGeometry(arc(-z, -0.02), 16, 0.045, 8, false),
    new TubeGeometry(arc(z, -0.02), 16, 0.045, 8, false),
  ]);
  const rampes = mergeGeometries([
    new TubeGeometry(arc(-z, 0.24), 16, 0.035, 8, false),
    new TubeGeometry(arc(z, 0.24), 16, 0.035, 8, false),
  ]);
  return { longerons, rampes };
})();

/** Petit pont en bois arrondi (rendu C) : planches dodues en dos d'âne, longerons, rampes. */
function Pont({ palette, x, z, angle }: { palette: Palette; x: number; z: number; angle: number }) {
  const j = palette.jardin;
  const planches = 6;
  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]}>
      {Array.from({ length: planches }, (_, k) => {
        const px = -PONT.longueur / 2 + 0.09 + (k * (PONT.longueur - 0.18)) / (planches - 1);
        const pente = Math.atan((hauteurPont(px + 0.01) - hauteurPont(px - 0.01)) / 0.02);
        return (
          <Bloc
            key={k}
            g="galet"
            c={j.pont}
            p={[px, hauteurPont(px) + 0.03, 0]}
            s={[0.16, 0.06, PONT.largeur]}
            r={[0, 0, pente]}
          />
        );
      })}
      <mesh geometry={GEO_PONT.longerons ?? undefined} material={mat(j.pontBord)} />
      <mesh geometry={GEO_PONT.rampes ?? undefined} material={mat(j.pontBord)} />
      {[-1, 0, 1].flatMap((t) =>
        [-1, 1].map((s) => {
          const px = t * (PONT.longueur / 2 - 0.06);
          const h = hauteurPont(px);
          return (
            <Bloc
              key={`${t}${s}`}
              g="capsule"
              c={j.pontBord}
              p={[px, h + 0.12, s * (PONT.largeur / 2 - 0.02)]}
              s={[0.06, 0.16, 0.06]}
            />
          );
        }),
      )}
    </group>
  );
}

/** Matière blanche des maillages instanciés colorés une instance à la fois (instanceColor). */
const MAT_TEINTE = new MeshStandardMaterial({ roughness: 0.93, metalness: 0 });

/** Un jeu d'instances : où, comment, de quelle couleur (taille 0 : caché). */
type Instance = {
  x: number;
  y: number;
  z: number;
  angle: number;
  s: readonly [number, number, number];
  c: string;
};

/** Un maillage instancié (1 appel de dessin) rempli une fois par changement d'`instances`. */
function Instances({
  geometrie,
  materiau,
  instances,
}: {
  geometrie: BufferGeometry;
  materiau: MeshStandardMaterial;
  instances: readonly Instance[];
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const c = new Color();
    instances.forEach((d, n) => {
      o.position.set(d.x, d.y, d.z);
      o.rotation.set(0, d.angle, 0);
      o.scale.set(...d.s);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, c.set(d.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [instances]);
  if (instances.length === 0) return null;
  return (
    <instancedMesh
      key={instances.length}
      ref={ref}
      args={[geometrie, materiau, instances.length]}
      receiveShadow
      raycast={() => null}
    />
  );
}

/** Les petites choses du jardin (pierres, massifs, buissons), cachées sur une case prise. */
function instancesJardin(
  palette: Palette,
  jardin: PlanJardin,
  caches: ReadonlySet<string>,
  taille: number,
) {
  const j = palette.jardin;
  const vu = (b: Brin, rayon: number) => detailVisible(b, caches, rayon, taille);
  const teinte = (l: readonly string[], n: number) => l[n % l.length] ?? l[0]!;
  const pierres: Instance[] = jardin.pierres
    .filter((p) => vu(p, 0))
    .map((p) => ({
      x: p.x,
      y: 0.012,
      z: p.z,
      angle: p.angle,
      s: [0.3 * p.taille, 0.05, 0.24 * p.taille],
      c: teinte(j.pierre, p.teinte),
    }));
  const feuilles: Instance[] = jardin.feuilles
    .filter((f) => vu(f, 0.4))
    .map((f) => ({ x: f.x, y: 0, z: f.z, angle: f.angle, s: [1.05, 0.3, 0.9], c: j.feuillage }));
  const visibles = jardin.fleurs.filter((f) => vu(f, 0.1));
  // Une fleur sur trois est un épi (jacinthe) dressé, les autres des corolles rondes.
  const corolles: Instance[] = [];
  const coeurs: Instance[] = [];
  const epis: Instance[] = [];
  for (const f of visibles) {
    const c = teinte(j.fleurs, f.teinte);
    if (f.teinte % 3 === 0) {
      epis.push({
        x: f.x,
        y: 0.22 * f.taille,
        z: f.z,
        angle: f.angle,
        s: [0.1, 0.16 * f.taille, 0.1],
        c,
      });
      continue;
    }
    const y = 0.15 + 0.05 * f.taille;
    const r = 0.22 * f.taille;
    corolles.push({ x: f.x, y, z: f.z, angle: f.angle, s: [r, r, r], c });
    coeurs.push({ x: f.x, y: y + 0.01, z: f.z, angle: 0, s: [0.07, 0.05, 0.07], c: j.coeur });
  }
  const buissons: Instance[] = jardin.buissons
    .filter((b) => vu(b, 0.35))
    .map((b) => {
      const t = 3.2 * b.taille;
      return { x: b.x, y: 0, z: b.z, angle: b.angle, s: [t, t, t], c: j.buisson };
    });
  return { pierres, feuilles, corolles, coeurs, epis, buissons };
}

/** Le décor d'un Jardin des copains. */
function UnJardin({
  palette,
  jardin,
  caches,
  paves,
}: {
  palette: Palette;
  jardin: PlanJardin;
  caches: ReadonlySet<string>;
  paves: ReadonlySet<string>;
}) {
  const { taille } = usePlan();
  const morceaux = useMemo(
    () => morceauxRuisseau(jardin.ruisseau, paves, taille),
    [jardin, paves, taille],
  );
  const cleMorceaux = morceaux.map((m) => m.length).join(',');
  const pontVu = detailVisible(jardin.pont, caches, 0.45, taille);
  const inst = useMemo(
    () => instancesJardin(palette, jardin, caches, taille),
    [palette, jardin, caches, taille],
  );
  return (
    <group name={`jardin-${jardin.cote}`} raycast={() => null}>
      {/* Décor immobile fusionné par matière, refait quand le pont se cache ou le ruisseau se coupe. */}
      <Fige key={`${cleMorceaux}|${pontVu}`}>
        <Ruisseau palette={palette} morceaux={morceaux} />
        {pontVu && <Pont palette={palette} {...jardin.pont} />}
      </Fige>
      <Instances geometrie={GEO.galet} materiau={MAT_TEINTE} instances={inst.pierres} />
      <Instances geometrie={GEO.boule} materiau={MAT_TEINTE} instances={inst.feuilles} />
      <Instances geometrie={GEO.corolle} materiau={MAT_TEINTE} instances={inst.corolles} />
      <Instances geometrie={GEO.bille} materiau={MAT_TEINTE} instances={inst.coeurs} />
      <Instances geometrie={GEO.capsule} materiau={MAT_TEINTE} instances={inst.epis} />
      <Instances
        geometrie={GEO_TOUFFE}
        materiau={materiauHerbeHaute(palette)}
        instances={inst.buissons}
      />
    </group>
  );
}

/**
 * Les Jardins des copains achetés de la ferme affichée (bandes de genre 'copains'). `caches` :
 * cases prises par un objet ou le chemin ; `paves` : cases du chemin.
 */
export function JardinsDesCopains({
  palette,
  caches,
  paves,
}: {
  palette: Palette;
  caches: ReadonlySet<string>;
  paves: ReadonlySet<string>;
}): JSX.Element | null {
  const plan = usePlan();
  const bandes = plan.forme.bandesAchetees;
  const jardins = useMemo(
    () => bandes.filter((b) => b.genre === 'copains').map(jardinDe),
    [bandes],
  );
  if (jardins.length === 0) return null;
  return (
    <group name="jardins-des-copains">
      {jardins.map((j) => (
        <UnJardin key={j.cote} palette={palette} jardin={j} caches={caches} paves={paves} />
      ))}
    </group>
  );
}
