import { useEffect, useLayoutEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PANCARTE_TERRAIN, TEXTES_MARCHE, type CoteFerme } from '@foliii/content';
import { GEO_AILE } from './Ambiance';
import { Fige } from './Fige';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { EPAISSEUR_TUILE, GEO_TUILE, materiauDesTuiles } from './Decor';
import { Bloc, GEO, MAT_INVISIBLE, OmbreDouce, boite, mat, melange } from './partage';
import type { Palette } from './palettes';
import { hasardFixe } from './plan';
import { usePlan } from './planContexte';
import type { TerrainsEnScene } from './marcheScene';
import { couleurTuile } from './tuiles';
import {
  PIQUET,
  cordeEntre,
  panneauTerrain,
  piquetsTerrain,
  rectTerrain,
  terrainVivant,
  tuilesTerrain,
  type Brin,
  type Souche,
  type TerrainVivant,
  type Vol,
} from './terrainsPlan';
import type { Rect } from './formeScene';

/*
 * Terrain à vendre (rendus A choisis par Fabio, 13 décembre 2026 ; sol en « friche à défricher »,
 * rendu B du 19 décembre 2026) : UN seul à la fois, sur le premier côté libre. Une bande de terre
 * douce avec des plaques d'herbe sauvage à plat, quelques buissons ronds, des galets, deux petites
 * souches et des pousses, quelques papillons qui volettent, une petite brouette en bois avec
 * sa pelle, de petits piquets reliés par une corde lâche, et le panneau « À VENDRE » (pièce et
 * prix ; cadenas et niveau s'il manque un niveau).
 * Briques du monde : mêmes tuiles que l'île (damier calé sur le monde, aucune couture), lumière
 * cuite, aucune ombre en direct sauf les papillons (ils bougent). Décor immobile (socle, cordes,
 * brouette, souches) dans un `Fige` ; plaques, buissons, galets, pousses et papillons instanciés.
 * Toute la bande se touche (doigts d'enfant), le panneau aussi ; un glissé de la vue ne compte pas.
 */

/** Geste du doigt sur un terrain : un appui (pas un glissé) l'achète. */
function appuiTerrain(ev: ThreeEvent<MouseEvent>, faire: () => void) {
  ev.stopPropagation();
  if (ev.delta > SEUIL_GLISSE) return;
  faire();
}

/** Géométrie partagée d'un piquet : un petit rondin dodu au bout arrondi. */
const GEO_PIQUET = boite(0.12, PIQUET.hauteur, 0.12, 0.055, 3);

/** Plaque d'herbe sauvage : un disque de feutre très plat (base au sol, diamètre 1). */
const GEO_PLAQUE = new CylinderGeometry(0.5, 0.5, 0.03, 18).translate(0, 0.015, 0);

/** Buisson rond : trois boules de feutre serrées (base au sol, environ 1 de large). */
const GEO_BUISSON = (() => {
  const boules = [
    [0, 0.34, 0, 0.42],
    [0.22, 0.24, 0.08, 0.3],
    [-0.18, 0.22, -0.12, 0.3],
  ].map(([x = 0, y = 0, z = 0, r = 0.3]) =>
    new SphereGeometry(r, 14, 10).scale(1, 0.85, 1).translate(x, y, z),
  );
  return mergeGeometries(boules) ?? new SphereGeometry(0.4, 14, 10);
})();

/** Galet : une boule aplatie (base au sol). */
const GEO_CAILLOU = new SphereGeometry(0.5, 12, 8).scale(1, 0.5, 0.8).translate(0, 0.18, 0);

/** Pousse : une petite tige et deux feuilles rondes ouvertes (base au sol). */
const GEO_POUSSE = (() => {
  const morceaux = [
    new CylinderGeometry(0.025, 0.03, 0.22, 6).translate(0, 0.11, 0),
    new SphereGeometry(0.08, 10, 6).scale(1.3, 0.4, 0.9).rotateZ(0.45).translate(0.09, 0.23, 0),
    new SphereGeometry(0.08, 10, 6).scale(1.3, 0.4, 0.9).rotateZ(-0.45).translate(-0.09, 0.23, 0),
  ];
  return mergeGeometries(morceaux) ?? new CylinderGeometry(0.03, 0.03, 0.22, 6);
})();

/** Matière blanche des maillages instanciés colorés une instance à la fois (instanceColor). */
const MAT_TEINTE = new MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
const MAT_TEINTE_AILE = new MeshStandardMaterial({ roughness: 0.85, side: DoubleSide });

/**
 * Le terrain à vendre de la ferme affichée (`terrains.cotes` : un seul côté). Sans terrain, rien.
 * `onToucher(cote)` : l'interface ouvre la carte d'achat de l'extension pour ce côté.
 */
export function TerrainsAVendre({
  palette,
  terrains,
  mouvementReduit = false,
  onToucher,
  onAutre,
}: {
  palette: Palette;
  terrains: TerrainsEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
  onToucher?: ((cote: CoteFerme) => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element | null {
  const plan = usePlan();
  const { ile } = plan;
  const cote = terrains?.cotes[0];
  const centreX = (plan.rect.xMin + plan.rect.xMax) / 2;
  const centreZ = (plan.rect.zMin + plan.rect.zMax) / 2;
  const terrain = useMemo(() => {
    if (!cote) return null;
    const rect = rectTerrain(cote, ile);
    const panneau = panneauTerrain(cote, rect, { x: centreX, z: centreZ });
    return { cote, rect, panneau, vivant: terrainVivant(cote, rect, panneau) };
  }, [cote, ile, centreX, centreZ]);
  if (!terrains || !terrain) return null;
  const { rect, panneau, vivant } = terrain;
  const toucher = () => (onToucher ? onToucher(terrain.cote) : onAutre?.());
  const cle = `${terrain.cote}|${rect.xMin},${rect.xMax},${rect.zMin},${rect.zMax}`;
  return (
    <group name="terrains-a-vendre">
      {/* Décor immobile : fusionné une fois (un appel de dessin par matière). */}
      <Fige key={`fige|${cle}`}>
        <SocleTerrain palette={palette} rect={rect} />
        <PiquetsEtCordes palette={palette} cote={terrain.cote} rect={rect} />
        <Brouette palette={palette} {...vivant.brouette} />
        {vivant.souches.map((so) => (
          <SoucheFriche key={`${so.x},${so.z}`} palette={palette} {...so} />
        ))}
      </Fige>
      <SolTerrain palette={palette} rect={rect} />
      <Friche key={`friche|${cle}`} palette={palette} vivant={vivant} />
      <Papillons palette={palette} vols={vivant.papillons} immobile={mouvementReduit} />
      <group
        name={`terrain-${terrain.cote}`}
        userData={{ cote: terrain.cote, etat: terrains.etat }}
        onClick={(ev) => appuiTerrain(ev, toucher)}
        onPointerOver={(ev) => {
          if (!onToucher) return;
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        {/* Zone d'appui : toute la bande (et le panneau, plus haut) */}
        <mesh
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          scale={[rect.xMax - rect.xMin, 0.5, rect.zMax - rect.zMin]}
          position={[(rect.xMin + rect.xMax) / 2, 0.25, (rect.zMin + rect.zMax) / 2]}
        />
        <group position={[panneau[0], 0, panneau[1]]}>
          <PanneauTerrain palette={palette} terrains={terrains} immobile={mouvementReduit} />
          <mesh
            geometry={GEO.cube}
            material={MAT_INVISIBLE}
            scale={[2.2, 2.6, 2.2]}
            position={[0, 1.3, 0]}
          />
        </group>
      </group>
    </group>
  );
}

/** Tuiles d'herbe sauvage du terrain (1 appel de dessin), damier calé sur le monde. */
function SolTerrain({ palette, rect }: { palette: Palette; rect: Rect }) {
  const ref = useRef<InstancedMesh>(null);
  const tuiles = useMemo(() => tuilesTerrain(rect), [rect]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const c = new Color();
    tuiles.forEach(([x, z], n) => {
      o.position.set(x, -EPAISSEUR_TUILE / 2, z);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, c.set(couleurTuile(palette, 'friche', x, z)));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tuiles, palette]);
  return (
    <instancedMesh
      key={`t${tuiles.length}`}
      ref={ref}
      args={[GEO_TUILE, materiauDesTuiles(), tuiles.length]}
      receiveShadow
      raycast={() => null}
    />
  );
}

/**
 * Place les éléments d'une liste de la friche dans un maillage instancié (position, rotation,
 * teinte), `forme` règle la taille (et la hauteur) de chacun.
 */
function poserFriche(
  m: InstancedMesh | null,
  liste: readonly Brin[],
  teintes: readonly string[],
  forme: (o: Object3D, b: Brin, n: number) => void,
) {
  if (!m) return;
  const o = new Object3D();
  const c = new Color();
  liste.forEach((b, n) => {
    o.position.set(b.x, 0, b.z);
    o.rotation.set(0, b.angle, 0);
    forme(o, b, n);
    o.updateMatrix();
    m.setMatrixAt(n, o.matrix);
    m.setColorAt(n, c.set(teintes[b.teinte % teintes.length] ?? teintes[0]!));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

/**
 * Friche à défricher (rendu B) : plaques d'herbe à plat (même matière que les tuiles), buissons
 * ronds, galets et pousses, instanciés (4 appels de dessin en tout). Décor immobile : pas d'ombre
 * en direct. Chaque plaque est un tout petit peu plus haute que la précédente : jamais de
 * scintillement là où elles se chevauchent.
 */
function Friche({ palette, vivant }: { palette: Palette; vivant: TerrainVivant }) {
  const plaques = useRef<InstancedMesh>(null);
  const buissons = useRef<InstancedMesh>(null);
  const cailloux = useRef<InstancedMesh>(null);
  const pousses = useRef<InstancedMesh>(null);
  const t = palette.terrain;
  useLayoutEffect(() => {
    poserFriche(plaques.current, vivant.plaques, t.plaques, (o, b, n) => {
      o.position.y = (n % 9) * 0.004;
      o.scale.set(b.taille * 2, 1, b.taille * 1.7);
    });
    poserFriche(buissons.current, vivant.buissons, t.buissons, (o, b) => {
      o.scale.setScalar(0.8 * b.taille);
    });
    poserFriche(cailloux.current, vivant.cailloux, t.cailloux, (o, b) => {
      o.scale.setScalar(0.32 * b.taille);
    });
    poserFriche(pousses.current, vivant.pousses, [t.pousse], (o, b) => {
      o.scale.setScalar(b.taille);
    });
  }, [vivant, t]);
  const maillage = (
    ref: RefObject<InstancedMesh | null>,
    geo: BufferGeometry,
    materiau: Material,
    nombre: number,
  ) =>
    nombre > 0 && (
      <instancedMesh ref={ref} args={[geo, materiau, nombre]} receiveShadow raycast={() => null} />
    );
  return (
    <group raycast={() => null}>
      {maillage(plaques, GEO_PLAQUE, materiauDesTuiles(), vivant.plaques.length)}
      {maillage(buissons, GEO_BUISSON, MAT_TEINTE, vivant.buissons.length)}
      {maillage(cailloux, GEO_CAILLOU, MAT_TEINTE, vivant.cailloux.length)}
      {maillage(pousses, GEO_POUSSE, MAT_TEINTE, vivant.pousses.length)}
    </group>
  );
}

/** Petite souche coupée : tronc dodu, dessus clair avec son cerne, deux racines. Immobile. */
function SoucheFriche({ palette, x, z, angle, taille }: Souche & { palette: Palette }) {
  const s = palette.terrain.souche;
  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]} scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.75, 0.75]} opacite={0.25} />
      <Bloc g="cylindre" c={s.ecorce} p={[0, 0.15, 0]} s={[0.42, 0.3, 0.42]} />
      <Bloc g="cylindre" c={s.coupe} p={[0, 0.305, 0]} s={[0.36, 0.02, 0.36]} />
      <Bloc g="tore" c={s.ecorce} p={[0, 0.318, 0]} s={[0.18, 0.15, 0.18]} />
      <Bloc g="capsule" c={s.ecorce} p={[0.24, 0.04, 0]} s={[0.07, 0.1, 0.07]} r={[0, 0, 1.2]} />
      <Bloc
        g="capsule"
        c={s.ecorce}
        p={[-0.1, 0.04, 0.22]}
        s={[0.07, 0.08, 0.07]}
        r={[-1.2, 0, 0]}
      />
    </group>
  );
}

/**
 * Papillons du terrain à vendre (rendu A) : corps et ailes instanciés (2 appels de dessin pour
 * tous). Ils bougent : leur corps porte une ombre en direct. Mouvement réduit : ils restent
 * posés en l'air, ailes à demi ouvertes.
 */
function Papillons({
  palette,
  vols,
  immobile,
}: {
  palette: Palette;
  vols: readonly Vol[];
  immobile: boolean;
}) {
  const corps = useRef<InstancedMesh>(null);
  const ailes = useRef<InstancedMesh>(null);
  const a = palette.ambiance;
  const outils = useMemo(() => ({ g: new Object3D(), aile: new Object3D(), m: new Matrix4() }), []);
  useLayoutEffect(() => {
    const ai = ailes.current;
    if (!ai) return;
    const c = new Color();
    vols.forEach((_, k) => {
      const teinte = a.papillons[(k + 1) % a.papillons.length] ?? a.corpsPapillon;
      ai.setColorAt(2 * k, c.set(teinte));
      ai.setColorAt(2 * k + 1, c.set(teinte));
    });
    if (ai.instanceColor) ai.instanceColor.needsUpdate = true;
  }, [vols, a]);
  useFrame(({ clock }) => {
    const co = corps.current;
    const ai = ailes.current;
    if (!co || !ai) return;
    const { g, aile, m } = outils;
    vols.forEach((vol, k) => {
      const t = (immobile ? 0 : clock.elapsedTime) * vol.v + vol.d;
      // Petite boucle en huit, un peu de montée et descente (comme ceux de la ferme).
      g.position.set(
        vol.cx + Math.sin(t) * vol.rx,
        vol.y + Math.sin(t * 3.1) * 0.15,
        vol.cz + Math.sin(t * 2) * vol.rz * 0.5,
      );
      g.rotation.set(0, Math.atan2(Math.cos(t) * vol.rx, Math.cos(t * 2) * vol.rz), 0);
      g.scale.setScalar(1);
      g.updateMatrix();
      aile.position.set(0, 0, 0);
      aile.rotation.set(Math.PI / 2, 0, 0);
      aile.scale.set(0.05, 0.1, 0.05);
      aile.updateMatrix();
      co.setMatrixAt(k, m.multiplyMatrices(g.matrix, aile.matrix));
      const battement = immobile ? 0.5 : Math.sin(clock.elapsedTime * 16 + vol.d) * 0.85 + 0.15;
      for (const [n, angle] of [
        [0, battement],
        [1, Math.PI - battement],
      ] as const) {
        aile.rotation.set(0, 0, angle);
        aile.scale.set(0.26, 1, 0.22);
        aile.updateMatrix();
        ai.setMatrixAt(2 * k + n, m.multiplyMatrices(g.matrix, aile.matrix));
      }
    });
    co.instanceMatrix.needsUpdate = true;
    ai.instanceMatrix.needsUpdate = true;
  });
  return (
    <group raycast={() => null}>
      <instancedMesh
        ref={corps}
        args={[GEO.capsule, mat(a.corpsPapillon), vols.length]}
        castShadow
        frustumCulled={false}
        raycast={() => null}
      />
      <instancedMesh
        ref={ailes}
        args={[GEO_AILE, MAT_TEINTE_AILE, vols.length * 2]}
        frustumCulled={false}
        raycast={() => null}
      />
    </group>
  );
}

/**
 * Petite brouette en bois (rendu A) : caisse dodue, roue ronde devant, deux poignées et deux
 * pieds, une pelle posée dedans. Formes en code, décor immobile (dans le `Fige` du terrain).
 * Axe x : de la poignée vers la roue.
 */
function Brouette({
  palette,
  x,
  z,
  angle,
}: {
  palette: Palette;
  x: number;
  z: number;
  angle: number;
}) {
  const b = palette.terrain.brouette;
  return (
    <group position={[x, 0, z]} rotation={[0, angle, 0]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.3, 0.8]} opacite={0.3} />
      {/* Caisse, et son fond plus foncé vu d'en haut */}
      <Bloc g="galet" c={b.caisse} p={[0, 0.4, 0]} s={[0.8, 0.3, 0.54]} r={[0, 0, -0.08]} />
      <Bloc g="galet" c={b.bord} p={[0.01, 0.55, 0]} s={[0.64, 0.04, 0.4]} r={[0, 0, -0.08]} />
      {/* Roue et moyeu */}
      <Bloc g="tore" c={b.roue} p={[0.44, 0.17, 0]} s={[0.3, 0.6, 0.3]} r={[Math.PI / 2, 0, 0]} />
      <Bloc
        g="cylindre"
        c={b.moyeu}
        p={[0.44, 0.17, 0]}
        s={[0.12, 0.1, 0.12]}
        r={[Math.PI / 2, 0, 0]}
      />
      {/* Poignées et pieds */}
      {[-0.2, 0.2].map((dz) => (
        <group key={dz}>
          <Bloc
            g="capsule"
            c={b.bord}
            p={[-0.5, 0.42, dz]}
            s={[0.055, 0.22, 0.055]}
            r={[0, 0, Math.PI / 2 - 0.25]}
          />
          <Bloc g="capsule" c={b.bord} p={[-0.26, 0.14, dz]} s={[0.055, 0.1, 0.055]} />
        </group>
      ))}
      {/* Pelle posée dedans, manche vers l'arrière */}
      <Bloc
        g="capsule"
        c={b.moyeu}
        p={[-0.05, 0.72, 0.06]}
        s={[0.04, 0.3, 0.04]}
        r={[0.1, 0, 1.05]}
      />
      <Bloc g="galet" c={b.pelle} p={[0.3, 0.6, 0.05]} s={[0.24, 0.035, 0.2]} r={[0.1, 0, 0.45]} />
      <Bloc
        g="capsule"
        c={b.moyeu}
        p={[-0.38, 0.92, 0.08]}
        s={[0.035, 0.07, 0.035]}
        r={[1.4, 0, 0]}
      />
    </group>
  );
}

/** De combien le socle d'un terrain passe sous l'île (pas de fente à la jonction). */
const RECOUVRE = 0.4;

/** Socle d'un terrain : les trois couches de celui de l'île (Sol, Decor.tsx), sous l'île côté île. */
function SocleTerrain({ palette, rect }: { palette: Palette; rect: Rect }) {
  const s = palette.sol;
  const plan = usePlan();
  const { ile } = plan;
  // Le côté qui touche l'île passe dessous.
  const xMin = rect.xMin - (rect.xMin >= ile.xMax - 1e-6 ? RECOUVRE : 0);
  const xMax = rect.xMax + (rect.xMax <= ile.xMin + 1e-6 ? RECOUVRE : 0);
  const zMin = rect.zMin - (rect.zMin >= ile.zMax - 1e-6 ? RECOUVRE : 0);
  const zMax = rect.zMax + (rect.zMax <= ile.zMin + 1e-6 ? RECOUVRE : 0);
  const l = xMax - xMin;
  const p = zMax - zMin;
  return (
    <group position={[(xMin + xMax) / 2, 0, (zMin + zMax) / 2]}>
      <mesh
        geometry={boite(l + 0.06, 0.3, p + 0.06, 0.15, 6)}
        material={mat(s.joint)}
        position={[0, -0.21, 0]}
        receiveShadow
        raycast={() => null}
      />
      <mesh
        geometry={boite(l + 0.02, 0.55, p + 0.02, 0.27, 6)}
        material={mat(s.terre)}
        position={[0, -0.6, 0]}
        raycast={() => null}
      />
      <mesh
        geometry={boite(l - 0.16, 0.3, p - 0.16, 0.15, 6)}
        material={mat(s.terreFoncee)}
        position={[0, -0.95, 0]}
        raycast={() => null}
      />
    </group>
  );
}

/** Rayon de la corde. */
const RAYON_CORDE = 0.022;

/**
 * Piquets (instanciés) et corde lâche (fusionnée) du terrain. Décor immobile : pas d'ombre en
 * direct, et dans le `Fige` du terrain.
 */
function PiquetsEtCordes({
  palette,
  cote,
  rect,
}: {
  palette: Palette;
  cote: CoteFerme;
  rect: Rect;
}) {
  const ref = useRef<InstancedMesh>(null);
  const t = palette.terrain;
  const tous = useMemo(() => piquetsTerrain(cote, rect), [cote, rect]);
  const cordes = useMemo((): BufferGeometry | null => {
    const morceaux: BufferGeometry[] = [];
    for (let k = 0; k < tous.length - 1; k++) {
      const points = cordeEntre(tous[k]!, tous[k + 1]!).map((p) => new Vector3(...p));
      morceaux.push(new TubeGeometry(new CatmullRomCurve3(points), 10, RAYON_CORDE, 6, false));
    }
    const g = morceaux.length > 0 ? mergeGeometries(morceaux) : null;
    for (const m of morceaux) m.dispose();
    return g;
  }, [tous]);
  useEffect(() => () => cordes?.dispose(), [cordes]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    tous.forEach(([x, z], n) => {
      // Chaque piquet penche à peine (planté à la main), toujours le même.
      o.position.set(x, PIQUET.hauteur / 2 - 0.02, z);
      o.rotation.set((hasardFixe(x, z) - 0.5) * 0.12, 0, (hasardFixe(z, x) - 0.5) * 0.12);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [tous]);
  return (
    <group>
      <instancedMesh
        key={tous.length}
        ref={ref}
        args={[GEO_PIQUET, mat(t.piquet), tous.length]}
        receiveShadow
        raycast={() => null}
      />
      {cordes && <mesh geometry={cordes} material={mat(t.corde)} raycast={() => null} />}
    </group>
  );
}

/** La caméra regarde depuis (+x, +z) : le panneau se tourne vers elle. */
const FACE_CAMERA = Math.PI / 4;

/** Taille de la pancarte (unités) et de sa texture (px). Grande : lisible sur téléphone. */
const PANCARTE = { largeur: 2, hauteur: 1.2, px: 512 } as const;

const textures = new Map<string, CanvasTexture>();

/**
 * Le dessin de la pancarte sur une texture (drei `<Html>` ne marche pas dans ce jeu), comme sur le
 * rendu A : « À VENDRE » en grosses lettres crème cernées de brun, puis une étiquette crème
 * arrondie avec la pièce d'or et le prix (ou le cadenas et « Niveau 5 »).
 * La clé du cache tient compte des couleurs utilisées : une autre palette a sa propre texture.
 */
function texturePancarte(palette: Palette, terrains: TerrainsEnScene): CanvasTexture {
  const m = palette.marche;
  const verrou = terrains.etat === 'niveau';
  const titre = PANCARTE_TERRAIN.titre;
  const texte = verrou
    ? TEXTES_MARCHE.libelles.cadenasNiveau.replace('{n}', String(terrains.niveau))
    : String(terrains.prix);
  const couleursUtilisees = [
    m.bulle,
    m.trait,
    m.lait,
    m.piece,
    m.pieceBord,
    m.cadenas,
    m.cadenasAnse,
  ];
  const cle = [verrou ? 'n' : 'p', titre, texte, ...couleursUtilisees].join('|');
  let tex = textures.get(cle);
  if (tex) return tex;
  const toile = document.createElement('canvas');
  const l = PANCARTE.px;
  const h = Math.round((PANCARTE.px * PANCARTE.hauteur) / PANCARTE.largeur);
  toile.width = l;
  toile.height = h;
  tex = new CanvasTexture(toile);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const police = (px: number) => `800 ${px}px Nunito, "Baloo 2", system-ui, sans-serif`;
  const ajuster = (ctx: CanvasRenderingContext2D, mot: string, depart: number, max: number) => {
    let taille = depart;
    ctx.font = police(taille);
    while (ctx.measureText(mot).width > max && taille > 20) {
      taille -= 2;
      ctx.font = police(taille);
    }
    return taille;
  };
  const dessiner = () => {
    const ctx = toile.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, l, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // « À VENDRE » : crème cerné de brun chaud (lisible sur le bois, même petit).
    const tt = ajuster(ctx, titre, 104, l * 0.9);
    const yt = h * 0.29;
    ctx.lineJoin = 'round';
    ctx.lineWidth = tt * 0.2;
    ctx.strokeStyle = m.trait;
    ctx.strokeText(titre, l / 2, yt);
    ctx.fillStyle = m.lait;
    ctx.fillText(titre, l / 2, yt);
    // Étiquette crème : icône ronde (pièce ou cadenas) puis le prix ou le niveau.
    const taille = ajuster(ctx, texte, verrou ? 86 : 100, l * 0.6);
    const icone = 92;
    const largeurTexte = ctx.measureText(texte).width;
    const lt = icone + 22 + largeurTexte + 56;
    const ht = Math.max(icone, taille) + 26;
    const ty = h * 0.72;
    const x0 = l / 2 - lt / 2;
    ctx.fillStyle = m.trait;
    ctx.beginPath();
    ctx.roundRect(x0 - 5, ty - ht / 2 - 5, lt + 10, ht + 10, ht / 2 + 5);
    ctx.fill();
    ctx.fillStyle = m.bulle;
    ctx.beginPath();
    ctx.roundRect(x0, ty - ht / 2, lt, ht, ht / 2);
    ctx.fill();
    const cx = x0 + 22 + icone / 2;
    const cy = ty;
    if (verrou) {
      ctx.lineWidth = 13;
      ctx.strokeStyle = m.cadenasAnse;
      ctx.beginPath();
      ctx.arc(cx, cy - 12, 21, Math.PI, 0);
      ctx.lineTo(cx + 21, cy);
      ctx.moveTo(cx - 21, cy);
      ctx.lineTo(cx - 21, cy - 12);
      ctx.stroke();
      ctx.fillStyle = m.cadenas;
      ctx.beginPath();
      ctx.roundRect(cx - 34, cy - 8, 68, 50, 16);
      ctx.fill();
      ctx.fillStyle = m.trait;
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = m.pieceBord;
      ctx.beginPath();
      ctx.arc(cx, cy, icone / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.piece;
      ctx.beginPath();
      ctx.arc(cx, cy, icone / 2 - 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = m.pieceBord;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, icone / 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = m.lait;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(cx - 13, cy - 16, 10, 6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.font = police(taille);
    ctx.fillStyle = m.trait;
    ctx.textAlign = 'left';
    ctx.fillText(texte, x0 + 22 + icone + 22, ty + taille * 0.06);
    tex!.needsUpdate = true;
  };
  dessiner();
  // La police arrondie arrive parfois après le premier dessin : on redessine une fois.
  void document.fonts?.ready.then(dessiner);
  textures.set(cle, tex);
  return tex;
}

/**
 * Panneau en bois planté dans le terrain : un piquet, une planche dodue au liseré plus foncé, et
 * la pancarte (pièce et prix, ou cadenas et niveau). Disponible : il se dandine doucement pour
 * inviter à toucher (immobile en mouvement réduit).
 */
function PanneauTerrain({
  palette,
  terrains,
  immobile,
}: {
  palette: Palette;
  terrains: TerrainsEnScene;
  immobile: boolean;
}) {
  const m = palette.marche;
  const planche = useRef<Group>(null);
  const vivant = terrains.etat === 'disponible' && !immobile;
  useFrame(({ clock }) => {
    if (!planche.current) return;
    const t = clock.elapsedTime;
    planche.current.rotation.z = vivant
      ? Math.sin(t * 3) * 0.06 * Math.max(0, Math.sin(t * 0.9))
      : 0;
  });
  const bois = m.panneau;
  const boisClair = melange(bois, m.lait, 0.45);
  const face = useMemo(
    () =>
      new MeshBasicMaterial({
        map: texturePancarte(palette, terrains),
        transparent: true,
        toneMapped: false,
      }),
    // Pas `terrains` lui-même : recréé à chaque rendu de l'écran (tic), il recompilerait la matière.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [palette, terrains.etat, terrains.prix, terrains.niveau],
  );
  useEffect(() => () => face.dispose(), [face]);
  const { largeur: L, hauteur: H } = PANCARTE;
  return (
    <group rotation={[0, FACE_CAMERA, 0]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.7, 0.5]} opacite={0.35} />
      <Bloc
        g="capsule"
        c={melange(bois, m.trait, 0.15)}
        p={[0, 0.55, -0.05]}
        s={[0.16, 0.7, 0.16]}
      />
      <group ref={planche} position={[0, 1.35, 0]}>
        <Bloc
          g="galet"
          c={melange(bois, m.trait, 0.3)}
          p={[0, 0, -0.02]}
          s={[L + 0.12, H + 0.12, 0.1]}
        />
        <Bloc g="galet" c={bois} f="pelage" v={boisClair} p={[0, 0, 0.01]} s={[L, H, 0.1]} />
        <mesh
          geometry={GEO.plan}
          material={face}
          position={[0, 0, 0.065]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[L * 0.94, 1, H * 0.94]}
        />
      </group>
    </group>
  );
}

/** Nom accessible d'un terrain (« Agrandir à gauche »), pour les tests et les lecteurs d'écran. */
export const nomTerrain = (cote: CoteFerme): string => TEXTES_MARCHE.extensions.cotes[cote];
