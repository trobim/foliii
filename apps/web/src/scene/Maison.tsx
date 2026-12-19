import { useLayoutEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { modeleModule, type EtageMaison, type SorteModule } from '@foliii/content';
import type { NoeudMaison } from '@foliii/game-core';
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Matrix4,
  MeshStandardMaterial,
  Euler,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  ConeGeometry,
  type BufferGeometry,
  type InstancedMesh,
  type Group,
} from 'three';
import { EPAISSEUR_TOIT } from './cabaneScene';
import { SEUIL_GLISSE } from './CochonPromeneur';
import {
  ARCHE,
  AXE_TUNNEL,
  BOUCHE,
  EP_MUR,
  EP_SOL,
  HAUTEUR_ETAGE,
  HAUT_MUR,
  HAUT_MURET,
  LONG_MUR,
  RAMPE,
  RAYON_TUNNEL,
  TRAPPE,
  SOMBRE_DESSOUS,
  centreElement,
  etatEtage,
  origineMaison,
  piecesMaison,
  type EtageVu,
  type FormePiece,
  type PieceMaison,
  type PorteMaison,
} from './maisonScene';
import { OmbreDouce, boite, matLumineux, textureFibres } from './partage';
import type { Palette } from './palettes';

/** Le module à poser (mode construction) : sa sorte, son coin, son étage, accepté ou pas. */
export interface FantomeModule {
  sorte: SorteModule;
  i: number;
  j: number;
  etage: EtageMaison;
  ok: boolean;
}

/** Une place où le module irait (point lumineux). */
export interface PlaceFantome {
  i: number;
  j: number;
  etage: EtageMaison;
}

/* ===================================================================== *
 * Géométries et matériaux partagés (une seule fois pour toute la scène)
 * ===================================================================== */

/**
 * Mur avec une arche (ouverture arrondie qui part du sol), origine en bas au milieu. `haut` : la
 * hauteur du mur (mur plein par défaut).
 */
function murArche(
  longueur: number,
  largeur: number,
  hauteur: number,
  haut: number = HAUT_MUR,
): BufferGeometry {
  const r = largeur / 2;
  const f = new Shape();
  f.moveTo(-longueur / 2, 0);
  f.lineTo(-r, 0);
  f.lineTo(-r, hauteur - r);
  f.absarc(0, hauteur - r, r, Math.PI, 0, true);
  f.lineTo(r, 0);
  f.lineTo(longueur / 2, 0);
  f.lineTo(longueur / 2, haut);
  f.lineTo(-longueur / 2, haut);
  f.closePath();
  const b = 0.025;
  const g = new ExtrudeGeometry(f, {
    depth: EP_MUR - 2 * b,
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 3,
    curveSegments: 16,
  });
  g.translate(0, 0, -(EP_MUR - 2 * b) / 2);
  return g;
}

/** Porte ronde (dessus arrondi), gond à x = 0, elle va vers +x ; origine en bas. */
function porteRonde(): BufferGeometry {
  const w = ARCHE[1].largeur - 0.04;
  const h = ARCHE[1].hauteur - 0.02;
  const r = w / 2;
  const f = new Shape();
  f.moveTo(0, 0);
  f.lineTo(w, 0);
  f.lineTo(w, h - r);
  f.absarc(r, h - r, r, 0, Math.PI, false);
  f.closePath();
  const g = new ExtrudeGeometry(f, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
    curveSegments: 14,
  });
  g.translate(0, 0, -0.015);
  return g;
}

/** Plancher percé d'une trappe (repère du côté droit), origine en bas au milieu. */
function solTrappe(): BufferGeometry {
  const d = 1 - 0.02;
  const f = new Shape();
  // Dans le plan (x, y) ; y deviendra z après la rotation.
  f.moveTo(-d, -d);
  f.lineTo(d, -d);
  f.lineTo(d, TRAPPE.z);
  f.lineTo(TRAPPE.x, TRAPPE.z);
  f.lineTo(TRAPPE.x, d);
  f.lineTo(-d, d);
  f.closePath();
  const b = 0.03;
  const g = new ExtrudeGeometry(f, {
    depth: EP_SOL - 2 * b,
    bevelEnabled: true,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 2,
  });
  // (x, y, z) → (x, −z, y) : la forme se couche, y vers +z ; puis le dessous à y = 0.
  g.rotateX(Math.PI / 2);
  g.translate(0, EP_SOL - b, 0);
  return g;
}

/** Boîte arrondie posée par son milieu du bas. */
const debout = (l: number, h: number, p: number, r: number, segments = 2) =>
  boite(l, h, p, r, segments)
    .clone()
    .translate(0, h / 2, 0);

let geos: Record<FormePiece, BufferGeometry> | null = null;

/** Les géométries de la maison (créées au premier dessin, puis partagées). */
export function geometriesMaison(): Record<FormePiece, BufferGeometry> {
  if (geos) return geos;
  const montee = HAUTEUR_ETAGE - EP_SOL;
  const longRampe = Math.hypot(RAMPE.haut - RAMPE.bas, montee) + 0.08;
  const cote = 2 - 0.04;
  geos = {
    sol: boite(cote, EP_SOL, cote, 0.05, 2),
    solTrappe: solTrappe(),
    mur1: debout(LONG_MUR[1], HAUT_MUR, EP_MUR, 0.04),
    mur2: debout(LONG_MUR[2], HAUT_MUR, EP_MUR, 0.04),
    panneau1: debout(LONG_MUR[1] - 0.1, HAUT_MUR - 0.1, 0.02, 0.008, 1),
    panneau2: debout(LONG_MUR[2] - 0.1, HAUT_MUR - 0.1, 0.02, 0.008, 1),
    muret1: debout(LONG_MUR[1], HAUT_MURET, EP_MUR, 0.05),
    muret2: debout(LONG_MUR[2], HAUT_MURET, EP_MUR, 0.05),
    arche1: murArche(LONG_MUR[1], ARCHE[1].largeur, ARCHE[1].hauteur),
    arche2: murArche(LONG_MUR[2], ARCHE[2].largeur, ARCHE[2].hauteur),
    bouche: murArche(LONG_MUR[1], 2 * BOUCHE.rayon, BOUCHE.hauteur),
    boucheBasse: murArche(LONG_MUR[1], 2 * BOUCHE.rayon, BOUCHE.hauteur, BOUCHE.hautBas),
    poteau: new CylinderGeometry(0.105, 0.105, HAUTEUR_ETAGE, 16).translate(
      0,
      HAUTEUR_ETAGE / 2,
      0,
    ),
    cheville: new SphereGeometry(0.11, 10, 7),
    toitBord: boite(2, 0.1, 2, 0.045, 2),
    toit: boite(1.92, 0.2, 1.92, 0.09, 3),
    porte: porteRonde(),
    hublot: new TorusGeometry(0.19, 0.045, 10, 24),
    vitre: new CylinderGeometry(0.18, 0.18, 0.03, 24).rotateX(Math.PI / 2),
    lit: boite(0.6, 0.1, 0.76, 0.04, 1),
    paille: boite(0.52, 0.08, 0.66, 0.035, 2),
    coussin: boite(0.4, 0.1, 0.18, 0.045, 2),
    ratelier: debout(0.8, 0.46, 0.16, 0.05, 1),
    foin: boite(0.72, 0.24, 0.2, 0.1, 2),
    biberon: new CylinderGeometry(0.09, 0.09, 0.4, 16),
    bouchon: new CylinderGeometry(0.04, 0.05, 0.12, 10),
    gamelle: new CylinderGeometry(0.23, 0.17, 0.12, 20).translate(0, 0.06, 0),
    carotte: new ConeGeometry(0.05, 0.22, 10),
    balle: new SphereGeometry(0.16, 12, 8),
    buche: new CylinderGeometry(0.12, 0.12, 0.62, 14),
    rampe: boite(RAMPE.largeur, 0.06, longRampe, 0.03, 1),
    marche: boite(RAMPE.largeur * 0.92, 0.04, 0.06, 0.018, 1),
    tube: new CylinderGeometry(RAYON_TUNNEL, RAYON_TUNNEL, 0.5, 22, 1, true).rotateX(Math.PI / 2),
    joint: new SphereGeometry(RAYON_TUNNEL, 18, 10),
    couture: new TorusGeometry(RAYON_TUNNEL + 0.005, 0.035, 6, 20),
    creux: new CircleGeometry(RAYON_TUNNEL - 0.02, 22),
  };
  return geos;
}

let matFeutre: MeshStandardMaterial | null = null;
let matFeutreDouble: MeshStandardMaterial | null = null;
let matVitre: MeshStandardMaterial | null = null;

/**
 * Matériaux de la maison : une feutrine blanche mate (la couleur vient de chaque instance),
 * la même en double face (tube du tunnel), et une vitre brillante.
 */
function materiau(forme: FormePiece): MeshStandardMaterial {
  if (forme === 'vitre') {
    matVitre ??= new MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, metalness: 0 });
    return matVitre;
  }
  if (forme === 'tube' || forme === 'creux') {
    matFeutreDouble ??= new MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.95,
      metalness: 0,
      side: DoubleSide,
      bumpMap: textureFibres(),
      bumpScale: 0.5,
    });
    return matFeutreDouble;
  }
  matFeutre ??= new MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.93,
    metalness: 0,
    bumpMap: textureFibres(),
    bumpScale: 0.5,
  });
  return matFeutre;
}

const fantomes = new Map<string, MeshStandardMaterial>();
/** Feutrine translucide qui luit un peu (fantôme de pose), une par couleur. */
function matFantome(couleur: string): MeshStandardMaterial {
  let m = fantomes.get(couleur);
  if (!m) {
    m = new MeshStandardMaterial({
      color: couleur,
      emissive: couleur,
      emissiveIntensity: 0.4,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    fantomes.set(couleur, m);
  }
  return m;
}

/* ===================================================================== *
 * Dessin
 * ===================================================================== */

/** Pièces regroupées par forme : un seul appel de dessin par forme (instanciation). */
function parForme(pieces: readonly PieceMaison[]): Map<FormePiece, PieceMaison[]> {
  const groupes = new Map<FormePiece, PieceMaison[]>();
  for (const p of pieces) {
    const g = groupes.get(p.forme);
    if (g) g.push(p);
    else groupes.set(p.forme, [p]);
  }
  return groupes;
}

/** État animé d'un étage : visible (0 → 1), toit posé (0 → 1), assombri (0 → 1). */
interface EtatAnime {
  vis: number;
  toit: number;
  sombre: number;
}

const ETAGES = [1, 2, 3] as const;
/** Vitesse de la transition entre deux vues d'étage (par seconde). */
const VITESSE_VUE = 7;
/** Les étages cachés montent un peu en disparaissant. */
const ENVOL = 0.9;

const M = new Matrix4();
const Q = new Quaternion();
const E = new Euler();
const P = new Vector3();
const S = new Vector3();
const C = new Color();
const OMBRE = new Color();

/**
 * La maison en modules (cabane de base + modules + tunnels), en code, dans le repère de la maison
 * (origine au centre de la cabane, au sol, non tournée) : à poser au centre de la cabane.
 * Une seule `InstancedMesh` par forme (≈ 30 appels de dessin, quelle que soit la taille de la
 * maison), matériaux partagés, pas d'ombre en direct (ombres douces au sol sous l'étage 1).
 *
 * - `etageVu` : `null` = tout, toits posés ; n = étages au-dessus de n cachés (ils s'envolent
 *   en rapetissant), toit de l'étage n enlevé, étages en dessous un peu assombris. Transition
 *   douce (immédiate en mouvement réduit).
 * - `fantome` : le module à poser, translucide, vert si `ok`, rouge doux sinon ; `places` : les
 *   places possibles, marquées d'un point lumineux.
 * - `onToucher(id)` : un toucher (pas un glissé de caméra) sur un élément : 'cabane' ou l'id du
 *   module (« m3 »).
 */
export function Maison({
  palette,
  noeuds,
  porte = null,
  etageVu = null,
  fantome = null,
  places,
  immobile = false,
  onToucher,
}: {
  palette: Palette;
  noeuds: readonly NoeudMaison[];
  porte?: PorteMaison | null | undefined;
  etageVu?: EtageVu | undefined;
  fantome?: FantomeModule | null | undefined;
  places?: readonly PlaceFantome[] | undefined;
  immobile?: boolean | undefined;
  onToucher?: ((id: string) => void) | undefined;
}): JSX.Element {
  const pieces = useMemo(() => piecesMaison(noeuds, porte), [noeuds, porte]);
  const groupes = useMemo(() => [...parForme(pieces)], [pieces]);
  const meshes = useRef(new Map<FormePiece, InstancedMesh>());
  const etats = useRef<EtatAnime[]>(ETAGES.map(() => ({ vis: 1, toit: 1, sombre: 0 })));
  const sale = useRef(true);
  const fantomeRef = useRef<Group>(null);
  const placesRef = useRef<Group>(null);
  const couleurs = palette.maison;
  const origine = useMemo(() => origineMaison(noeuds), [noeuds]);

  const cibles = useMemo(
    () =>
      ETAGES.map((e) => {
        const corps = etatEtage({ etage: e, toit: false }, etageVu);
        const toit = etatEtage({ etage: e, toit: true }, etageVu);
        return {
          vis: corps.visible ? 1 : 0,
          toit: toit.visible ? 1 : 0,
          sombre: corps.sombre ? 1 : 0,
        };
      }),
    [etageVu],
  );

  /** Écrit les matrices et les couleurs de toutes les instances (état animé courant). */
  const ecrire = () => {
    OMBRE.set(palette.lumiere.ombre);
    for (const [forme, liste] of groupes) {
      const mesh = meshes.current.get(forme);
      if (!mesh) continue;
      liste.forEach((p, k) => {
        const et = etats.current[p.etage - 1]!;
        const v = et.vis * (p.toit ? et.toit : 1);
        P.set(p.p[0], p.p[1] + (1 - et.vis) * ENVOL + (p.toit ? (1 - et.toit) * 0.5 : 0), p.p[2]);
        Q.setFromEuler(E.set(p.r[0], p.r[1], p.r[2], 'YXZ'));
        S.set(p.s[0] * v, p.s[1] * v, p.s[2] * v);
        mesh.setMatrixAt(k, M.compose(P, Q, S));
        C.set(couleurs[p.couleur]).lerp(OMBRE, et.sombre * SOMBRE_DESSOUS);
        mesh.setColorAt(k, C);
      });
      mesh.count = liste.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // Les appuis suivent les pièces visibles (sphère englobante recalculée au besoin).
      mesh.boundingSphere = null;
    }
  };

  useLayoutEffect(() => {
    sale.current = true;
  }, [groupes, couleurs]);

  useFrame(({ clock }, dt) => {
    let bouge = false;
    const k = immobile ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * VITESSE_VUE);
    etats.current.forEach((et, n) => {
      const c = cibles[n]!;
      for (const cle of ['vis', 'toit', 'sombre'] as const) {
        const ecart = c[cle] - et[cle];
        if (Math.abs(ecart) < 1e-3) {
          if (et[cle] !== c[cle]) {
            et[cle] = c[cle];
            bouge = true;
          }
          continue;
        }
        et[cle] += ecart * k;
        bouge = true;
      }
    });
    if (bouge || sale.current) {
      sale.current = false;
      ecrire();
    }
    // Fantôme et places : une petite respiration lumineuse.
    const t = clock.elapsedTime;
    if (fantomeRef.current && !immobile)
      fantomeRef.current.scale.setScalar(1 + Math.sin(t * 4) * 0.015);
    if (placesRef.current && !immobile)
      placesRef.current.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
  });

  const toucher = (ev: ThreeEvent<MouseEvent>) => {
    if (!onToucher) return;
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    const forme = ev.object.userData.forme as FormePiece | undefined;
    const liste = forme ? groupes.find(([f]) => f === forme)?.[1] : undefined;
    const piece = ev.instanceId === undefined ? undefined : liste?.[ev.instanceId];
    onToucher(piece?.id ?? 'cabane');
  };

  const geometries = geometriesMaison();
  const sol = noeuds.filter((n) => n.etage === 1);

  return (
    <group name="maison">
      {/* Ombres douces au sol sous l'étage 1 (lumière cuite : rien en direct). */}
      {sol.map((n) => {
        const c = centreElement(n, origine);
        const tunnel = n.sorte === 'tunnel';
        return (
          <OmbreDouce
            key={n.id}
            c={palette.lumiere.ombre}
            p={[c.x + 0.08, 0, c.z + 0.1]}
            s={[c.dx * (tunnel ? 2 : 2.5), c.dz * (tunnel ? 2 : 2.5)]}
            opacite={tunnel ? 0.3 : 0.42}
          />
        );
      })}
      <group onClick={toucher}>
        {groupes.map(([forme, liste]) => (
          <instancedMesh
            // Nouvelle taille de liste : une nouvelle instance (le tampon a une taille fixe).
            key={`${forme}|${liste.length}`}
            ref={(m) => {
              if (m) {
                meshes.current.set(forme, m);
                sale.current = true;
              } else meshes.current.delete(forme);
            }}
            args={[geometries[forme], materiau(forme), liste.length]}
            userData={{ forme }}
            name={`maison-${forme}`}
            frustumCulled={false}
            receiveShadow={forme === 'sol' || forme === 'solTrappe'}
          />
        ))}
      </group>
      {fantome && (
        <Fantome palette={palette} fantome={fantome} origine={origine} groupe={fantomeRef} />
      )}
      {places && places.length > 0 && (
        <group ref={placesRef} name="maison-places">
          {places.map((pl) => {
            const l = fantome ? modeleModule(fantome.sorte).taille.largeur : 2;
            const pr = fantome ? modeleModule(fantome.sorte).taille.profondeur : 2;
            const y =
              pl.etage === 1 ? 0.06 : (pl.etage - 1) * HAUTEUR_ETAGE + EPAISSEUR_TOIT + 0.04;
            return (
              <mesh
                key={`${pl.i},${pl.j},${pl.etage}`}
                geometry={geometries.cheville}
                material={matLumineux(couleurs.place)}
                position={[pl.i + l / 2 - origine.i, y, pl.j + pr / 2 - origine.j]}
                scale={[1.3, 0.35, 1.3]}
                raycast={() => null}
              />
            );
          })}
        </group>
      )}
    </group>
  );
}

/** Le module à poser : une boîte de feutrine translucide (vert : possible, rouge doux : non). */
function Fantome({
  palette,
  fantome,
  origine,
  groupe,
}: {
  palette: Palette;
  fantome: FantomeModule;
  origine: { i: number; j: number };
  groupe: RefObject<Group | null>;
}): JSX.Element {
  const { largeur, profondeur } = modeleModule(fantome.sorte).taille;
  const tunnel = fantome.sorte === 'tunnel';
  const x = fantome.i + largeur / 2 - origine.i;
  const z = fantome.j + profondeur / 2 - origine.j;
  const y0 = (fantome.etage - 1) * HAUTEUR_ETAGE;
  const haut = tunnel ? AXE_TUNNEL * 2 : HAUTEUR_ETAGE + EPAISSEUR_TOIT;
  const mat = matFantome(fantome.ok ? palette.maison.fantomeOk : palette.maison.fantomeNon);
  return (
    <group ref={groupe} position={[x, y0, z]} name="maison-fantome">
      <mesh
        geometry={boite(largeur - 0.08, haut, profondeur - 0.08, tunnel ? 0.3 : 0.14)}
        material={mat}
        position={[0, haut / 2, 0]}
        renderOrder={2}
        raycast={() => null}
      />
    </group>
  );
}
