/**
 * La forêt sans fin et la clairière (choix de Fabio, 25 décembre 2026, rendus NATURE-C3) : des
 * arbres ronds en feutre tout autour de la ferme, rangée après rangée, qui se perdent dans la même
 * brume que le pré (Horizon.tsx) ; dans la clairière, des massifs de fleurs, des buissons, des
 * cailloux, des champignons, deux souches et deux bancs. Plan : foretPlan.ts.
 *
 * Les arbres entre la caméra et la clairière se font tout petits (des buissons) : de quelque côté
 * qu'on tourne, ils ne cachent jamais la ferme ni les portails.
 */
import { useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useThree } from '@react-three/fiber';
import {
  Color,
  CylinderGeometry,
  InstancedMesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bloc, melange } from './partage';
import { geoCouronne, geoFeuille } from './DecorJungle';
import { TEINTES_ESPACE, TEINTES_JUNGLE, TEINTES_VOLCAN, type Palette } from './palettes';
import type { Ile } from './plan';
import { arbresDe, bordForet, clairiereDe, type Arbre, type DecorClairiere } from './foretPlan';
import { GLSL_FONDU, MELANGE_DANS_LA_BRUME, UNIFORMES_FONDU } from './fondu';
import { estRenduLogiciel } from './Qualite';

/**
 * Une boule de houppier : peu de facettes (des milliers d'arbres), le feutre et la brume
 * gardent l'air rond.
 */
function boule(r: number, x: number, y: number, z: number, sy = 1): BufferGeometry {
  return new SphereGeometry(r, 10, 7).scale(1, sy, 1).translate(x, y, z);
}

/** Trois formes de houppier, le pied à l'origine : rond, en bouquet, haut et ovale. */
const HOUPPIERS: readonly BufferGeometry[] = [
  mergeGeometries([
    boule(0.95, 0, 1.35, 0),
    boule(0.55, 0.62, 0.95, 0.3),
    boule(0.5, -0.6, 1.0, -0.25),
  ]),
  mergeGeometries([
    boule(0.7, 0, 1.75, 0),
    boule(0.66, 0.55, 1.2, 0.1),
    boule(0.66, -0.52, 1.25, -0.15),
    boule(0.6, 0.05, 1.15, 0.55),
  ]),
  mergeGeometries([boule(0.75, 0, 1.6, 0, 1.35), boule(0.48, 0.4, 0.95, 0.25)]),
];
const TRONC = new CylinderGeometry(0.15, 0.21, 0.8, 10).translate(0, 0.4, 0);

/** Teintes des houppiers : des verts tendres et feutrés, du plus clair au plus profond. */
const VERTS = ['#a9d27c', '#8fc36b', '#77b265', '#9ccf8a', '#6aa86a', '#b7d98a', '#5f9c68'];

/** Un étage de sapin : une boule écrasée en feutre (jamais pointue). */
function etage(r: number, h: number, y: number): BufferGeometry {
  return new SphereGeometry(1, 10, 7).scale(r, h, r).translate(0, y, 0);
}
/** Sapins (monde Neige) : 3 étages ronds et leur neige, en trois silhouettes. */
function sapin(l: number, haut: number): { vert: BufferGeometry; neige: BufferGeometry } {
  const etages = [
    [0.85 * l, 0.42 * haut, 0.75 * haut],
    [0.64 * l, 0.38 * haut, 1.25 * haut],
    [0.42 * l, 0.34 * haut, 1.7 * haut],
  ] as const;
  return {
    vert: mergeGeometries(etages.map(([r, h, y]) => etage(r, h, y))),
    neige: mergeGeometries([
      ...etages.map(([r, h, y]) => etage(r * 0.9, h * 0.55, y + h * 0.32)),
      etage(0.2 * l, 0.2 * l, 2.02 * haut),
    ]),
  };
}
const SAPINS = [sapin(1, 1), sapin(0.85, 1.2), sapin(1.15, 0.9)];

/** Jungle : un palmier, un bouquet de grandes feuilles, un bananier et son bouquet. */
const PALMIERS: readonly BufferGeometry[] = [
  geoCouronne(geoFeuille(1.2, 0.55, 0.8, [7, 5]), 7, 1.45),
  mergeGeometries([
    geoCouronne(geoFeuille(1.25, 1.1, 0.45, [8, 5]), 5, 0.35, 0.5),
    geoCouronne(geoFeuille(0.95, 0.85, 0.2, [8, 5]), 3, 0.7, 0.95),
  ]),
  mergeGeometries([
    geoCouronne(geoFeuille(1.1, 0.8, 0.7, [8, 5]), 6, 1.5, 0.15),
    geoCouronne(geoFeuille(0.8, 0.6, 0.3, [7, 5]), 4, 1.6, 0.7),
    geoCouronne(geoFeuille(0.9, 0.8, 0.3, [7, 5]), 4, 0.15, 0.5),
  ]),
];
const TRONC_PALMIER = new CylinderGeometry(0.13, 0.2, 1.45, 10).translate(0, 0.72, 0);

/** Espace : des boules empilées, avec un cristal (ou une petite boule claire) tout en haut. */
function empile(l: number, haut: number, cristal: number) {
  const etages = [
    [0.86 * l, 0.44 * haut, 0.72 * haut],
    [0.68 * l, 0.38 * haut, 1.2 * haut],
    [0.48 * l, 0.32 * haut, 1.62 * haut],
    [0.3 * l, 0.24 * haut, 1.95 * haut],
  ] as const;
  return {
    corps: mergeGeometries(etages.map(([r, h, y]) => etage(r, h, y))),
    pointe: etage(0.15 * l + cristal * 0.05, 0.12 + cristal * 0.2, 2.16 * haut + cristal * 0.12),
  };
}
const EMPILES = [empile(1, 1, 0), empile(0.86, 1.22, 1), empile(1.12, 0.88, 0)];

/**
 * L'essence de la forêt et les teintes de sa clairière : feuillus ronds à la ferme, sapins
 * enneigés à la Neige, arbres de braise et de charbon au Volcan, palmiers et
 * grandes feuilles à la Jungle, boules empilées à l'Espace. Chaque nouveau monde ajoute la sienne (décision de Fabio : tous les
 * mondes suivent ce modèle).
 */
export interface Essence {
  nom: string;
  houppiers: readonly BufferGeometry[];
  verts: readonly string[];
  /** Neige posée sur les houppiers (même pose), et sa couleur. */
  neige?: readonly BufferGeometry[];
  neigeCouleur?: string;
  tronc: string;
  /** Le tronc, s'il n'est pas celui de tout le monde (palmiers : plus haut). */
  troncGeo?: BufferGeometry;
  /** Buissons, boutons des massifs, coussin sous les massifs, cailloux. */
  buissons: readonly string[];
  boutons: readonly string[];
  coussin: string;
  cailloux: readonly string[];
  champignons: boolean;
}

/** Les mondes qui ont leur forêt. */
export type MondeForet = 'prairie' | 'neige' | 'volcan' | 'jungle' | 'espace';

export function essenceDe(palette: Palette, monde: MondeForet): Essence {
  if (monde === 'volcan') {
    const v = TEINTES_VOLCAN;
    return {
      nom: 'braises',
      houppiers: HOUPPIERS,
      // Un arbre de charbon pour deux arbres de braise (rendu VOLCAN-0).
      verts: [
        v.braises[0],
        v.charbons[0],
        v.braises[2],
        v.braises[3],
        v.charbons[1],
        v.braises[1],
        v.braises[4],
        v.charbons[2],
      ],
      tronc: v.charbons[2],
      buissons: [v.braises[2], v.braises[3], v.charbons[1], v.braises[0]],
      boutons: [v.laveClaire, v.lave, v.braises[3], v.mousse],
      coussin: v.charbons[1],
      cailloux: palette.ambiance.caillou,
      champignons: true,
    };
  }
  if (monde === 'jungle') {
    const j = TEINTES_JUNGLE;
    return {
      nom: 'palmiers',
      houppiers: PALMIERS,
      verts: [...j.palmes, ...j.feuilles, ...j.fougeres],
      tronc: j.tronc,
      troncGeo: TRONC_PALMIER,
      buissons: [...j.feuilles, ...j.fougeres],
      boutons: [j.roses[0], j.jaune, j.roses[1], '#ffffff'],
      coussin: j.feuilles[1],
      cailloux: palette.ambiance.caillou,
      champignons: true,
    };
  }
  if (monde === 'espace') {
    const e = TEINTES_ESPACE;
    return {
      nom: 'boules empilées',
      houppiers: EMPILES.map((g) => g.corps),
      verts: e.arbres,
      neige: EMPILES.map((g) => g.pointe),
      neigeCouleur: e.cristal,
      tronc: e.tronc,
      buissons: [e.lune, e.arbres[6], e.luneClaire, e.arbres[0]],
      boutons: [e.etoile, e.cristaux[0], e.cristaux[2], '#ffffff'],
      coussin: e.lune,
      cailloux: palette.ambiance.caillou,
      champignons: false,
    };
  }
  if (monde === 'neige') {
    const n = palette.neige;
    return {
      nom: 'sapins',
      houppiers: SAPINS.map((g) => g.vert),
      verts: [
        n.sapin,
        n.sapinClair,
        melange(n.sapin, n.sapinClair, 0.5),
        melange(n.sapin, '#4f8a86', 0.4),
      ],
      neige: SAPINS.map((g) => g.neige),
      neigeCouleur: n.neige,
      tronc: n.tronc,
      buissons: [n.neige, n.neigeOmbre, n.givre],
      boutons: [n.glaceClair, n.glace, '#ffffff', n.givre],
      coussin: n.neigeOmbre,
      cailloux: [n.rocher, n.rocherClair],
      champignons: false,
    };
  }
  return {
    nom: 'feuillus',
    houppiers: HOUPPIERS,
    verts: VERTS,
    tronc: '#9a6b4a',
    buissons: VERTS.slice(1, 5),
    boutons: [...palette.marche.fleurs, '#ffffff', '#ffffff', '#9fc8ff'],
    coussin: VERTS[2]!,
    cailloux: palette.ambiance.caillou,
    champignons: true,
  };
}

/** Rayon (en profondeur) où les arbres devant la clairière redeviennent grands. */
interface UniformesArbre {
  uCoupe: { value: number };
}

const arbres = new Map<string, { m: MeshLambertMaterial; u: UniformesArbre }>();
/**
 * Feutre des arbres : Lambert (comme le sol), avec le fondu dans la brume, et la « coupe » : un
 * arbre plus près de la caméra que la clairière rapetisse jusqu'à un buisson.
 */
function matArbre(cle: string, couleur?: string): { m: MeshLambertMaterial; u: UniformesArbre } {
  let e = arbres.get(cle);
  if (!e) {
    const u: UniformesArbre = { uCoupe: { value: 10 } };
    const m = new MeshLambertMaterial({ color: couleur ?? '#ffffff', ...MELANGE_DANS_LA_BRUME });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, UNIFORMES_FONDU, u);
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vProf;
          uniform float uRef;
          uniform float uCoupe;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 piedVue = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float grand = smoothstep(uRef - uCoupe - 4.0, uRef - uCoupe + 1.0, -piedVue.z);
            transformed *= mix(0.32, 1.0, grand);
          #endif`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vProf = -mvPosition.z;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vProf;
          uniform vec3 uBrume;
          uniform float uRef;`,
        )
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${GLSL_FONDU}`);
    };
    m.customProgramCacheKey = () => 'arbre-feutre';
    e = { m, u };
    arbres.set(cle, e);
  }
  if (couleur) e.m.color.set(couleur);
  return e;
}

/**
 * Pose les arbres `a` dans le maillage instancié `m` : houppiers (étirés en hauteur, colorés si
 * `verts`), neige posée dessus, ou troncs (`troncs`).
 */
function poserArbres(
  m: InstancedMesh | null,
  a: readonly Arbre[],
  troncs: boolean,
  verts: readonly string[] | null,
): void {
  if (!m) return;
  const o = new Object3D();
  const c = new Color();
  a.forEach((t, n) => {
    o.position.set(t.x, 0, t.z);
    o.rotation.set(0, t.teinte * 6.28, 0);
    o.scale.set(t.taille, t.taille * (troncs ? 1 : t.haut), t.taille);
    o.updateMatrix();
    m.setMatrixAt(n, o.matrix);
    if (verts) m.setColorAt(n, c.set(verts[Math.floor(t.teinte * verts.length)]!));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
}

/** Une bande sans arbres, d'un bord à l'autre (la rivière de lave) : de `zMin` à `zMax`. */
export interface BandeLibre {
  zMin: number;
  zMax: number;
}

function Arbres({
  ile,
  essence,
  sauf,
}: {
  ile: Ile;
  essence: Essence;
  sauf?: BandeLibre | undefined;
}): JSX.Element {
  const liste = useMemo(
    () => arbresDe(ile).filter((a) => !sauf || a.z < sauf.zMin || a.z > sauf.zMax),
    [ile, sauf],
  );
  const parForme = useMemo(() => [0, 1, 2].map((f) => liste.filter((a) => a.forme === f)), [liste]);
  const coupe = bordForet(ile);
  const houppier = matArbre('houppier');
  const neige = matArbre('neige', essence.neigeCouleur ?? '#ffffff');
  const tronc = matArbre(`tronc-${essence.tronc}`, essence.tronc);
  // À chaque image : les matières sont partagées avec l'aventure, qui a sa propre clairière.
  useFrame(() => {
    for (const cle of ['houppier', 'neige', `tronc-${essence.tronc}`]) {
      matArbre(cle).u.uCoupe.value = coupe;
    }
  });
  const refs = useRef<Array<InstancedMesh | null>>([]);
  const refsNeige = useRef<Array<InstancedMesh | null>>([]);
  const refTronc = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    parForme.forEach((a, f) => {
      poserArbres(refs.current[f] ?? null, a, false, essence.verts);
      poserArbres(refsNeige.current[f] ?? null, a, false, null);
    });
    poserArbres(refTronc.current, liste, true, null);
  }, [liste, parForme, essence]);

  return (
    <group name="foret">
      {parForme.map((a, f) => (
        <instancedMesh
          key={`${f}-${a.length}-${essence.nom}`}
          ref={(m) => {
            refs.current[f] = m;
          }}
          args={[essence.houppiers[f], houppier.m, a.length]}
        />
      ))}
      {essence.neige?.map((geo, f) => (
        <instancedMesh
          key={`n${f}-${parForme[f]!.length}`}
          ref={(m) => {
            refsNeige.current[f] = m;
          }}
          args={[geo, neige.m, parForme[f]!.length]}
        />
      ))}
      <instancedMesh
        key={`${liste.length}-${essence.nom}`}
        ref={refTronc}
        args={[essence.troncGeo ?? TRONC, tronc.m, liste.length]}
      />
    </group>
  );
}

const GEO_BUISSON = mergeGeometries([
  boule(0.32, 0, 0.22, 0, 0.8),
  boule(0.24, 0.26, 0.16, 0.08, 0.8),
  boule(0.22, -0.24, 0.15, -0.06, 0.8),
]);
const GEO_FLEUR = new SphereGeometry(0.075, 8, 6);
const GEO_CAILLOU = new SphereGeometry(0.22, 12, 8).scale(1.3, 0.55, 1).translate(0, 0.05, 0);
const GEO_PIED = new CylinderGeometry(0.05, 0.06, 0.18, 8).translate(0, 0.09, 0);
const GEO_CHAPEAU = new SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  .scale(1, 0.75, 1)
  .translate(0, 0.17, 0);

const matsClairiere = new Map<string, MeshLambertMaterial>();
function matLambert(cle: string): MeshLambertMaterial {
  let m = matsClairiere.get(cle);
  if (!m) {
    m = new MeshLambertMaterial();
    matsClairiere.set(cle, m);
  }
  return m;
}

/** Les fleurs d'un massif : 7 boutons autour de son centre. */
const BOUTONS = 7;

function Clairiere({
  palette,
  ile,
  essence,
  ferme,
}: {
  palette: Palette;
  ile: Ile;
  essence: Essence;
  /** À la ferme : la place de tous ses portails reste libre. */
  ferme: boolean;
}): JSX.Element {
  const decor = useMemo(() => clairiereDe(ile, ferme), [ile, ferme]);
  const de = (g: DecorClairiere['genre']) => decor.filter((d) => d.genre === g);
  const buissons = useMemo(() => decor.filter((d) => d.genre === 'buisson'), [decor]);
  const fleurs = useMemo(() => decor.filter((d) => d.genre === 'fleurs'), [decor]);
  const cailloux = useMemo(() => decor.filter((d) => d.genre === 'caillou'), [decor]);
  const champignons = useMemo(
    () => (essence.champignons ? decor.filter((d) => d.genre === 'champignon') : []),
    [decor, essence],
  );
  const rB = useRef<InstancedMesh>(null);
  const rF = useRef<InstancedMesh>(null);
  const rC = useRef<InstancedMesh>(null);
  const rP = useRef<InstancedMesh>(null);
  const rH = useRef<InstancedMesh>(null);
  const couleursFleurs = essence.boutons;

  useLayoutEffect(() => {
    const o = new Object3D();
    const c = new Color();
    const fin = (m: InstancedMesh | null) => {
      if (!m) return;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    };
    const poser = (
      m: InstancedMesh | null,
      n: number,
      x: number,
      y: number,
      z: number,
      a: number,
      s: number,
      couleur?: string,
    ) => {
      if (!m) return;
      o.position.set(x, y, z);
      o.rotation.set(0, a, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      if (couleur) m.setColorAt(n, c.set(couleur));
    };
    buissons.forEach((d, n) =>
      poser(
        rB.current,
        n,
        d.x,
        0,
        d.z,
        d.angle,
        d.taille * 1.3,
        essence.buissons[Math.floor(d.teinte * essence.buissons.length)],
      ),
    );
    fleurs.forEach((d, n) => {
      // Un massif : un petit buisson bas et ses boutons de fleurs dessus.
      for (let k = 0; k < BOUTONS; k++) {
        const a = d.angle + (k / BOUTONS) * Math.PI * 2;
        const r = k === 0 ? 0 : 0.22 + (0.12 * ((k * 37) % 5)) / 5;
        const teinte =
          couleursFleurs[Math.floor((d.teinte * 7 + k * 0.5) % couleursFleurs.length)]!;
        poser(
          rF.current,
          n * BOUTONS + k,
          d.x + Math.cos(a) * r * d.taille,
          0.2 * d.taille,
          d.z + Math.sin(a) * r * d.taille,
          0,
          d.taille,
          teinte,
        );
      }
    });
    const gris = essence.cailloux;
    cailloux.forEach((d, n) =>
      poser(
        rC.current,
        n,
        d.x,
        0,
        d.z,
        d.angle,
        d.taille,
        gris[Math.floor(d.teinte * gris.length)],
      ),
    );
    const chap = palette.ambiance.champignon.chapeau;
    champignons.forEach((d, n) => {
      poser(rP.current, n, d.x, 0, d.z, 0, d.taille);
      poser(rH.current, n, d.x, 0, d.z, 0, d.taille, chap[Math.floor(d.teinte * chap.length)]);
    });
    [rB.current, rF.current, rC.current, rP.current, rH.current].forEach(fin);
  }, [buissons, fleurs, cailloux, champignons, couleursFleurs, palette, essence]);

  const bois = palette.marche.panneau;
  const pied = matLambert('pied');
  pied.color.set(palette.ambiance.champignon.pied);
  const souches = de('souche');
  const bancs = de('banc');
  return (
    <group name="clairiere">
      <instancedMesh
        key={`b${buissons.length}`}
        ref={rB}
        args={[GEO_BUISSON, matLambert('buisson'), buissons.length]}
      />
      {/* Sous chaque massif de fleurs, un coussin de feuilles. */}
      <instancedMesh
        key={`f${fleurs.length}`}
        ref={rF}
        args={[GEO_FLEUR, matLambert('fleur'), fleurs.length * BOUTONS]}
      />
      <instancedMesh
        key={`c${cailloux.length}`}
        ref={rC}
        args={[GEO_CAILLOU, matLambert('caillou'), cailloux.length]}
      />
      <instancedMesh
        key={`p${champignons.length}`}
        ref={rP}
        args={[GEO_PIED, pied, champignons.length]}
      />
      <instancedMesh
        key={`h${champignons.length}`}
        ref={rH}
        args={[GEO_CHAPEAU, matLambert('chapeau'), champignons.length]}
      />
      {fleurs.map((d, n) => (
        <Bloc
          key={`fb${n}`}
          g="boule"
          c={essence.coussin}
          p={[d.x, 0.06, d.z]}
          s={[0.7 * d.taille, 0.28 * d.taille, 0.7 * d.taille]}
        />
      ))}
      {souches.map((d, n) => (
        <group key={`s${n}`} position={[d.x, 0, d.z]}>
          <Bloc
            g="cylindre"
            c={melange(bois, '#5a3a24', 0.25)}
            p={[0, 0.2, 0]}
            s={[0.62, 0.4, 0.62]}
          />
          <Bloc
            g="cylindre"
            c={melange(bois, '#fff3dc', 0.35)}
            p={[0, 0.405, 0]}
            s={[0.56, 0.02, 0.56]}
          />
        </group>
      ))}
      {bancs.map((d, n) => (
        <group key={`n${n}`} position={[d.x, 0, d.z]} rotation={[0, d.angle, 0]}>
          <Bloc g="galet" c={bois} p={[0, 0.3, 0]} s={[1.2, 0.1, 0.38]} />
          <Bloc
            g="galet"
            c={melange(bois, '#5a3a24', 0.2)}
            p={[-0.45, 0.13, 0]}
            s={[0.12, 0.26, 0.3]}
          />
          <Bloc
            g="galet"
            c={melange(bois, '#5a3a24', 0.2)}
            p={[0.45, 0.13, 0]}
            s={[0.12, 0.26, 0.3]}
          />
        </group>
      ))}
    </group>
  );
}

/** La forêt sans fin et la clairière autour de la ferme. */
export function Foret({
  palette,
  ile,
  monde = 'prairie',
  decor = true,
  sauf,
}: {
  palette: Palette;
  ile: Ile;
  monde?: MondeForet;
  /** Le petit décor de la clairière (faux : la neige toute nue, comme dans l'aventure). */
  decor?: boolean;
  sauf?: BandeLibre;
}): JSX.Element {
  const essence = useMemo(() => essenceDe(palette, monde), [palette, monde]);
  // Carte graphique émulée (machines de CI, vieux ordinateurs sans pilote) : chaque image coûte
  // très cher ; la forêt et la clairière, pur décor, ne sont pas dessinées (le pré et sa brume
  // restent).
  const gl = useThree((e) => e.gl);
  const logiciel = useMemo(() => estRenduLogiciel(gl), [gl]);
  if (logiciel) return <group name="foret-et-clairiere" />;
  return (
    <group name="foret-et-clairiere">
      <Arbres ile={ile} essence={essence} sauf={sauf} />
      {decor && (
        <Clairiere palette={palette} ile={ile} essence={essence} ferme={monde === 'prairie'} />
      )}
    </group>
  );
}
