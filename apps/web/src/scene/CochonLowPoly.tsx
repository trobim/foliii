import { Quaternion, Euler, Vector3 } from 'three';
import type { Heros } from '@foliii/content';
import { Bloc, melange } from './partage';
import type { Palette } from './palettes';

interface Props {
  heros: Heros;
  palette: Palette;
}

type V3 = readonly [number, number, number];

/** Corps : ellipsoïde (centre et demi-axes), pour poser des détails à sa surface. */
const CORPS = { centre: [0, 0.42, -0.05] as V3, rayons: [0.475, 0.39, 0.6] as V3 };

/** Point de la surface du corps dans la direction `d` (non normalisée) et sa normale. */
function surfaceCorps(d: V3): { p: V3; n: Vector3 } {
  const u = new Vector3(...d).normalize();
  const [cx, cy, cz] = CORPS.centre;
  const [rx, ry, rz] = CORPS.rayons;
  const p: V3 = [cx + u.x * rx, cy + u.y * ry, cz + u.z * rz];
  const n = new Vector3(u.x / rx, u.y / ry, u.z / rz).normalize();
  return { p, n };
}

interface Pointe {
  p: V3;
  r: V3;
  s: V3;
  claire: boolean;
}

const HAUT = new Vector3(0, 1, 0);

/**
 * Une rosette de poil abyssin : un petit cercle de pointes qui partent d'un épi central
 * et s'ouvrent vers l'extérieur. Calculée une seule fois au chargement (pas à chaque image).
 */
function rosette(d: V3, nombre: number, longueur: number, decalage: number): Pointe[] {
  const { p, n } = surfaceCorps(d);
  // Deux directions tangentes à la surface.
  const t1 = new Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new Vector3(1, 0, 0) : HAUT);
  t1.normalize();
  const t2 = new Vector3().crossVectors(n, t1).normalize();
  const pointes: Pointe[] = [];
  for (let k = 0; k < nombre; k++) {
    const a = (k / nombre) * Math.PI * 2 + decalage;
    const tangente = t1
      .clone()
      .multiplyScalar(Math.cos(a))
      .add(t2.clone().multiplyScalar(Math.sin(a)));
    const dir = n.clone().multiplyScalar(0.5).add(tangente.multiplyScalar(0.85)).normalize();
    const q = new Quaternion().setFromUnitVectors(HAUT, dir);
    const e = new Euler().setFromQuaternion(q);
    const base = new Vector3(...p).add(dir.clone().multiplyScalar(longueur * 0.32));
    pointes.push({
      p: [base.x, base.y, base.z],
      r: [e.x, e.y, e.z],
      s: [0.2, longueur, 0.2],
      claire: k % 2 === 0,
    });
  }
  return pointes;
}

/** Les rosettes de Chocolat : flancs, dos, croupe. Une quarantaine de petites pointes en tout. */
const ROSETTES_CHOCOLAT: Pointe[] = [
  ...rosette([1, 0.35, 0.05], 6, 0.15, 0),
  ...rosette([-1, 0.35, 0.05], 6, 0.15, 0.5),
  ...rosette([0.45, 0.85, -0.55], 5, 0.15, 0.3),
  ...rosette([-0.45, 0.85, -0.55], 5, 0.15, 0.9),
  ...rosette([0, 0.35, -1], 6, 0.15, 0.2),
  ...rosette([0.65, 0.75, 0.45], 5, 0.14, 0.6),
  ...rosette([-0.65, 0.75, 0.45], 5, 0.14, 0.1),
];

/** Mèche ébouriffée sur le haut de la tête de Chocolat. */
const MECHE_CHOCOLAT: ReadonlyArray<{ p: V3; r: V3 }> = [
  { p: [0, 0.85, 0.38], r: [0.35, 0, 0] },
  { p: [-0.09, 0.83, 0.33], r: [0.2, 0, 0.55] },
  { p: [0.09, 0.83, 0.33], r: [0.2, 0, -0.55] },
];

/**
 * Cochon d'Inde low-poly construit en code, fonction de ses paramètres (couleurs du héros).
 * Rond, gros yeux brillants, joues roses. L'origine est au sol, la tête regarde vers +z.
 * Les héros préférés (Popcorn, Chocolat) ont leurs propres détails de pelage.
 * Ne bouge pas tout seul : c'est le parent (CochonPromeneur) qui l'anime.
 */
export function CochonLowPoly({ heros, palette }: Props) {
  const { pelage, taches } = heros.couleurs;
  const c = palette.cochon;
  const popcorn = heros.id === 'popcorn';
  const chocolat = heros.id === 'chocolat';
  const generique = !popcorn && !chocolat;

  // Couleur des oreilles et du museau selon le héros.
  const oreille = popcorn ? c.oreillesInterieur : taches;
  const oreilleDedans = popcorn ? c.nez : c.oreillesInterieur;
  const museau = popcorn ? pelage : taches;

  return (
    <group name={heros.nom}>
      {/* Corps tout rond */}
      <Bloc g="boule" c={pelage} p={CORPS.centre} s={[0.95, 0.78, 1.2]} ombre />
      {/* Tête */}
      <Bloc g="boule" c={pelage} p={[0, 0.5, 0.45]} s={[0.74, 0.64, 0.62]} ombre />
      {/* Museau */}
      <Bloc g="boule" c={museau} p={[0, 0.4, 0.7]} s={[0.36, 0.26, 0.24]} />
      <Bloc c={c.nez} p={[0, 0.47, 0.82]} s={[0.1, 0.07, 0.05]} />

      {generique && (
        // Tache sur le dos : assez petite et adoucie pour se lire comme du pelage.
        <Bloc
          g="boule"
          c={melange(taches, pelage, 0.2)}
          p={[0.14, 0.7, -0.28]}
          s={[0.44, 0.24, 0.52]}
          r={[0, 0.3, -0.15]}
        />
      )}

      {popcorn && (
        <>
          {/* Calotte gris-bleu en deux moitiés : le chanfrein reste blanc au milieu */}
          {[-1, 1].map((cote) => (
            <group key={cote}>
              <Bloc
                g="boule"
                c={taches}
                p={[cote * 0.13, 0.66, 0.43]}
                s={[0.42, 0.34, 0.54]}
                r={[0, 0, cote * -0.3]}
              />
              {/* Tour des yeux gris-bleu, comme des lunettes rondes */}
              <Bloc
                g="boule"
                c={taches}
                p={[cote * 0.21, 0.6, 0.655]}
                s={[0.29, 0.3, 0.1]}
                r={[0, cote * 0.4, 0]}
              />
            </group>
          ))}
        </>
      )}

      {chocolat && (
        <>
          {/* Écaille de tortue : grandes plaques roux-orangé sur le pelage foncé */}
          <Bloc g="boule" c={taches} p={[0.18, 0.58, -0.02]} s={[0.6, 0.4, 0.6]} />
          <Bloc g="boule" c={taches} p={[-0.2, 0.44, -0.42]} s={[0.44, 0.46, 0.5]} />
          {/* Joue rousse d'un côté, front roux de l'autre (asymétrique, comme une vraie écaille) */}
          <Bloc g="boule" c={taches} p={[0.22, 0.47, 0.56]} s={[0.32, 0.34, 0.3]} />
          <Bloc g="boule" c={taches} p={[-0.14, 0.7, 0.5]} s={[0.3, 0.2, 0.3]} />
          {/* Contours plus clairs derrière les yeux, pour qu'ils se lisent sur le poil foncé */}
          {[-1, 1].map((cote) => (
            <Bloc
              key={cote}
              g="boule"
              c={cote < 0 ? taches : melange(pelage, taches, 0.5)}
              p={[cote * 0.21, 0.6, 0.655]}
              s={[0.27, 0.28, 0.1]}
              r={[0, cote * 0.4, 0]}
            />
          ))}
          {/* Rosettes : petites pointes de poil hérissé */}
          {ROSETTES_CHOCOLAT.map((pt, k) => (
            <Bloc
              key={k}
              g="cone"
              c={pt.claire ? taches : melange(pelage, taches, 0.45)}
              p={pt.p}
              r={pt.r}
              s={pt.s}
            />
          ))}
          {MECHE_CHOCOLAT.map((m, k) => (
            <Bloc
              key={k}
              g="cone"
              c={k % 2 ? taches : melange(pelage, taches, 0.45)}
              p={m.p}
              r={m.r}
              s={[0.17, 0.15, 0.17]}
            />
          ))}
        </>
      )}

      {[-1, 1].map((cote) => (
        <group key={cote}>
          {/* Oreilles en pétale, tombantes sur les côtés de la tête */}
          <Bloc
            g="caillou"
            c={oreille}
            p={[cote * 0.33, 0.76, 0.33]}
            s={[0.1, 0.24, 0.2]}
            r={[0, 0, cote * 0.5]}
          />
          <Bloc
            c={oreilleDedans}
            p={[cote * 0.355, 0.74, 0.4]}
            s={[0.06, 0.12, 0.05]}
            r={[0, cote * 0.3, cote * 0.5]}
          />
          {/* Gros yeux brillants (deux reflets) */}
          <Bloc
            c={c.yeux}
            p={[cote * 0.2, 0.6, 0.69]}
            s={[0.17, 0.2, 0.06]}
            r={[0, cote * 0.35, 0]}
          />
          <Bloc
            c={c.reflet}
            p={[cote * 0.2 + 0.03, 0.645, 0.72]}
            s={[0.06, 0.06, 0.03]}
            r={[0, cote * 0.35, 0]}
          />
          <Bloc
            c={c.reflet}
            p={[cote * 0.2 - 0.03, 0.56, 0.72]}
            s={[0.03, 0.03, 0.03]}
            r={[0, cote * 0.35, 0]}
          />
          {/* Joues roses */}
          <Bloc
            c={c.joues}
            p={[cote * 0.29, 0.47, 0.63]}
            s={[0.1, 0.06, 0.05]}
            r={[0, cote * 0.5, 0]}
          />
          {/* Petites pattes, presque cachées sous le corps */}
          {[-1, 1].map((avant) => (
            <Bloc
              key={avant}
              c={c.pattes}
              p={[cote * 0.22, 0.04, avant * 0.3]}
              s={[0.13, 0.08, 0.13]}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
