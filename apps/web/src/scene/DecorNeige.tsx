/**
 * Décor du monde Neige (J7) en feutrine : sapins enneigés, igloo, grotte de glace (fermée par un
 * mur de glace givré, ou ouverte), rochers, mare gelée, et la tranche de glace sous l'île.
 *
 * Formes construites en code (rondes, dodues, mates) : les modèles Meshy de ces objets attendent
 * des crédits Meshy (images Gemini prêtes dans `tools/meshy/images/neige-*.png`, entrées dans
 * `tools/meshy/modeles.json`). Chaque objet est une brique de la grille posée à y = 0, centrée
 * sur son emprise ; le décor ne porte pas d'ombre en direct (style-foliii, « Éléments du monde ») :
 * seule une ombre douce au sol le pose sur la neige.
 */
import { useMemo, type JSX } from 'react';
import {
  CapsuleGeometry,
  CircleGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GEO, OmbreDouce, boite, mat, matBrillant, matPelage, melange } from './partage';
import type { Palette } from './palettes';

type V3 = readonly [number, number, number];

/** Demi-sphère (dôme de l'igloo), rayon 0,5, posée sur y = 0. */
const GEO_DOME = new SphereGeometry(0.5, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
/** Joint de l'igloo : un anneau fin à plat (rayon 0,5). */
const GEO_JOINT = new TorusGeometry(0.5, 0.022, 8, 56).rotateX(Math.PI / 2);
/** Demi-disque (entrée sombre), debout dans le plan xy, ouvert vers le bas. */
const GEO_ENTREE = new CircleGeometry(0.5, 32, 0, Math.PI);
/** Goutte de neige ou petit glaçon arrondi (jamais pointu). */
const GEO_GOUTTE = new CapsuleGeometry(0.5, 0.8, 6, 12);

/** Un volume en feutrine (pelage : velours clair sur les bords). */
function Feutre({
  geo = GEO.boule,
  c,
  v,
  p,
  s,
  r = [0, 0, 0],
}: {
  geo?: BufferGeometry;
  c: string;
  v?: string | undefined;
  p: V3;
  s: V3;
  r?: V3;
}) {
  return (
    <mesh
      geometry={geo}
      material={matPelage(c, v ?? melange(c, '#fbfdff', 0.6))}
      position={p as [number, number, number]}
      scale={s as [number, number, number]}
      rotation={r as [number, number, number]}
      receiveShadow
    />
  );
}

/** Étages du sapin : rayon, hauteur du centre, épaisseur. */
const ETAGES = [
  { r: 0.47, y: 0.5, h: 0.44 },
  { r: 0.37, y: 0.93, h: 0.4 },
  { r: 0.26, y: 1.3, h: 0.36 },
] as const;

/**
 * Sapin rond (1 × 1 case, environ 1,7 de haut × `taille`) : trois étages dodus de feutre vert
 * sapin, chacun coiffé d'un gros bonnet de neige qui coule en gouttes rondes sur le bord, un
 * tronc court et deux boules de neige (image Gemini NEIGE-OBJ-sapin).
 */
export function SapinNeige({ palette, taille = 1 }: { palette: Palette; taille?: number }) {
  const n = palette.neige;
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1, 1]} opacite={0.3} />
      <Feutre geo={GEO.cylindre} c={n.tronc} p={[0, 0.14, 0]} s={[0.24, 0.3, 0.24]} />
      {ETAGES.map((e, k) => (
        <group key={k}>
          <Feutre c={n.sapin} v={n.sapinClair} p={[0, e.y, 0]} s={[2 * e.r, e.h, 2 * e.r]} />
          <Feutre
            c={n.neige}
            p={[0, e.y + e.h * 0.2, 0]}
            s={[2 * e.r * 0.93, e.h * 0.62, 2 * e.r * 0.93]}
          />
          {[0.4, 2.3, 4.2].map((a, g) => (
            <Feutre
              key={g}
              geo={GEO_GOUTTE}
              c={n.neige}
              p={[Math.cos(a + k) * e.r * 0.86, e.y + e.h * 0.02, Math.sin(a + k) * e.r * 0.86]}
              s={[0.09 + 0.02 * (2 - k), 0.11, 0.09 + 0.02 * (2 - k)]}
            />
          ))}
        </group>
      ))}
      {/* Pointe arrondie toute en neige */}
      <Feutre c={n.neige} p={[0, 1.5, 0]} s={[0.3, 0.3, 0.3]} />
      {/* Boules de neige posées sur les étages */}
      <Feutre c={n.neige} p={[0.3, 1.02, 0.18]} s={[0.12, 0.12, 0.12]} />
      <Feutre c={n.neige} p={[-0.2, 0.62, 0.4]} s={[0.13, 0.13, 0.13]} />
    </group>
  );
}

/** Rocher enneigé (1 × 1) : deux galets gris-lilas, chacun coiffé de neige. */
export function RocherNeige({ palette, taille = 1 }: { palette: Palette; taille?: number }) {
  const n = palette.neige;
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.95, 0.8]} opacite={0.3} />
      <Feutre c={n.rocher} v={n.rocherClair} p={[-0.08, 0.2, -0.05]} s={[0.66, 0.46, 0.58]} />
      <Feutre c={n.neige} p={[-0.08, 0.31, -0.05]} s={[0.6, 0.3, 0.52]} />
      <Feutre c={n.rocher} v={n.rocherClair} p={[0.24, 0.12, 0.22]} s={[0.34, 0.27, 0.3]} />
      <Feutre c={n.neige} p={[0.24, 0.19, 0.22]} s={[0.3, 0.17, 0.26]} />
    </group>
  );
}

/** Hauteurs des joints de l'igloo (fraction de sa hauteur). */
const JOINTS_IGLOO = [0.3, 0.6, 0.84] as const;

/**
 * Igloo (2 × 2) : dôme de neige dodu aux joints bleutés, entrée en tunnel vers l'avant (+z) avec
 * un creux sombre et douillet, petites boules de neige au pied (image Gemini NEIGE-OBJ-igloo).
 */
export function IglooNeige({ palette }: { palette: Palette }) {
  const n = palette.neige;
  const R = 0.82;
  const H = 1.05;
  return (
    <group>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.9, 1.95]} opacite={0.32} />
      <Feutre
        geo={GEO_DOME}
        c={n.neige}
        v={n.glaceClair}
        p={[0, 0, -0.12]}
        s={[2 * R, 2 * H, 2 * R]}
      />
      {JOINTS_IGLOO.map((f, k) => {
        const r = R * Math.sqrt(1 - f * f) * 1.005;
        return (
          <mesh
            key={k}
            geometry={GEO_JOINT}
            material={mat(n.joint)}
            position={[0, f * H, -0.12]}
            scale={[2 * r, 1, 2 * r]}
          />
        );
      })}
      {/* Tunnel d'entrée, vers l'avant */}
      <Feutre
        geo={GEO.galet}
        c={n.neige}
        v={n.glaceClair}
        p={[0, 0.3, 0.6]}
        s={[0.78, 0.62, 0.62]}
      />
      <mesh
        geometry={GEO_ENTREE}
        material={mat(n.creux)}
        position={[0, 0.02, 0.913]}
        scale={[0.5, 0.82, 1]}
      />
      {[
        [-0.55, 0.62],
        [-0.42, 0.78],
        [0.5, 0.74],
      ].map(([x, z], k) => (
        <Feutre key={k} c={n.neige} p={[x!, 0.07, z!]} s={[0.15, 0.14, 0.15]} />
      ))}
    </group>
  );
}

/** Rebord arrondi autour de l'entrée de la grotte (demi-anneau debout, rayon 0,5). */
const GEO_REBORD = new TorusGeometry(0.5, 0.11, 12, 32, Math.PI);

/** Dimensions de la grotte : rayon et hauteur du dôme, entrée (demi-largeur, hauteur, avant). */
export const GROTTE_FORME = { rayon: 0.98, hauteur: 1.55, entree: { l: 0.52, h: 0.92, z: 0.86 } };

/**
 * Grotte de glace (2 × 2, environ 1,7 de haut) : un dôme de glace bleu ciel bosselé de gros
 * galets, coiffé de neige, avec une grande entrée ronde et sombre vers l'avant (+z), assez grande
 * pour que Poupi y passe la tête, deux rochers enneigés à l'entrée (image Gemini NEIGE-OBJ-grotte).
 * `ouverte` faux : un mur de glace givré bouche l'entrée (il fond quand la grotte s'ouvre).
 */
export function GrotteNeige({ palette, ouverte }: { palette: Palette; ouverte: boolean }) {
  const n = palette.neige;
  const { rayon: R, hauteur: H, entree: E } = GROTTE_FORME;
  return (
    <group>
      <OmbreDouce c={palette.lumiere.ombre} s={[2.05, 1.95]} opacite={0.32} />
      <Feutre
        geo={GEO_DOME}
        c={n.glace}
        v={n.glaceClair}
        p={[0, 0, -0.05]}
        s={[2 * R, 2 * H, 2 * R * 0.95]}
      />
      {/* Gros galets de glace sur les flancs : la grotte n'est pas une boule lisse */}
      <Feutre c={n.glace} v={n.glaceClair} p={[-0.62, 0.42, 0.42]} s={[0.62, 0.8, 0.62]} />
      <Feutre c={n.glace} v={n.glaceClair} p={[0.64, 0.4, 0.4]} s={[0.6, 0.76, 0.6]} />
      <Feutre c={n.glace} v={n.glaceClair} p={[-0.55, 0.95, -0.2]} s={[0.8, 0.75, 0.8]} />
      <Feutre c={n.glace} v={n.glaceClair} p={[0.5, 1.0, -0.3]} s={[0.85, 0.7, 0.8]} />
      {/* Bonnet de neige */}
      <Feutre c={n.neige} p={[0, 1.36, -0.1]} s={[1.35, 0.5, 1.2]} />
      {/* L'entrée : un creux sombre (ou le mur de glace) et son rebord arrondi */}
      <mesh
        name={ouverte ? 'entree-grotte' : 'mur-de-glace'}
        geometry={GEO_ENTREE}
        material={ouverte ? mat(n.creux) : matBrillant(n.givre)}
        position={[0, 0.01, E.z]}
        scale={[E.l * 2, E.h * 2, 1]}
      />
      <Feutre
        geo={GEO_REBORD}
        c={n.glaceClair}
        v={n.neige}
        p={[0, 0.01, E.z + 0.02]}
        s={[E.l * 2 + 0.1, E.h * 2 + 0.1, 1.2]}
      />
      {/* Rochers enneigés à l'entrée */}
      <group position={[-0.8, 0, 0.88]} scale={0.5}>
        <RocherSansOmbre palette={palette} />
      </group>
      <group position={[0.84, 0, 0.84]} scale={0.4}>
        <RocherSansOmbre palette={palette} />
      </group>
    </group>
  );
}

function RocherSansOmbre({ palette }: { palette: Palette }) {
  const n = palette.neige;
  return (
    <>
      <Feutre c={n.rocher} v={n.rocherClair} p={[0, 0.2, 0]} s={[0.66, 0.46, 0.58]} />
      <Feutre c={n.neige} p={[0, 0.31, 0]} s={[0.6, 0.3, 0.52]} />
    </>
  );
}

/** Rectangle aux coins arrondis (centré), pour la mare et son bord de neige. */
function rectangleArrondi(l: number, p: number, r: number): Shape {
  const s = new Shape();
  const x = -l / 2;
  const y = -p / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + l - r, y);
  s.quadraticCurveTo(x + l, y, x + l, y + r);
  s.lineTo(x + l, y + p - r);
  s.quadraticCurveTo(x + l, y + p, x + l - r, y + p);
  s.lineTo(x + r, y + p);
  s.quadraticCurveTo(x, y + p, x, y + p - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Mare gelée (largeur × profondeur, coins arrondis) : une dalle de glace lisse et brillante à
 * peine au-dessus des tuiles, quelques reflets clairs, et un bourrelet de neige dodu tout autour.
 */
export function MareGelee({
  palette,
  largeur,
  profondeur,
  rayon,
}: {
  palette: Palette;
  largeur: number;
  profondeur: number;
  rayon: number;
}): JSX.Element {
  const n = palette.neige;
  const { glace, bord } = useMemo(() => {
    const plat = {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 16,
    };
    const glace = new ExtrudeGeometry(
      rectangleArrondi(largeur - 0.1, profondeur - 0.1, rayon - 0.05),
      plat,
    ).rotateX(-Math.PI / 2);
    const tour = rectangleArrondi(largeur + 0.22, profondeur + 0.22, rayon + 0.11);
    tour.holes.push(rectangleArrondi(largeur - 0.12, profondeur - 0.12, rayon - 0.06));
    const bord = new ExtrudeGeometry(tour, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.06,
      bevelSegments: 4,
      curveSegments: 16,
    }).rotateX(-Math.PI / 2);
    return { glace, bord };
  }, [largeur, profondeur, rayon]);
  const reflets = useMemo(() => {
    const morceaux: BufferGeometry[] = [];
    const traits: Array<[number, number, number, number]> = [
      [-0.25, -0.2, 0.9, 0.5],
      [0.05, -0.05, 0.5, 0.5],
      [0.25, 0.22, 0.7, 0.45],
    ];
    for (const [fx, fz, l, a] of traits) {
      morceaux.push(
        new CapsuleGeometry(0.035, l, 4, 8)
          .rotateZ(Math.PI / 2)
          .rotateY(a)
          .scale(1, 0.25, 1)
          .translate(fx * largeur, 0, fz * profondeur),
      );
    }
    return mergeGeometries(morceaux) ?? new SphereGeometry(0.01);
  }, [largeur, profondeur]);
  return (
    <group>
      <mesh
        geometry={glace}
        material={matBrillant(n.mare)}
        position={[0, 0.005, 0]}
        receiveShadow
      />
      <mesh geometry={reflets} material={mat(n.mareReflet)} position={[0, 0.06, 0]} />
      <mesh
        geometry={bord}
        material={matPelage(n.neige, n.glaceClair)}
        position={[0, 0.0, 0]}
        receiveShadow
      />
    </group>
  );
}

/** Une goutte de glace (glaçon arrondi) sous le bord de l'île : position (x, z) et longueur. */
export type Glacon = readonly [number, number, number];

/**
 * Tranche de glace sous l'île (largeur × profondeur, centrée) : couche de neige sous les tuiles,
 * tranche de glace bleu clair, puis plus soutenue, et des petits glaçons ronds sous les bords.
 */
export function SocleGlace({
  palette,
  largeur,
  profondeur,
  glacons,
}: {
  palette: Palette;
  largeur: number;
  profondeur: number;
  glacons: readonly Glacon[];
}) {
  const n = palette.neige;
  return (
    <group>
      <mesh
        geometry={boite(largeur + 0.06, 0.3, profondeur + 0.06, 0.15, 6)}
        material={mat(n.neigeOmbre)}
        position={[0, -0.21, 0]}
        receiveShadow
      />
      <mesh
        geometry={boite(largeur + 0.02, 0.55, profondeur + 0.02, 0.27, 6)}
        material={mat(n.tranche)}
        position={[0, -0.6, 0]}
      />
      <mesh
        geometry={boite(largeur - 0.16, 0.3, profondeur - 0.16, 0.15, 6)}
        material={mat(n.trancheFoncee)}
        position={[0, -0.95, 0]}
      />
      {glacons.map(([x, z, l], k) => (
        <Feutre
          key={k}
          geo={GEO_GOUTTE}
          c={n.glaceClair}
          v={n.neige}
          p={[x, -1.0 - l * 0.4, z]}
          s={[0.13, l * 0.5, 0.13]}
        />
      ))}
    </group>
  );
}
