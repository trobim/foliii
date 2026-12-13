import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  MeshBasicMaterial,
  Object3D,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEXTES_MARCHE, type CoteFerme } from '@foliii/content';
import { GEO_TOUFFE, materiauHerbeHaute } from './Ambiance';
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
  tuilesTerrain,
} from './terrainsPlan';
import type { Rect } from './formeScene';

/*
 * Terrains à acheter (rendu A choisi par Fabio, 13 décembre 2026) : une bande d'herbe un peu plus
 * sauvage sur chaque côté libre, de petits piquets en bois reliés par une corde lâche, et un
 * panneau en bois planté dedans (pièce et prix ; cadenas et niveau s'il manque un niveau).
 * Briques du monde : mêmes tuiles que l'île (damier calé sur le monde, aucune couture), lumière
 * cuite, aucune ombre en direct (rien ne bouge). Appels de dessin : les tuiles de tous les
 * terrains (1), les piquets (1), toutes les cordes (1), les touffes (1), puis chaque panneau.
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

/** Couleurs des terrains (palette.terrain), avec ce qui vient des autres sections. */
function couleurs(palette: Palette) {
  return palette.terrain;
}

/**
 * Les terrains à acheter de la ferme affichée : un par côté de `terrains.cotes`. Sans terrain,
 * rien. `onToucher(cote)` : l'interface ouvre la carte d'achat de l'extension pour ce côté.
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
  const cotes = terrains?.cotes ?? [];
  const cle = cotes.join(',');
  const rects = useMemo(
    () => cotes.map((c) => ({ cote: c, rect: rectTerrain(c, ile) })),
    // `cotes` est lu par sa clé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cle, ile],
  );
  const sols = useMemo(() => rects.map((r) => r.rect), [rects]);
  if (!terrains || rects.length === 0) return null;
  const centre = {
    x: (plan.rect.xMin + plan.rect.xMax) / 2,
    z: (plan.rect.zMin + plan.rect.zMax) / 2,
  };
  return (
    <group name="terrains-a-vendre">
      <SolTerrains palette={palette} rects={sols} />
      <PiquetsEtCordes palette={palette} terrains={rects} />
      {rects.map(({ cote, rect }) => {
        const [px, pz] = panneauTerrain(cote, rect, centre);
        const toucher = () => (onToucher ? onToucher(cote) : onAutre?.());
        return (
          <group
            key={cote}
            name={`terrain-${cote}`}
            userData={{ cote, etat: terrains.etat }}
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
            <group position={[px, 0, pz]}>
              <PanneauTerrain palette={palette} terrains={terrains} immobile={mouvementReduit} />
              <mesh
                geometry={GEO.cube}
                material={MAT_INVISIBLE}
                scale={[1.6, 2, 1.6]}
                position={[0, 1, 0]}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}

/** Tuiles d'herbe sauvage de tous les terrains (1 appel de dessin), sur leur socle. */
function SolTerrains({ palette, rects }: { palette: Palette; rects: readonly Rect[] }) {
  const ref = useRef<InstancedMesh>(null);
  const touffes = useRef<InstancedMesh>(null);
  const tuiles = useMemo(() => rects.flatMap((r) => tuilesTerrain(r)), [rects]);
  // Touffes d'herbe haute semées au hasard fixe (pas sur les bords, où sont les piquets).
  const herbes = useMemo(
    () =>
      tuiles.flatMap(([x, z]) => {
        const h = hasardFixe(x * 3.1, z * 1.7);
        if (h > 0.62) return [];
        const dx = (hasardFixe(z, x) - 0.5) * 0.6;
        const dz = (hasardFixe(x + 7, z - 3) - 0.5) * 0.6;
        return [{ x: x + dx, z: z + dz, t: 1.1 + h * 1.1, a: h * 9, k: Math.floor(h * 97) }];
      }),
    [tuiles],
  );
  const t = couleurs(palette);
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
    const h = touffes.current;
    if (!h) return;
    herbes.forEach((d, n) => {
      o.position.set(d.x, 0, d.z);
      o.rotation.set(0, d.a, 0);
      o.scale.set(d.t, d.t * 1.15, d.t);
      o.updateMatrix();
      h.setMatrixAt(n, o.matrix);
      h.setColorAt(n, c.set(t.herbe[d.k % t.herbe.length] ?? t.herbe[0]!));
    });
    h.instanceMatrix.needsUpdate = true;
    if (h.instanceColor) h.instanceColor.needsUpdate = true;
  }, [tuiles, herbes, palette, t.herbe]);
  return (
    <group>
      <instancedMesh
        key={`t${tuiles.length}`}
        ref={ref}
        args={[GEO_TUILE, materiauDesTuiles(), tuiles.length]}
        receiveShadow
        raycast={() => null}
      />
      {herbes.length > 0 && (
        <instancedMesh
          key={`h${herbes.length}`}
          ref={touffes}
          args={[GEO_TOUFFE, materiauHerbeHaute(palette), herbes.length]}
          receiveShadow
          raycast={() => null}
        />
      )}
      {rects.map((r, k) => (
        <SocleTerrain key={k} palette={palette} rect={r} />
      ))}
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
 * Piquets (1 appel de dessin) et cordes lâches (toutes fusionnées : 1 appel de dessin) de tous
 * les terrains. Décor immobile : pas d'ombre en direct.
 */
function PiquetsEtCordes({
  palette,
  terrains,
}: {
  palette: Palette;
  terrains: ReadonlyArray<{ cote: CoteFerme; rect: Rect }>;
}) {
  const ref = useRef<InstancedMesh>(null);
  const t = couleurs(palette);
  const piquets = useMemo(
    () => terrains.map(({ cote, rect }) => piquetsTerrain(cote, rect)),
    [terrains],
  );
  const tous = useMemo(() => piquets.flat(), [piquets]);
  const cordes = useMemo((): BufferGeometry | null => {
    const morceaux: BufferGeometry[] = [];
    for (const liste of piquets) {
      for (let k = 0; k < liste.length - 1; k++) {
        const points = cordeEntre(liste[k]!, liste[k + 1]!).map((p) => new Vector3(...p));
        morceaux.push(new TubeGeometry(new CatmullRomCurve3(points), 10, RAYON_CORDE, 6, false));
      }
    }
    const g = morceaux.length > 0 ? mergeGeometries(morceaux) : null;
    for (const m of morceaux) m.dispose();
    return g;
  }, [piquets]);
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

/** Taille de la pancarte (unités) et de sa texture (px). */
const PANCARTE = { largeur: 1.3, hauteur: 0.9, px: 320 } as const;

const textures = new Map<string, CanvasTexture>();

/**
 * Le dessin de la pancarte sur une texture (drei `<Html>` ne marche pas dans ce jeu) : une grosse
 * pièce d'or au-dessus du prix, ou un cadenas au-dessus de « Niveau 5 », en brun chaud sur une
 * étiquette crème (bien lisible sur le bois, même de loin sur téléphone).
 */
function texturePancarte(palette: Palette, terrains: TerrainsEnScene): CanvasTexture {
  const verrou = terrains.etat === 'niveau';
  const texte = verrou
    ? TEXTES_MARCHE.libelles.cadenasNiveau.replace('{n}', String(terrains.niveau))
    : String(terrains.prix);
  const cle = `${verrou ? 'n' : 'p'}|${texte}`;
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
  const dessiner = () => {
    const ctx = toile.getContext('2d');
    if (!ctx) return;
    const m = palette.marche;
    ctx.clearRect(0, 0, l, h);
    // Icône ronde en haut : pièce d'or, ou cadenas tout rond.
    const cx = l / 2;
    const cy = h * (verrou ? 0.27 : 0.3);
    if (verrou) {
      ctx.lineWidth = 16;
      ctx.strokeStyle = m.cadenasAnse;
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 26, Math.PI, 0);
      ctx.lineTo(cx + 26, cy + 4);
      ctx.moveTo(cx - 26, cy + 4);
      ctx.lineTo(cx - 26, cy - 8);
      ctx.stroke();
      ctx.fillStyle = m.cadenas;
      ctx.beginPath();
      ctx.roundRect(cx - 42, cy - 4, 84, 62, 20);
      ctx.fill();
      ctx.fillStyle = m.trait;
      ctx.beginPath();
      ctx.arc(cx, cy + 22, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = m.pieceBord;
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.piece;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = m.pieceBord;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = m.lait;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(cx - 13, cy - 15, 10, 6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Étiquette crème arrondie, texte brun chaud gras.
    const police = (px: number) => `800 ${px}px Nunito, "Baloo 2", system-ui, sans-serif`;
    let taille = verrou ? 48 : 74;
    ctx.font = police(taille);
    while (ctx.measureText(texte).width > l * 0.8 && taille > 20) {
      taille -= 2;
      ctx.font = police(taille);
    }
    const lt = ctx.measureText(texte).width + 44;
    const ht = taille + 22;
    const ty = h * 0.72;
    ctx.fillStyle = m.bulle;
    ctx.beginPath();
    ctx.roundRect(cx - lt / 2, ty - ht / 2, lt, ht, ht / 2);
    ctx.fill();
    ctx.fillStyle = m.trait;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, cx, ty + taille * 0.06);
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
        p={[0, 0.5, -0.05]}
        s={[0.15, 0.55, 0.15]}
      />
      <group ref={planche} position={[0, 1.15, 0]}>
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
