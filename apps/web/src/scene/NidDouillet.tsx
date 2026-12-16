import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending,
  CanvasTexture,
  CapsuleGeometry,
  LatheGeometry,
  MeshBasicMaterial,
  Vector2,
  type BufferGeometry,
  type Group,
  type Mesh,
  type SpriteMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEXTES, type NidId } from '@foliii/content';
import { BarreSante } from './BarreSante';
import { HAUT_COCHON, SEUIL_GLISSE } from './CochonPromeneur';
import { GEO, MAT_INVISIBLE, OmbreDouce, matLumineux, matPelage, textureEmoji } from './partage';
import type { Palette } from './palettes';
import { RAYON_NID } from './plan';
import { ObjetPose } from './Placement3D';
import { poseObjet, type DeplacementEnScene, type PlacementEnScene } from './placementScene';
import { formeNid, versCible, type NidEnScene } from './nidScene';

export type { NidEnScene };

/** Hauteur du bord du panier (unités). */
const HAUT_PANIER = 0.36;
/** Largeur (px) de la barre du nid : comme celle de la cabane. */
const LARGEUR_BARRE_NID = 64;
/** Zone d'appui : un peu plus large que le panier, et haute pour couvrir la barre. */
export const ZONE_NID = { rayon: RAYON_NID + 0.2, hauteur: HAUT_COCHON + 0.5 } as const;
/** Vitesse (par seconde) du passage d'une apparence à l'autre : environ une demi-seconde. */
const VITESSE_FORME = 4;
/** 💤 discret : petit, un peu transparent, à droite de la barre (vers l'écran). */
const SIESTE = { taille: 0.5, opacite: 0.9, x: 0.78, y: HAUT_COCHON * 1.12, z: -0.78 } as const;
/** Hauteur du dôme de paille gonflée : bien rond au-dessus du bord, plus bas quand le duo y dort. */
const DOME = { prepare: 0.62, sieste: 0.36 } as const;
/** Reflets dorés qui scintillent doucement sur la paille (angle, distance au centre, hauteur). */
const REFLETS: ReadonlyArray<readonly [number, number, number]> = [
  [0.4, 0.5, 0.5],
  [1.7, 0.2, 0.58],
  [2.9, 0.55, 0.48],
  [4.1, 0.3, 0.56],
  [5.3, 0.62, 0.45],
  [3.5, 0.05, 0.6],
];

let geoPanier: BufferGeometry | null = null;

/**
 * Panier rond en feutre (rayon 1, posé au sol) : fond plat, paroi bombée, bord roulé tout rond.
 * Profil tourné (lathe) avec assez de segments : aucune arête vive.
 */
function panier(): BufferGeometry {
  if (geoPanier) return geoPanier;
  const profil: Array<[number, number]> = [
    [0, 0.14],
    [0.6, 0.14],
    [0.74, 0.17],
    [0.8, 0.24],
    [0.82, 0.32],
    // Bord roulé
    [0.85, 0.37],
    [0.91, 0.39],
    [0.97, 0.37],
    [1.0, 0.32],
    // Paroi extérieure bombée
    [1.0, 0.22],
    [0.98, 0.12],
    [0.94, 0.04],
    [0.88, 0.005],
    [0, 0],
  ];
  // Le tour se fait de l'extérieur vers l'intérieur pour des faces tournées vers le dehors.
  const points = profil.reverse().map(([r, y]) => new Vector2(r, (y / 0.39) * HAUT_PANIER));
  geoPanier = new LatheGeometry(points, 48);
  geoPanier.computeVertexNormals();
  return geoPanier;
}

/**
 * Boudins de paille posés en couronne (une seule géométrie : un seul appel de dessin). Toujours
 * les mêmes (pas de hasard). `n`, `rayon`, `decalage` : pour la couronne de foin et les brins dorés.
 */
function couronne(
  n: number,
  rayon: number,
  epaisseur: number,
  decalage: number,
  hauteur = 0.3,
): BufferGeometry {
  const boudins: BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + decalage;
    const g = new CapsuleGeometry(epaisseur, 0.22 + (k % 3) * 0.06, 6, 12);
    // Couché le long du bord, un peu penché.
    g.rotateZ(Math.PI / 2);
    g.rotateY(-a + Math.PI / 2 + ((k % 2) - 0.5) * 0.5);
    g.translate(Math.cos(a) * rayon, hauteur + (k % 2) * 0.03, Math.sin(a) * rayon);
    boudins.push(g);
  }
  return mergeGeometries(boudins) ?? new CapsuleGeometry(epaisseur, 0.2, 6, 12);
}

let geoFoin: BufferGeometry | null = null;
let geoBrinsDores: BufferGeometry | null = null;
const foin = () => (geoFoin ??= couronne(11, 0.66, 0.075, 0.3));
/** Brins dorés posés sur le dôme de paille et entre les boudins de foin (nid doré). */
const brinsDores = () =>
  (geoBrinsDores ??=
    mergeGeometries([couronne(7, 0.58, 0.06, 0.75), couronne(5, 0.3, 0.06, 0.2, 0.47)]) ??
    couronne(7, 0.58, 0.06, 0.75));

let matLueur: MeshBasicMaterial | null = null;

/** Petite lueur douce au sol autour du nid doré : disque flou additif (un seul nid, un seul matériau). */
function lueur(couleur: string): MeshBasicMaterial {
  if (matLueur) return matLueur;
  const n = 64;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }
  matLueur = new MeshBasicMaterial({
    color: couleur,
    alphaMap: new CanvasTexture(toile),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    opacity: 0,
  });
  return matLueur;
}

/**
 * Nid douillet : un panier rond en feutre de 2 × 2 cases, posé à sa pose courante
 * (`placement`, comme les autres objets déplaçables : il se soulève et suit la case visée pendant
 * un déplacement). Le groupe `nid` (userData `apparence`) porte la position ; le groupe `objet-nid`
 * le modèle et la zone d'appui. Ses en 4 apparences (voir `NidEnScene`) :
 * paille tassée (plat), paille gonflée bien ronde (préparé), reflets dorés et petite lueur
 * (doré), sieste du duo avec 💤 discret et barre de progression (occupé). Le passage d'une
 * apparence à l'autre est doux (immédiat en mouvement réduit).
 *
 * Touchable à tout moment (zone généreuse, barre comprise) : `onToucher` (l'interface ouvre le
 * menu du nid). Sans `onToucher`, un appui compte comme le décor (`onAutre`).
 */
export function NidDouillet({
  objet = 'nid',
  palette,
  nid,
  onToucher,
  onAutre,
  placement,
  deplacement,
  mouvementReduit = false,
}: {
  /** Quel nid : celui de départ (`nid`) ou celui d'une extension (`nid2` à `nid4`). */
  objet?: NidId | undefined;
  palette: Palette;
  nid: NidEnScene | null | undefined;
  /** Où sont les objets déplaçables (le nid en fait partie). */
  placement: PlacementEnScene;
  /** Déplacement en cours (le nid levé suit la case visée). */
  deplacement?: DeplacementEnScene | null | undefined;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  mouvementReduit?: boolean | undefined;
}): JSX.Element {
  const c = palette.nid;
  const curseur = useRef(false);
  const cible = formeNid(nid);
  const forme = useRef(cible);
  const dome = useRef<number>(DOME.prepare);
  const coussin = useRef<Mesh>(null);
  const bosse = useRef<Mesh>(null);
  const couronneFoin = useRef<Mesh>(null);
  const dore = useRef<Group>(null);
  const reflets = useRef<Group>(null);
  const halo = useRef<Mesh<BufferGeometry, MeshBasicMaterial>>(null);
  const sieste = useRef<Group>(null);
  const siesteMat = useRef<SpriteMaterial>(null);
  const matHalo = useMemo(() => lueur(c.lueur), [c.lueur]);
  const occupe = nid?.apparence === 'occupe';

  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const f = forme.current;
    const g = versCible(f.gonfle, cible.gonfle, dt, VITESSE_FORME, mouvementReduit);
    const o = versCible(f.or, cible.or, dt, VITESSE_FORME, mouvementReduit);
    forme.current = { gonfle: g, or: o };
    const r = RAYON_NID;
    // Paille tassée (g = 0) → gonflée et bien ronde (g = 1).
    if (coussin.current) {
      coussin.current.scale.set(r * (1.5 + 0.08 * g), 0.16 + 0.1 * g, r * (1.5 + 0.08 * g));
      coussin.current.position.y = 0.15 + 0.04 * g;
    }
    const d = versCible(
      dome.current,
      occupe ? DOME.sieste : DOME.prepare,
      dt,
      VITESSE_FORME,
      mouvementReduit,
    );
    dome.current = d;
    if (bosse.current) {
      bosse.current.visible = g > 0.01;
      bosse.current.scale.set(r * 1.3 * g, d * g, r * 1.3 * g);
    }
    if (couronneFoin.current) {
      const k = 0.94 + 0.1 * g;
      couronneFoin.current.scale.set(r * k, 0.72 + 0.4 * g, r * k);
    }
    // Reflets dorés et lueur (o de 0 à 1).
    if (dore.current) {
      dore.current.visible = o > 0.01;
      dore.current.scale.set(1, (0.72 + 0.4 * g) * (0.4 + (0.6 * d) / DOME.prepare), 1);
      dore.current.scale.multiplyScalar(0.6 + 0.4 * o);
    }
    if (reflets.current) {
      reflets.current.children.forEach((enfant, k) => {
        const scintille = mouvementReduit ? 1 : 0.6 + 0.4 * Math.sin(t * 2.2 + k * 1.9);
        enfant.scale.setScalar(0.1 * o * scintille);
      });
    }
    if (halo.current) {
      halo.current.visible = o > 0.01;
      const souffle = mouvementReduit ? 1 : 0.85 + 0.15 * Math.sin(t * 1.6);
      halo.current.material.opacity = 0.4 * o * souffle;
    }
    // 💤 : monte et descend tout doucement (immobile en mouvement réduit).
    if (sieste.current) {
      sieste.current.position.y = SIESTE.y + (mouvementReduit ? 0 : Math.sin(t * 1.3) * 0.06);
      const k = SIESTE.taille * (mouvementReduit ? 1 : 0.94 + 0.06 * Math.sin(t * 1.3 + 1));
      sieste.current.scale.set(k, k, 1);
    }
    if (siesteMat.current) {
      siesteMat.current.opacity = mouvementReduit
        ? SIESTE.opacite
        : SIESTE.opacite * (0.8 + 0.2 * Math.sin(t * 1.3));
    }
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher) onToucher();
    else onAutre?.();
  };
  const r = RAYON_NID;
  const { angle } = poseObjet(objet, placement, deplacement);
  return (
    <ObjetPose
      objet={objet}
      nom={objet}
      donnees={{ apparence: nid?.apparence ?? 'plat' }}
      placement={placement}
      deplacement={deplacement}
      palette={palette}
      mouvementReduit={mouvementReduit}
      sol={<OmbreDouce c={palette.lumiere.ombre} s={[r * 2.5, r * 2.5]} opacite={0.42} />}
    >
      <group
        onClick={appui}
        onPointerOver={(ev) => {
          if (!onToucher) return;
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
          curseur.current = true;
        }}
        onPointerOut={() => {
          if (curseur.current) document.body.style.cursor = '';
          curseur.current = false;
        }}
      >
        {/* Petite lueur dorée au sol (nid doré) */}
        <mesh
          ref={halo}
          geometry={GEO.plan}
          material={matHalo}
          scale={[r * 2.9, 1, r * 2.9]}
          position={[0, 0.04, 0]}
          renderOrder={0}
          visible={false}
        />
        <mesh
          geometry={panier()}
          material={matPelage(c.panier, c.coussinClair)}
          scale={[r, 1, r]}
          castShadow
          receiveShadow
        />
        {/* Bord roulé plus foncé, bien dodu */}
        <mesh
          geometry={GEO.tore}
          material={matPelage(c.panierBord, c.panier)}
          scale={[r * 1.84, 1.1, r * 1.84]}
          position={[0, HAUT_PANIER - 0.03, 0]}
          castShadow
        />
        {/* Coussin rond au fond : plat quand le nid est vide, moelleux une fois préparé */}
        <mesh
          ref={coussin}
          geometry={GEO.boule}
          material={matPelage(c.coussin, c.coussinClair)}
          scale={[r * 1.5, 0.16, r * 1.5]}
          position={[0, 0.15, 0]}
          receiveShadow
        />
        {/* Paille gonflée en dôme au milieu (nid préparé) */}
        <mesh
          ref={bosse}
          geometry={GEO.boule}
          material={matPelage(c.foin, c.foinClair)}
          position={[0, 0.2, 0]}
          visible={false}
          castShadow
          receiveShadow
        />
        <mesh
          ref={couronneFoin}
          geometry={foin()}
          material={matPelage(c.foin, c.foinClair)}
          scale={[r * 0.94, 0.72, r * 0.94]}
          castShadow
        />
        {/* Nid doré : brins dorés et reflets qui scintillent */}
        <group ref={dore} visible={false}>
          <mesh
            geometry={brinsDores()}
            material={matPelage(c.dore, c.doreClair)}
            scale={[r, 1, r]}
            castShadow
          />
        </group>
        <group ref={reflets}>
          {REFLETS.map(([a, d, y], k) => (
            <mesh
              key={k}
              geometry={GEO.bille}
              material={matLumineux(c.doreClair)}
              position={[Math.cos(a) * d * r, y, Math.sin(a) * d * r]}
              scale={0}
            />
          ))}
        </group>
        {/* Zone d'appui invisible, barre comprise */}
        <mesh
          geometry={GEO.cylindre}
          material={MAT_INVISIBLE}
          scale={[ZONE_NID.rayon * 2, ZONE_NID.hauteur, ZONE_NID.rayon * 2]}
          position={[0, ZONE_NID.hauteur / 2, 0]}
        />
        {nid?.apparence === 'occupe' && (
          <BarreSante
            sante={Math.min(1, Math.max(0, nid.progression)) * 100}
            palette={palette}
            tete={HAUT_COCHON * 0.92}
            largeur={LARGEUR_BARRE_NID}
            icone="biberon"
            progression
            couleur={c.barre}
          />
        )}
        {occupe && (
          // Le 💤 reste à droite de l'écran, quelle que soit la rotation du nid.
          <group rotation={[0, -angle, 0]}>
            <group ref={sieste} position={[SIESTE.x, SIESTE.y, SIESTE.z]}>
              <sprite renderOrder={11}>
                <spriteMaterial
                  ref={siesteMat}
                  map={textureEmoji(TEXTES.interface.animations.sieste)}
                  transparent
                  opacity={SIESTE.opacite}
                  depthTest={false}
                  toneMapped={false}
                />
              </sprite>
            </group>
          </group>
        )}
      </group>
    </ObjetPose>
  );
}
