import { useEffect, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { CapsuleGeometry, type BufferGeometry, type Group, type Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SEUIL_GLISSE } from './CochonPromeneur';
import {
  Bloc,
  GEO,
  MAT_INVISIBLE,
  OmbreDouce,
  boite,
  matOmbreDouce,
  matPelage,
  melange,
} from './partage';
import type { Palette } from './palettes';
import { ABREUVOIR, ANNEXE, MANGEOIRE, panneauDe } from './marchePlan';
import type { AchatEmplacement, EtatEmplacement } from './marcheScene';

/** Hauteur de la zone d'appui d'un emplacement (panneau compris, doigts d'enfant). */
export const HAUT_ZONE_EMPLACEMENT = 1.15;
/** Le panneau regarde la caméra (qui regarde depuis +x, +z). */
const FACE_CAMERA = Math.PI / 4;

const contours = new Map<string, BufferGeometry>();

/** Halo doré autour d'un emplacement à acheter : marge autour du contour, respiration douce. */
const HALO = { marge: 1.0, opacite: 0.6, ampleur: 0.08, vitesse: 2.4 } as const;

/**
 * Contour pointillé en feutrine autour d'un emplacement : petits boudins posés à plat le long
 * d'un rectangle aux coins arrondis (demi-largeur `dx`, demi-profondeur `dz`). Une seule
 * géométrie fusionnée (un seul appel de dessin), partagée.
 */
export function geoContour(dx: number, dz: number): BufferGeometry {
  const cle = `${dx}|${dz}`;
  const deja = contours.get(cle);
  if (deja) return deja;
  const r = Math.min(dx, dz) * 0.45;
  // Points du contour (rectangle arrondi), parcourus à pas réguliers.
  const tour: Array<[number, number]> = [];
  const coins: Array<[number, number, number]> = [
    [dx - r, dz - r, 0],
    [-dx + r, dz - r, Math.PI / 2],
    [-dx + r, -dz + r, Math.PI],
    [dx - r, -dz + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cz, a0] of coins) {
    for (let k = 0; k <= 6; k++) {
      const a = a0 + (k / 6) * (Math.PI / 2);
      tour.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  tour.push(tour[0]!);
  const longueurs = [0];
  for (let k = 1; k < tour.length; k++) {
    longueurs.push(
      longueurs[k - 1]! + Math.hypot(tour[k]![0] - tour[k - 1]![0], tour[k]![1] - tour[k - 1]![1]),
    );
  }
  const total = longueurs[longueurs.length - 1]!;
  const n = Math.max(8, Math.round(total / 0.26));
  const boudins: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    let k = 1;
    while (k < longueurs.length - 1 && longueurs[k]! < d) k++;
    const a = tour[k - 1]!;
    const b = tour[k]!;
    const seg = Math.max(1e-6, longueurs[k]! - longueurs[k - 1]!);
    const u = (d - longueurs[k - 1]!) / seg;
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const g = new CapsuleGeometry(0.06, 0.1, 4, 8);
    g.rotateZ(Math.PI / 2);
    g.rotateY(-angle);
    g.translate(a[0] + (b[0] - a[0]) * u, 0.08, a[1] + (b[1] - a[1]) * u);
    boudins.push(g);
  }
  const g = mergeGeometries(boudins) ?? new CapsuleGeometry(0.06, 0.1, 4, 8);
  // Les boudins intermédiaires sont copiés dans la géométrie fusionnée : on les libère.
  for (const b of boudins) b.dispose();
  contours.set(cle, g);
  return g;
}

/** Petit panneau en bois planté près de l'emplacement : une pièce d'or, et un cadenas si verrouillé. */
function Panneau({
  palette,
  etat,
  immobile,
}: {
  palette: Palette;
  etat: EtatEmplacement;
  immobile: boolean;
}) {
  const m = palette.marche;
  const planche = useRef<Group>(null);
  useFrame(({ clock }) => {
    // Disponible : le panneau se dandine doucement pour inviter à toucher.
    if (!planche.current) return;
    const t = clock.elapsedTime;
    planche.current.rotation.z =
      etat === 'disponible' && !immobile
        ? Math.sin(t * 3) * 0.08 * Math.max(0, Math.sin(t * 0.9))
        : 0;
  });
  const bois = m.panneau;
  const boisClair = melange(bois, m.lait, 0.45);
  return (
    <group rotation={[0, FACE_CAMERA, 0]}>
      <Bloc
        g="capsule"
        c={melange(bois, m.trait, 0.15)}
        p={[0, 0.36, -0.03]}
        s={[0.1, 0.3, 0.1]}
        ombre
      />
      <group ref={planche} position={[0, 0.78, 0]}>
        {/* Planche ronde avec un liseré plus foncé (elle se détache de l'herbe) */}
        <Bloc
          g="galet"
          c={melange(bois, m.trait, 0.3)}
          p={[0, 0, -0.015]}
          s={[0.66, 0.5, 0.08]}
          ombre
        />
        <Bloc g="galet" c={bois} f="pelage" v={boisClair} p={[0, 0, 0.01]} s={[0.58, 0.42, 0.08]} />
        {/* Grosse pièce d'or (le prix se lit sur la carte d'achat, pas de texte en 3D) */}
        <Bloc
          g="cylindre"
          c={m.pieceBord}
          p={[0, 0, 0.06]}
          s={[0.32, 0.04, 0.32]}
          r={[Math.PI / 2, 0, 0]}
        />
        <Bloc
          g="cylindre"
          c={m.piece}
          p={[0, 0, 0.083]}
          s={[0.24, 0.03, 0.24]}
          r={[Math.PI / 2, 0, 0]}
        />
        <Bloc g="bille" f="lumineux" c={m.lait} p={[-0.05, 0.06, 0.1]} s={[0.05, 0.05, 0.02]} />
        {etat === 'niveau' && (
          <group position={[0.2, -0.16, 0.12]} scale={1.3}>
            {/* Cadenas tout rond : corps dodu et anse */}
            <Bloc g="galet" c={m.cadenas} f="brillant" s={[0.17, 0.14, 0.08]} />
            <Bloc
              g="tore"
              c={m.cadenasAnse}
              f="brillant"
              p={[0, 0.08, 0]}
              s={[0.17, 0.5, 0.17]}
              r={[Math.PI / 2, 0, 0]}
            />
            <Bloc g="bille" c={m.trait} p={[0, -0.01, 0.042]} s={[0.035, 0.05, 0.02]} />
          </group>
        )}
      </group>
    </group>
  );
}

/** Mangeoire achetée : auge ronde en bois clair pleine de foin tendre, carottes qui dépassent. */
export function Mangeoire({ palette }: { palette: Palette }): JSX.Element {
  const m = palette.marche;
  const r = palette.repas;
  return (
    <group>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.9, 1.35]} opacite={0.45} />
      {/* Pieds */}
      {[-1, 1].map((s) => (
        <Bloc
          key={s}
          g="galet"
          c={m.augeBord}
          p={[0, 0.06, s * 0.38]}
          s={[0.66, 0.12, 0.14]}
          ombre
        />
      ))}
      <Bloc
        g="galet"
        c={m.auge}
        f="pelage"
        v={melange(m.auge, m.lait, 0.45)}
        p={[0, 0.24, 0]}
        s={[0.56, 0.3, 1.0]}
        ombre
      />
      {/* Rebords en planches rondes */}
      {[-1, 1].map((s) => (
        <Bloc
          key={s}
          g="capsule"
          c={m.augeBord}
          p={[s * 0.27, 0.39, 0]}
          s={[0.08, 0.5, 0.08]}
          r={[Math.PI / 2, 0, 0]}
        />
      ))}
      {/* Foin bombé et brins */}
      <Bloc
        g="boule"
        c={r.foin}
        f="pelage"
        v={r.foinClair}
        p={[0, 0.4, 0]}
        s={[0.48, 0.2, 0.9]}
        ombre
      />
      {[-0.3, -0.05, 0.22].map((z, k) => (
        <Bloc
          key={z}
          g="capsule"
          c={r.foinClair}
          p={[(k - 1) * 0.1, 0.5, z]}
          s={[0.03, 0.1, 0.03]}
          r={[0.3, 0, (k - 1) * 0.9]}
        />
      ))}
      {/* Deux carottes qui dépassent, avec leurs fanes */}
      {(
        [
          [0.1, 0.18, 0.5],
          [-0.08, -0.22, -0.4],
        ] as const
      ).map(([x, z, a], k) => (
        <group key={k} position={[x, 0.5, z]} rotation={[a, 0, 0.3]}>
          <Bloc g="cone" c={r.carotte} s={[0.1, 0.24, 0.1]} r={[Math.PI, 0, 0]} />
          <Bloc g="bille" c={r.salade} p={[0, 0.15, 0]} s={[0.08, 0.1, 0.08]} />
        </group>
      ))}
    </group>
  );
}

/** Abreuvoir acheté : biberon d'eau bleu ciel accroché à un piquet en bois, petit bol dessous. */
export function Abreuvoir({ palette }: { palette: Palette }): JSX.Element {
  const m = palette.marche;
  const r = palette.repas;
  return (
    <group rotation={[0, FACE_CAMERA, 0]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.7, 0.7]} opacite={0.45} />
      <Bloc
        g="capsule"
        c={m.auge}
        f="pelage"
        v={melange(m.auge, m.lait, 0.45)}
        p={[0, 0.48, -0.12]}
        s={[0.12, 0.42, 0.12]}
        ombre
      />
      <Bloc g="bille" c={m.augeBord} p={[0, 0.98, -0.12]} s={[0.15, 0.1, 0.15]} />
      {/* Attache */}
      <Bloc g="tore" c={r.bouchon} p={[0, 0.72, 0.02]} s={[0.3, 0.35, 0.3]} />
      {/* Bouteille retournée, eau, bouchon et tétine */}
      <Bloc
        g="capsule"
        c={r.bouteille}
        f="brillant"
        p={[0, 0.7, 0.06]}
        s={[0.24, 0.2, 0.24]}
        ombre
      />
      <Bloc g="capsule" c={r.eau} p={[0, 0.63, 0.06]} s={[0.2, 0.11, 0.2]} />
      <Bloc g="cylindre" c={r.bouchon} p={[0, 0.43, 0.06]} s={[0.17, 0.08, 0.17]} />
      <Bloc g="cylindre" c={r.tetine} p={[0, 0.35, 0.08]} s={[0.04, 0.12, 0.04]} r={[0.3, 0, 0]} />
      {/* Petit bol */}
      <Bloc
        g="pot"
        c={r.gamelle}
        f="brillant"
        p={[0, 0.06, 0.1]}
        s={[0.36, 0.12, 0.36]}
        r={[Math.PI, 0, 0]}
        ombre
      />
      <Bloc g="cylindre" c={r.eau} f="brillant" p={[0, 0.115, 0.1]} s={[0.28, 0.01, 0.28]} />
    </group>
  );
}

const POSITIONS: Record<AchatEmplacement, typeof MANGEOIRE | typeof ABREUVOIR> = {
  mangeoire: MANGEOIRE,
  abreuvoir: ABREUVOIR,
};

/**
 * Emplacement d'un achat près de la cabane : contour pointillé en feutrine et petit panneau en
 * bois (pièce d'or ; cadenas si un niveau manque), ou l'objet installé une fois acheté.
 * Touchable dans tous ses états (zone généreuse) : `onToucher(achat)` (carte d'achat, ou
 * « Déjà installé »). Sans `onToucher`, un appui compte comme le décor (`onAutre`).
 */
export function Emplacement({
  achat,
  etat,
  palette,
  mouvementReduit = false,
  onToucher,
  onAutre,
}: {
  achat: AchatEmplacement;
  etat: EtatEmplacement;
  palette: Palette;
  mouvementReduit?: boolean | undefined;
  onToucher?: ((achat: AchatEmplacement) => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element {
  const e = POSITIONS[achat];
  const curseur = useRef(false);
  const halo = useRef<Mesh>(null);
  const contour = useRef<Group>(null);
  useFrame(({ clock }) => {
    // Disponible : le halo et le contour respirent doucement (immobiles en mouvement réduit).
    const vivant = etat === 'disponible' && !mouvementReduit;
    const k = vivant ? 0.5 + 0.5 * Math.sin(clock.elapsedTime * HALO.vitesse) : 0.5;
    if (halo.current) {
      const s = 1 + HALO.ampleur * (k - 0.5) * 2;
      halo.current.scale.set((e.dx * 2 + HALO.marge) * s, 1, (e.dz * 2 + HALO.marge) * s);
    }
    if (contour.current) contour.current.scale.setScalar(vivant ? 1 + 0.03 * k : 1);
  });
  const [px, pz] = panneauDe(e);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher) onToucher(achat);
    else onAutre?.();
  };
  const achete = etat === 'achete';
  // Zone d'appui : le contour et le panneau, un peu plus large.
  const zx = Math.max(e.x + e.dx, px + 0.38) - (e.x - e.dx) + 0.2;
  const zz = e.dz * 2 + 0.3;
  return (
    <group
      name={`emplacement-${achat}`}
      userData={{ achat, etat }}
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
      <group position={[e.x, 0, e.z]}>
        {achete ? (
          achat === 'mangeoire' ? (
            <Mangeoire palette={palette} />
          ) : (
            <Abreuvoir palette={palette} />
          )
        ) : (
          <>
            {/* Halo doré flou au sol, puis tapis de feutrine crème et contour doré dodu */}
            <mesh
              ref={halo}
              geometry={GEO.plan}
              material={matOmbreDouce(palette.marche.halo, HALO.opacite)}
              position={[0, 0.035, 0]}
              scale={[e.dx * 2 + HALO.marge, 1, e.dz * 2 + HALO.marge]}
              renderOrder={-1}
            />
            <mesh
              geometry={boite(e.dx * 2, 0.04, e.dz * 2, 0.02, 3)}
              material={matPelage(palette.marche.tapis, palette.marche.lait)}
              position={[0, 0.04, 0]}
              receiveShadow
            />
            <group ref={contour}>
              <mesh
                geometry={geoContour(e.dx, e.dz)}
                material={matPelage(palette.marche.pointille, palette.marche.piece)}
                receiveShadow
              />
            </group>
          </>
        )}
      </group>
      {!achete && (
        <group position={[px, 0, pz]}>
          <Panneau palette={palette} etat={etat} immobile={mouvementReduit} />
        </group>
      )}
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[zx, HAUT_ZONE_EMPLACEMENT, zz]}
        position={[e.x - e.dx - 0.1 + zx / 2, HAUT_ZONE_EMPLACEMENT / 2, e.z]}
      />
    </group>
  );
}

/**
 * Annexe de la cabane agrandie : petite aile ronde en planches collée à droite de la cabane,
 * toit terracotta en appentis et fenêtre ronde (2e fenêtre). À poser dans le groupe touchable
 * de la cabane (toucher l'annexe = toucher la cabane).
 */
export function AnnexeCabane({ palette }: { palette: Palette }): JSX.Element {
  const c = palette.cabane;
  const { dx, dz, hauteur } = ANNEXE;
  return (
    <group position={[ANNEXE.x, 0, ANNEXE.z]} name="annexe-cabane">
      <OmbreDouce c={palette.lumiere.ombre} s={[dx * 2 + 0.5, dz * 2 + 0.5]} opacite={0.4} />
      <Bloc
        g="galet"
        c={c.murs}
        f="pelage"
        v={c.cadre}
        p={[0, hauteur / 2 + 0.04, 0]}
        s={[dx * 2, hauteur, dz * 2]}
        ombre
      />
      {[0.24, 0.46].map((y) => (
        <Bloc
          key={y}
          g="galet"
          c={c.planches}
          p={[0.01, y, 0]}
          s={[dx * 2 + 0.03, 0.04, dz * 2 + 0.03]}
        />
      ))}
      {/* Toit en appentis, qui descend vers la droite */}
      <Bloc
        g="galet"
        c={c.toit}
        f="pelage"
        v={melange(c.toit, c.cadre, 0.5)}
        p={[0.02, hauteur + 0.12, 0]}
        s={[dx * 2 + 0.26, 0.16, dz * 2 + 0.24]}
        r={[0, 0, -0.32]}
        ombre
      />
      {/* Fenêtre ronde vers la caméra (+x) */}
      <group position={[dx + 0.01, hauteur * 0.55, 0.05]} rotation={[0, 0, Math.PI / 2]}>
        <Bloc g="cylindre" c={c.cadre} s={[0.32, 0.04, 0.32]} />
        <Bloc g="cylindre" c={c.vitre} f="brillant" p={[0, 0.02, 0]} s={[0.24, 0.03, 0.24]} />
      </group>
    </group>
  );
}
