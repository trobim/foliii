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
import { ANNEXE } from './marchePlan';
import { Modele } from './Modele';
import { ObjetPose } from './Placement3D';
import {
  REMPLACE_PAR,
  empriseObjet,
  panneauSur,
  poseObjet,
  tailleObjet,
  type DeplacementEnScene,
  type PlacementEnScene,
} from './placementScene';
import type { AchatEmplacement, EtatEmplacement } from './marcheScene';

/**
 * Hauteur de la zone d'appui d'un emplacement (panneau compris, doigts d'enfant). Pas plus : vue de la
 * caméra, une zone plus haute passerait devant les objets du fond (le biberon derrière le foin).
 */
export const HAUT_ZONE_EMPLACEMENT = 1.3;
/** Le panneau regarde la caméra (qui regarde depuis +x, +z). */
const FACE_CAMERA = Math.PI / 4;

const contours = new Map<string, BufferGeometry>();

/** Halo doré autour d'un emplacement à acheter : marge autour du contour, respiration douce. */
const HALO = { marge: 0.6, opacite: 0.6, ampleur: 0.08, vitesse: 2.4 } as const;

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

/**
 * Échelle de la grande mangeoire : l'auge est dessinée à taille de base puis agrandie d'un bloc
 * (foin, légumes et pieds compris), jusqu'à remplir son emprise de 2 × 1 cases.
 */
const ECHELLE_MANGEOIRE = 1.3;
/** Échelle du gros abreuvoir : son bol et son ombre tiennent dans une case. */
const ECHELLE_ABREUVOIR = 0.95;
/** Marge laissée entre un objet acheté et le bord de son emprise (cases voisines libres). */
const MARGE_EMPRISE = 0.06;
/** Ombre douce sous la mangeoire et l'abreuvoir (largeur x, profondeur z). */
const OMBRE_MANGEOIRE = [2.05, 1.1] as const;
const OMBRE_ABREUVOIR = [1.0, 1.0] as const;

/**
 * Modèle Meshy de la mangeoire (rendu Gemini validé par Fabio, allégé à 8 500 triangles) : bac
 * en bois clair long selon x, granulés, légumes et foin, petit arceau sur le bout +x. Cadré sur
 * sa longueur (2 cases moins une marge), puis un peu tassé en hauteur et en profondeur pour
 * tenir dans une case de large et rester plus bas qu'un cochon d'Inde.
 */
const MODELE_MANGEOIRE = { longueur: 1.8, tasse: [1, 0.72, 0.71] } as const;
/**
 * Modèle Meshy de l'abreuvoir (allégé à 4 000 triangles) : son bol est du côté +z, donc
 * « avant » à la rotation 0. Cadré sur sa profondeur (bol compris) pour tenir dans une case.
 */
const MODELE_ABREUVOIR = { profondeur: 0.9 } as const;

/**
 * Mangeoire achetée, à la rotation 0 (longue selon x, sur ses 2 × 1 cases) : le modèle Meshy,
 * et l'auge construite en code pendant le chargement ou si le fichier manque. Ne porte pas
 * d'ombre en direct : son ombre douce est dans `ObjetPose`.
 */
export function Mangeoire({ palette }: { palette: Palette }): JSX.Element {
  return (
    <group scale={MODELE_MANGEOIRE.tasse}>
      <Modele
        nom="mangeoire"
        taille={MODELE_MANGEOIRE.longueur}
        axe="x"
        ombre={false}
        secours={
          <group scale={MODELE_MANGEOIRE.tasse.map((t) => 1 / t) as [number, number, number]}>
            <MangeoireCode palette={palette} />
          </group>
        }
      />
    </group>
  );
}

/**
 * Abreuvoir acheté, à la rotation 0 (bol vers +z, « avant ») : le modèle Meshy, et l'abreuvoir
 * construit en code en secours. Sans ombre en direct (ombre douce dans `ObjetPose`).
 */
export function Abreuvoir({ palette }: { palette: Palette }): JSX.Element {
  return (
    <Modele
      nom="abreuvoir"
      taille={MODELE_ABREUVOIR.profondeur}
      axe="z"
      ombre={false}
      secours={<AbreuvoirCode palette={palette} />}
    />
  );
}

/**
 * Mangeoire en code (secours) : grande auge en bois clair, longue d'une fois et demie un cochon
 * d'Inde adulte, posée sur quatre pieds dodus et débordante de foin, de carottes, de salade, d'une
 * pomme et de rondelles de concombre. Dessinée le long de z, puis tournée pour que son long côté
 * suive le plus long côté de son emprise (2 × 1 cases selon x). Son ombre douce est à part
 * (`ObjetPose`), pour rester au sol quand on la soulève.
 */
export function MangeoireCode({ palette }: { palette: Palette }): JSX.Element {
  const m = palette.marche;
  const r = palette.repas;
  const { largeur, profondeur } = tailleObjet('mangeoire');
  const larg = (Math.min(largeur, profondeur) - 2 * MARGE_EMPRISE - 0.12) / ECHELLE_MANGEOIRE;
  const long = (Math.max(largeur, profondeur) - 2 * MARGE_EMPRISE - 0.12) / ECHELLE_MANGEOIRE;
  const boisClair = melange(m.auge, m.lait, 0.45);
  return (
    <group rotation={[0, largeur > profondeur ? Math.PI / 2 : 0, 0]} scale={ECHELLE_MANGEOIRE}>
      {/* Quatre pieds ronds */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <Bloc
            key={`${sx}${sz}`}
            g="bille"
            c={m.augeBord}
            p={[sx * (larg / 2 - 0.1), 0.07, sz * (long / 2 - 0.14)]}
            s={[0.2, 0.16, 0.2]}
            ombre
          />
        )),
      )}
      {/* Caisse de l'auge, deux planches plus foncées sur les côtés */}
      <Bloc
        g="galet"
        c={m.auge}
        f="pelage"
        v={boisClair}
        p={[0, 0.34, 0]}
        s={[larg, 0.44, long]}
        ombre
      />
      {[0.24, 0.42].map((y) => (
        <Bloc
          key={y}
          g="galet"
          c={m.augeBord}
          p={[0, y, 0]}
          s={[larg + 0.025, 0.04, long + 0.025]}
        />
      ))}
      {/* Rebords dodus tout autour */}
      {[-1, 1].map((sx) => (
        <Bloc
          key={`x${sx}`}
          g="capsule"
          c={boisClair}
          p={[sx * (larg / 2 - 0.03), 0.57, 0]}
          s={[0.11, long / 2 - 0.04, 0.11]}
          r={[Math.PI / 2, 0, 0]}
        />
      ))}
      {[-1, 1].map((sz) => (
        <Bloc
          key={`z${sz}`}
          g="capsule"
          c={boisClair}
          p={[0, 0.57, sz * (long / 2 - 0.03)]}
          s={[0.11, larg / 2 - 0.04, 0.11]}
          r={[0, 0, Math.PI / 2]}
        />
      ))}
      {/* Foin bien bombé qui déborde, quelques touffes plus claires */}
      <Bloc
        g="boule"
        c={r.foin}
        f="pelage"
        v={r.foinClair}
        p={[0, 0.62, 0]}
        s={[larg - 0.06, 0.34, long - 0.08]}
        ombre
      />
      {(
        [
          [-0.12, 0.74, -0.38, 0.3],
          [0.1, 0.72, 0.42, 0.28],
          [0.14, 0.76, -0.05, 0.24],
        ] as const
      ).map(([x, y, z, t], k) => (
        <Bloc
          key={k}
          g="boule"
          c={r.foinClair}
          f="pelage"
          v={m.lait}
          p={[x, y, z]}
          s={[t, t * 0.6, t * 1.1]}
        />
      ))}
      {/* Brins qui dépassent sur les bords */}
      {[-0.5, -0.2, 0.15, 0.45].map((z, k) => (
        <Bloc
          key={z}
          g="capsule"
          c={r.foinClair}
          p={[(k % 2 ? 1 : -1) * (larg / 2 - 0.02), 0.66, z]}
          s={[0.028, 0.12, 0.028]}
          r={[0.4 * (k - 1.5), 0, (k % 2 ? -1 : 1) * 0.9]}
        />
      ))}
      {/* Grosses carottes plantées dans le foin, avec leurs fanes */}
      {(
        [
          [0.12, -0.42, 0.45, 0.35],
          [-0.12, 0.05, -0.35, -0.3],
          [0.08, 0.4, 0.3, 0.45],
        ] as const
      ).map(([x, z, a, b], k) => (
        <group key={k} position={[x, 0.84, z]} rotation={[a, 0, b]}>
          <Bloc g="cone" c={r.carotte} s={[0.15, 0.36, 0.15]} r={[Math.PI, 0, 0]} ombre />
          {[-0.4, 0, 0.4].map((f) => (
            <Bloc
              key={f}
              g="capsule"
              c={r.salade}
              p={[f * 0.08, 0.24, 0]}
              s={[0.04, 0.07, 0.04]}
              r={[0, 0, f]}
            />
          ))}
        </group>
      ))}
      {/* Feuilles de salade, pomme rouge et rondelles de concombre */}
      <Bloc
        g="bille"
        c={r.salade}
        p={[-0.13, 0.8, -0.12]}
        s={[0.32, 0.12, 0.28]}
        r={[0.2, 0.5, 0.25]}
      />
      <Bloc
        g="bille"
        c={r.salade}
        p={[0.15, 0.78, 0.18]}
        s={[0.26, 0.1, 0.24]}
        r={[-0.2, 0.3, -0.3]}
      />
      <group position={[-0.08, 0.86, 0.3]}>
        <Bloc g="boule" c={r.pomme} f="brillant" s={[0.24, 0.22, 0.24]} ombre />
        <Bloc g="capsule" c={m.augeBord} p={[0, 0.12, 0]} s={[0.025, 0.04, 0.025]} />
        <Bloc g="bille" c={r.salade} p={[0.05, 0.13, 0]} s={[0.08, 0.03, 0.05]} r={[0, 0, -0.4]} />
      </group>
      {(
        [
          [0.16, -0.18, 0.4],
          [-0.15, 0.48, -0.5],
        ] as const
      ).map(([x, z, a], k) => (
        <group key={k} position={[x, 0.8, z]} rotation={[0.3, 0, a]}>
          <Bloc g="cylindre" c={r.salade} s={[0.17, 0.04, 0.17]} />
          <Bloc g="cylindre" c={r.concombre} p={[0, 0.006, 0]} s={[0.13, 0.04, 0.13]} />
        </group>
      ))}
    </group>
  );
}

/**
 * Abreuvoir en code (secours) : gros biberon d'eau bleue (plus haut qu'un cochon d'Inde) accroché
 * à un piquet en bois, bouchon rose, goutte au bout de la tétine, et grand bol d'eau dessous, du
 * côté +z (« avant » à la rotation 0).
 */
export function AbreuvoirCode({ palette }: { palette: Palette }): JSX.Element {
  const m = palette.marche;
  const r = palette.repas;
  return (
    <group scale={ECHELLE_ABREUVOIR}>
      {/* Piquet en bois et son socle */}
      <Bloc g="bille" c={m.augeBord} p={[0, 0.05, -0.22]} s={[0.3, 0.12, 0.3]} ombre />
      <Bloc
        g="capsule"
        c={m.auge}
        f="pelage"
        v={melange(m.auge, m.lait, 0.45)}
        p={[0, 0.78, -0.22]}
        s={[0.17, 0.68, 0.17]}
        ombre
      />
      <Bloc g="bille" c={m.augeBord} p={[0, 1.55, -0.22]} s={[0.22, 0.16, 0.22]} />
      {/* Grosse bouteille retournée : verre bleu clair en haut, eau bleue jusqu'aux deux tiers */}
      <Bloc
        g="capsule"
        c={r.bouteille}
        f="brillant"
        p={[0, 1.05, -0.01]}
        s={[0.42, 0.42, 0.42]}
        ombre
      />
      <Bloc g="capsule" c={r.eau} f="brillant" p={[0, 0.86, -0.01]} s={[0.435, 0.2, 0.435]} />
      {/* Attache rose qui tient la bouteille au piquet */}
      <Bloc g="tore" c={r.bouchon} p={[0, 1.3, -0.01]} s={[0.44, 0.4, 0.44]} />
      {/* Bulles et reflet */}
      {(
        [
          [0.08, 0.92, 0.2, 0.06],
          [-0.06, 0.82, 0.21, 0.045],
          [0.03, 0.72, 0.2, 0.035],
        ] as const
      ).map(([x, y, z, t], k) => (
        <Bloc key={k} g="bille" f="lumineux" c={m.lait} p={[x, y, z]} s={[t, t, t * 0.5]} />
      ))}
      <Bloc
        g="capsule"
        f="lumineux"
        c={m.lait}
        p={[-0.11, 1.3, 0.17]}
        s={[0.035, 0.07, 0.02]}
        r={[0, 0, 0.1]}
      />
      {/* Bouchon rose, tétine et goutte */}
      <Bloc g="cylindre" c={r.bouchon} p={[0, 0.6, -0.01]} s={[0.26, 0.12, 0.26]} />
      <Bloc g="cylindre" c={r.tetine} p={[0, 0.48, 0.02]} s={[0.06, 0.16, 0.06]} r={[0.3, 0, 0]} />
      <Bloc g="bille" c={r.eau} f="brillant" p={[0, 0.36, 0.06]} s={[0.07, 0.09, 0.07]} />
      {/* Grand bol d'eau */}
      <Bloc
        g="pot"
        c={r.gamelle}
        f="brillant"
        p={[0, 0.1, 0.1]}
        s={[0.62, 0.2, 0.62]}
        r={[Math.PI, 0, 0]}
        ombre
      />
      <Bloc g="tore" c={r.gamelleBord} p={[0, 0.2, 0.1]} s={[0.6, 0.5, 0.6]} />
      <Bloc g="cylindre" c={r.eau} f="brillant" p={[0, 0.19, 0.1]} s={[0.54, 0.015, 0.54]} />
      <Bloc g="bille" f="lumineux" c={m.lait} p={[0.12, 0.2, 0.2]} s={[0.08, 0.01, 0.05]} />
    </group>
  );
}

/** Le petit panneau en bois, un peu plus petit qu'avant : il tient à côté d'un objet d'une case. */
const ECHELLE_PANNEAU = 0.85;

/**
 * Emplacement d'un achat : avant l'achat, contour pointillé en feutrine et petit panneau en bois
 * (pièce d'or ; cadenas si un niveau manque) sur la case de l'objet qu'il remplacera (le foin pour
 * la mangeoire, le biberon pour l'abreuvoir), qui le suit quand on le déplace ; une fois acheté,
 * l'objet installé, à sa place (`placement`), déplaçable (`deplacement`).
 * Touchable dans tous ses états (zone généreuse) : `onToucher(achat)` (carte d'achat, ou
 * « Déjà installé »). Sans `onToucher`, un appui compte comme le décor (`onAutre`).
 */
export function Emplacement({
  achat,
  etat,
  palette,
  placement,
  deplacement,
  mouvementReduit = false,
  onToucher,
  onAutre,
}: {
  achat: AchatEmplacement;
  etat: EtatEmplacement;
  palette: Palette;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
  onToucher?: ((achat: AchatEmplacement) => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element | null {
  const achete = etat === 'achete';
  // Avant l'achat : la case (réelle) de l'objet remplacé ; après : celle de l'objet acheté.
  const support = achete ? achat : REMPLACE_PAR[achat];
  const emprise = empriseObjet(support, placement.disposition[support]);
  const e = { x: emprise.x, z: emprise.z, dx: emprise.dx - 0.08, dz: emprise.dz - 0.08 };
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
  const [px, pz] = panneauSur(e.x, e.z);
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
  // Zone d'appui : l'objet (là où on le voit, levé compris) ou, avant l'achat, la case et le
  // panneau ; un peu plus large.
  const vu = achete ? poseObjet(achat, placement, deplacement) : e;
  // Objet levé et tourné d'un quart de tour (impair) par rapport à sa pose : zone tournée aussi.
  const tourne =
    achete && deplacement?.objet === achat
      ? (deplacement.rotation - placement.disposition[achat].rotation) % 2 !== 0
      : false;
  const ddx = tourne ? e.dz : e.dx;
  const ddz = tourne ? e.dx : e.dz;
  const x0 = (achete ? vu.x - ddx : Math.min(e.x - e.dx, px - 0.3)) - 0.1;
  const x1 = (achete ? vu.x + ddx : Math.max(e.x + e.dx, px + 0.3)) + 0.1;
  const z0 = (achete ? vu.z - ddz : Math.min(e.z - e.dz, pz - 0.25)) - 0.1;
  const z1 = (achete ? vu.z + ddz : Math.max(e.z + e.dz, pz + 0.25)) + 0.1;
  // Acheté mais remplacé (jamais en J3) ou objet absent : rien à montrer.
  if (achete && !placement.presents.includes(achat)) return null;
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
      {achete ? (
        <ObjetPose
          objet={achat}
          placement={placement}
          deplacement={deplacement}
          palette={palette}
          ombre={achat === 'mangeoire' ? OMBRE_MANGEOIRE : OMBRE_ABREUVOIR}
          mouvementReduit={mouvementReduit}
        >
          {achat === 'mangeoire' ? (
            <Mangeoire palette={palette} />
          ) : (
            <Abreuvoir palette={palette} />
          )}
        </ObjetPose>
      ) : (
        <>
          <group position={[e.x, 0, e.z]}>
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
          </group>
          <group position={[px, 0, pz]} scale={ECHELLE_PANNEAU}>
            <Panneau palette={palette} etat={etat} immobile={mouvementReduit} />
          </group>
        </>
      )}
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[x1 - x0, HAUT_ZONE_EMPLACEMENT, z1 - z0]}
        position={[(x0 + x1) / 2, HAUT_ZONE_EMPLACEMENT / 2, (z0 + z1) / 2]}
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
